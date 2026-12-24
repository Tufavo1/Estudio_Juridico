import { normalizarTelefono } from './whatsapp';

// Las fechas del contenido no tienen hora, así que se leen en UTC.
const FECHA = new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'UTC' });

export function formatearFecha(fecha: Date): string {
  return FECHA.format(fecha);
}

export function enlaceMapa(mapa: string): string | null {
  const url = URL.parse(mapa);
  if (!url) return null;
  const lugar = url.searchParams.get('q');
  return lugar
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}`
    : mapa;
}

export function esNumeroDeEjemplo(telefono: string): boolean {
  return normalizarTelefono(telefono) === '+56900000000';
}

/** Dirección legible, sin protocolo ni parámetros. */
export function enlaceCorto(enlace: string): string {
  const { host, pathname } = new URL(enlace);
  return `${host}${pathname}`;
}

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

/** Número de una lista editorial: el índice 0 es el "01". */
export function numeroDeLista(indice: number): string {
  return String(indice + 1).padStart(2, '0');
}
