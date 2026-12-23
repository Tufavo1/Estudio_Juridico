type Entrada<T> = { id: string; data: T };
type Ordenable = { orden: number };

// Comparación sin idioma, para que el orden sea igual en cualquier máquina.
const porId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);

const porOrden = (a: Entrada<Ordenable>, b: Entrada<Ordenable>) =>
  a.data.orden - b.data.orden || porId(a, b);

export function areasPublicadas<T extends Ordenable & { publicada: boolean }>(
  areas: Entrada<T>[],
): Entrada<T>[] {
  return areas.filter((area) => area.data.publicada).sort(porOrden);
}

/** Sirve para el equipo y los testimonios. */
export function soloVisibles<T extends Ordenable & { visible: boolean }>(
  entradas: Entrada<T>[],
): Entrada<T>[] {
  return entradas.filter((entrada) => entrada.data.visible).sort(porOrden);
}

/**
 * Artículos publicados. El autor y el área se entregan aparte y solo si son públicos: el
 * identificador de una persona oculta sale de su nombre y no puede llegar a las páginas.
 */
export function articulosPublicados<
  T extends { estado: string; fecha: Date; autor: string; area: string },
>(
  articulos: Entrada<T>[],
  equipo: Entrada<{ nombre: string; visible: boolean }>[],
  areas: Entrada<{ titulo: string; publicada: boolean }>[],
) {
  return articulos
    .filter((articulo) => articulo.data.estado === 'publicado')
    .sort((a, b) => b.data.fecha.getTime() - a.data.fecha.getTime() || porId(a, b))
    .map(({ id, data }) => {
      const { autor: idAutor, area: idArea, ...resto } = data;
      const autor = equipo.find((p) => p.id === idAutor && p.data.visible);
      const area = areas.find((a) => a.id === idArea && a.data.publicada);
      return {
        id,
        data: resto,
        autor: autor ? { id: autor.id, nombre: autor.data.nombre } : null,
        area: area ? { id: area.id, titulo: area.data.titulo } : null,
      };
    });
}

export function abogadosDeArea<T extends { areas: string[] }>(
  equipo: Entrada<T>[],
  area: string,
): Entrada<T>[] {
  return equipo.filter((persona) => persona.data.areas.includes(area));
}

/** Parte de las áreas ya filtradas, así una oculta nunca se enlaza. */
export function areasDe<T>(areas: Entrada<T>[], ids: string[]): Entrada<T>[] {
  return areas.filter((area) => ids.includes(area.id));
}
