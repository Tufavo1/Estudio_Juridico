// Remates de espacio y lectura del sitio público.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { By } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const ARTICULO = '/articulos/articulo-de-ejemplo-1';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`remates del sitio en ${navegador}`, () => {
    let driver;
    const js = (guion, ...datos) => driver.executeScript(guion, ...datos);
    const abrir = async (ruta, ancho, alto = 900) => {
      await fijarTamano(driver, ancho, alto);
      await driver.get('about:blank');
      await driver.get(URL_BASE + ruta);
      await driver.executeAsyncScript(
        'const listo = arguments[0]; document.fonts.ready.then(() => setTimeout(listo, 200));',
      );
    };
    const caja = (selector) =>
      js('return document.querySelector(arguments[0]).getBoundingClientRect().toJSON()', selector);
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    it('en la portada la pregunta respira antes de la primera área', async () => {
      await abrir('/', 1440);
      const pregunta = await caja('.ruta-situacion .parada');
      const area = await caja('.ruta-area summary');
      assert.ok(area.top - pregunta.bottom >= 12, `${area.top - pregunta.bottom}`);
    });

    it('en la tableta el botón se separa del menú lo mismo que los enlaces entre sí', async () => {
      // Con barra de desplazamiento, 784 deja el ancho útil de una tableta de 768.
      await abrir('/', 784, 1000);
      const [equipo, articulos, boton] = await js(
        `return ['.menu-lista a[href="/equipo"]', '.menu-lista a[href="/articulos"]', '.menu-accion a']
           .map((q) => document.querySelector(q).getBoundingClientRect().toJSON())`,
      );
      assert.ok(boton.left - articulos.right >= articulos.left - equipo.right - 1);
      assert.ok(Math.abs(boton.top + boton.bottom - articulos.top - articulos.bottom) <= 2);
    });

    it('en el pie Cookies e Ingresar no se leen como un par', async () => {
      for (const ancho of [390, 1440]) {
        await abrir('/', ancho);
        const [cookies, ingresar] = await js(
          `return ['/privacidad#cookies', '/ingresar'].map((h) =>
             document.querySelector('footer a[href="' + h + '"]').getBoundingClientRect().toJSON())`,
        );
        const separados = ingresar.top >= cookies.bottom - 1 || ingresar.left - cookies.right >= 40;
        assert.ok(separados, `${ancho}: ${ingresar.left - cookies.right}`);
      }
    });

    it('con la letra al 175 % el encabezado deja aire bajo sus botones', async () => {
      await abrir('/', 320, 640);
      await js(
        `localStorage.setItem('preferencias-accesibilidad', JSON.stringify({ texto: '175' }))`,
      );
      await driver.navigate().refresh();
      const encabezado = await caja('body > header');
      const boton = await caja('#accesibilidad-abrir');
      await js('localStorage.clear()');
      assert.ok(encabezado.bottom - boton.bottom >= 8, `${encabezado.bottom - boton.bottom}`);
    });

    it('en computador la foto de portada sigue el punto de interés del panel', async () => {
      const yaml = readFileSync('src/content/portada/index.yaml', 'utf8');
      const [, x, y] = /^enfoque:\s*\n\s+x: (\d+)\s*\n\s+y: (\d+)/m.exec(yaml);
      await abrir('/', 1440);
      assert.equal(
        await js("return getComputedStyle(document.querySelector('.portada-foto')).objectPosition"),
        `${x}% ${y}%`,
      );
    });

    it('el índice marca un apartado cuando su título se acerca a media pantalla', async () => {
      await abrir(ARTICULO, 1440);
      await js(
        `const h = [...document.querySelectorAll('.lectura h2')].at(-1);
         scrollTo({ top: h.getBoundingClientRect().top + scrollY - innerHeight * 0.45, behavior: 'instant' });`,
      );
      await driver.wait(
        () =>
          js(`const a = [...document.querySelectorAll('.indice-fijo a')];
              return a.at(-1).getAttribute('aria-current') === 'location';`),
        3000,
        'sigue marcado el anterior',
      );
    });

    it('en una pantalla muy ancha el título y la foto de cada fila quedan cerca', async () => {
      await abrir('/articulos', 2560, 1440);
      const huecos = await js(
        `return [...document.querySelectorAll('.lista-articulos .articulo-fila')].map((fila) => {
           const rango = document.createRange();
           rango.selectNodeContents(fila.querySelector('h2, h3'));
           return fila.querySelector('.foto-marco').getBoundingClientRect().left -
             rango.getBoundingClientRect().right;
         });`,
      );
      assert.ok(huecos.length && huecos.every((h) => h <= 260), huecos.join(', '));
    });

    it('en la portada angosta los avisos usan todo el ancho de la tarjeta', async () => {
      // 1040 con barra de desplazamiento es una ventana de 1024.
      await abrir('/', 1040, 768);
      const formulario = await caja('#consulta #formulario-contacto');
      const avisos = await caja('#consulta [data-avisos]');
      assert.ok(avisos.width >= formulario.width - 2, `${avisos.width} de ${formulario.width}`);
    });

    it('en la portada ancha la forma de respuesta se pregunta en una línea', async () => {
      await abrir('/', 1456);
      const leyenda = await caja('#consulta legend');
      const medio = await caja('#consulta fieldset');
      const avisos = await caja('#consulta [data-avisos]');
      assert.ok(leyenda.height < 40, `${leyenda.height}`);
      assert.ok(avisos.top >= medio.bottom, 'los avisos van debajo, a todo el ancho');
      assert.ok(
        Math.abs(avisos.left - medio.left) <= 1 && Math.abs(avisos.right - medio.right) <= 1,
      );
    });

    it('al confirmar desde un área queda aire bajo el encabezado', async () => {
      for (const ancho of [390, 1440]) {
        await abrir('/areas/familia', ancho, ancho < 500 ? 844 : 900);
        await js(
          `window.fetch = () => Promise.resolve(new Response('{"ok":true}', { status: 200 }));`,
        );
        const escribir = async (selector, texto) => {
          const campo = await driver.findElement(By.css(selector));
          await js('arguments[0].scrollIntoView({ block: "center" })', campo);
          await campo.sendKeys(texto);
        };
        await escribir('#campo-nombre', 'Persona de ejemplo');
        await escribir('#campo-correo', 'persona@example.com');
        await escribir('#campo-mensaje', 'Consulta ficticia para revisar la confirmación.');
        await js("document.querySelector('#campo-consentimiento').click()");
        // La persona deja la tarjeta del formulario casi pegada al encabezado antes de enviar.
        await js(
          `const tarjeta = document.querySelector('.consulta-formulario');
           const tope = document.querySelector('body > header').offsetHeight;
           scrollTo({ top: tarjeta.getBoundingClientRect().top + scrollY - tope - 2, behavior: 'instant' });`,
        );
        await driver.sleep(400);
        await js("document.querySelector('#enviar').click()");
        await driver.wait(
          () => js("return 'enviado' in document.querySelector('#formulario-contacto').dataset"),
          10_000,
        );
        await driver.sleep(400);
        const resultado = await caja('#resultado-formulario');
        const encabezado = await caja('body > header');
        const aire = resultado.top - encabezado.bottom;
        assert.ok(aire >= 15, `${ancho}: ${aire}`);
      }
    });

    it('a 768 los datos y los pasos de la consulta no parten palabras', async () => {
      await abrir('/', 768, 1024);
      const datos = await caja('.consulta-detalle dl');
      const pasos = await caja('.consulta-detalle [data-pasos]');
      assert.ok(pasos.top >= datos.bottom, `datos y pasos comparten fila en ${datos.width} px`);
    });

    it('las páginas de error nombran sus otras salidas', async () => {
      for (const ruta of ['/no-existe', '/500']) {
        await abrir(ruta, 1440);
        const lista = await driver.findElement(By.css('.salidas-otras'));
        const titulo = await driver.findElement(By.id('otras-salidas'));
        assert.equal(await titulo.getText(), 'También puedes ir a');
        assert.equal(await lista.getAttribute('aria-labelledby'), 'otras-salidas', ruta);
      }
    });
  });
}
