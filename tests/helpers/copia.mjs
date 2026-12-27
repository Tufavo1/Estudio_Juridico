// Copias temporales del proyecto para probar con otro contenido.

import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Archivos y carpetas necesarios para compilar.
const PROYECTO = [
  'src',
  'public',
  'astro.config.mjs',
  'cloudflare.config.ts',
  'tsconfig.json',
  'keystatic.config.ts',
  'package.json',
  'scripts',
  // Igual que en el repositorio, los estilos no miran lo que está fuera de control de versiones.
  '.gitignore',
];

/**
 * Copia el proyecto a una carpeta temporal para probar con otro contenido. Si la prueba se
 * interrumpe queda una carpeta suelta, pero el repositorio no cambia.
 */
export function crearCopia() {
  const raiz = mkdtempSync(join(tmpdir(), 'sitio-'));
  for (const elemento of PROYECTO) cpSync(elemento, join(raiz, elemento), { recursive: true });
  // Cada paquete es un enlace. Las cachés no, para que la copia no toque las del proyecto.
  mkdirSync(join(raiz, 'node_modules'));
  for (const nombre of readdirSync('node_modules')) {
    if (nombre.startsWith('.') && nombre !== '.bin') continue;
    // `junction` evita el permiso de enlaces simbólicos de Windows y en otros sistemas se ignora.
    symlinkSync(resolve('node_modules', nombre), join(raiz, 'node_modules', nombre), 'junction');
  }
  // El servidor de desarrollo solo entrega archivos de rutas permitidas, y los enlaces salen de la
  // copia.
  const configuracion = join(raiz, 'astro.config.mjs');
  const permitidas = JSON.stringify([raiz, resolve('node_modules')]);
  const original = readFileSync(configuracion, 'utf8');
  const ajustada = original.replace('vite: {', `vite: { server: { fs: { allow: ${permitidas} } },`);
  if (ajustada === original) throw new Error('No se encontró la sección vite de astro.config.mjs.');
  writeFileSync(configuracion, ajustada);
  return {
    raiz,
    ruta: (relativa) => join(raiz, relativa),
    compilar: (entorno = {}) =>
      execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'], {
        cwd: raiz,
        stdio: 'pipe',
        env: { ...process.env, ...entorno },
      }),
    eliminar: () => rmSync(raiz, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }),
  };
}
