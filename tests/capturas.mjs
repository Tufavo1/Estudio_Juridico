// Evidencia visual. Uso: npm run build && node tests/capturas.mjs (la carpeta se cambia con DESTINO)
import { mkdirSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By } from 'selenium-webdriver';
import { capturar } from './helpers/captura.mjs';
import { abrirNavegador, fijarTamano } from './helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from './helpers/servidor.mjs';

// Carpeta de salida y páginas que se fotografían.
const DESTINO = process.env.DESTINO ?? 'reports/capturas';
const PAGINAS = {
  portada: '/',
  area: '/areas/familia',
  perfil: '/equipo/socio-a',
  articulo: '/articulos/articulo-de-ejemplo-1',
  contacto: '/contacto',
};
mkdirSync(DESTINO, { recursive: true });

const detener = await iniciarVistaPrevia();
const driver = await abrirNavegador(Browser.CHROME);
// Sin barra de desplazamiento, como en un celular.
await driver.sendDevToolsCommand('Emulation.setScrollbarsHidden', { hidden: true });

const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
const escribir = (id, texto) => driver.findElement(By.id(id)).sendKeys(texto);
const enviar = () => js("document.querySelector('#formulario-contacto').requestSubmit()");

// Completa el formulario con datos de ejemplo.
async function completar() {
  await escribir('campo-nombre', 'Persona de ejemplo');
  await escribir('campo-correo', 'persona@example.com');
  await escribir('campo-tipo', 'Familia');
  await escribir('campo-mensaje', 'Consulta de ejemplo para revisar cómo se ve el formulario.');
  await js("document.querySelector('#campo-consentimiento').click()");
}

// Cómo llegar a cada estado del formulario.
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

const guardar = (nombre, ancho) =>
  capturar(driver, null, ancho, `${DESTINO}/${nombre}-${ancho}.png`);

// Captura las páginas y luego los estados, en varios anchos.
try {
  for (const ancho of [375, 768, 1440]) {
    for (const [nombre, ruta] of Object.entries(PAGINAS)) {
      await fijarTamano(driver, ancho, 900);
      await driver.get(URL_BASE + ruta);
      await guardar(nombre, ancho);
    }
  }
  for (const ancho of [375, 1440]) {
    for (const [estado, preparar] of Object.entries(ESTADOS)) {
      await fijarTamano(driver, ancho, 900);
      await driver.get(`${URL_BASE}/contacto`);
      await preparar();
      await esperar(400);
      await guardar(`contacto-${estado}`, ancho);
    }
  }
} finally {
  await driver.quit();
  detener();
}
