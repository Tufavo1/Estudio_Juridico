// El panel anterior se retiró: no quedan sus dependencias, su configuración ni su código.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RETIRADOS = ['@astrojs/react', 'react', 'react-dom', '@types/react', '@types/react-dom'];
const esRetirado = (nombre: string) =>
  RETIRADOS.includes(nombre) || nombre.includes('keystatic') || nombre.startsWith('@keystar/');
const json = (ruta: string) => JSON.parse(readFileSync(ruta, 'utf8'));

describe('retiro del panel anterior', () => {
  it('package.json no declara sus dependencias', () => {
    const { dependencies, devDependencies, overrides } = json('package.json');
    const nombres = Object.keys({ ...dependencies, ...devDependencies, ...overrides });
    expect(nombres.filter(esRetirado)).toEqual([]);
  });

  it('el bloqueo de versiones tampoco las instala', () => {
    const instalados = Object.keys(json('package-lock.json').packages).map((ruta) =>
      ruta.split('node_modules/').pop()!,
    );
    expect(instalados.filter(esRetirado)).toEqual([]);
  });

  it('no queda su configuración ni se importa en el código', () => {
    expect(existsSync('keystatic.config.ts')).toBe(false);
    const fuentes = ['src', 'scripts']
      .flatMap((carpeta) => readdirSync(carpeta, { recursive: true, withFileTypes: true }))
      .filter((e) => e.isFile() && /\.(ts|mjs|astro|js)$/.test(e.name))
      .map((e) => join(e.parentPath, e.name));
    const todos = [...fuentes, 'astro.config.mjs', 'cloudflare.config.ts', 'tsconfig.json'];
    for (const ruta of todos) {
      expect(readFileSync(ruta, 'utf8'), ruta).not.toMatch(/keystatic|['"]react['"/]/i);
    }
  });
});
