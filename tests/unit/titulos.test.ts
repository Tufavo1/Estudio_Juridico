// Pruebas de los niveles de título del texto escrito en el panel.

import { describe, expect, it } from 'vitest';
import { nivelar, nivelarTitulos } from '../../src/lib/contenido/titulos';

describe('niveles de los títulos', () => {
  it('lleva todos al mismo nivel cuando el mínimo y el máximo coinciden', () => {
    expect(nivelar([1, 2, 4, 3], 3, 3)).toEqual([3, 3, 3, 3]);
  });

  it('parte del mínimo, respeta la jerarquía y no salta niveles', () => {
    expect(nivelar([1], 2)).toEqual([2]);
    expect(nivelar([3, 3], 2)).toEqual([2, 2]);
    expect(nivelar([2, 4, 4, 2, 3], 2)).toEqual([2, 3, 3, 2, 3]);
    expect(nivelar([3, 2, 5], 2)).toEqual([2, 2, 3]);
  });

  it('no pasa del máximo', () => {
    expect(nivelar([1, 2, 3, 4, 5, 6], 2)).toEqual([2, 3, 4, 5, 6, 6]);
  });
});

describe('títulos del texto compilado', () => {
  const curriculum = (html: string) => nivelarTitulos(html, 3, 3);

  it.each(['h1', 'h2', 'h3', 'h5'])('un %s queda como h3', (etiqueta) => {
    expect(curriculum(`<${etiqueta}>Materias</${etiqueta}>`)).toBe('<h3>Materias</h3>');
  });

  it('conserva el identificador y el marcado interior, sin tocar el resto', () => {
    expect(
      curriculum('<p>a</p>\n<h2 id="enfoque"><strong>Enfoque</strong> y más</h2>\n<ul></ul>'),
    ).toBe('<p>a</p>\n<h3 id="enfoque"><strong>Enfoque</strong> y más</h3>\n<ul></ul>');
  });

  it.each(['<h2></h2>', '<h3 id="x">  </h3>', '<h2><em> </em>&nbsp;&#xA0;</h2>', '<h1><br></h1>'])(
    'quita el título vacío %s',
    (vacio) => {
      expect(curriculum(`<p>a</p>${vacio}<p>b</p>`)).toBe('<p>a</p><p>b</p>');
    },
  );

  it('conserva un título que solo tiene una imagen', () => {
    expect(curriculum('<h2><img src="/a.png" alt="Sello"></h2>')).toBe(
      '<h3><img src="/a.png" alt="Sello"></h3>',
    );
  });

  it('en el texto corrido un título vacío no cuenta para los niveles', () => {
    expect(nivelarTitulos('<h2> </h2><h3>a</h3><h4>b</h4>', 2)).toBe('<h2>a</h2><h3>b</h3>');
  });
});
