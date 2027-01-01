// Pruebas de las funciones de formato.

import { describe, expect, it } from 'vitest';
import {
  enlaceCorto,
  enlaceMapa,
  enumerar,
  destinoConsulta,
  esNumeroDeEjemplo,
  estadoEnlace,
  formatearFecha,
  minutosDeLectura,
  numeroDeLista,
  primerParrafo,
  situaciones,
  textoPrimeraConsulta,
} from '../../src/lib/presentacion';

// A qué formulario lleva «Agenda tu consulta».
describe('destino de la consulta', () => {
  it('en un área, un perfil o contacto usa el formulario de la misma página', () => {
    for (const ruta of ['/areas/familia', '/equipo/socio-a.html', '/contacto']) {
      expect(destinoConsulta(ruta)).toBe('#formulario');
    }
  });

  it('en las demás lleva al de la página de contacto', () => {
    for (const ruta of ['/', '/areas', '/equipo', '/articulos/uno', '/404']) {
      expect(destinoConsulta(ruta)).toBe('/contacto#formulario');
    }
  });

  it('desde un artículo con área lleva a contacto con el área elegida', () => {
    expect(destinoConsulta('/articulos/uno.html', 'familia')).toBe('/contacto#consulta-familia');
    expect(destinoConsulta('/areas/familia', 'familia')).toBe('#formulario');
    expect(destinoConsulta('/articulos', undefined)).toBe('/contacto#formulario');
  });
});

// Situaciones escritas en el texto de un área.
describe('situaciones de un área', () => {
  it('toma solo la primera lista, porque las demás dicen otra cosa', () => {
    const cuerpo =
      'Entrada.\n\n## En qué podemos ayudar\n\n- Uno.\n- Dos.\n\n## Qué traer\n\n- Cédula.\n';
    expect(situaciones(cuerpo, Infinity)).toEqual(['Uno.', 'Dos.']);
    expect(situaciones('- Uno.\n\nOtro texto.\n\n- Cédula.', Infinity)).toEqual(['Uno.']);
  });

  it('sigue una lista con líneas en blanco y respeta el tope', () => {
    expect(situaciones('- Uno.\n\n- Dos.\n\n- Tres.\n- Cuatro.')).toEqual([
      'Uno.',
      'Dos.',
      'Tres.',
    ]);
    expect(situaciones('Sin lista.')).toEqual([]);
  });
});

// Fechas, enlaces y textos que se muestran.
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

// Datos que las páginas sacan del cuerpo escrito en el panel.
describe('lectura del cuerpo', () => {
  it('toma el primer párrafo y salta títulos, listas y citas', () => {
    const cuerpo = '## Título\n\n- punto\n\n> cita\n\n1. paso\n\nEl texto que\nsigue.\n\nOtro.';
    expect(primerParrafo(cuerpo)).toBe('El texto que sigue.');
    expect(primerParrafo('## Solo título')).toBe('');
    expect(primerParrafo('')).toBe('');
  });

  it('calcula los minutos a 200 palabras y nunca baja de uno', () => {
    expect(minutosDeLectura('')).toBe(1);
    expect(minutosDeLectura('palabra '.repeat(200))).toBe(1);
    expect(minutosDeLectura('palabra '.repeat(500))).toBe(3);
  });
});

describe('enumeración', () => {
  it('une nombres como en una frase', () => {
    expect(enumerar(['penal', 'penal económico', 'familia'])).toBe(
      'penal, penal económico y familia',
    );
    expect(enumerar(['penal'])).toBe('penal');
    expect(enumerar([])).toBe('');
  });
});
