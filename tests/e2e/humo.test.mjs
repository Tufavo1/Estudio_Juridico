import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, Builder, By } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';
import firefox from 'selenium-webdriver/firefox.js';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;

before(async () => {
  detener = await iniciarVistaPrevia();
});

after(() => detener?.());

for (const navegador of [Browser.CHROME, Browser.FIREFOX]) {
  describe(`Portada en ${navegador}`, () => {
    let driver;

    before(async () => {
      driver = await new Builder()
        .forBrowser(navegador)
        .setChromeOptions(new chrome.Options().addArguments('--headless=new'))
        .setFirefoxOptions(new firefox.Options().addArguments('-headless'))
        .build();
    });

    after(() => driver?.quit());

    it('abre en español de Chile y tiene un solo h1', async () => {
      await driver.get(URL_BASE);
      const idioma = await driver.findElement(By.css('html')).getAttribute('lang');
      const titulos = await driver.findElements(By.css('h1'));

      assert.equal(idioma, 'es-CL');
      assert.equal(titulos.length, 1);
      assert.equal(await titulos[0].getText(), 'Estudio');
    });
  });
}
