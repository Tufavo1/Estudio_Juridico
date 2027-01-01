// La insignia con el estado de una entrada, igual en la lista y en el editor.

import { pedir } from '../api';
import { el } from '../dom';
import { ESTADOS, estadoLegible, type Accion, type Estado } from '../logica/textos';

export type Cambio = { coleccion: string; slug: string; accion: Accion };

export const leerCambios = async () =>
  (await pedir<{ cambios: Cambio[] }>('/api/admin/cambios')).cambios;

export type Publicacion = { estado: string; mensaje: string; revertida?: boolean };

// Una sola consulta por pantalla: la comparten la pantalla que se dibuja y la barra.
let consulta: Promise<Publicacion> | null = null;
export const pedirPublicacion = () => (consulta = pedir<Publicacion>('/api/admin/publicacion'));
export const publicacionPedida = () => consulta ?? pedirPublicacion();
export const olvidarPublicacion = () => {
  consulta = null;
};

/** Falso si el sitio muestra una versión anterior, o si no se pudo saber cuál muestra. */
export const confirmada = (p: Publicacion | null) =>
  !!p && !p.revertida && p.estado !== 'sin_verificar';

export const leerConfirmada = () => publicacionPedida().then(confirmada, () => false);

/** Sin la lista de cambios, o sin saber qué muestra el sitio, no se afirma que algo esté en él. */
export function insignia(
  estado: Estado,
  cambios: Cambio[] | null,
  { coleccion, slug, genero }: { coleccion: string; slug: string; genero: 'o' | 'a' },
  enSitio: boolean,
  etiqueta: 'p' | 'span' = 'span',
) {
  const accion = cambios?.find((c) => c.coleccion === coleccion && c.slug === slug)?.accion;
  const texto = cambios ? estadoLegible(estado, accion, genero) : ESTADOS[estado];
  if (!enSitio && !accion && estado === 'publicado') {
    return el(etiqueta, { class: 'insignia pendiente' }, 'Sin confirmar');
  }
  return el(etiqueta, { class: `insignia ${accion ? 'cambios' : estado}` }, texto);
}
