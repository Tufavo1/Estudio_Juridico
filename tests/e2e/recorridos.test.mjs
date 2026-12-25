import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, until } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Recorridos completos de una persona, con y sin JavaScript, en Chrome y Firefox.
let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

const ruta = (driver) => driver.executeScript('return location.pathname + location.hash');
const titulo = async (driver) => (await driver.findElement(By.css('h1')).getText()).trim();

for (const navegador of NAVEGADORES) {
  for (const sinJavaScript of [false, true]) {
    describe(`Recorridos en ${navegador} ${sinJavaScript ? 'sin' : 'con'} JavaScript`, () => {
      let driver;
      before(async () => {
        driver = await abrirNavegador(navegador, { sinJavaScript });
      });
      after(() => driver?.quit());
      const el = (selector) => driver.findElement(By.css(selector));
      const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
      const pulsar = async (elemento) => {
        await js('arguments[0].scrollIntoView({ block: "center" })', elemento);
        await elemento.click();
      };

      it('desde la portada se encuentra un área y se llega al formulario de contacto', async () => {
        await fijarTamano(driver, 1280);
        await driver.get(URL_BASE);
        await pulsar(await el('main a[href="/areas/familia"]'));
        assert.equal(await ruta(driver), '/areas/familia');
        assert.match(await titulo(driver), /familia/i);
        await pulsar(await el('main a[href="/contacto#formulario"]'));
        assert.equal(await ruta(driver), '/contacto#formulario');
        assert.match(await titulo(driver), /contacto/i);
        assert.equal(await el('#formulario').isDisplayed(), true);
        // Sin JavaScript no hay formulario que enviar, pero queda la salida por WhatsApp.
        if (sinJavaScript) {
          assert.equal(await el('#sin-formulario a[href^="https://wa.me/"]').isDisplayed(), true);
        } else {
          assert.equal(await el('#formulario-contacto').isDisplayed(), true);
        }
      });

      it('se encuentra a una profesional desde el menú y se abre su ficha', async () => {
        await fijarTamano(driver, 1280);
        await driver.get(URL_BASE);
        await pulsar(await el('header a[href="/equipo"]'));
        assert.equal(await ruta(driver), '/equipo');
        await pulsar(await el('main a[href="/equipo/socia-b"]'));
        assert.equal(await ruta(driver), '/equipo/socia-b');
        assert.ok((await titulo(driver)).length > 0);
        await pulsar(await el('main a[href="/contacto#formulario"]'));
        assert.equal(await ruta(driver), '/contacto#formulario');
      });

      it('en el teléfono el menú lleva a las páginas principales', async () => {
        await fijarTamano(driver, 390, 800);
        await driver.get(URL_BASE);
        if (!sinJavaScript) {
          await pulsar(await el('.menu-boton'));
          // El panel entra con una animación breve.
          await driver.wait(until.elementIsVisible(await el('#menu-principal')), 3000);
          await driver.sleep(300);
        }
        await pulsar(await el('header a[href="/articulos"]'));
        assert.equal(await ruta(driver), '/articulos');
        assert.match(await titulo(driver), /art[ií]culos/i);
      });

      if (!sinJavaScript) {
        it('un envío válido muestra la confirmación y limpia el formulario', async () => {
          await fijarTamano(driver, 1280);
          await driver.get(`${URL_BASE}/contacto`);
          await el('#campo-nombre').sendKeys('Persona de prueba');
          await el('#campo-correo').sendKeys('persona@example.com');
          await pulsar(await el('#campo-tipo option[value="familia"]'));
          await el('#campo-mensaje').sendKeys('Consulta de prueba escrita en un recorrido.');
          await pulsar(await el('#campo-consentimiento'));
          await pulsar(await el('#formulario-contacto button[type="submit"]'));
          const caja = await el('#resultado-formulario');
          await driver.wait(until.elementTextMatches(caja, /simulación/), 8000);
          assert.equal(await el('#campo-nombre').getAttribute('value'), '');
        });

        it('un error se explica, se corrige y el envío posterior funciona', async () => {
          await fijarTamano(driver, 1280);
          await driver.get(`${URL_BASE}/contacto`);
          await pulsar(await el('#formulario-contacto button[type="submit"]'));
          const caja = await el('#resultado-formulario');
          await driver.wait(until.elementTextMatches(caja, /Revisa/), 8000);
          assert.equal(await js('return document.activeElement.id'), 'campo-nombre');
          await el('#campo-nombre').sendKeys('Persona de prueba');
          await el('#campo-correo').sendKeys('persona@example.com');
          await pulsar(await el('#campo-tipo option[value="familia"]'));
          await el('#campo-mensaje').sendKeys('Consulta de prueba tras corregir el error.');
          await pulsar(await el('#campo-consentimiento'));
          await pulsar(await el('#formulario-contacto button[type="submit"]'));
          await driver.wait(until.elementTextMatches(caja, /simulación/), 8000);
        });

        it('las preferencias de accesibilidad se eligen y siguen al navegar', async () => {
          await fijarTamano(driver, 1280);
          await driver.get(URL_BASE);
          await js('localStorage.clear()');
          await driver.navigate().refresh();
          await pulsar(await el('#accesibilidad-abrir'));
          await js('document.querySelector("input[name=texto][value=\\"150\\"]").click()');
          await js('document.querySelector("input[name=contraste]").click()');
          await driver.actions().sendKeys('').perform();
          await pulsar(await el('header a[href="/areas"]'));
          assert.equal(await ruta(driver), '/areas');
          assert.equal(await js('return document.documentElement.dataset.texto'), '150');
          assert.equal(await js('return document.documentElement.dataset.contraste'), 'alto');
          assert.equal(await el('h1').isDisplayed(), true);
          await js('localStorage.clear()');
        });
      } else {
        it('sin JavaScript el panel de accesibilidad no estorba y la navegación sigue', async () => {
          await fijarTamano(driver, 1280);
          await driver.get(URL_BASE);
          assert.equal(await el('#accesibilidad-abrir').isDisplayed(), false);
          await pulsar(await el('header a[href="/areas"]'));
          assert.equal(await ruta(driver), '/areas');
        });
      }
    });
  }
}
