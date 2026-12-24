import { describe, expect, it } from 'vitest';
import {
  enlaceCorto,
  enlaceMapa,
  esNumeroDeEjemplo,
  estadoEnlace,
  formatearFecha,
  numeroDeLista,
  textoPrimeraConsulta,
} from '../../src/lib/presentacion';

describe('presentación de datos', () => {
  it('numera las listas editoriales con dos cifras desde el 01', () => {
    expect([0, 8, 9, 98].map(numeroDeLista)).toEqual(['01', '09', '10', '99']);
  });

  it('RF-11 escribe la fecha en español sin correrla por la zona horaria', () => {
    expect(formatearFecha(new Date('2026-12-01'))).toBe('1 de diciembre de 2026');
  });

  it('RF-22 entrega un enlace a Google Maps que se puede abrir sin insertar', () => {
    expect(enlaceMapa('https://www.google.com/maps?q=Plaza+de+Armas,+Santiago&output=embed')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Plaza%20de%20Armas%2C%20Santiago',
    );
    const insertado = 'https://www.google.com/maps/embed?pb=1';
    expect(enlaceMapa(insertado)).toBe(insertado);
    expect(enlaceMapa('[Por definir]')).toBeNull();
  });

  it('RF-15 reconoce el número de ejemplo', () => {
    expect(esNumeroDeEjemplo('+56 9 0000 0000')).toBe(true);
    expect(esNumeroDeEjemplo('912345678')).toBe(false);
    expect(esNumeroDeEjemplo('[Por definir]')).toBe(false);
  });

  it('RF-16 escribe el enlace sin protocolo ni mensaje, para poder copiarlo a mano', () => {
    expect(enlaceCorto('https://wa.me/56900000000?text=Hola%20a%20todos')).toBe(
      'wa.me/56900000000',
    );
  });

  it('RF-23 no dice nada de la primera consulta mientras no esté confirmada', () => {
    expect(textoPrimeraConsulta(undefined)).toBeNull();
  });

  it('RF-23 indica si es gratis o pagada y su valor', () => {
    expect(textoPrimeraConsulta({ modalidad: 'gratis' })).toBe('La primera consulta es gratis.');
    expect(textoPrimeraConsulta({ modalidad: 'pagada', valor: '[Por definir]' })).toBe(
      'La primera consulta es pagada. Valor: [Por definir].',
    );
  });

  it('RF-13 marca la página actual y la sección que la contiene', () => {
    expect(estadoEnlace('/areas', '/areas')).toBe('page');
    expect(estadoEnlace('/areas.html', '/areas')).toBe('page');
    expect(estadoEnlace('/areas/familia', '/areas')).toBe('true');
    expect(estadoEnlace('/areas-de-otro', '/areas')).toBeUndefined();
    expect(estadoEnlace('/', '/areas')).toBeUndefined();
  });
});
