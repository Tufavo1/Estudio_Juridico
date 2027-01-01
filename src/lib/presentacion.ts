// Funciones que dan formato a los datos antes de mostrarlos.

import { identificadorDeContexto } from './contacto/contexto';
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
 * formulario, así que no hace falta salir de ellas. Un artículo lleva a contacto con su área
 * elegida, para no tener que explicar el tema de nuevo.
 */
export function destinoConsulta(direccion: string, area?: string): string {
  const conFormulario =
    ['/areas', '/equipo'].some((seccion) => estadoEnlace(direccion, seccion) === 'true') ||
    !!estadoEnlace(direccion, '/contacto');
  if (conFormulario) return '#formulario';
  const deArticulo = area && estadoEnlace(direccion, '/articulos') === 'true';
  return `/contacto#${deArticulo ? identificadorDeContexto(area) : 'formulario'}`;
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

const ELEMENTO = /^[-*] +(.+)$/;

/**
 * Situaciones de un área: los elementos de la primera lista de su texto. Las listas que sigan son de
 * otra cosa, como los documentos que hay que traer.
 */
export function situaciones(cuerpo: string, cuantas = 3): string[] {
  const lineas = cuerpo.split(/\r?\n/);
  const inicio = lineas.findIndex((linea) => ELEMENTO.test(linea));
  if (inicio < 0) return [];
  // La lista termina en un título o en un párrafo nuevo sin sangría.
  const termina = (linea: string, i: number) =>
    i > inicio && (/^#/.test(linea) || (/^[^\s*-]/.test(linea) && !lineas[i - 1]!.trim()));
  const fin = lineas.findIndex(termina);
  return lineas
    .slice(inicio, fin < 0 ? undefined : fin)
    .flatMap((linea) => ELEMENTO.exec(linea)?.[1]?.trim() ?? [])
    .slice(0, cuantas);
}

/** Une nombres como en una frase: «penal, penal económico y familia». */
export function enumerar(nombres: string[]): string {
  return new Intl.ListFormat('es-CL').format(nombres);
}
