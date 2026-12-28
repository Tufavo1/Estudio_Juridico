// Pruebas del sistema de diseño: contraste de colores y uso de las variables.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const cssCompleto = readFileSync('src/styles/global.css', 'utf8');
// El modo de alto contraste sobrescribe los tokens semánticos y se prueba aparte.
// Marcas que separan el bloque de alto contraste en global.css.
const INICIO_ALTO = '/* contraste-alto:inicio */';
const FIN_ALTO = '/* contraste-alto:fin */';
const bloqueAlto = cssCompleto.slice(
  cssCompleto.indexOf(INICIO_ALTO),
  cssCompleto.indexOf(FIN_ALTO),
);
const css = cssCompleto.replace(bloqueAlto, '');

// Lee las variables de color desde la hoja de estilos.
const leerVariables = (texto: string) =>
  new Map(
    [...texto.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, nombre, valor]) => [
      nombre,
      valor?.trim(),
    ]),
  );
const base = leerVariables(css);
const alto = new Map([...base, ...leerVariables(bloqueAlto)]);
let variables: Map<string, string | undefined> = base;

// Resuelve un nombre de color hasta su valor final.
function color(nombre: string): string {
  let valor = variables.get(`--color-${nombre}`);
  while (valor?.startsWith('var(')) valor = variables.get(valor.slice(4, -1));
  if (!valor || !/^#[0-9a-f]{6}$/i.test(valor)) throw new Error(`Color sin definir: ${nombre}`);
  return valor;
}

// Fórmulas de WCAG para calcular la razón de contraste.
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
// Pares de colores que deben cumplir un contraste mínimo.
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
  ['acento-inverso', 'superficie-inversa'],
  ['accion-activa', 'acento-inverso'],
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

// Alto contraste: el texto llega a 7:1 (nivel AAA) y los controles a 3:1.
const TEXTO_ALTO = [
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
  ['acento-inverso', 'superficie-inversa'],
  ['accion-activa', 'acento-inverso'],
  ['error', 'superficie'],
  ['error', 'error-superficie'],
  ['texto', 'error-superficie'],
  ['exito', 'exito-superficie'],
  ['texto', 'exito-superficie'],
];

// Contraste y prohibición de valores sueltos en los componentes.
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

  // Los mismos pares con las exigencias del modo de alto contraste.
  describe('alto contraste', () => {
    const con = (mapa: Map<string, string | undefined>, prueba: () => void) => {
      variables = mapa;
      try {
        prueba();
      } finally {
        variables = base;
      }
    };

    it('existe el bloque de alto contraste', () => {
      expect(bloqueAlto.length).toBeGreaterThan(0);
    });

    it.each(TEXTO_ALTO)('el texto %s sobre %s llega a 7:1', (frente, fondo) => {
      con(alto, () => expect(contraste(frente!, fondo!)).toBeGreaterThanOrEqual(7));
    });

    it.each(CONTROLES)('el control o foco %s sobre %s llega a 3:1', (frente, fondo) => {
      con(alto, () => expect(contraste(frente!, fondo!)).toBeGreaterThanOrEqual(3));
    });
  });
});
