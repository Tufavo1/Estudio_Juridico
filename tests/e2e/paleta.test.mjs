import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { Browser } from 'selenium-webdriver';
import { capturar } from '../helpers/captura.mjs';
import { crearCopia } from '../helpers/copia.mjs';
import { abrirNavegador, fijarTamano, revisarAccesibilidad } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Paleta inventada, solo para demostrar el cambio.
const OTRA = {
  'marino-900': '#2b1620',
  'marino-700': '#6d2340',
  'marino-200': '#e6c9d3',
  'gris-50': '#faf6f1',
  'gris-200': '#e8ded3',
  'oro-700': '#4f6228',
};

let copia;
let detener;
let driver;
before(async () => {
  copia = crearCopia();
  const ruta = copia.ruta('src/styles/global.css');
  let css = readFileSync(ruta, 'utf8');
  for (const [nombre, color] of Object.entries(OTRA)) {
    css = css.replace(new RegExp(`(--paleta-${nombre}:)[^;]+;`), `$1 ${color};`);
  }
  writeFileSync(ruta, css);
  copia.compilar();
  detener = await iniciarVistaPrevia({ raiz: copia.raiz });
  driver = await abrirNavegador(Browser.CHROME);
});
after(async () => {
  await driver?.quit();
  detener?.();
  copia?.eliminar();
});

describe('Cambio de paleta', () => {
  it('PNF-09 cambiando solo global.css cambian los colores y se mantiene el contraste', async () => {
    mkdirSync('reports/ciclo-06', { recursive: true });
    await fijarTamano(driver, 1280);
    for (const [nombre, pagina] of [
      ['portada', '/'],
      ['contacto', '/contacto'],
    ]) {
      await driver.get(URL_BASE + pagina);
      const colores = await driver.executeScript(`
        return [getComputedStyle(document.body).color,
          getComputedStyle(document.querySelector('footer')).backgroundColor];`);
      assert.deepEqual(colores, ['rgb(43, 22, 32)', 'rgb(43, 22, 32)'], pagina);
      assert.deepEqual(await revisarAccesibilidad(driver), [], pagina);
      await capturar(driver, null, 1280, `reports/ciclo-06/paleta-alternativa-${nombre}.png`);
    }
  });
});
