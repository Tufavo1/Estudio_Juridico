// Prueba de compatibilidad de una dependencia forzada.

import { optimize } from 'svgo';
import { describe, expect, it } from 'vitest';

// package.json fuerza una versión de css-select fuera del rango que svgo declara. Astro usa svgo
// al compilar y ninguna otra prueba pasa por los selectores combinados.
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
  <style>g > .a:not(.b){fill:red}.c{stroke:blue}</style>
  <g>
    <path class="a" d="M0 0h5v5z"/>
    <path class="a b c" d="M10 10h5v5z"/>
  </g>
</svg>`;

describe('svgo con css-select', () => {
  it('lleva cada regla del estilo solo al trazo que la cumple', () => {
    const { data } = optimize(SVG);
    const trazos = data.match(/<path [^>]*>/g) ?? [];

    expect(data).not.toContain('<style');
    expect(trazos).toHaveLength(2);
    expect(trazos[0]).toContain('red');
    expect(trazos[0]).not.toContain('#00f');
    expect(trazos[1]).toContain('#00f');
    expect(trazos[1]).not.toContain('red');
  });
});
