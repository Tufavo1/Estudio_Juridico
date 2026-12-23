import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/global.css', 'utf8');
const variables = new Map(
  [...css.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, nombre, valor]) => [nombre, valor?.trim()]),
);

function color(nombre: string): string {
  let valor = variables.get(`--color-${nombre}`);
  while (valor?.startsWith('var(')) valor = variables.get(valor.slice(4, -1));
  if (!valor || !/^#[0-9a-f]{6}$/i.test(valor)) throw new Error(`Color sin definir: ${nombre}`);
  return valor;
}

function luminancia(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [claro = 0, oscuro = 0] = [luminancia(color(a)), luminancia(color(b))].sort(
    (x, y) => y - x,
  );
  return (claro + 0.05) / (oscuro + 0.05);
}

// [primer plano, fondo]
const TEXTO = [
  ['texto', 'superficie'],
  ['texto', 'superficie-suave'],
  ['texto-suave', 'superficie'],
  ['texto-suave', 'superficie-suave'],
  ['texto-inverso', 'superficie-inversa'],
  ['texto-inverso-suave', 'superficie-inversa'],
  ['accion', 'superficie'],
  ['accion', 'superficie-suave'],
  ['accion-texto', 'accion'],
  ['accion-texto', 'accion-activa'],
  ['acento', 'superficie'],
  ['acento', 'superficie-suave'],
  ['error', 'superficie'],
  ['error', 'error-superficie'],
  ['texto', 'error-superficie'],
  ['exito', 'exito-superficie'],
  ['texto', 'exito-superficie'],
];
const CONTROLES = [
  ['borde-control', 'superficie'],
  ['borde-control', 'superficie-suave'],
  ['foco', 'superficie'],
  ['foco', 'superficie-suave'],
  ['foco-inverso', 'superficie-inversa'],
  ['error', 'superficie'],
];

describe('sistema de diseño', () => {
  it.each(TEXTO)('RNF-02 el texto %s sobre %s llega a 4,5:1', (frente, fondo) => {
    expect(contraste(frente!, fondo!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(CONTROLES)('RNF-02 el control o foco %s sobre %s llega a 3:1', (frente, fondo) => {
    expect(contraste(frente!, fondo!)).toBeGreaterThanOrEqual(3);
  });

  it('RNF-10 los componentes no escriben colores, medidas sueltas ni estilos en línea', () => {
    const archivos = readdirSync('src', { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith('.astro'))
      .map((e) => join(e.parentPath, e.name));
    const prohibido =
      /#[0-9a-f]{3}(?:[0-9a-f]{3})?\b|\b(?:rgb|hsl|oklch)a?\(|-\[[^\]]+\]|\sstyle=|<style/i;
    expect(archivos.filter((a) => prohibido.test(readFileSync(a, 'utf8')))).toEqual([]);
    expect(archivos.length).toBeGreaterThan(10);
  });
});
