// Forma mínima de una entrada de colección.
// Funciones que deciden qué contenido se publica y en qué orden.

type Entrada<T> = { id: string; data: T };
type Ordenable = { orden: number };

// Comparación sin idioma, para que el orden sea igual en cualquier máquina.
const porId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);

const porOrden = (a: Entrada<Ordenable>, b: Entrada<Ordenable>) =>
  a.data.orden - b.data.orden || porId(a, b);

// Devuelven las mismas entradas que reciben, para no perder lo que la colección sabe de ellas.
/** Áreas marcadas como publicadas, en el orden elegido. */
export function areasPublicadas<E extends Entrada<Ordenable & { publicada: boolean }>>(
  areas: E[],
): E[] {
  return areas.filter((area) => area.data.publicada).sort(porOrden);
}

/** Sirve para el equipo y los testimonios. */
export function soloVisibles<E extends Entrada<Ordenable & { visible: boolean }>>(
  entradas: E[],
): E[] {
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

/** Personas visibles que declaran trabajar en un área. */
export function abogadosDeArea<E extends Entrada<{ areas: string[] }>>(
  equipo: E[],
  area: string,
): E[] {
  return equipo.filter((persona) => persona.data.areas.includes(area));
}

/** Parte de las áreas ya filtradas, así una oculta nunca se enlaza. */
export function areasDe<E extends { id: string }>(areas: E[], ids: string[]): E[] {
  return areas.filter((area) => ids.includes(area.id));
}
