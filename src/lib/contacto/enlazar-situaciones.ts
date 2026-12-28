// Convierte en enlaces las situaciones que ya están escritas en la lista de un área, al compilar.

import { nombreDeSituacion } from './contexto';

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

// El texto compilado trae algunos signos como entidades, que hay que leer para comparar.
const leer = (texto: string) =>
  texto.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (entidad, hexadecimal, decimal, nombre) => {
    if (nombre) return ENTIDADES[nombre] ?? entidad;
    return String.fromCodePoint(Number.parseInt(hexadecimal ?? decimal, hexadecimal ? 16 : 10));
  });

/**
 * Enlaza cada elemento de lista cuyo texto completo sea una situación. Uno con otro marcado queda
 * como texto. `destinos` lleva de cada situación a su identificador.
 */
export function enlazarSituaciones(html: string, destinos: Map<string, string>): string {
  return html.replace(/<li>([^<]+)<\/li>/g, (elemento, texto: string) => {
    const destino = destinos.get(nombreDeSituacion(leer(texto)));
    return destino
      ? `<li><a href="#${destino}" class="enlace-situacion">${texto}</a></li>`
      : elemento;
  });
}
