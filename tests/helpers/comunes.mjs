// Pruebas que se aplican igual a cualquier página.

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import { ANCHOS, fijarTamano, medirDesborde, revisarAccesibilidad } from './navegador.mjs';

/** Comprobaciones que valen para cualquier página. */
export function probarPagina(obtenerDriver, url) {
  it('RNF-01 no tiene desplazamiento horizontal en ningún ancho', async () => {
    const driver = obtenerDriver();
    await driver.get(url);
    for (const ancho of ANCHOS) {
      await fijarTamano(driver, ancho);
      assert.deepEqual(await medirDesborde(driver), { ancho, sobra: 0 }, `ancho ${ancho}`);
    }
  });

  it('RNF-02 axe-core no encuentra errores graves ni críticos', async () => {
    const driver = obtenerDriver();
    for (const ancho of [375, 1280]) {
      await fijarTamano(driver, ancho);
      await driver.get(url);
      assert.deepEqual(await revisarAccesibilidad(driver), [], `ancho ${ancho}`);
    }
  });

  it('PE-18 recorre con teclado, con foco visible y sin que la barra ni el flotante tapen nada', async () => {
    const driver = obtenerDriver();
    await fijarTamano(driver, 375, 667);
    const tapado = `
      const a = document.activeElement.getBoundingClientRect();
      const barra = document.querySelector('#barra-accion');
      if (getComputedStyle(barra).visibility === 'hidden') return null;
      const b = barra.getBoundingClientRect();
      if (barra.contains(document.activeElement) || document.activeElement === document.body) return null;
      const cruza = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return cruza ? document.activeElement.outerHTML.slice(0, 80) : null;`;
    // Si la página se recarga a mitad, el foco vuelve al principio y el recorrido no vale. Solo en
    // ese caso, reconocible porque se pierde la marca, se repite, hasta dos veces.
    let recorridos;
    for (let repeticion = 0; repeticion <= 2; repeticion += 1) {
      await driver.get(url);
      await driver.executeScript('window.__recorrido = true');
      const total = await driver.executeScript(
        "return document.querySelectorAll('a[href], button, summary, input, select, textarea').length",
      );
      recorridos = 0;
      for (let i = 0; i < total; i += 1) {
        await driver.actions().sendKeys(Key.TAB).perform();
        // Después del último elemento el foco sale de la página, a la barra del navegador.
        const dentro = await driver.executeScript(
          "return document.activeElement !== document.body && document.activeElement.matches(':focus')",
        );
        if (!dentro) break;
        recorridos += 1;
        assert.equal(await driver.executeScript(tapado), null);
        const sinMarca = await driver.executeScript(`
          const a = document.activeElement;
          if (a === document.body) return null;
          return getComputedStyle(a).outlineStyle === 'none' ? a.outerHTML.slice(0, 80) : null;`);
        assert.equal(sinMarca, null);
      }
      if (await driver.executeScript('return window.__recorrido === true')) break;
    }

    assert.ok(recorridos >= 8, `solo recibieron foco ${recorridos} elementos`);

    await driver.executeScript('scrollTo(0, document.documentElement.scrollHeight)');
    const libre = await driver.executeScript(`
      const fin = document.querySelector('footer > .pie-final').getBoundingClientRect().bottom;
      const barra = document.querySelector('#barra-accion').getBoundingClientRect();
      return barra.height > 0 && fin <= barra.top;`);
    assert.equal(libre, true);
  });

  it('RNF-02 el primer Tab ofrece saltar al contenido', async () => {
    const driver = obtenerDriver();
    await fijarTamano(driver, 1280);
    await driver.get(url);
    await driver.actions().sendKeys(Key.TAB).perform();
    const enlace = await driver.switchTo().activeElement();
    assert.equal(await enlace.getText(), 'Saltar al contenido');
    await enlace.sendKeys(Key.ENTER);
    const foco = await driver.executeScript('return document.activeElement.id');
    assert.equal(foco, 'contenido');
    assert.equal((await driver.findElements(By.css('h1'))).length, 1);
  });
}
