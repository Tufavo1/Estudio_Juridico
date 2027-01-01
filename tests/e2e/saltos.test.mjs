// El contenido no salta mientras la página llega por una red lenta.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano } from '../helpers/navegador.mjs';
import { frenar, medirSaltos } from '../helpers/saltos.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const RUTAS = [
  '/',
  '/areas',
  '/areas/familia',
  '/equipo',
  '/articulos',
  '/articulos/articulo-de-ejemplo-1',
  '/contacto',
];

describe('saltos de contenido en el sitio', () => {
  let detener;
  let driver;
  before(async () => {
    detener = await iniciarVistaPrevia();
    // Como una primera visita, con el aviso de cookies.
    driver = await abrirNavegador(Browser.CHROME, { conAviso: true });
    await frenar(driver);
  });
  after(async () => {
    await driver?.quit();
    detener?.();
  });

  for (const [ancho, alto] of [
    [390, 844],
    [1440, 900],
  ]) {
    it(`a ${ancho} ninguna página pasa de 0,02`, async () => {
      await fijarTamano(driver, ancho, alto);
      for (const ruta of RUTAS) {
        await driver.get('about:blank');
        await driver.get(URL_BASE + ruta);
        const { total, de } = await medirSaltos(driver);
        assert.ok(total <= 0.02, `${ruta}: ${total.toFixed(4)} ${de.join(' | ')}`);
      }
    });
  }
});
