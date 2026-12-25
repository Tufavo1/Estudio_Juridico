// Pruebas del acceso a contacto, del contenido de terceros y de la política de privacidad.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, By } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
let driver;
before(async () => {
  detener = await iniciarVistaPrevia();
  driver = await abrirNavegador(Browser.CHROME);
});
after(async () => {
  await driver?.quit();
  detener?.();
});

const js = (codigo, ...args) => driver.executeScript(codigo, ...args);
const abrir = async (ruta = '/', ancho = 1280) => {
  await fijarTamano(driver, ancho, 800);
  await driver.get(URL_BASE + ruta);
};

// Contacto se alcanza desde un solo lugar del menú, el botón, y el pie ofrece el enlace.
describe('Acceso a contacto', () => {
  for (const ancho of [1280, 375]) {
    it(`el menú tiene un solo acceso a contacto a ${ancho}`, async () => {
      await abrir('/', ancho);
      const destinos = await js(
        `return [...document.querySelectorAll('header a[href^="/contacto"]')]
          .map((a) => a.textContent.trim());`,
      );
      assert.deepEqual(destinos, ['Agenda tu consulta']);
    });
  }

  it('el pie enlaza al formulario y en /contacto el botón marca la página actual', async () => {
    await abrir('/');
    const enlace = await driver.findElement(By.css('footer a[href="/contacto"]'));
    assert.equal((await enlace.getText()).trim(), 'Formulario de contacto');
    const estado = () =>
      js(`const a = document.querySelector('header .menu-accion a');
        return [a.getAttribute('aria-current'), getComputedStyle(a).textDecorationLine];`);
    assert.deepEqual(await estado(), [null, 'none']);
    await abrir('/contacto');
    assert.deepEqual(await estado(), ['page', 'underline']);
  });
});

// El mapa y los videos siguen sin contactar a terceros hasta que se pulsa, sin texto de aviso.
describe('Contenido de terceros', () => {
  it('ninguna página muestra el aviso de conexión ni pide nada fuera del sitio antes del clic', async () => {
    for (const ruta of ['/', '/contacto', '/areas/familia', '/articulos/articulo-de-ejemplo-1']) {
      await abrir(ruta);
      await js('window.scrollTo(0, document.body.scrollHeight)');
      await driver.sleep(300);
      const { texto, marcos, ajenos, rotas } = await js(`return {
        texto: document.body.textContent,
        marcos: document.querySelectorAll('iframe').length,
        ajenos: performance.getEntriesByType('resource').map((r) => r.name)
          .filter((n) => !n.startsWith(location.origin) && !n.startsWith('data:')),
        rotas: [...document.querySelectorAll('[aria-describedby]')]
          .flatMap((e) => e.getAttribute('aria-describedby').split(/\\s+/))
          .filter((id) => id && !document.getElementById(id)),
      };`);
      assert.doesNotMatch(texto, /recibe datos de tu conexión/, ruta);
      assert.equal(marcos, 0, ruta);
      assert.deepEqual(ajenos, [], ruta);
      assert.deepEqual(rotas, [], ruta);
    }
  });

  it('la política de privacidad explica qué recibe cada proveedor', async () => {
    await abrir('/privacidad');
    const texto = await js('return document.querySelector("main").textContent');
    for (const proveedor of ['Google', 'YouTube', 'Vimeo']) assert.match(texto, RegExp(proveedor));
    assert.match(texto, /el proveedor recibe datos de la conexión/);
  });
});

// La política de privacidad se lee con sus bloques separados y con los nombres vigentes.
describe('Política de privacidad', () => {
  it('los párrafos y listas de cada sección tienen separación', async () => {
    await abrir('/privacidad');
    const huecos = await js(`
      return [...document.querySelectorAll('#cookies > *')].slice(1).map((e) =>
        e.getBoundingClientRect().top - e.previousElementSibling.getBoundingClientRect().bottom);`);
    assert.ok(huecos.length >= 3);
    assert.ok(
      huecos.every((h) => h >= 8),
      huecos.join(', '),
    );
  });

  it('nombra el menú de accesibilidad y su botón como se ven en el sitio', async () => {
    await abrir('/privacidad');
    const texto = await js('return document.querySelector("main").textContent');
    assert.match(texto, /menú de accesibilidad/);
    assert.match(texto, /Volver a lo normal/);
    assert.doesNotMatch(texto, /panel de accesibilidad|Restablecer/);
  });
});
