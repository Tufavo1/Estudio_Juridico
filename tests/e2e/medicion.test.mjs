// En el navegador: sin permiso no se envía nada ni se guarda la marca. Al permitir se cuenta la
// visita y el clic en WhatsApp.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, until } from 'selenium-webdriver';
import { abrirNavegador, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

// Anota lo que el sitio intenta enviar, sin salir del navegador.
const ESPIAR = `window.enviados = [];
  navigator.sendBeacon = (destino, cuerpo) => {
    cuerpo.text().then((texto) => window.enviados.push([destino, JSON.parse(texto)]));
    return true;
  };
  addEventListener('click', (e) => e.target.closest('a[href^="https://wa.me/"]') && e.preventDefault(), true);`;

for (const navegador of NAVEGADORES) {
  describe(`Medición en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { conAviso: true });
    });
    after(() => driver?.quit());

    const js = (codigo) => driver.executeScript(codigo);
    const enviados = () => js('return window.enviados');
    const marca = () => js("return localStorage.getItem('visita-dia')");
    const pulsarWhatsapp = () => js(`document.querySelector('a[href^="https://wa.me/"]').click()`);
    const elegir = async (eleccion) => {
      const boton = await driver.findElement(By.css(`[data-eleccion="${eleccion}"]`));
      await driver.wait(until.elementIsVisible(boton), 5000);
      await boton.click();
    };
    const abrirAviso = () => js("document.querySelector('#cookies-preferencias').click()");

    it('sin permiso nada; con permiso, la visita y el clic; al retirarlo se borra', async () => {
      await driver.get(`${URL_BASE}/areas`);
      await js(ESPIAR);
      await pulsarWhatsapp();
      await elegir('rechazadas');
      await pulsarWhatsapp();
      assert.deepEqual(await enviados(), []);
      assert.equal(await marca(), null);

      await abrirAviso();
      await elegir('analisis');
      await pulsarWhatsapp();
      await driver.wait(async () => (await enviados()).length === 2, 5000);
      const [[destino, visita], [, clic]] = await enviados();
      assert.equal(destino, '/api/visita');
      assert.equal(visita.tipo, 'visita');
      assert.equal(visita.ruta, '/areas');
      assert.equal(visita.nuevo, true);
      assert.deepEqual(clic, { tipo: 'whatsapp', ruta: '/areas' });
      assert.match(await marca(), /^\d{4}-\d\d-\d\d$/);

      await abrirAviso();
      await elegir('rechazadas');
      assert.equal(await marca(), null);
      await pulsarWhatsapp();
      assert.equal((await enviados()).length, 2);
    });

    it('con el permiso ya dado, cada página se envía sin errores', async () => {
      await driver.get(`${URL_BASE}/areas`);
      await abrirAviso();
      await elegir('analisis');
      await driver.get(`${URL_BASE}/contacto`);
      await driver.wait(async () => (await marca()) !== null, 5000);
      assert.equal(await js('return typeof window.enviados'), 'undefined');
    });
  });
}
