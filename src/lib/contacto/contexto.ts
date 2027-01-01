// El contexto que viaja entre páginas: el área y la situación que la persona eligió, para que no
// tenga que repetirlas en el formulario ni en WhatsApp.

import { slugDesdeTitulo } from '../slug';

export type Contexto = { area?: string | undefined; situacion?: string | undefined };

// Líneas de contexto que ya se agregaron al final de un mensaje.
const CONTEXTO_ANTERIOR = /(?:(?:^|\n)(?:Área|Situación): [^\n]*)+$/;

/** Fragmento de la dirección. El doble guion impide que un área choque con otra parecida. */
export function identificadorDeContexto(area: string, situacion?: string): string {
  return `consulta-${area}${situacion ? `--${slugDesdeTitulo(situacion)}` : ''}`;
}

/** La situación como se muestra, sin las marcas de formato ni el punto final de la lista. */
export function nombreDeSituacion(texto: string): string {
  return texto
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim()
    .replace(/\.$/, '');
}

/** Mensaje de WhatsApp: el inicial más el área y la situación. Sin área queda solo el inicial. */
export function mensajeConContexto(mensaje: string, { area, situacion }: Contexto): string {
  const base = mensaje.replace(CONTEXTO_ANTERIOR, '');
  if (!area) return base;
  return [base, `Área: ${area}`, situacion && `Situación: ${situacion}`].filter(Boolean).join('\n');
}

/** El mismo enlace de WhatsApp con el contexto en su mensaje. */
export function enlaceConContexto(enlace: string, contexto: Contexto): string {
  const { origin, pathname, searchParams } = new URL(enlace);
  const mensaje = mensajeConContexto(searchParams.get('text') ?? '', contexto);
  return `${origin}${pathname}?text=${encodeURIComponent(mensaje)}`;
}

// Los mismos límites que valida el servidor, que sigue siendo quien decide.
const MINIMO = 10;
const MAXIMO = 1000;

const lineaDeSituacion = (situacion: string) => (situacion ? `Situación: ${situacion}\n` : '');

/** Caracteres que puede escribir la persona, descontada la línea de la situación. */
export const maximoEscrito = (situacion: string) => MAXIMO - lineaDeSituacion(situacion).length;

/**
 * Antepone la situación elegida al mensaje que se envía. Si lo escrito no llega al mínimo va tal
 * cual, así el servidor responde su error de siempre.
 */
export function mensajeConSituacion(mensaje: string, situacion: string): string {
  return mensaje.trim().length < MINIMO ? mensaje : lineaDeSituacion(situacion) + mensaje;
}
