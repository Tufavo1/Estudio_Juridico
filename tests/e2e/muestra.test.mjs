// Pruebas del catálogo de componentes, que solo existe en desarrollo.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key, until } from 'selenium-webdriver';
import { probarPagina } from '../helpers/comunes.mjs';
import { crearCopia } from '../helpers/copia.mjs';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarDesarrollo, URL_DESARROLLO } from '../helpers/servidor.mjs';

const MUESTRA = `${URL_DESARROLLO}/muestra`;

// Corre sobre una copia: cada vista previa que arranca en el repositorio reescribe
// `src/generado`, y el servidor de desarrollo de esa misma carpeta recarga la página.
let copia;
let detener;
before(async () => {
  copia = crearCopia();
  detener = await iniciarDesarrollo({ raiz: copia.raiz });
});
after(() => {
  detener?.();
  copia?.eliminar();
});

// Las mismas comprobaciones en cada navegador.
for (const navegador of NAVEGADORES) {
  describe(`Muestra de componentes en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    probarPagina(() => driver, MUESTRA);

    it('explica para qué sirve y describe cada sección desde un índice', async () => {
      await driver.get(MUESTRA);
      assert.equal(
        await driver.findElement(By.css('h1')).getText(),
        'Catálogo de piezas del sitio',
      );
      const texto = await driver.findElement(By.css('main')).getText();
      assert.match(texto, /No es una página para visitantes y no existe en el sitio publicado/);
      const [destinos, secciones] = await driver.executeScript(`
        const enlaces = [...document.querySelectorAll('nav[aria-label="Secciones del catálogo"] a')];
        const secciones = [...document.querySelectorAll('main section')];
        return [
          enlaces.map((a) => a.hash.slice(1)),
          secciones.map((s) => [s.getAttribute('aria-labelledby'), s.querySelector('h2 + p')?.textContent.trim() ?? '']),
        ];`);
      assert.ok(secciones.length >= 8);
      assert.deepEqual(
        destinos,
        secciones.map(([id]) => id),
      );
      for (const [id, frase] of secciones) assert.ok(frase.length > 20, `${id}: sin explicación`);
    });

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
      assert.doesNotMatch(
        fuente,
        /Bruno Ejemplo Lagos|socio-c|Recursos ante tribunales superiores|Cómo es un juicio oral/,
      );
      assert.match(fuente, /Tomás Ejemplo Rivas/);
    });
  });
}
