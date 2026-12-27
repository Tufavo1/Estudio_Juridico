// Regresión visual en Chrome. Uso: npm run build && npm run test:visual
// Con --actualizar escribe las referencias. Sin esa opción nunca las toca. Con
// --referencias=carpeta usa otra carpeta. Queda fuera de `verificar` porque las fuentes se
// dibujan distinto en cada equipo.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { Browser, By } from 'selenium-webdriver';
import { compararImagenes } from './helpers/comparar-imagenes.ts';
import { abrirNavegador, fijarTamano } from './helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from './helpers/servidor.mjs';

// Opciones de línea de comandos, tamaños y vistas que se comparan.
const { values: opciones } = parseArgs({
  options: {
    actualizar: { type: 'boolean', default: false },
    referencias: { type: 'string', default: 'tests/visual/referencias' },
  },
});
const SALIDA = 'reports/visual';
const TAMANOS = [
  [375, 700],
  [1440, 900],
];
const VISTAS = [
  ['portada', '/'],
  ['contacto', '/contacto'],
  ['area', '/areas/familia'],
  ['accesibilidad', '/', 'accesibilidad-abrir'],
];

// Se captura con todo cargado y sin movimiento, para que dos corridas den la misma imagen.
const ASENTAR = `
  const listo = arguments[arguments.length - 1];
  document.documentElement.dataset.animaciones = 'detenidas';
  const imagenes = [...document.images].filter((i) => i.loading !== 'lazy');
  Promise.all([document.fonts.ready, ...imagenes.map((i) => i.decode().catch(() => null))])
    .then(() => requestAnimationFrame(() => requestAnimationFrame(listo)));`;

rmSync(SALIDA, { recursive: true, force: true });
mkdirSync(opciones.actualizar ? opciones.referencias : SALIDA, { recursive: true });

// Captura cada vista y la compara con su referencia, o la guarda al actualizar.
const detener = await iniciarVistaPrevia({ salida: [] });
let driver;
const fallas = [];
try {
  driver = await abrirNavegador(Browser.CHROME);
  for (const [ancho, alto] of TAMANOS) {
    for (const [nombre, ruta, boton] of VISTAS) {
      await fijarTamano(driver, ancho, alto);
      await driver.get(URL_BASE + ruta);
      if (boton) await driver.findElement(By.id(boton)).click();
      await driver.executeAsyncScript(ASENTAR);
      const actual = await sharp(Buffer.from(await driver.takeScreenshot(), 'base64'))
        .png({ compressionLevel: 9, palette: true })
        .toBuffer();
      const archivo = `${nombre}-${ancho}.png`;
      const referencia = join(opciones.referencias, archivo);
      if (opciones.actualizar) {
        writeFileSync(referencia, actual);
        continue;
      }
      const resultado = existsSync(referencia)
        ? await compararImagenes(readFileSync(referencia), actual)
        : { iguales: false, motivo: 'falta la referencia' };
      if (!resultado.iguales) {
        writeFileSync(join(SALIDA, archivo), actual);
        fallas.push(`${archivo}: ${resultado.motivo}`);
      }
    }
  }
} finally {
  await driver?.quit();
  detener();
}

const total = TAMANOS.length * VISTAS.length;
if (opciones.actualizar) console.log(`${total} referencias escritas en ${opciones.referencias}.`);
else if (fallas.length === 0) console.log(`${total} vistas sin diferencias.`);
else {
  console.error(`Diferencias (imagen actual en ${SALIDA}):\n${fallas.join('\n')}`);
  process.exitCode = 1;
}
