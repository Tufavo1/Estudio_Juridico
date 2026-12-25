// Pruebas de seguridad del servicio de contacto y de las rutas, contra la compilación local.

import assert from 'node:assert/strict';
import { request } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { encabezadosSeguridad } from '../../src/lib/seguridad.ts';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Pruebas dinámicas contra la compilación local. No apuntan a ningún servidor externo.
let detener;
before(async () => {
  detener = await iniciarVistaPrevia({ salida: [] });
});
after(() => detener?.());

// Consulta de ejemplo y ayudantes para enviar solicitudes crudas.
const valida = {
  nombre: 'Persona de prueba',
  correo: 'persona@example.com',
  tipo: 'familia',
  mensaje: 'Consulta de prueba de seguridad.',
  consentimiento: true,
  turnstileToken: 'pase-simulado',
};

/** Envía la ruta tal cual, sin que un cliente la normalice antes. */
const crudo = (ruta, { metodo = 'GET', cabeceras = {}, cuerpo } = {}) =>
  new Promise((listo, fallo) => {
    const { hostname, port } = new URL(URL_BASE);
    const pedido = request(
      { hostname, port, path: ruta, method: metodo, headers: cabeceras },
      (respuesta) => {
        let texto = '';
        respuesta.on('data', (parte) => (texto += parte));
        respuesta.on('end', () =>
          listo({ estado: respuesta.statusCode, cabeceras: respuesta.headers, texto }),
        );
      },
    );
    pedido.on('error', fallo);
    pedido.end(cuerpo);
  });

const enviar = (cuerpo, cabeceras = {}) =>
  crudo('/api/contacto', {
    metodo: 'POST',
    cabeceras: { Origin: URL_BASE, 'Content-Type': 'application/json', ...cabeceras },
    cuerpo: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  });

const conSeguridad = (respuesta, caso) => {
  for (const nombre of Object.keys(encabezadosSeguridad())) {
    assert.ok(respuesta.cabeceras[nombre.toLowerCase()], `${caso}: falta ${nombre}`);
  }
};

// Orígenes, formatos y tamaños maliciosos.
describe('Servicio de contacto ante entradas hostiles', () => {
  it('rechaza orígenes ajenos o ausentes', async () => {
    for (const origen of [
      'null',
      'https://otro.example',
      `${URL_BASE}.otro.example`,
      URL_BASE.replace('http:', 'https:'),
      URL_BASE.toUpperCase(),
    ]) {
      assert.equal((await enviar(valida, { Origin: origen })).estado, 403, origen);
    }
    const sinOrigen = await crudo('/api/contacto', {
      metodo: 'POST',
      cabeceras: { 'Content-Type': 'application/json' },
      cuerpo: JSON.stringify(valida),
    });
    assert.equal(sinOrigen.estado, 403);
  });

  it('solo acepta POST', async () => {
    // OPTIONS lo responde la vista previa local antes de llegar al Worker. Lo cubre PU-10.
    for (const metodo of ['GET', 'HEAD', 'PUT', 'PATCH', 'DELETE']) {
      const respuesta = await crudo('/api/contacto', { metodo, cabeceras: { Origin: URL_BASE } });
      assert.equal(respuesta.estado, 405, metodo);
      assert.equal(respuesta.cabeceras['allow'], 'POST', metodo);
      conSeguridad(respuesta, metodo);
    }
  });

  it('corta los cuerpos grandes, con o sin largo declarado', async () => {
    const grande = 'a'.repeat(200_000);
    assert.equal((await enviar(grande)).estado, 413);
    const porPartes = await enviar(grande, { 'Transfer-Encoding': 'chunked' });
    assert.equal(porPartes.estado, 413);
  });

  it('responde 400 a JSON profundo, roto o de otro tipo', async () => {
    const hondo = '['.repeat(5000) + ']'.repeat(5000);
    for (const cuerpo of [
      hondo,
      '['.repeat(10000),
      `{"nombre":${'['.repeat(4000)}${']'.repeat(4000)}}`,
      '{"nombre":',
      '',
      'null',
      'true',
      '7',
      '"texto"',
      '[]',
      '\u0000',
    ]) {
      const respuesta = await enviar(cuerpo);
      assert.equal(respuesta.estado, 400, cuerpo.slice(0, 20));
    }
  });

  it('responde 400 a tipos inesperados en cada campo', async () => {
    for (const campo of ['nombre', 'correo', 'tipo', 'mensaje', 'consentimiento']) {
      for (const valor of [7, ['a'], { a: 'b' }, null]) {
        if (campo === 'correo' && valor === null) continue;
        const respuesta = await enviar({ ...valida, [campo]: valor });
        assert.equal(respuesta.estado, 400, `${campo}=${JSON.stringify(valor)}`);
      }
    }
  });

  it('__proto__ y constructor no suplen campos ni contaminan', async () => {
    const trampa = `{"__proto__":${JSON.stringify(valida)},"constructor":{"prototype":{"x":1}}}`;
    assert.equal((await enviar(trampa)).estado, 400);
    const sinConsentir = JSON.stringify({ ...valida, consentimiento: undefined }).replace(
      '{',
      '{"__proto__":{"consentimiento":true},',
    );
    assert.equal((await enviar(sinConsentir)).estado, 400);
    assert.equal((await enviar(valida)).estado, 200);
  });

  it('rechaza caracteres de control en el nombre y en el correo', async () => {
    for (const control of ['\u0000', '\t', '\u001b', '\u007f', '\u0085']) {
      for (const [campo, valor] of [
        ['nombre', `Ana${control}Soto`],
        ['correo', `ana${control}@example.com`],
      ]) {
        const respuesta = await enviar({ ...valida, [campo]: valor });
        assert.equal(respuesta.estado, 400, `${campo} ${JSON.stringify(control)}`);
      }
    }
  });

  it('no acepta saltos de línea donde irían encabezados de correo, ni repite lo recibido', async () => {
    const inyeccion = 'a\r\nBcc: victima@example.com';
    for (const campo of ['nombre', 'correo', 'tipo']) {
      const respuesta = await enviar({ ...valida, [campo]: inyeccion });
      assert.equal(respuesta.estado, 400, campo);
      assert.doesNotMatch(respuesta.texto, /victima/, campo);
    }
    const html = '<img src=x onerror=alert(1)>';
    for (const cambios of [{ nombre: html }, { mensaje: html }, { tipo: html }]) {
      const respuesta = await enviar({ ...valida, ...cambios });
      assert.doesNotMatch(respuesta.texto, /onerror/);
      assert.match(respuesta.cabeceras['content-type'], /^application\/json/);
    }
  });
});

