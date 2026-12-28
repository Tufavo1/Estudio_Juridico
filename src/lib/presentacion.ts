// Funciones que dan formato a los datos antes de mostrarlos.

import { normalizarTelefono } from './whatsapp';

// Las fechas del contenido no tienen hora, así que se leen en UTC.
const FECHA = new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'UTC' });

/** Fecha larga en español de Chile. */
export function formatearFecha(fecha: Date): string {
  return FECHA.format(fecha);
}

/** Enlace para abrir en Google Maps el lugar del mapa incrustado. */
export function enlaceMapa(mapa: string): string | null {
  const url = URL.parse(mapa);
  if (!url) return null;
  const lugar = url.searchParams.get('q');
  return lugar
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}`
    : mapa;
}

/** Indica si el teléfono es el número ficticio de ejemplo. */
export function esNumeroDeEjemplo(telefono: string): boolean {
  return normalizarTelefono(telefono) === '+56900000000';
}

/** Dirección legible, sin protocolo ni parámetros. */
export function enlaceCorto(enlace: string): string {
  const { host, pathname } = new URL(enlace);
  return `${host}${pathname}`;
}

/** Frase sobre la primera consulta, o null si no se ofrece. */
export function textoPrimeraConsulta(
  consulta: { modalidad: string; valor?: string | undefined } | undefined,
): string | null {
  if (!consulta) return null;
  return consulta.modalidad === 'gratis'
    ? 'La primera consulta es gratis.'
    : `La primera consulta es pagada. Valor: ${consulta.valor}.`;
}

/** Valor de `aria-current` de un enlace del menú según la dirección que se está viendo. */
export function estadoEnlace(direccion: string, enlace: string): 'page' | 'true' | undefined {
  // Al compilar, la dirección puede venir con la extensión del archivo.
  const actual = direccion.replace(/\.html$/, '');
  if (actual === enlace) return 'page';
  return actual.startsWith(`${enlace}/`) ? 'true' : undefined;
}

/**
 * Destino de «Agenda tu consulta». Las páginas de área, de perfil y de contacto ya traen su
 * formulario, así que no hace falta salir de ellas.
 */
export function destinoConsulta(direccion: string): string {
  const conFormulario =
    ['/areas', '/equipo'].some((seccion) => estadoEnlace(direccion, seccion) === 'true') ||
    !!estadoEnlace(direccion, '/contacto');
  return conFormulario ? '#formulario' : '/contacto#formulario';
}

/** Primer párrafo de un texto del panel: en las áreas describe a quién se ayuda. */
export function primerParrafo(cuerpo: string): string {
  return (
    cuerpo
      .split(/\r?\n\s*\r?\n/)
      .map((bloque) => bloque.trim())
      .find((bloque) => bloque !== '' && !/^(#|[-*>]|\d+\.)/.test(bloque))
      ?.replace(/\s+/g, ' ') ?? ''
  );
}

/** Minutos de lectura a 200 palabras por minuto, con un mínimo de uno. */
export function minutosDeLectura(cuerpo: string): number {
  return Math.max(1, Math.round(cuerpo.split(/\s+/).filter(Boolean).length / 200));
}

/** Número de una lista editorial: el índice 0 es el "01". */
export function numeroDeLista(indice: number): string {
  return String(indice + 1).padStart(2, '0');
}

/** Primeras situaciones de la lista "En qué podemos ayudar" escrita en el cuerpo de un área. */
export function situaciones(cuerpo: string, cuantas = 3): string[] {
  return [...cuerpo.matchAll(/^[-*] +(.+)$/gm)].slice(0, cuantas).map(([, texto]) => texto!.trim());
}

/** Une nombres como en una frase: «penal, penal económico y familia». */
export function enumerar(nombres: string[]): string {
  return new Intl.ListFormat('es-CL').format(nombres);
}
