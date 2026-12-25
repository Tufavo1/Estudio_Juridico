import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Browser, Builder, logging } from 'selenium-webdriver';
import BrowsingContext from 'selenium-webdriver/bidi/browsingContext.js';
import chrome from 'selenium-webdriver/chrome.js';
import firefox from 'selenium-webdriver/firefox.js';

export const NAVEGADORES = [Browser.CHROME, Browser.FIREFOX];
export const ANCHOS = [320, 375, 390, 768, 1024, 1280, 1440, 1920];

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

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
  return constructor.build();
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

/** Incumplimientos graves o críticos según axe-core. */
export async function revisarAccesibilidad(driver) {
  await driver.executeScript(AXE);
  // La aparición de secciones deja el contenido translúcido mientras entra: axe se mide ya visible.
  await driver.executeScript(
    "window.__animaciones = document.documentElement.dataset.animaciones; document.documentElement.dataset.animaciones = 'detenidas';",
  );
  const resultado = await driver.executeAsyncScript(`
    const listo = arguments[arguments.length - 1];
    axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })
      .then((r) => listo(r.violations), (e) => listo(String(e)));
  `);
  await driver.executeScript(`
    if (window.__animaciones === undefined) delete document.documentElement.dataset.animaciones;
    else document.documentElement.dataset.animaciones = window.__animaciones;`);
  if (typeof resultado === 'string') throw new Error(resultado);
  return resultado
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

/** Contenido fuera de un landmark, según la regla `region` de axe-core. */
export async function revisarLandmarks(driver) {
  await driver.executeScript(AXE);
  const resultado = await driver.executeAsyncScript(`
    const listo = arguments[arguments.length - 1];
    axe.run(document, { runOnly: ['region'] })
      .then((r) => listo(r.violations), (e) => listo(String(e)));
  `);
  if (typeof resultado === 'string') throw new Error(resultado);
  return resultado.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

export const medirDesborde = (driver) =>
  driver.executeScript(
    'return { ancho: innerWidth, sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth };',
  );