// Acceso a archivos fuera de lo publicado.
describe('Rutas y encabezados', () => {
  it('las rutas con ../ o codificadas no salen de lo publicado', async () => {
    for (const ruta of [
      '/../package.json',
      '/%2e%2e/package.json',
      '/..%2f..%2fpackage.json',
      '/_astro/..%2f..%2f..%2fpackage.json',
      '/areas/%2e%2e%2f%2e%2e%2fpackage.json',
      '/%252e%252e%252fpackage.json',
      '/api/..%2f..%2fsrc/content/equipo/socio-c.md',
      '/_headers',
      '/bundle/entry.mjs',
      '/entry.mjs',
      '/worker.config.json',
      '/.git/config',
      '/.env',
      '/src/content/equipo/socio-c.md',
      '/%00',
    ]) {
      const respuesta = await crudo(ruta);
      // Una redirección es aceptable si queda dentro del sitio y allí no hay nada.
      if ([301, 302, 307, 308].includes(respuesta.estado)) {
        const destino = respuesta.cabeceras['location'];
        assert.match(destino, /^\/(?!\/)/, `${ruta} -> ${destino}`);
        assert.equal((await crudo(destino)).estado, 404, `${ruta} -> ${destino}`);
      } else {
        assert.ok([400, 404].includes(respuesta.estado), `${ruta}: ${respuesta.estado}`);
      }
      assert.doesNotMatch(
        respuesta.texto,
        /devDependencies|Bruno Ejemplo Lagos|compatibilityDate/,
        ruta,
      );
    }
  });

  it('no redirige a otro sitio con barras dobles', async () => {
    for (const ruta of ['//otro.example/', '//otro.example/%2f..', '/\\otro.example/']) {
      const destino = (await crudo(ruta)).cabeceras['location'];
      if (destino) assert.doesNotMatch(destino, /^(\/\/|\/\\|https?:)/, `${ruta} -> ${destino}`);
    }
  });

  it('PU-21 las respuestas 200, 404 y 405 llevan encabezados de seguridad', async () => {
    for (const [ruta, estado] of [
      ['/', 200],
      ['/contacto', 200],
      ['/robots.txt', 200],
      ['/no-existe', 404],
      ['/api/no-existe', 404],
      ['/api/contacto', 405],
    ]) {
      const respuesta = await crudo(ruta);
      assert.equal(respuesta.estado, estado, ruta);
      conSeguridad(respuesta, ruta);
    }
  });
});
