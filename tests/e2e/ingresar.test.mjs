// El botón Ingresar del sitio público: discreto, a la vista en cada ancho y sin romper la barra.
// Siempre está en el pie, y además en la barra o en el menú salvo en el primer tramo de tableta.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key, until } from 'selenium-webdriver';
import {
  abrirNavegador,
  ANCHOS,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
} from '../helpers/navegador.mjs';
import { BASE, iniciarPanel } from '../helpers/pantalla.mjs';

let panel;
before(async () => {
  panel = await iniciarPanel();
});
after(() => panel?.cerrar());

for (const navegador of NAVEGADORES) {
  describe(`Ingresar en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    it('está en la barra o en el menú, en una sola fila y sin desbordar', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(`${BASE}/`);
      // 775 px está en el tramo donde quitar la barra de desplazamiento cambiaba el diseño.
      for (const ancho of [...ANCHOS, 775, 800, 900]) {
        await fijarTamano(driver, ancho);
        assert.deepEqual(await medirDesborde(driver), { ancho, sobra: 0 }, `ancho ${ancho}`);
        // El del pie se revisa antes de abrir el menú, que bloquea el desplazamiento.
        const [pie] = await driver.findElements(By.css('body > footer a[href="/ingresar"]'));
        assert.ok(pie && (await pie.isDisplayed()), `pie ${ancho}`);
        // La barra de desplazamiento cuenta: el menú decide por el ancho útil, no el de la ventana.
        const movil = await driver.findElement(By.css('.menu-boton')).isDisplayed();
        if (movil) {
          await driver.findElement(By.css('.menu-boton')).click();
          // El panel entra deslizándose: se mide cuando el enlace ya está a la vista.
          const enlace = await driver.findElement(By.css('.menu-ingresar'));
          await driver.wait(until.elementIsVisible(enlace), 5000);
          await driver.sleep(400);
          assert.equal(await enlace.isDisplayed(), true, `el menú sigue abierto a ${ancho}`);
        }
        const visibles = [];
        for (const enlace of await driver.findElements(By.css('header a[href="/ingresar"]'))) {
          if (await enlace.isDisplayed()) visibles.push(enlace);
        }
        // En el primer tramo de tableta, de 48 a 64 rem, sale de la barra y queda en el pie.
        const util = await driver.executeScript('return document.documentElement.clientWidth');
        const enPie = !movil && util < 64 * 16;
        assert.equal(visibles.length, enPie ? 0 : 1, `ancho ${ancho}`);
        if (enPie) visibles.push(pie);
        assert.equal(await visibles[0].getAttribute('rel'), 'nofollow');
        assert.equal(await visibles[0].getAttribute('data-astro-prefetch'), 'false');
        assert.match(await visibles[0].getAttribute('textContent'), /Ingresar/);
        const caja = await visibles[0].getRect();
        assert.ok(caja.height >= 43.5 && caja.width >= 43.5, `toque ${ancho}`);
        if (movil) {
          await driver.actions().sendKeys(Key.ESCAPE).perform();
          const panelMenu = await driver.findElement(By.css('#menu-panel'));
          await driver.wait(async () => !(await panelMenu.getAttribute('open')), 5000);
        } else {
          const alto = await driver.executeScript(
            "return document.querySelector('.encabezado-fila').getBoundingClientRect().height",
          );
          assert.ok(alto <= 81, `barra en una fila a ${ancho}: ${alto}`);
        }
      }
    });
  });
}
