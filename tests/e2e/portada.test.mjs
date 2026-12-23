import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, By, Key, logging } from 'selenium-webdriver';
import { politicaCsp } from '../../src/lib/seguridad.ts';
import { probarPagina } from '../helpers/comunes.mjs';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

const boton = By.css('.menu-boton');
const enlaceAreas = By.css('#menu-principal a[href="/areas"]');

for (const navegador of NAVEGADORES) {
  describe(`Portada compilada en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    it('RF-01 abre en español de Chile, con un h1 y los dos botones a la vista', async () => {
      for (const ancho of [375, 1280]) {
        await fijarTamano(driver, ancho);
        await driver.get(URL_BASE);
        assert.equal(await driver.findElement(By.css('html')).getAttribute('lang'), 'es-CL');
        assert.equal((await driver.findElements(By.css('h1'))).length, 1);
        const botones = await driver.executeScript(`
          return [...document.querySelectorAll('main a')].map((a) =>
            [a.textContent.trim(), a.getBoundingClientRect().bottom <= innerHeight]);`);
        assert.deepEqual(botones, [
          ['Escríbenos por WhatsApp', true],
          ['Contáctanos', true],
        ]);
      }
    });

    probarPagina(() => driver, URL_BASE);

    it('RF-13 el menú móvil abre, cierra con Esc y devuelve el foco', async () => {
      await fijarTamano(driver, 375);
      await driver.get(URL_BASE);
      const menu = await driver.findElement(boton);
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.equal(await driver.findElement(enlaceAreas).isDisplayed(), false);

      await menu.sendKeys(Key.ENTER);
      assert.equal(await menu.getAttribute('aria-expanded'), 'true');
      assert.equal(await driver.findElement(enlaceAreas).isDisplayed(), true);
      // Con el menú abierto el contenido baja y el botón flotante lo taparía.
      const flotante = await driver.findElement(By.id('whatsapp-flotante'));
      assert.equal(await flotante.isDisplayed(), false);

      await driver.actions().sendKeys(Key.TAB, Key.ESCAPE).perform();
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.equal(
        await driver.executeScript('return document.activeElement.className'),
        await menu.getAttribute('class'),
      );
    });

    it('RF-13 en pantalla ancha no hay botón y los enlaces se ven', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      assert.equal(await driver.findElement(boton).isDisplayed(), false);
      assert.equal(await driver.findElement(enlaceAreas).isDisplayed(), true);
    });
  });

  describe(`Portada sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true });
    });
    after(() => driver?.quit());

    it('RF-13 los enlaces del menú quedan a la vista', async () => {
      await fijarTamano(driver, 375);
      await driver.get(URL_BASE);
      assert.equal(await driver.findElement(boton).isDisplayed(), false);
      assert.equal(await driver.findElement(enlaceAreas).isDisplayed(), true);
    });
  });
}

describe('Política de contenido en la compilación', () => {
  let driver;
  before(async () => {
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(() => driver?.quit());

  it('PU-21 la página lleva la política y el navegador no bloquea nada', async () => {
    await driver.get(URL_BASE);
    const politica = await driver
      .findElement(By.css('meta[http-equiv="content-security-policy"]'))
      .getAttribute('content');
    for (const directiva of politicaCsp().directives) assert.ok(politica.includes(directiva));
    assert.doesNotMatch(politica, /unsafe-inline/);

    const mensajes = await driver.manage().logs().get(logging.Type.BROWSER);
    assert.deepEqual(
      mensajes.filter((m) => /Content Security Policy/i.test(m.message)),
      [],
    );
  });
});
