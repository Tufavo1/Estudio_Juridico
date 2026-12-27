// Manejo de los navegadores de prueba con Selenium.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { capturarAlFallar } from './capturas-fallos.mjs';
import { Browser, Builder, logging } from 'selenium-webdriver';
import BrowsingContext from 'selenium-webdriver/bidi/browsingContext.js';
import chrome from 'selenium-webdriver/chrome.js';
import ScriptManager from 'selenium-webdriver/bidi/scriptManager.js';
import firefox from 'selenium-webdriver/firefox.js';

// Navegadores y anchos de pantalla que se prueban.
export const NAVEGADORES = [Browser.CHROME, Browser.FIREFOX];
export const ANCHOS = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920];

// axe-core es la biblioteca que revisa la accesibilidad dentro de la página.
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

export const CLAVE_ELECCION = 'consentimiento-cookies';

// Deja guardado «Rechazar» antes de que corra la página, solo si no hay nada: así el aviso de
// cookies no se cruza en las pruebas de otras cosas. Las del aviso lo abren sin esto.
const ELECCION = `() => {
  if (location.hostname !== '127.0.0.1') return;
  try {
    if (localStorage.getItem('consentimiento-cookies') !== null) return;
    localStorage.setItem('consentimiento-cookies', JSON.stringify({
      version: 2, categorias: { analisis: false, externo: false }, fecha: new Date().toISOString(),
    }));
  } catch {
    // Sin almacenamiento el aviso se muestra, como a cualquier visita.
  }
}`;

async function dejarEleccion(driver, navegador) {
  if (navegador === Browser.CHROME) {
    await driver.sendDevToolsCommand('Page.addScriptToEvaluateOnNewDocument', {
      source: `(${ELECCION})()`,
    });
    return;
  }
  const guiones = await ScriptManager(await driver.getWindowHandle(), driver);
  await guiones.addPreloadScript(ELECCION);
}

/**
 * Abre Chrome o Firefox sin ventana, con o sin JavaScript. Salvo `conAviso`, la visita llega con
 * las cookies opcionales rechazadas.
 */
export async function abrirNavegador(navegador, { sinJavaScript = false, conAviso = false } = {}) {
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
  const driver = await constructor.build();
  if (!conAviso && !sinJavaScript) await dejarEleccion(driver, navegador);
  return capturarAlFallar(driver, navegador);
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
