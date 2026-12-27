// El script que muestra el aviso antes del primer pintado repite la vigencia de la elección. Aquí
// se comprueba que decide lo mismo que la biblioteca con cada valor guardado.

import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLAVE, leer, serializar, VERSION } from '../../src/lib/consentimiento';

const script = readFileSync('public/aviso-cookies.js', 'utf8');
const AHORA = new Date('2026-12-27T12:00:00.000Z');

/** Ejecuta el script de `public/` contra un documento y un almacenamiento de mentira. */
function muestra(guardado: string | null | 'falla') {
  const aviso = { hidden: true };
  const dataset: Record<string, string> = {};
  const almacen = {
    getItem(clave: string) {
      expect(clave).toBe(CLAVE);
      if (guardado === 'falla') throw new Error('sin acceso');
      return guardado;
    },
  };
  const documento = { getElementById: () => aviso, documentElement: { dataset } };
  new Function('document', 'localStorage', script)(documento, almacen);
  // El aviso y la marca de la etiqueta html van siempre juntos.
  expect('aviso' in dataset).toBe(!aviso.hidden);
  return !aviso.hidden;
}

const elegido = (fecha: unknown, cambios: object = {}) =>
  JSON.stringify({
    version: VERSION,
    categorias: { analisis: true, externo: false },
    fecha,
    ...cambios,
  });

describe('aviso de cookies antes del primer pintado', () => {
  afterEach(() => vi.useRealTimers());

  it('pregunta en los mismos casos que la biblioteca', () => {
    vi.useFakeTimers({ now: AHORA });
    const valores = [
      null,
      '',
      '{roto',
      'null',
      '7',
      '[]',
      serializar({ analisis: false, externo: false }, AHORA),
      elegido(AHORA.toISOString()),
      // Justo antes y justo al cumplir los seis meses, y una fecha futura.
      elegido('2026-06-27T12:00:00.001Z'),
      elegido('2026-06-27T12:00:00.000Z'),
      elegido('2027-01-01T00:00:00.000Z'),
      elegido('no es fecha'),
      elegido(12345),
      elegido(AHORA.toISOString(), { version: VERSION - 1 }),
      elegido(AHORA.toISOString(), { categorias: null }),
      elegido(AHORA.toISOString(), { categorias: { analisis: 'si', externo: false } }),
      elegido(AHORA.toISOString(), { categorias: { analisis: true } }),
    ];
    for (const valor of valores) {
      expect(muestra(valor), String(valor)).toBe(leer(valor, AHORA) === null);
    }
  });

  it('pregunta si el almacenamiento está bloqueado', () => {
    expect(muestra('falla')).toBe(true);
  });
});
