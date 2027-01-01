// Mide en Chrome cuánto se mueve el contenido sin que la persona haga nada, con red lenta.

const RED = { offline: false, latency: 300, downloadThroughput: 80_000, uploadThroughput: 40_000 };
// Acumula los saltos desde que nace cada documento.
const OBSERVAR = `
  window.__saltos = [];
  new PerformanceObserver((lista) => {
    for (const salto of lista.getEntries()) {
      if (salto.hadRecentInput) continue;
      window.__saltos.push({
        valor: salto.value,
        de: (salto.sources ?? []).map((s) => s.node?.nodeName + '.' + (s.node?.className ?? '')),
      });
    }
  }).observe({ type: 'layout-shift', buffered: true });`;

/** Desde aquí toda página se mide sin caché y con red lenta. */
export async function frenar(driver) {
  await driver.sendDevToolsCommand('Page.addScriptToEvaluateOnNewDocument', { source: OBSERVAR });
  await driver.sendDevToolsCommand('Network.enable', {});
  await driver.sendDevToolsCommand('Network.setCacheDisabled', { cacheDisabled: true });
  await driver.sendDevToolsCommand('Network.emulateNetworkConditions', RED);
}

/** Espera la carga, recorre la página y devuelve el total y de dónde viene. */
export async function medirSaltos(driver) {
  await driver.executeAsyncScript(`const listo = arguments[arguments.length - 1];
    const recorrer = async () => {
      await document.fonts.ready;
      await new Promise((r) => setTimeout(r, 1500));
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
        scrollTo({ top: y, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 100));
      }
      setTimeout(listo, 500);
    };
    document.readyState === 'complete' ? recorrer() : addEventListener('load', recorrer);`);
  return driver.executeScript(`const s = window.__saltos;
    return { total: s.reduce((suma, x) => suma + x.valor, 0),
      de: s.filter((x) => x.valor > 0.005).map((x) => x.de.join(' ')) };`);
}
