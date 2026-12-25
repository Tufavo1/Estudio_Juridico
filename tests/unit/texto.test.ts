// Pruebas de las utilidades de texto.

import { describe, expect, it } from 'vitest';
import { iniciales, sinTildes } from '../../src/lib/texto';

describe('texto', () => {
  it('PU-16 quita tildes y diéresis sin cambiar el resto', () => {
    expect(sinTildes('Pingüino Ñuñoa, Penal y Niñez')).toBe('Pinguino Nunoa, Penal y Ninez');
  });

  it.each([
    ['Socio A', 'SA'],
    ['  ágata   de la fuente soto ', 'ÁF'],
    ['Estudio', 'E'],
    ['   ', ''],
  ])('RF-05 entrega las iniciales de "%s"', (nombre, esperado) => {
    expect(iniciales(nombre)).toBe(esperado);
  });
});
