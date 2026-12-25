// Pruebas de seguridad sobre todo el sitio compilado.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { encabezadosSeguridad } from '../../src/lib/seguridad.ts';
import { leer, rutasDelSitio } from '../helpers/compilado.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const REDIRECCIONES = [301, 302, 307, 308];
let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

/** Envía la ruta tal cual, sin que un cliente la normalice antes. */
const crudo = (ruta, metodo = 'GET') =>
  new Promise((listo, fallo) => {
    const { hostname, port } = new URL(URL_BASE);
    const pedido = request({ hostname, port, path: ruta, method: metodo }, (respuesta) => {
      let texto = '';
      respuesta.on('data', (parte) => (texto += parte));
      respuesta.on('end', () =>
        listo({ estado: respuesta.statusCode, cabeceras: respuesta.headers, texto }),
      );
    });
    pedido.on('error', fallo);
    pedido.end();
  });

/** Una cookie, si algún día existe, debe ser inaccesible al script, solo HTTPS y sin enviarse a terceros. */
export function cookiesInseguras(setCookie) {
  return [setCookie ?? []].flat().filter((cookie) => {
    const atributos = cookie.split(';').map((a) => a.trim().toLowerCase());
    return !(
      atributos.includes('secure') &&
      atributos.includes('httponly') &&
      atributos.includes('samesite=strict')
    );
  });
}

const conSeguridad = (respuesta, caso) => {
  for (const nombre of Object.keys(encabezadosSeguridad())) {
    assert.ok(respuesta.cabeceras[nombre.toLowerCase()], `${caso}: falta ${nombre}`);
  }
  assert.match(respuesta.cabeceras['content-security-policy'], /frame-ancestors 'none'/, caso);
};

// Encabezados, redirecciones y cookies.
describe('Seguridad de todo el sitio compilado', () => {
  it('cada ruta publicada, la 404 y los archivos estáticos llevan los encabezados', async () => {
    const rutas = [
      ...rutasDelSitio(),
      '/robots.txt',
      '/sitemap-index.xml',
      '/contacto-opciones.json',
      '/no-existe',
      '/areas/no-existe',
      '/api/contacto',
    ];
    for (const ruta of rutas) {
      conSeguridad(await crudo(ruta), ruta);
    }
  });

  it('cada página lleva su CSP por meta, sin unsafe-inline ni unsafe-eval', () => {
    for (const archivo of ['index.html', 'contacto.html', '404.html', '500.html']) {
      const html = leer(archivo);
      const csp = html.match(/<meta http-equiv="content-security-policy" content="([^"]+)"/i)?.[1];
      assert.ok(csp, `${archivo}: sin CSP`);
      assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/, archivo);
      assert.match(csp, /default-src 'self'/, archivo);
    }
  });

  it('el panel de administración no existe en la salida pública, con ninguna variante', async () => {
    for (const ruta of [
      '/keystatic',
      '/keystatic/',
      '/KEYSTATIC',
      '/Keystatic/',
      '/keystatic/collection/areas',
      '/keystatic/branch/main',
      '/%6beystatic',
      '/keystatic%2F',
      '/keystatic/../keystatic',
      '/keystatic/..%2fkeystatic',
      '/api/keystatic',
      '/api/keystatic/',
      '/api/keystatic/tree',
      '/API/keystatic',
      '/api%2Fkeystatic',
      '/api/keystatic/github/login',
    ]) {
      for (const metodo of ['GET', 'POST']) {
        const respuesta = await crudo(ruta, metodo);
        if (REDIRECCIONES.includes(respuesta.estado)) {
          const destino = respuesta.cabeceras['location'];
          assert.match(destino, /^\/(?!\/)/, `${ruta} -> ${destino}`);
          assert.ok([400, 404].includes((await crudo(destino)).estado), `${ruta} -> ${destino}`);
        } else {
          assert.ok(
            [400, 404, 405].includes(respuesta.estado),
            `${metodo} ${ruta}: ${respuesta.estado}`,
          );
        }
        // La redirección a la ruta sin barra solo repite lo que se pidió.
        if (!REDIRECCIONES.includes(respuesta.estado)) {
          assert.doesNotMatch(respuesta.texto, /keystatic/i, `${metodo} ${ruta}`);
        }
        // Las redirecciones de barra final las genera el servidor sin _headers (ver docs/tecnico/seguridad.md).
        if (!REDIRECCIONES.includes(respuesta.estado)) conSeguridad(respuesta, `${metodo} ${ruta}`);
      }
    }
  });

  it('las páginas piden no ser modificadas y cada respuesta lleva un solo Cache-Control', async () => {
    const paginas = 'public, max-age=0, must-revalidate, no-transform';
    for (const ruta of [
      '/',
      '/areas',
      '/areas/familia',
      '/contacto',
      '/privacidad',
      '/no-existe',
    ]) {
      assert.equal((await crudo(ruta)).cabeceras['cache-control'], paginas, ruta);
    }
    const [conHuella] = /\/_astro\/[^"]+\.css/.exec(await (await fetch(URL_BASE)).text());
    assert.equal(
      (await crudo(conHuella)).cabeceras['cache-control'],
      'public, max-age=31536000, immutable',
    );
  });

  it('ninguna respuesta pone cookies', async () => {
    for (const ruta of [...rutasDelSitio(), '/robots.txt', '/no-existe', '/api/contacto']) {
      assert.equal((await crudo(ruta)).cabeceras['set-cookie'], undefined, ruta);
    }
  });

  it('si alguna respuesta pusiera cookies, deberían ser Secure, HttpOnly y SameSite=Strict', () => {
    assert.deepEqual(cookiesInseguras(undefined), []);
    assert.deepEqual(cookiesInseguras(['s=1; Path=/; Secure; HttpOnly; SameSite=Strict']), []);
    for (const mala of [
      's=1',
      's=1; Secure; HttpOnly',
      's=1; Secure; HttpOnly; SameSite=Lax',
      's=1; HttpOnly; SameSite=Strict',
      's=1; Secure; SameSite=Strict',
    ]) {
      assert.deepEqual(cookiesInseguras([mala]), [mala], mala);
    }
  });

  it('las páginas de error no muestran trazas ni rutas internas', () => {
    for (const archivo of ['404.html', '500.html']) {
      const texto = leer(archivo).replace(/<script[\s\S]*?<\/script>/g, '');
      assert.doesNotMatch(
        texto,
        /\bat \S+ \(|node_modules|[A-Z]:\\|\/Users\/|\/home\/|\.astro:\d|\.ts:\d|stack|Error:/i,
        archivo,
      );
    }
  });

  it('no hay mapas de fuente ni archivos de configuración en la salida', async () => {
    for (const ruta of ['/package.json', '/.env', '/astro.config.mjs', '/wrangler.jsonc']) {
      assert.equal((await crudo(ruta)).estado, 404, ruta);
    }
    assert.ok(readFileSync('public/_headers', 'utf8').includes('frame-ancestors'));
  });
});
