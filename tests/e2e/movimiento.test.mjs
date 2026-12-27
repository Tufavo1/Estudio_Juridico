// Pruebas de la animación de aparición y de la preferencia de movimiento reducido.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// animation-timeline: view() solo existe en Chrome. En Firefox el contenido se ve siempre.
let detener;
let driver;
before(async () => {
  detener = await iniciarVistaPrevia();
  driver = await abrirNavegador(Browser.CHROME);
  await fijarTamano(driver, 1280, 700);
});
after(async () => {
  await driver?.quit();
  detener?.();
});

// Simula la preferencia de movimiento y mide la opacidad de las secciones.
const emular = (features) => driver.sendDevToolsCommand('Emulation.setEmulatedMedia', { features });
const opacidades = () =>
  driver.executeScript(`
    return [...document.querySelectorAll('.aparece')].map((e) => ({
      id: e.id || e.parentElement.id,
      opacidad: parseFloat(getComputedStyle(e).opacity),
      transformacion: getComputedStyle(e).transform,
      animaciones: e.getAnimations().length,
    }));`);

// El contenido se ve siempre, con o sin animación.
describe('Aparición de secciones', () => {
  it('con movimiento normal las secciones bajo el pliegue entran animadas', async () => {
    await emular([]);
    await driver.get(URL_BASE);
    const secciones = await opacidades();
    assert.ok(secciones.length >= 6, `solo ${secciones.length} secciones animables`);
    assert.ok(
      secciones.some((s) => s.opacidad < 1 && s.animaciones > 0),
      'ninguna sección arranca oculta: la animación no está activa',
    );
    // Al llegar al final todo quedó visible.
    await driver.executeScript('window.scrollTo(0, document.body.scrollHeight)');
    await driver.wait(async () => (await opacidades()).every((s) => s.opacidad === 1), 3000);
    for (const s of await opacidades()) assert.equal(s.opacidad, 1, s.id);
  });

  it('con movimiento reducido todo se ve de inmediato y sin animaciones', async () => {
    await emular([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await driver.get(URL_BASE);
    for (const s of await opacidades()) {
      assert.equal(s.opacidad, 1, s.id);
      assert.equal(s.animaciones, 0, s.id);
      assert.equal(s.transformacion, 'none', s.id);
    }
    await emular([]);
  });

  it('con "Detener animaciones" del panel todo se ve de inmediato y sin animaciones', async () => {
    await emular([]);
    await driver.get(URL_BASE);
    await driver.executeScript(
      "localStorage.setItem('preferencias-accesibilidad', JSON.stringify({ animaciones: 'detenidas' }))",
    );
    await driver.navigate().refresh();
    for (const s of await opacidades()) {
      assert.equal(s.opacidad, 1, s.id);
      assert.equal(s.animaciones, 0, s.id);
    }
    // Tampoco quedan transiciones ni animaciones en el resto de la página.
    const activas = await driver.executeScript(`
      return document.getAnimations().filter((a) => {
        const t = a.effect.getComputedTiming();
        return t.duration > 0.001 && a.playState === 'running';
      }).length;`);
    assert.equal(activas, 0);
    await driver.executeScript('localStorage.clear()');
  });
});

// Al cargar o cambiar de ancho, un botón que anima su relleno o interlineado mueve la página.
describe('Transiciones de los botones', () => {
  it('cambian de color y posición sin animar el tamaño', async () => {
    await driver.get(URL_BASE);
    const propiedades = await driver.executeScript(`
      return [...document.querySelectorAll('.hero-acciones a, header .menu-accion a, #enviar')]
        .flatMap((b) => getComputedStyle(b).transitionProperty.split(', '));`);
    assert.ok(propiedades.includes('background-color') && propiedades.includes('outline-color'));
    assert.deepEqual(
      propiedades.filter((p) => /^(all|line-height|padding|height|width|font)/.test(p)),
      [],
    );
  });
});
