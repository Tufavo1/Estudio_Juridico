// Panel: barra lateral plegable, panel lateral en el teléfono y barra superior.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  NAVEGADORES,
  revisarAccesibilidad,
  revisarLandmarks,
} from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const ARTICULOS = '#menu-lateral a[href="#/contenido/articulos"]';

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'navegación',
  (s, navegador) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);
    const boton = () => s.css('#menu');
    const expandido = async () => (await boton()).getAttribute('aria-expanded');
    const anchoMenu = () =>
      js("return document.querySelector('#menu-lateral').getBoundingClientRect().width");
    const esperarAncho = (esperado) =>
      s.esperarQue(async () => Math.abs((await anchoMenu()) - esperado) < 1, `ancho ${esperado}`);
    const entrar = async (ancho, { olvidar = true } = {}) => {
      await fijarTamano(s.driver, ancho, 900);
      await s.abrir('administrador', 'resumen');
      if (olvidar) {
        await js("localStorage.removeItem('panel-menu')");
        await s.abrir('administrador', 'resumen');
      }
    };
    const rotulo = () =>
      js(
        `const r = document.querySelector('#rotulo');
         if (!r || r.hidden || !r.getClientRects().length) return null;
         const c = r.getBoundingClientRect();
         const encima = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
         return { texto: r.textContent, dentro: c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight,
           visible: encima === r };`,
      );
    const activo = () => js('return document.activeElement.id');

    it('parte abierta en pantallas grandes y compacta en las medianas', async () => {
      await entrar(1440);
      await esperarAncho(240);
      assert.equal(await expandido(), 'true');
      assert.equal(await (await boton()).getAttribute('aria-controls'), 'menu-lateral');
      await entrar(1100);
      await esperarAncho(72);
      assert.equal(await expandido(), 'false');
    });

    it('se pliega con el botón, lo recuerda y conserva nombres, iconos y grupos', async () => {
      await entrar(1440);
      await (await boton()).sendKeys(Key.ENTER);
      await esperarAncho(72);
      assert.equal(await expandido(), 'false');
      const enlace = await s.css(ARTICULOS);
      assert.equal(await enlace.getAccessibleName(), 'Artículos');
      const { iconos, enlaces, separadores, grupos } = await js(
        `const a = [...document.querySelectorAll('#menu-lateral nav a, #menu-lateral a[href^="#/"]')];
         return { enlaces: a.length, iconos: a.filter((x) => x.querySelector('svg')).length,
           grupos: document.querySelectorAll('#menu-lateral ul[aria-labelledby]').length,
           separadores: [...document.querySelectorAll('#menu-lateral .seccion + .seccion')]
             .filter((x) => parseFloat(getComputedStyle(x).borderTopWidth) > 0).length };`,
      );
      assert.equal(iconos, enlaces);
      assert.deepEqual({ grupos, separadores }, { grupos: 2, separadores: 2 });
      await entrar(1440, { olvidar: false });
      await esperarAncho(72);
      await (await boton()).click();
      await esperarAncho(240);
      await entrar(1100, { olvidar: false });
      await esperarAncho(240);
    });

    it('en compacto muestra el rótulo con cursor y foco, y Escape lo cierra', async () => {
      await entrar(1100);
      const enlace = await s.css(ARTICULOS);
      await s.driver.actions().move({ origin: enlace }).perform();
      await s.esperarQue(async () => (await rotulo())?.texto === 'Artículos', 'rótulo');
      assert.deepEqual(await rotulo(), { texto: 'Artículos', dentro: true, visible: true });
      await s.driver.actions().sendKeys(Key.ESCAPE).perform();
      assert.equal(await rotulo(), null);
      await s.driver
        .actions()
        .move({ origin: await s.css('h1') })
        .perform();
      await js('arguments[0].focus({ focusVisible: true })', enlace);
      await s.esperarQue(async () => (await rotulo())?.texto === 'Artículos', 'rótulo con foco');
      await s.driver.actions().sendKeys(Key.TAB).perform();
      await s.esperarQue(async () => (await rotulo())?.texto === 'Áreas', 'rótulo siguiente');
      await s.driver.actions().sendKeys(Key.ESCAPE).perform();
      assert.equal(await rotulo(), null);
      // Abierta no hace falta.
      await (await boton()).click();
      await esperarAncho(240);
      await js('arguments[0].focus()', enlace);
      assert.equal(await rotulo(), null);
    });

    it('marca la pantalla activa y la nombra arriba', async () => {
      await entrar(1440);
      await s.ir('contenido/articulos');
      assert.equal(await (await s.css(ARTICULOS)).getAttribute('aria-current'), 'page');
      assert.match(await s.texto('.ubicacion'), /Contenido\s*Artículos/);
      await s.ir('resumen');
      assert.equal(await s.texto('.ubicacion'), 'Resumen');
    });

    it('la barra lateral queda fija y tiene su propio desplazamiento', async () => {
      await entrar(1440);
      await fijarTamano(s.driver, 1440, 500);
      const { arriba, propio, barra } = await js(
        `const m = document.querySelector('#menu-lateral');
         scrollTo(0, document.documentElement.scrollHeight);
         return { arriba: m.getBoundingClientRect().top,
           propio: m.scrollHeight > m.clientHeight && getComputedStyle(m).overflowY === 'auto',
           barra: document.querySelector('.barra').getBoundingClientRect().top };`,
      );
      assert.deepEqual({ arriba, propio, barra }, { arriba: 0, propio: true, barra: 0 });
    });

    it('los controles miden 44 px abierta y compacta, sin hallazgos de axe', async () => {
      await entrar(1440);
      for (const esperado of [240, 72]) {
        await esperarAncho(esperado);
        const chicos = await js(
          `return [...document.querySelectorAll('#menu-lateral a, .barra button, .barra a')]
             .filter((e) => e.getClientRects().length)
             .filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; })
             .map((e) => e.outerHTML.slice(0, 80));`,
        );
        assert.deepEqual(chicos, [], `${esperado}`);
        assert.deepEqual(await revisarAccesibilidad(s.driver), [], `axe ${esperado}`);
        assert.deepEqual(await revisarLandmarks(s.driver), [], `regiones ${esperado}`);
        if (esperado === 240) await (await boton()).click();
      }
    });

    it('en el teléfono es un panel superpuesto que atrapa el foco', async () => {
      await entrar(390);
      const abierto = () => s.existe('dialog#cajon[open]');
      assert.equal(await abierto(), false);
      assert.equal(await expandido(), 'false');
      assert.deepEqual(await revisarAccesibilidad(s.driver), [], 'axe cerrado');
      await (await boton()).sendKeys(Key.ENTER);
      assert.equal(await abierto(), true);
      assert.equal(await expandido(), 'true');
      assert.equal(await (await s.css(ARTICULOS)).isDisplayed(), true);
      assert.deepEqual(await revisarAccesibilidad(s.driver), [], 'axe abierto');
      for (let i = 0; i < 20; i += 1) {
        await s.driver.actions().sendKeys(Key.TAB).perform();
        assert.equal(await js('return !!document.activeElement.closest("#cajon")'), true, `${i}`);
      }
      await s.driver.actions().sendKeys(Key.ESCAPE).perform();
      await s.esperarQue(async () => !(await abierto()), 'cierra con Escape');
      await s.esperarQue(async () => (await activo()) === 'menu', 'foco en el botón');
      assert.equal(await expandido(), 'false');
      // Fuera del panel, sobre el fondo oscurecido.
      await (await boton()).click();
      await s.driver.sleep(300);
      await s.driver.actions().move({ x: 370, y: 450 }).click().perform();
      await s.esperarQue(async () => !(await abierto()), 'cierra al tocar fuera');
      await s.esperarQue(async () => (await activo()) === 'menu', 'foco tras tocar fuera');
      await (await boton()).click();
      await s.pulsarElemento(await s.css(ARTICULOS));
      await s.esperarQue(async () => !(await abierto()), 'cierra al navegar');
      await s.ver('h1', 'Artículos');
    });

    it('al ensancharse la ventana el panel superpuesto vuelve a su lugar', async () => {
      await entrar(390);
      await (await boton()).click();
      await fijarTamano(s.driver, 1440, 900);
      await s.esperarQue(async () => !(await s.existe('dialog#cajon[open]')), 'se cierra');
      await esperarAncho(240);
      await s.ver(ARTICULOS, 'Artículos');
    });

    it('solo se mueve cuando no se pide movimiento reducido', async () => {
      if (navegador !== 'chrome') return;
      const duracion = async (valor) => {
        await s.driver.sendDevToolsCommand('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value: valor }],
        });
        return js(
          "return parseFloat(getComputedStyle(document.querySelector('#menu-lateral')).transitionDuration)",
        );
      };
      await entrar(1440);
      assert.equal(await duracion('reduce'), 0);
      const normal = await duracion('no-preference');
      assert.ok(normal >= 0.15 && normal <= 0.2, `${normal}`);
    });

    it('la barra superior no se desborda en el teléfono y lleva a publicar', async () => {
      await entrar(320);
      const { sobra, alto } = await js(
        `const b = document.querySelector('.barra');
         return { sobra: b.scrollWidth - b.clientWidth, alto: b.getBoundingClientRect().height };`,
      );
      assert.equal(sobra, 0);
      assert.ok(alto <= 120, `${alto}`);
      assert.ok((await s.driver.findElements(By.css('#barra-publicacion a'))).length === 1);
      assert.equal(await s.existe('#barra-publicacion [role="status"]'), true);
    });
  },
);
