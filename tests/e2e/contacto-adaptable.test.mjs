// Comprueba el acceso directo al chat y la distribución de los campos según el espacio útil.
import assert from 'node:assert/strict';
import { after, before, it } from 'node:test';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());
for (const navegador of NAVEGADORES) {
  it('contacto adaptable en ' + navegador, async () => {
    const driver = await abrirNavegador(navegador);
    try {
      for (const ancho of [390, 1440]) {
        await fijarTamano(driver, ancho);
        // En el teléfono la portada ofrece enlaces en vez del formulario: se mide en una ficha.
        for (const ruta of [ancho > 1000 ? '/' : '/areas/familia', '/contacto']) {
          await driver.get(URL_BASE + ruta);
          const medidas = await driver.executeScript(`
const caja=selector=>document.querySelector(selector)?.getBoundingClientRect();
const qr=document.querySelector('[aria-label^="Código QR"]');
return {
  radios:Math.abs(caja('#medio-correo').y-caja('#medio-telefono').y),
  campos:Math.abs(caja('#campo-tipo').y-caja('#campo-nombre').y),
  alto:caja('#formulario-contacto').height,
  qr:qr?.offsetHeight,
  enlace:qr?.parentElement.querySelector('a[href^="https://wa.me/"]')?.offsetHeight
};`);
          console.log(ancho, ruta, medidas);
          assert.ok(medidas.radios < 2);
          if (ancho > 1000) assert.ok(medidas.campos < 2);
          if (ruta === '/contacto') {
            assert.ok(medidas.enlace > 0);
            assert.equal(medidas.qr > 0, ancho > 1000);
          }
        }
      }
    } finally {
      await driver.quit();
    }
  });
}
