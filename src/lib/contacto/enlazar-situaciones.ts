// Convierte en enlaces las situaciones que ya están escritas en la lista de un área, al compilar.

import { slugDesdeTitulo } from '../slug';

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

// El texto compilado trae algunos signos como entidades, que hay que leer para comparar.
const leer = (texto: string) =>
  texto.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (entidad, hexadecimal, decimal, nombre) => {
    if (nombre) return ENTIDADES[nombre] ?? entidad;
    return String.fromCodePoint(Number.parseInt(hexadecimal ?? decimal, hexadecimal ? 16 : 10));
  });

/**
 * Enlaza cada elemento de lista cuyo texto completo sea una situación. Uno con otro marcado queda
 * como texto. `destinos` lleva de cada situación a su identificador. Se comparan sin signos, porque
 * el compilador cambia las comillas, los guiones y los puntos suspensivos.
 */
export function enlazarSituaciones(
  html: string,
  destinos: Map<string, string>,
  senal = '',
): string {
  const porTexto = new Map([...destinos].map(([nombre, id]) => [slugDesdeTitulo(nombre), id]));
  return html.replace(/<li>\s*(?:<p>)?([^<]+?)(?:<\/p>)?\s*<\/li>/g, (elemento, texto: string) => {
    const destino = porTexto.get(slugDesdeTitulo(leer(texto)));
    return destino
      ? `<li><a href="#${destino}" class="enlace-situacion">${texto}${senal}</a></li>`
      : elemento;
  });
}
