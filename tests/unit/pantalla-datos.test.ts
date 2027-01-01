// Cálculos y textos de la pantalla: reportes, fechas, diferencias, orden y respaldo.

import { describe, expect, it } from 'vitest';
import { lineas, cambiosEntre } from '../../src/panel/logica/diferencias';
import { fechaHora, fechaCorta } from '../../src/panel/logica/fechas';
import { mover } from '../../src/panel/logica/orden';
import {
  comparar,
  escala,
  nombreDeClave,
  nombreDePagina,
  nombreDeMateria,
  sinMediciones,
} from '../../src/panel/logica/reportes';
import { leerRespaldo } from '../../src/panel/logica/respaldo';
import { describirActividad, estadoLegible, ROLES } from '../../src/panel/logica/textos';

describe('reportes', () => {
  it('compara con el período anterior sin inventar porcentajes', () => {
    expect(comparar(120, 100)).toBe('20 % más que antes');
    expect(comparar(75, 100)).toBe('25 % menos que antes');
    expect(comparar(100, 100)).toBe('Igual que antes');
    expect(comparar(5, 0)).toBe('Antes no hubo');
    expect(comparar(0, 0)).toBe('Igual que antes');
  });

  it('con una base pequeña dice el número anterior en vez de un porcentaje', () => {
    expect(comparar(133, 4)).toBe('Antes: 4');
    expect(comparar(2, 19)).toBe('Antes: 19');
    expect(comparar(30, 20)).toBe('50 % más que antes');
    expect(comparar(986, 32)).toBe('Antes: 32');
  });

  it('nombra páginas y materias, y deja la dirección de lo que ya no existe', () => {
    const titulos = new Map([['/areas/familia', 'Familia']]);
    expect(nombreDePagina('/', titulos)).toBe('Inicio');
    expect(nombreDePagina('/contacto', titulos)).toBe('Contacto');
    expect(nombreDePagina('/areas/familia', titulos)).toBe('Familia');
    expect(nombreDePagina('/areas/borrada', titulos)).toBe('/areas/borrada');
    expect(nombreDeMateria('familia', titulos)).toBe('Familia');
    expect(nombreDeMateria('otra', titulos)).toBe('Otra consulta');
    expect(nombreDeMateria('antigua', titulos)).toBe('antigua');
  });

  it('la escala termina en un número redondo', () => {
    expect(escala(0)).toBe(4);
    expect(escala(3)).toBe(4);
    expect(escala(37)).toBe(40);
    expect(escala(101)).toBe(200);
  });

  it('nombra las claves conocidas y deja las demás', () => {
    expect(nombreDeClave('')).toBe('Entrada directa');
    expect(nombreDeClave('movil')).toBe('Teléfono');
    expect(nombreDeClave('/areas/familia')).toBe('/areas/familia');
  });

  it('sin fecha de inicio no hay mediciones', () => {
    expect(sinMediciones({ medicionDesde: null })).toBe(true);
    expect(sinMediciones({ medicionDesde: '2026-12-01' })).toBe(false);
  });
});

describe('fechas en hora de Chile', () => {
  it('entiende el formato de la base, que viene en hora universal', () => {
    expect(fechaHora('2026-12-25 15:30:00')).toBe('25 dic 2026, 12:30');
    expect(fechaHora('2026-12-25T15:30:00Z')).toBe('25 dic 2026, 12:30');
  });

  it('un día suelto no cambia por el huso', () => {
    expect(fechaCorta('2026-12-01')).toBe('1 dic 2026');
    expect(fechaCorta('')).toBe('');
  });
});

describe('comparación de versiones', () => {
  it('marca las líneas agregadas y quitadas', () => {
    expect(lineas('a\nb\nc', 'a\nc\nd')).toEqual([
      { tipo: 'igual', texto: 'a' },
      { tipo: 'quitada', texto: 'b' },
      { tipo: 'igual', texto: 'c' },
      { tipo: 'agregada', texto: 'd' },
    ]);
  });

  it('lista solo los campos distintos', () => {
    const cambios = cambiosEntre(
      'articulos',
      { datos: { titulo: 'Uno', resumen: 'r' }, cuerpo: 'x' },
      { datos: { titulo: 'Dos', resumen: 'r' }, cuerpo: 'x' },
    );
    expect(cambios).toEqual([{ campo: 'Título', antes: 'Uno', ahora: 'Dos' }]);
  });
});

it('mueve un elemento sin perder ninguno', () => {
  expect(mover(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  expect(mover(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  expect(mover(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
});

describe('archivo de respaldo', () => {
  it('acepta el formato 1', () => {
    const r = leerRespaldo('{"formato":1,"fecha":"2026-12-25","entradas":[],"imagenes":[]}');
    expect(r.entradas).toEqual([]);
  });

  it.each(['no es json', '{"formato":2}', '{"formato":1,"entradas":{}}', '[]'])(
    'rechaza %s',
    (texto) => {
      expect(() => leerRespaldo(texto)).toThrow('no es un respaldo');
    },
  );
});

describe('textos', () => {
  it('cada rol se explica en una frase', () => {
    for (const rol of Object.values(ROLES)) expect(rol.explicacion).toMatch(/^[^.]+\.$/);
  });

  it('la actividad se lee en palabras', () => {
    expect(describirActividad({ accion: 'editar', objeto: 'areas/familia' })).toBe(
      'Editó en Áreas: familia',
    );
    expect(describirActividad({ accion: 'editar', objeto: 'areas/x', titulo: 'Sucesiones' })).toBe(
      'Editó en Áreas: Sucesiones',
    );
    expect(
      describirActividad({ accion: 'editar', objeto: 'portada/portada', titulo: 'Hola' }),
    ).toBe('Editó en Portada');
    expect(describirActividad({ accion: 'ingreso', objeto: '' })).toBe('Entró al panel');
    expect(describirActividad({ accion: 'publicar', objeto: 'versión 3' })).toBe(
      'Pidió publicar: versión 3',
    );
    expect(describirActividad({ accion: 'activar', objeto: '' })).toBe('Entró por primera vez');
    expect(describirActividad({ accion: 'restaurar copia', objeto: 'areas/familia' })).toBe(
      'Restauró desde un respaldo en Áreas: familia',
    );
    expect(describirActividad({ accion: 'algo nuevo', objeto: '' })).toBe('algo nuevo');
  });
});

describe('estado de una entrada', () => {
  it('nunca dice que está en el sitio si tiene cambios pendientes', () => {
    expect(estadoLegible('publicado', undefined)).toBe('En el sitio');
    expect(estadoLegible('publicado', 'editada')).toBe('Cambios sin publicar');
    expect(estadoLegible('publicado', 'nueva', 'a')).toBe('Nueva, sin publicar');
    expect(estadoLegible('publicado', 'nueva', 'o')).toBe('Nuevo, sin publicar');
    expect(estadoLegible('oculto', 'retirada')).toBe('Oculto, se quita al publicar');
    expect(estadoLegible('borrador', undefined)).toBe('Borrador');
    expect(estadoLegible('papelera', undefined)).toBe('Papelera');
  });
});
