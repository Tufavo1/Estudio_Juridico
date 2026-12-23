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

export function enlaceCorto(_enlace: string): string {
  throw new Error('sin implementar');
}
