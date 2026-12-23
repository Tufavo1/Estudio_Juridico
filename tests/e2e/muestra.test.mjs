import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key, until } from 'selenium-webdriver';
import { probarPagina } from '../helpers/comunes.mjs';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarDesarrollo, URL_DESARROLLO } from '../helpers/servidor.mjs';

const MUESTRA = `${URL_DESARROLLO}/muestra`;

let detener;
before(async () => {
  detener = await iniciarDesarrollo();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Muestra de componentes en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    probarPagina(() => driver, MUESTRA);

    for (const [requisito, nombre, texto, origen] of [
      ['RF-12', 'el video', 'Ver video', 'https://www.youtube-nocookie.com/embed/'],
      ['RF-22', 'el mapa', 'Ver mapa', 'https://www.google.com/maps'],
    ]) {
      it(`${requisito} ${nombre} no crea su iframe hasta el clic`, async () => {
        await fijarTamano(driver, 1280);
        await driver.get(MUESTRA);
        assert.equal((await driver.findElements(By.css('iframe'))).length, 0);
        const enlace = await driver.findElement(By.linkText(texto));
        await enlace.sendKeys(Key.ENTER);
        const marco = await driver.wait(until.elementLocated(By.css('iframe')), 5000);
        assert.ok((await marco.getAttribute('src')).startsWith(origen));
        assert.ok(await marco.getAttribute('title'));
        assert.equal((await driver.findElements(By.css('iframe'))).length, 1);
      });
    }

    it('RF-10 cada pregunta se abre y se cierra con teclado y con mouse', async () => {
      await driver.get(MUESTRA);
      const pregunta = await driver.findElement(By.css('details'));
      const resumen = await pregunta.findElement(By.css('summary'));
      await resumen.sendKeys(Key.ENTER);
      assert.equal(await pregunta.getAttribute('open'), 'true');
      await resumen.click();
      assert.equal(await pregunta.getAttribute('open'), null);
    });

    it('RF-17 el error queda asociado a su campo', async () => {
      await driver.get(MUESTRA);
      const campo = await driver.findElement(By.id('campo-correo'));
      assert.equal(await campo.getAttribute('aria-invalid'), 'true');
      const id = await campo.getAttribute('aria-describedby');
      assert.equal(await driver.findElement(By.id(id)).getText(), 'Escribe un correo válido.');
    });

    it('RNF-02 la notificación se anuncia y se puede cerrar', async () => {
      await driver.get(MUESTRA);
      const caja = await driver.findElement(By.id('notificacion'));
      assert.equal(await caja.isDisplayed(), false);
      await driver.findElement(By.id('probar-notificacion')).sendKeys(Key.ENTER);
      assert.match(await driver.findElement(By.css('[role="status"]')).getText(), /de ejemplo/);
      await caja.findElement(By.css('button')).sendKeys(Key.ENTER);
      assert.equal(await caja.isDisplayed(), false);
    });

    it('RF-07 no muestra contenido oculto ni en borrador', async () => {
      await driver.get(MUESTRA);
      const fuente = await driver.getPageSource();
      assert.doesNotMatch(fuente, /Socio C|socio-c|no publicada|en borrador/);
      assert.match(fuente, /Socio A/);
    });
  });
}
