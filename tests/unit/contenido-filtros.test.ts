// Pruebas de qué se publica y en qué orden.

import { describe, expect, it } from 'vitest';
import {
  abogadosDeArea,
  areasDe,
  areasPublicadas,
  articulosPublicados,
  soloVisibles,
} from '../../src/lib/contenido/filtros';

// Entradas mínimas de ejemplo.
const area = (id: string, orden: number, publicada = true) => ({
  id,
  data: { titulo: id, orden, publicada },
});
const persona = (id: string, orden: number, visible: boolean) => ({
  id,
  data: { nombre: `Nombre ${id}`, orden, visible },
});
const articulo = (id: string, fecha: string, estado: string, autor = 'socio-a', area = 'familia') =>
  ({ id, data: { titulo: id, fecha: new Date(fecha), estado, autor, area } }) as const;

const equipo = [persona('socio-a', 1, true), persona('oculto', 2, false)];
const areas = [area('familia', 1), area('cerrada', 2, false)];
const ids = (lista: { id: string }[]) => lista.map((e) => e.id);

// Publicado, visible y orden.
describe('filtros de contenido', () => {
  it('PU-17 excluye las áreas no publicadas', () => {
    expect(ids(areasPublicadas(areas))).toEqual(['familia']);
  });

  it('PU-17 excluye abogados y testimonios ocultos', () => {
    expect(ids(soloVisibles(equipo))).toEqual(['socio-a']);
  });

  it('PU-17 excluye los borradores', () => {
    const lista = [
      articulo('a', '2026-01-01', 'publicado'),
      articulo('b', '2026-01-02', 'borrador'),
    ];
    expect(ids(articulosPublicados(lista, equipo, areas))).toEqual(['a']);
  });

  it('PU-18 ordena por el campo orden y desempata por identificador, sin mutar la entrada', () => {
    const lista = [area('c', 2), area('b', 1), area('a', 2)];
    expect(ids(areasPublicadas(lista))).toEqual(['b', 'a', 'c']);
    expect(ids(areasPublicadas([...lista].reverse()))).toEqual(['b', 'a', 'c']);
    expect(ids(lista)).toEqual(['c', 'b', 'a']);
  });

  it('PU-18 ordena el equipo por el campo orden', () => {
    expect(ids(soloVisibles([persona('x', 5, true), persona('y', 1, true)]))).toEqual(['y', 'x']);
  });

  it('PU-18 muestra primero los artículos más recientes, con orden estable', () => {
    const lista = [
      articulo('b', '2026-01-01', 'publicado'),
      articulo('c', '2026-03-01', 'publicado'),
      articulo('a', '2026-01-01', 'publicado'),
    ];
    expect(ids(articulosPublicados(lista, equipo, areas))).toEqual(['c', 'a', 'b']);
  });

  it('PU-17 muestra autor y área cuando son públicos', () => {
    const [publicado] = articulosPublicados(
      [articulo('a', '2026-01-01', 'publicado')],
      equipo,
      areas,
    );
    expect(publicado?.autor).toEqual({ id: 'socio-a', nombre: 'Nombre socio-a' });
    expect(publicado?.area).toEqual({ id: 'familia', titulo: 'familia' });
  });

  it.each(['oculto', 'inexistente'])(
    'PU-17 (RF-07) un artículo de autor %s no revela su nombre ni su identificador',
    (autor) => {
      const lista = [articulo('a', '2026-01-01', 'publicado', autor, 'cerrada')];
      const resultado = articulosPublicados(lista, equipo, areas);
      expect(resultado[0]?.autor).toBeNull();
      expect(resultado[0]?.area).toBeNull();
      expect(JSON.stringify(resultado)).not.toMatch(new RegExp(`${autor}|cerrada`));
    },
  );
});

// Que lo oculto no aparezca a través de una relación.
describe('relaciones entre contenidos', () => {
  const personas = [
    { id: 'a', data: { areas: ['familia', 'cerrada'] } },
    { id: 'b', data: { areas: ['penal'] } },
  ];

  it('RF-04 entrega los abogados de un área', () => {
    expect(ids(abogadosDeArea(personas, 'familia'))).toEqual(['a']);
    expect(abogadosDeArea(personas, 'otra')).toEqual([]);
  });

  it('RF-06 un perfil solo enlaza las áreas publicadas, en el orden del sitio', () => {
    const publicadas = areasPublicadas([area('penal', 2), area('familia', 1)]);
    expect(ids(areasDe(publicadas, ['penal', 'cerrada', 'familia']))).toEqual(['familia', 'penal']);
  });
});
