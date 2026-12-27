// Pruebas de la elección del origen del contenido al compilar.

import { describe, expect, it } from 'vitest';
import { origenContenido, raizContenido } from '../../src/lib/origen';

describe('origen del contenido', () => {
  it('sin configuración usa los datos iniciales del repositorio', () => {
    expect(origenContenido({})).toBe('iniciales');
    expect(raizContenido({})).toBe('src');
  });

  it('con d1 lee desde una carpeta generada y aparte', () => {
    expect(origenContenido({ ORIGEN_CONTENIDO: 'd1' })).toBe('d1');
    expect(raizContenido({ ORIGEN_CONTENIDO: 'd1' })).toBe('src/generado/d1');
  });

  it('un valor desconocido detiene la compilación', () => {
    expect(() => origenContenido({ ORIGEN_CONTENIDO: 'D1 ' })).toThrow(/ORIGEN_CONTENIDO/);
  });

  it('en Workers Builds exige decirlo, para no publicar los datos iniciales por olvido', () => {
    expect(() => origenContenido({ WORKERS_CI: '1' })).toThrow(/ORIGEN_CONTENIDO/);
    expect(origenContenido({ WORKERS_CI: '1', ORIGEN_CONTENIDO: 'iniciales' })).toBe('iniciales');
  });
});
