// Capturas de pantalla de páginas completas.

import { writeFileSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser } from 'selenium-webdriver';
import { fijarTamano } from './navegador.mjs';

/** Guarda una captura de la página completa, sin barra de desplazamiento. */
export async function capturar(driver, url, ancho, archivo) {
  if ((await driver.getCapabilities()).getBrowserName() === Browser.CHROME) {
    await driver.sendDevToolsCommand('Emulation.setScrollbarsHidden', { hidden: true });
  }
  await fijarTamano(driver, ancho, 900);
  if (url) await driver.get(url);
  // La ventana toma el alto del documento.
  const alto = await driver.executeScript('return document.documentElement.scrollHeight');
  await fijarTamano(driver, ancho, alto);
  await driver.executeAsyncScript(`
    const listo = arguments[arguments.length - 1];
    for (const imagen of document.images) imagen.loading = 'eager';
    document.fonts.ready
      .then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
      .then(listo);`);
  await esperar(300);
  writeFileSync(archivo, await driver.takeScreenshot(), 'base64');
}
