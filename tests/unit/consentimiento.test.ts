// Pruebas de la elección sobre cookies: qué permite cada botón, cómo se guarda y cuándo caduca.

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  categoriasDe,
  CLAVE,
  eleccionDe,
  leer,
  permiteAnalisis,
  serializar,
  VERSION,
} from '../../src/lib/consentimiento';

const AHORA = new Date('2026-12-25T12:00:00Z');
const guardado = (cambios: object = {}) =>
  JSON.stringify({
    version: VERSION,
    categorias: { analisis: true, externo: false },
    fecha: AHORA.toISOString(),
    ...cambios,
  });

describe('elección sobre cookies', () => {
  it('cada botón permite solo lo que dice', () => {
    expect(categoriasDe('todas')).toEqual({ analisis: true, externo: true });
    expect(categoriasDe('analisis')).toEqual({ analisis: true, externo: false });
    expect(categoriasDe('rechazadas')).toEqual({ analisis: false, externo: false });
    for (const eleccion of ['todas', 'analisis', 'rechazadas'] as const) {
      expect(eleccionDe(categoriasDe(eleccion))).toBe(eleccion);
    }
  });

  it('guarda versión, categorías y fecha, y vuelve a leerlas', () => {
    const texto = serializar(categoriasDe('analisis'), AHORA);
    expect(CLAVE).toBe('consentimiento-cookies');
    expect(JSON.parse(texto)).toEqual({
      version: VERSION,
      categorias: { analisis: true, externo: false },
      fecha: '2026-12-25T12:00:00.000Z',
    });
    expect(leer(texto, AHORA)).toEqual({ analisis: true, externo: false });
  });

  it('vale seis meses y después se vuelve a preguntar', () => {
    expect(leer(guardado(), new Date('2027-06-25T11:59:59Z'))).not.toBeNull();
    expect(leer(guardado(), new Date('2027-06-25T12:00:00Z'))).toBeNull();
  });

  it.each([
    ['nada', null],
    ['texto roto', '{'],
    ['null', 'null'],
    ['otra versión', guardado({ version: VERSION + 1 })],
    ['sin categorías', guardado({ categorias: undefined })],
    ['categoría que no es sí o no', guardado({ categorias: { analisis: 'sí', externo: false } })],
    ['sin fecha', guardado({ fecha: undefined })],
    ['fecha ilegible', guardado({ fecha: 'ayer' })],
    ['fecha futura', guardado({ fecha: '2030-01-01T00:00:00Z' })],
  ])('sin permiso si hay %s', (_caso, texto) => {
    expect(leer(texto, AHORA)).toBeNull();
  });
});

// Es la puerta para contar visitas: sin permiso guardado y vigente, no se cuenta.
describe('permiso de análisis', () => {
  afterEach(() => vi.unstubAllGlobals());
  const con = (texto: string | null) => vi.stubGlobal('localStorage', { getItem: () => texto });

  it.each([
    ['todas', true],
    ['analisis', true],
    ['rechazadas', false],
  ] as const)('con «%s» responde %s', (eleccion, esperado) => {
    con(serializar(categoriasDe(eleccion), new Date()));
    expect(permiteAnalisis()).toBe(esperado);
  });

  it('sin elección, con ella vencida o sin almacenamiento es que no', () => {
    con(null);
    expect(permiteAnalisis()).toBe(false);
    con(serializar(categoriasDe('todas'), new Date('2020-01-01T00:00:00Z')));
    expect(permiteAnalisis()).toBe(false);
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado');
      },
    });
    expect(permiteAnalisis()).toBe(false);
  });
});

it('la versión subió al activarse la medición, para volver a preguntar', () => {
  expect(VERSION).toBe(2);
});
