// Formularios del panel: qué campos tiene cada sección y cómo se arman los datos que se guardan.

import { describe, expect, it } from 'vitest';
import {
  datosIniciales,
  destinoDeProblema,
  etiquetaDe,
  leerValor,
  ponerValor,
  prepararDatos,
  SECCIONES,
  tituloDe,
  todosLosCampos,
} from '../../src/panel/logica/campos';
import {
  esquemaAbogado,
  esquemaAjustes,
  esquemaArea,
  esquemaArticulo,
  esquemaPortada,
  esquemaTestimonio,
} from '../../src/lib/contenido/esquemas';
import { COLECCIONES, type Coleccion } from '../../src/lib/d1/colecciones';

const ESQUEMAS = {
  areas: esquemaArea,
  equipo: esquemaAbogado,
  articulos: esquemaArticulo,
  testimonios: esquemaTestimonio,
  portada: esquemaPortada,
  ajustes: esquemaAjustes,
};

describe('descripción de campos', () => {
  it.each(Object.keys(ESQUEMAS) as Coleccion[])(
    '%s tiene un control por cada campo del esquema',
    (coleccion) => {
      const marca = COLECCIONES[coleccion].marca;
      const delEsquema = Object.keys(ESQUEMAS[coleccion].shape).filter(
        (campo) => campo !== marca && campo !== 'orden',
      );
      const delFormulario = todosLosCampos(coleccion).map((campo) => campo.clave.split('.')[0]!);
      expect([...new Set(delFormulario)].sort()).toEqual(delEsquema.sort());
    },
  );

  it('el texto largo solo está donde el servidor lo admite', () => {
    for (const coleccion of Object.keys(ESQUEMAS) as Coleccion[]) {
      expect(!!SECCIONES[coleccion].cuerpo, coleccion).toBe(
        COLECCIONES[coleccion].extension === 'md',
      );
    }
  });

  it('ningún texto visible usa signos prohibidos', () => {
    const textos: string[] = [];
    const juntar = (valor: unknown) => {
      if (typeof valor === 'string') textos.push(valor);
      else if (valor && typeof valor === 'object') Object.values(valor).forEach(juntar);
    };
    juntar(SECCIONES);
    expect(textos.filter((t) => /[«»;—]/.test(t))).toEqual([]);
  });
});

describe('valores', () => {
  it('lee y escribe campos anidados sin tocar lo demás', () => {
    const datos = { entrevista: { titulo: 'a', imagen: 'x' }, otro: 1 };
    ponerValor(datos, 'entrevista.titulo', 'b');
    ponerValor(datos, 'enfoque.x', 20);
    expect(datos).toEqual({
      entrevista: { titulo: 'b', imagen: 'x' },
      otro: 1,
      enfoque: { x: 20 },
    });
    expect(leerValor(datos, 'entrevista.titulo')).toBe('b');
    expect(leerValor(datos, 'nada.aqui')).toBeUndefined();
  });

  it('una entrada nueva parte con la fecha de hoy y los valores habituales', () => {
    const hoy = new Date('2026-12-25T12:00:00Z');
    expect(datosIniciales('articulos', hoy)['fecha']).toBe('2026-12-25');
    expect(datosIniciales('areas', hoy)['icono']).toBe('scale');
    expect(datosIniciales('equipo', hoy)['areas']).toEqual([]);
    expect(datosIniciales('testimonios', hoy)['fechaAutorizacion']).toBe('');
  });

  it('al guardar quita las filas vacías de las listas', () => {
    const datos = prepararDatos('portada', {
      valores: ['Claridad', '  ', ''],
      pasos: [
        { titulo: '', texto: '' },
        { titulo: 'Uno', texto: '' },
      ],
      preguntas: [{ pregunta: '', respuesta: '' }],
    });
    expect(datos['valores']).toEqual(['Claridad']);
    expect(datos['pasos']).toEqual([{ titulo: 'Uno', texto: '' }]);
    expect(datos['preguntas']).toEqual([]);
  });

  it('el título visible sale del título, el nombre o quien firma', () => {
    expect(tituloDe({ titulo: 'T' })).toBe('T');
    expect(tituloDe({ nombre: 'N' })).toBe('N');
    expect(tituloDe({ autor: 'A' })).toBe('A');
    expect(tituloDe({})).toBe('Sin título');
  });
});

describe('problemas del servidor', () => {
  it('llevan al control que hay que corregir', () => {
    expect(destinoDeProblema('articulos', 'titulo')).toBe('campo-titulo');
    expect(destinoDeProblema('portada', 'pasos.1.texto')).toBe('campo-pasos-1-texto');
    expect(destinoDeProblema('portada', 'entrevista.enlace')).toBe('campo-entrevista-enlace');
    expect(destinoDeProblema('portada', 'entrevista')).toBe('campo-entrevista-titulo');
    expect(destinoDeProblema('areas', 'cuerpo')).toBe('campo-cuerpo');
    expect(destinoDeProblema('portada', 'valores')).toBe('campo-valores');
    expect(destinoDeProblema('ajustes', 'primeraConsulta.valor')).toBe(
      'campo-primeraConsulta-valor',
    );
  });

  it('nombran el campo como lo ve la persona', () => {
    expect(etiquetaDe('articulos', 'titulo')).toBe('Título');
    expect(etiquetaDe('portada', 'pasos.1.texto')).toBe('Cómo trabajamos 2, Explicación');
    expect(etiquetaDe('areas', 'cuerpo')).toBe('Contenido');
    expect(etiquetaDe('areas', 'desconocido')).toBe('desconocido');
  });
});

it('cada campo y cada parte de una lista tiene una ayuda breve', () => {
  const sinAyuda = Object.entries(SECCIONES).flatMap(([coleccion, seccion]) =>
    seccion.grupos
      .flatMap((g) => g.campos.flatMap((c) => [c, ...(c.partes ?? [])]))
      .filter((c) => !c.ayuda?.trim())
      .map((c) => `${coleccion}.${c.clave}`),
  );
  expect(sinAyuda).toEqual([]);
});
