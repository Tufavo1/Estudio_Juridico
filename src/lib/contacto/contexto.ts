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

/**
 * Pone la situación en la primera línea del mensaje del formulario, en lugar de otra conocida, y
 * conserva lo escrito. Si no cabe, devuelve null.
 */
export function mensajeDelFormulario(
  mensaje: string,
  situacion: string,
  conocidas: string[],
  maximo = 1000,
): string | null {
  const [primera = '', ...resto] = mensaje.split('\n');
  const escrito = conocidas.includes(primera.trim()) ? resto.join('\n') : mensaje;
  const nuevo = `${situacion}\n${escrito}`;
  return nuevo.length > maximo ? null : nuevo;
}
