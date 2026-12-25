// Si una prueba falla, guarda lo que mostraba cada navegador abierto en reports/fallos.
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { afterEach } from 'node:test';

export const CARPETA = 'reports/fallos';
const abiertos = new Map();

// Convierte el nombre de la prueba en un nombre de archivo válido.
const limpio = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .slice(0, 80);

// Toma la captura de cada navegador abierto cuando una prueba falla.
async function guardar(prueba) {
  if (prueba.passed) return;
  const archivo = basename(process.argv[1] ?? 'prueba', '.test.mjs');
  for (const [driver, navegador] of abiertos) {
    try {
      const imagen = await driver.takeScreenshot();
      mkdirSync(CARPETA, { recursive: true });
      const nombre = `${archivo}-${navegador}-${limpio(prueba.name)}.png`;
      writeFileSync(join(CARPETA, nombre), imagen, 'base64');
    } catch {
      // Un navegador que ya no responde no debe tapar el fallo original.
    }
  }
}

// Registrada al importar, vale para todas las pruebas del archivo que abra un navegador. Los
// scripts sueltos, como la regresión visual, no registran nada.
if (process.argv[1]?.endsWith('.test.mjs')) afterEach(guardar);

/** Registra un navegador para capturarlo, y lo olvida al cerrarse. */
export function capturarAlFallar(driver, navegador) {
  abiertos.set(driver, navegador);
  const cerrar = driver.quit.bind(driver);
  driver.quit = () => {
    abiertos.delete(driver);
    return cerrar();
  };
  return driver;
}
