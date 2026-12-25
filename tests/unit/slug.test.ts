// Pruebas de la conversión de títulos a direcciones.

import { describe, expect, it } from 'vitest';
import { slugDesdeTitulo } from '../../src/lib/slug';

describe('slugDesdeTitulo', () => {
  it('PU-16 Genera el slug desde el título, sin tildes ni espacios', () => {
    expect(slugDesdeTitulo('  Derecho de Familia y Pensión: Niñez  ')).toBe(
      'derecho-de-familia-y-pension-ninez',
    );
  });
});
