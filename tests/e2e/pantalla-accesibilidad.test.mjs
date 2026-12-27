// Panel: cada pantalla sin hallazgos de axe ni desplazamiento horizontal, teclado y permisos.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
  revisarLandmarks,
} from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const PANTALLAS = [
  'resumen',
  'contenido/articulos',
  'contenido/equipo',
  'contenido/articulos/nuevo',
  'contenido/areas/familia',
  'contenido/portada',
  'contenido/ajustes',
  'publicar',
  'imagenes',
  'usuarios',
  'reportes',
  'actividad',
  'respaldo',
  'cuenta',
];
// El zoom al 200 % de una ventana de 1280 equivale a 640.
const ANCHOS = [320, 390, 640, 768, 1440, 1920];

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'accesibilidad',
  (s) => {
    for (const pantalla of PANTALLAS) {
      it(`${pantalla} no tiene hallazgos ni desborde`, async () => {
        await fijarTamano(s.driver, 1440, 900);
        await s.abrir('administrador', pantalla);
        for (const ancho of ANCHOS) {
          await fijarTamano(s.driver, ancho, 900);
          assert.deepEqual(await medirDesborde(s.driver), { ancho, sobra: 0 }, `ancho ${ancho}`);
        }
        for (const ancho of [390, 1440]) {
          await fijarTamano(s.driver, ancho, 900);
          assert.deepEqual(await revisarAccesibilidad(s.driver), [], `axe ${ancho}`);
          assert.deepEqual(await revisarLandmarks(s.driver), [], `regiones ${ancho}`);
        }
      });
    }

    it('ni botones ni tablas parten palabras o se salen de la pantalla', async () => {
      const partidos = [];
      await fijarTamano(s.driver, 1100, 900);
      await s.abrir('administrador', 'resumen');
      for (const pantalla of PANTALLAS) {
        await s.ir(pantalla);
        for (const ancho of [768, 1000, 1100]) {
          await fijarTamano(s.driver, ancho, 900);
          assert.deepEqual(await medirDesborde(s.driver), { ancho, sobra: 0 }, pantalla);
          const malos = await s.driver.executeScript(
            `const malos = [];
             for (const b of document.querySelectorAll('button, .boton, th, td, caption, .insignia, label, legend')) {
               if (!b.getClientRects().length || b.closest('thead')?.offsetWidth === 1) continue;
               if (b.getBoundingClientRect().right > innerWidth + 1) malos.push('fuera: ' + b.textContent);
               const textos = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
               for (let t = textos.nextNode(); t; t = textos.nextNode()) {
                 for (const p of t.data.matchAll(/\\S+/g)) {
                   // Solo un correo muy largo puede seguir en otro renglón.
                   if (p[0].includes('@') && p[0].length > 30) continue;
                   const r = document.createRange();
                   r.setStart(t, p.index);
                   r.setEnd(t, p.index + p[0].length);
                   if (new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size > 1) malos.push(p[0]);
                 }
               }
             }
             // Una lista desplegable angosta corta su texto sin cambiar de renglón.
             for (const lista of document.querySelectorAll('td select')) {
               const ancho = lista.offsetWidth;
               if (!ancho) continue;
               lista.style.cssText = 'width: max-content; min-width: 0';
               if (lista.offsetWidth > ancho) malos.push('cortado: ' + lista.selectedOptions[0].text);
               lista.style.cssText = '';
             }
             // La tabla no invade el margen de la pantalla.
             for (const t of document.querySelectorAll('main table')) {
               const sobra = t.offsetWidth - t.parentElement.clientWidth;
               if (t.offsetWidth && sobra > 1) malos.push('tabla ancha: ' + sobra);
             }
             return malos;`,
          );
          partidos.push(...malos.map((m) => `${pantalla} ${ancho}: ${m}`));
        }
      }
      assert.deepEqual(partidos, []);
    });

    it('la política de contenido no bloquea nada de la pantalla', async () => {
      await s.abrir('administrador', 'cuenta');
      await s.driver.executeScript(
        `window.__bloqueos = [];
         document.addEventListener('securitypolicyviolation', (e) => window.__bloqueos.push(e.violatedDirective));`,
      );
      for (const pantalla of PANTALLAS) await s.ir(pantalla);
      await s.driver.executeScript('return document.fonts.ready.then(() => 1)');
      assert.deepEqual(await s.driver.executeScript('return window.__bloqueos'), []);
      assert.ok(await s.driver.executeScript("return document.fonts.check('600 16px Figtree')"));
    });

    it('los controles miden al menos 44 px en el teléfono', async () => {
      await fijarTamano(s.driver, 390, 900);
      for (const pantalla of ['contenido/areas', 'contenido/areas/familia', 'usuarios']) {
        await s.abrir('administrador', pantalla);
        const chicos = await s.driver.executeScript(
          `return [...document.querySelectorAll('button, select, input:not([type=checkbox], [type=file]), nav a, summary')]
             .filter((e) => e.getClientRects().length && !e.closest('dialog:not([open])'))
             .filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; })
             .map((e) => e.outerHTML.slice(0, 90));`,
        );
        assert.deepEqual(chicos, [], pantalla);
      }
    });

    it('en el teléfono el menú se abre y se cierra con teclado', async () => {
      await fijarTamano(s.driver, 390, 900);
      await s.abrir('editor', 'resumen');
      const menu = await s.css('#menu');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      await menu.sendKeys(Key.ENTER);
      assert.equal(await menu.getAttribute('aria-expanded'), 'true');
      await s.driver.actions().sendKeys(Key.ESCAPE).perform();
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.equal(await s.driver.executeScript('return document.activeElement.id'), 'menu');
    });

    it('al cambiar de pantalla el foco va al título y hay enlace para saltar', async () => {
      await fijarTamano(s.driver, 1280, 900);
      await s.abrir('editor', 'resumen');
      await s.driver.actions().sendKeys(Key.TAB).perform();
      assert.equal(
        await s.driver.executeScript('return document.activeElement.textContent'),
        'Saltar al contenido',
      );
      await s.pulsarElemento(await s.css('nav a[href="#/imagenes"]'));
      await s.esperarQue(
        async () =>
          (await s.driver.executeScript('return document.activeElement.tagName')) === 'H1',
        'foco en el título',
      );
      const foco = await s.driver.executeScript(
        `const b = document.querySelector('#menu-lateral a'); b.focus({ focusVisible: true });
         return getComputedStyle(b).outlineStyle;`,
      );
      assert.notEqual(foco, 'none');
    });

    it('cada rol ve solo lo que puede hacer', async () => {
      await fijarTamano(s.driver, 1280, 900);
      const enlaces = async () =>
        Promise.all(
          (await s.driver.findElements(By.css('#menu-lateral a'))).map((a) =>
            a.getAttribute('href'),
          ),
        );
      const tiene = async (parte) => (await enlaces()).some((e) => e.endsWith(parte));
      await s.abrir('lector', 'contenido/areas');
      assert.equal(await tiene('#/usuarios'), false);
      assert.equal(await tiene('#/respaldo'), false);
      assert.equal(await s.existe('a[href="#/contenido/areas/nuevo"]'), false);
      assert.equal(await s.existe('button[data-mover]'), false);
      await s.ir('contenido/areas/familia');
      assert.equal(await (await s.css('#campo-titulo')).getAttribute('readonly'), 'true');
      assert.equal(await s.existe('main .acciones-editor button'), false);
      await s.ir('imagenes');
      assert.equal(await s.existe('main #archivo'), false);
      await s.ir('publicar');
      assert.equal(await s.existe('button[data-publicar]'), false);
      await s.ir('usuarios');
      await s.ver('h1', 'Resumen');
      await s.abrir('administrador', 'cuenta');
      assert.equal(await tiene('#/usuarios'), true);
      await s.ver('main', 'administrador@estudio.example');
      assert.equal(await s.existe('main a[href^="/cdn-cgi/access/logout"]'), true);
    });

    it('sin conexión lo dice y no pierde lo escrito', async () => {
      await s.abrir('editor', 'contenido/areas/familia');
      await s.escribir('#campo-resumen', 'Escrito sin conexión');
      await s.driver.executeScript(
        `window.fetch = () => Promise.reject(new TypeError('sin red'));
         window.dispatchEvent(new Event('offline'));`,
      );
      await s.ver('#conexion', 'Sin conexión');
      await s.pulsar('Guardar cambios');
      await s.ver('#errores', 'conexión');
      assert.equal(await s.valor('#campo-resumen'), 'Escrito sin conexión');
      await s.driver.executeScript("window.dispatchEvent(new Event('online'))");
      await s.esperarQue(
        async () => !(await (await s.driver.findElement(By.id('conexion'))).isDisplayed()),
      );
    });
  },
);
