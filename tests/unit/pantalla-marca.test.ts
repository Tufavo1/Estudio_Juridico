// El panel usa los mismos colores del sitio.

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const colores = (archivo: string, patron: RegExp) =>
  new Map([...readFileSync(archivo, 'utf8').matchAll(patron)].map(([, n, v]) => [n, v]));

it('cada color de la paleta del panel es el del sitio', () => {
  const sitio = colores('src/styles/global.css', /--paleta-([\w-]+):\s*(#[0-9a-f]{6});/gi);
  const panel = colores(
    'src/panel/panel.css',
    /^ {2}--([a-z]+-\d+|blanco|marfil|arena[\w-]*|tinta):\s*(#[0-9a-f]{6});/gm,
  );
  expect(panel.size).toBeGreaterThan(10);
  for (const [nombre, valor] of panel) expect(sitio.get(nombre!), nombre).toBe(valor);
});

it('el panel nombra espacio, radio y letra, y usa las curvas del sitio', () => {
  const panel = readFileSync('src/panel/panel.css', 'utf8');
  const sitio = readFileSync('src/styles/global.css', 'utf8');
  for (const nombre of ['curva-salida', 'curva-mover']) {
    const patron = new RegExp(`--${nombre}:\\s*([^;]+);`);
    expect(patron.exec(panel)?.[1], nombre).toBe(patron.exec(sitio)?.[1]);
  }
  for (const prefijo of ['espacio', 'radio', 'letra']) {
    expect(panel, prefijo).toContain(`--${prefijo}-`);
  }
  // Fuera de las variables no quedan medidas sueltas de radio ni de letra.
  expect(panel).not.toMatch(/(border-radius|font-size):\s*[\d.]+(rem|px|em)/);
});
