// Evidencia visual. Uso: npm run build && node tests/capturas.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano } from './helpers/navegador.mjs';
import {
  iniciarDesarrollo,
  iniciarVistaPrevia,
  URL_BASE,
  URL_DESARROLLO,
} from './helpers/servidor.mjs';

const DESTINO = 'reports/ciclo-03';
mkdirSync(DESTINO, { recursive: true });

const detener = [await iniciarVistaPrevia(), await iniciarDesarrollo()];
const driver = await abrirNavegador(Browser.CHROME);
// Sin barra de desplazamiento, como en un celular.
await driver.sendDevToolsCommand('Emulation.setScrollbarsHidden', { hidden: true });
const guardar = async (nombre) =>
  writeFileSync(`${DESTINO}/${nombre}.png`, await driver.takeScreenshot(), 'base64');

try {
  for (const [pagina, url] of [
    ['portada', URL_BASE],
    ['muestra', `${URL_DESARROLLO}/muestra`],
  ]) {
    for (const ancho of [320, 768, 1440]) {
      await fijarTamano(driver, ancho, 900);
      await driver.get(url);
      // La ventana toma el alto del documento para que la captura sea de página completa.
      const alto = await driver.executeScript('return document.documentElement.scrollHeight');
      await fijarTamano(driver, ancho, alto);
      await driver.executeAsyncScript(`
        const listo = arguments[arguments.length - 1];
        document.fonts.ready
          .then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
          .then(listo);`);
      await esperar(500);
      await guardar(`${pagina}-${ancho}`);
    }
  }

  for (const ancho of [320, 390]) {
    await fijarTamano(driver, ancho, 740);
    await driver.get(URL_BASE);
    await driver.findElement(By.css('.menu-boton')).click();
    await esperar(500);
    await guardar(`menu-abierto-${ancho}`);
  }

  await fijarTamano(driver, 390, 740);
  await driver.get(`${URL_DESARROLLO}/muestra`);
  await driver.findElement(By.id('probar-notificacion')).click();
  await esperar(500);
  await guardar('notificacion-390');
} finally {
  await driver.quit();
  detener.forEach((parar) => parar());
}
