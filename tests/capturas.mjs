// Evidencia visual. Uso: npm run build && node tests/capturas.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano } from './helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from './helpers/servidor.mjs';

const DESTINO = 'reports/ciclo-04';
const PAGINAS = {
  portada: '/',
  area: '/areas/familia',
  equipo: '/equipo',
  perfil: '/equipo/socio-a',
  articulo: '/articulos/articulo-de-ejemplo-2',
  contacto: '/contacto',
  privacidad: '/privacidad',
  404: '/no-existe',
};
mkdirSync(DESTINO, { recursive: true });

const detener = await iniciarVistaPrevia();
const driver = await abrirNavegador(Browser.CHROME);
// Sin barra de desplazamiento, como en un celular.
await driver.sendDevToolsCommand('Emulation.setScrollbarsHidden', { hidden: true });
const guardar = async (nombre) =>
  writeFileSync(`${DESTINO}/${nombre}.png`, await driver.takeScreenshot(), 'base64');

try {
  for (const [pagina, ruta] of Object.entries(PAGINAS)) {
    for (const ancho of [375, 768, 1440]) {
      await fijarTamano(driver, ancho, 900);
      await driver.get(URL_BASE + ruta);
      // La ventana toma el alto del documento para que la captura sea de página completa.
      const alto = await driver.executeScript('return document.documentElement.scrollHeight');
      await fijarTamano(driver, ancho, alto);
      await driver.executeAsyncScript(`
        const listo = arguments[arguments.length - 1];
        for (const imagen of document.images) imagen.loading = 'eager';
        document.fonts.ready
          .then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
          .then(listo);`);
      await esperar(300);
      await guardar(`${pagina}-${ancho}`);
    }
  }

  // Primera pantalla, para comprobar que los botones quedan a la vista.
  for (const [ancho, alto] of [
    [375, 667],
    [1280, 720],
  ]) {
    await fijarTamano(driver, ancho, alto);
    await driver.get(URL_BASE);
    await esperar(300);
    await guardar(`primera-pantalla-${ancho}x${alto}`);
  }
} finally {
  await driver.quit();
  detener();
}
