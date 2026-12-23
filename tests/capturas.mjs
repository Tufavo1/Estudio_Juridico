// Evidencia visual. Uso: npm run build && node tests/capturas.mjs (la carpeta se cambia con DESTINO)
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano } from './helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from './helpers/servidor.mjs';

const DESTINO = process.env.DESTINO ?? 'reports/ciclo-06';
mkdirSync(DESTINO, { recursive: true });

const detener = await iniciarVistaPrevia();
const driver = await abrirNavegador(Browser.CHROME);
// Sin barra de desplazamiento, como en un celular.
await driver.sendDevToolsCommand('Emulation.setScrollbarsHidden', { hidden: true });

const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
const escribir = (id, texto) => driver.findElement(By.id(id)).sendKeys(texto);
const enviar = () => js("document.querySelector('#formulario-contacto').requestSubmit()");

async function completar() {
  await escribir('campo-nombre', 'Persona de ejemplo');
  await escribir('campo-correo', 'persona@example.com');
  await escribir('campo-tipo', 'Familia');
  await escribir('campo-mensaje', 'Consulta de ejemplo para revisar cómo se ve el formulario.');
  await js("document.querySelector('#campo-consentimiento').click()");
}

const ESTADOS = {
  inicial: async () => {},
  errores: enviar,
  enviando: async () => {
    await completar();
    await js('window.fetch = () => new Promise(() => {})');
    await enviar();
  },
  exito: async () => {
    await completar();
    await enviar();
  },
  fallo: async () => {
    await completar();
    await js(`window.fetch = async () => new Response(JSON.stringify({ ok: false, errores: {
      general: 'No pudimos enviar tu consulta. Escríbenos por WhatsApp.' } }), { status: 502 });`);
    await enviar();
  },
};

async function guardar(nombre, ancho) {
  // La ventana toma el alto del documento para que la captura sea de página completa.
  const alto = await js('return document.documentElement.scrollHeight');
  await fijarTamano(driver, ancho, alto);
  await driver.executeAsyncScript(`
    const listo = arguments[arguments.length - 1];
    for (const imagen of document.images) imagen.loading = 'eager';
    document.fonts.ready
      .then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
      .then(listo);`);
  await esperar(300);
  writeFileSync(`${DESTINO}/${nombre}-${ancho}.png`, await driver.takeScreenshot(), 'base64');
}

try {
  for (const ancho of [375, 1440]) {
    for (const [estado, preparar] of Object.entries(ESTADOS)) {
      await fijarTamano(driver, ancho, 900);
      await driver.get(`${URL_BASE}/contacto`);
      await preparar();
      await esperar(400);
      await guardar(`contacto-${estado}`, ancho);
    }
  }
  await fijarTamano(driver, 1440, 900);
  await driver.get(URL_BASE);
  await guardar('portada', 1440);
} finally {
  await driver.quit();
  detener();
}
