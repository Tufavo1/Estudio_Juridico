// Comprueba que la marca se cambie editando solo global.css.

import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { Browser } from 'selenium-webdriver';
import { capturar } from '../helpers/captura.mjs';
import { crearCopia } from '../helpers/copia.mjs';
import { abrirNavegador, fijarTamano, revisarAccesibilidad } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Paleta inventada, solo para demostrar el cambio.
// Paleta de prueba aplicada a una copia del proyecto.
const OTRA = {
  tinta: '#2b1620',
  'marino-950': '#2b1620',
  'marino-900': '#6d2340',
  'marino-200': '#e6c9d3',
  marfil: '#faf6f1',
  arena: '#e8ded3',
  'bronce-700': '#4f6228',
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

// Cambian los colores y se mantiene el contraste.
describe('Cambio de paleta', () => {
  it('PNF-09 cambiando solo global.css cambian los colores y se mantiene el contraste', async () => {
    mkdirSync('reports/pruebas', { recursive: true });
    await fijarTamano(driver, 1280);
    for (const [nombre, pagina] of [
      ['portada', '/'],
      ['contacto', '/contacto'],
    ]) {
      await driver.get(URL_BASE + pagina);
      const colores = await driver.executeScript(`
        return [getComputedStyle(document.body).color,
          getComputedStyle(document.querySelector('footer')).backgroundColor,
          getComputedStyle(document.querySelector('header .menu-accion a')).backgroundColor];`);
      assert.deepEqual(colores, ['rgb(43, 22, 32)', 'rgb(43, 22, 32)', 'rgb(109, 35, 64)'], pagina);
      assert.deepEqual(await revisarAccesibilidad(driver), [], pagina);
      await capturar(driver, null, 1280, `reports/pruebas/paleta-alternativa-${nombre}.png`);
    }
  });
});
