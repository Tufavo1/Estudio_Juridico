// La insignia con el estado de una entrada, igual en la lista y en el editor.

import { pedir } from '../api';
import { el } from '../dom';
import { ESTADOS, estadoLegible, type Accion, type Estado } from '../logica/textos';

export type Cambio = { coleccion: string; slug: string; accion: Accion };

export const leerCambios = async () =>
  (await pedir<{ cambios: Cambio[] }>('/api/admin/cambios')).cambios;

/** Sin la lista de cambios no se afirma que algo esté en el sitio. */
export function insignia(
  estado: Estado,
  cambios: Cambio[] | null,
  { coleccion, slug, genero }: { coleccion: string; slug: string; genero: 'o' | 'a' },
  etiqueta: 'p' | 'span' = 'span',
) {
  const accion = cambios?.find((c) => c.coleccion === coleccion && c.slug === slug)?.accion;
  const texto = cambios ? estadoLegible(estado, accion, genero) : ESTADOS[estado];
  return el(etiqueta, { class: `insignia ${accion ? 'cambios' : estado}` }, texto);
}
