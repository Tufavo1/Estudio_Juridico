import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { generarRobots } from '../../src/lib/robots.ts';
import { encabezadosSeguridad } from '../../src/lib/seguridad.ts';
import { SITIO } from '../../src/lib/sitio.ts';
import { crearCopia } from '../helpers/copia.mjs';
import { leer, paginasHtml, rutasDelSitio, SALIDA } from '../helpers/compilado.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
const RUTAS_ANUNCIABLES = /keystatic|\/api|muestra|\/404|\/500/i;

describe('Indexación con la maqueta activa', () => {
  it('robots.txt es texto plano, lleva los encabezados y coincide con su módulo', async () => {
    const respuesta = await fetch(`${URL_BASE}/robots.txt`);
    assert.equal(respuesta.status, 200);
    assert.equal(respuesta.headers.get('content-type'), 'text/plain; charset=utf-8');
    for (const nombre of Object.keys(encabezadosSeguridad())) {
      assert.ok(respuesta.headers.get(nombre), `falta ${nombre}`);
    }
    const texto = await respuesta.text();
    assert.equal(texto, generarRobots(SITIO.url));
    assert.match(texto, /^User-agent: \*\nAllow: \/$/m);
    assert.match(texto, new RegExp(`^Sitemap: ${SITIO.url}/sitemap-index\\.xml$`, 'm'));
    assert.doesNotMatch(texto, RUTAS_ANUNCIABLES);
  });

  it('el mapa del sitio responde y lista solo páginas públicas con URL canónica', async () => {
    const indice = await fetch(`${URL_BASE}/sitemap-index.xml`);
    assert.equal(indice.status, 200);
    assert.deepEqual(locs(await indice.text()), [`${SITIO.url}/sitemap-0.xml`]);
    const respuesta = await fetch(`${URL_BASE}/sitemap-0.xml`);
    assert.equal(respuesta.status, 200);
    const urls = locs(await respuesta.text());
    assert.ok(urls.length > 0);
    // Cada página compilada que se anuncia declara esa misma URL como canónica y no está oculta.
    const paginas = paginasHtml().map((p) => ({ ...p, archivo: p.archivo.replaceAll('\\', '/') }));
    for (const url of urls) {
      assert.ok(url.startsWith(`${SITIO.url}/`) || url === SITIO.url, url);
      assert.doesNotMatch(url, RUTAS_ANUNCIABLES);
      const ruta = new URL(url).pathname;
      const archivo = ruta === '/' ? 'index.html' : `${ruta.slice(1)}.html`;
      const pagina = paginas.find((p) => p.archivo === archivo);
      assert.ok(pagina, `${url} no existe compilada`);
      assert.ok(pagina.html.includes(`<link rel="canonical" href="${url}"`), `${url} sin canónica`);
    }
    // Y no se anuncia nada fuera de las rutas públicas (ni 404, 500, borradores u ocultos).
    assert.equal(new Set(urls).size, urls.length);
    assert.deepEqual(urls.map((u) => new URL(u).pathname).sort(), rutasDelSitio().sort());
    for (const oculto of ['area-no-publicada', 'borrador', 'oculto']) {
      assert.ok(!urls.some((u) => u.includes(oculto)), oculto);
    }
  });

  it('todas las páginas HTML llevan noindex y las respuestas X-Robots-Tag', async () => {
    for (const { archivo, html } of paginasHtml()) {
      assert.match(html, /<meta name="robots" content="noindex"/, archivo);
    }
    for (const ruta of [
      '/',
      '/contacto',
      '/robots.txt',
      '/sitemap-index.xml',
      '/sitemap-0.xml',
      '/contacto-opciones.json',
      '/no-existe',
    ]) {
      const respuesta = await fetch(URL_BASE + ruta);
      assert.equal(respuesta.headers.get('x-robots-tag'), 'noindex', ruta);
    }
  });
});

describe('Indexación con la maqueta desactivada', () => {
  let copia;
  before(() => {
    copia = crearCopia();
    // Los dos cambios que se hacen al publicar: la marca y el encabezado.
    const sitio = copia.ruta('src/lib/sitio.ts');
    const original = readFileSync(sitio, 'utf8');
    const nuevo = original.replace('maqueta: true', 'maqueta: false');
    assert.notEqual(nuevo, original);
    writeFileSync(sitio, nuevo);
    const cabeceras = copia.ruta('public/_headers');
    const sin = readFileSync(cabeceras, 'utf8').replace(/ {2}X-Robots-Tag: noindex\n/, '');
    writeFileSync(cabeceras, sin);
    copia.compilar();
  });
  after(() => copia?.eliminar());

  it('desaparecen noindex y X-Robots-Tag, y el mapa y robots.txt siguen correctos', () => {
    const raiz = copia.raiz;
    const salida = `${raiz}/${SALIDA}`;
    const leerCopia = (ruta) => leer(ruta, raiz);
    for (const pagina of ['index.html', 'contacto.html', '404.html']) {
      assert.doesNotMatch(leerCopia(pagina), /name="robots"/, pagina);
    }
    assert.doesNotMatch(readFileSync(`${salida}/_headers`, 'utf8'), /X-Robots-Tag/i);
    assert.match(readFileSync(`${salida}/_headers`, 'utf8'), /X-Content-Type-Options/);
    assert.deepEqual(
      locs(leerCopia('sitemap-0.xml'))
        .map((u) => new URL(u).pathname)
        .sort(),
      rutasDelSitio().sort(),
    );
    assert.match(leerCopia('sitemap-index.xml'), /sitemap-0\.xml/);
  });
});
