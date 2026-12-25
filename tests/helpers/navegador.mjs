// Manejo de los navegadores de prueba con Selenium.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { capturarAlFallar } from './capturas-fallos.mjs';
import { Browser, Builder, logging } from 'selenium-webdriver';
import BrowsingContext from 'selenium-webdriver/bidi/browsingContext.js';
import chrome from 'selenium-webdriver/chrome.js';
import firefox from 'selenium-webdriver/firefox.js';

// Navegadores y anchos de pantalla que se prueban.
export const NAVEGADORES = [Browser.CHROME, Browser.FIREFOX];
export const ANCHOS = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920];

// axe-core es la biblioteca que revisa la accesibilidad dentro de la página.
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** Abre Chrome o Firefox sin ventana, con o sin JavaScript. */
export async function abrirNavegador(navegador, { sinJavaScript = false } = {}) {
  const registros = new logging.Preferences();
  registros.setLevel(logging.Type.BROWSER, logging.Level.ALL);
  const opcionesChrome = new chrome.Options().addArguments('--headless=new');
  const opcionesFirefox = new firefox.Options().addArguments('-headless');
  opcionesFirefox.enableBidi();
  if (sinJavaScript) {
    opcionesChrome.setUserPreferences({ 'profile.managed_default_content_settings.javascript': 2 });
    opcionesFirefox.setPreference('javascript.enabled', false);
  }
  const constructor = new Builder()
    .forBrowser(navegador)
    .setChromeOptions(opcionesChrome)
    .setFirefoxOptions(opcionesFirefox);
  if (navegador === Browser.CHROME) constructor.setLoggingPrefs(registros);
  return capturarAlFallar(await constructor.build(), navegador);
}

/** Fija el tamaño visible. La ventana no se puede achicar tanto, así que se emula. */
export async function fijarTamano(driver, ancho, alto = 800) {
  if ((await driver.getCapabilities()).getBrowserName() === Browser.CHROME) {
    await driver.sendDevToolsCommand('Emulation.setDeviceMetricsOverride', {
      width: ancho,
      height: alto,
      deviceScaleFactor: 1,
      mobile: false,
    });
    return;
  }
  const contexto = await BrowsingContext(driver, {
    browsingContextId: await driver.getWindowHandle(),
  });
  await contexto.setViewport(ancho, alto);
}

// axe se inyecta y corre en una sola ejecución. En desarrollo Vite puede recargar la página, y con
// pasos separados la recarga borraba axe antes de usarlo.
const correrAxe = async (driver, opciones) => {
  const resultado = await driver.executeAsyncScript(
    `const listo = arguments[arguments.length - 1];
     ${AXE}
     // La aparición de secciones deja el contenido translúcido mientras entra: axe se mide ya visible.
     const raiz = document.documentElement;
     const antes = raiz.dataset.animaciones;
     raiz.dataset.animaciones = 'detenidas';
     const restaurar = () => {
       if (antes === undefined) delete raiz.dataset.animaciones;
       else raiz.dataset.animaciones = antes;
     };
     window.axe.run(document, arguments[0]).then(
       (r) => { restaurar(); listo(r.violations); },
       (e) => { restaurar(); listo(String(e)); },
     );`,
    opciones,
  );
  if (typeof resultado === 'string') throw new Error(resultado);
  return resultado;
};
const describir = (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`;

/** Incumplimientos graves o críticos según axe-core. */
export async function revisarAccesibilidad(driver) {
  const reglas = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  const violaciones = await correrAxe(driver, { runOnly: reglas });
  return violaciones
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(describir);
}

/** Contenido fuera de un landmark, según la regla `region` de axe-core. */
export async function revisarLandmarks(driver) {
  return (await correrAxe(driver, { runOnly: ['region'] })).map(describir);
}

export const medirDesborde = (driver) =>
  driver.executeScript(
    'return { ancho: innerWidth, sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth };',
  );
