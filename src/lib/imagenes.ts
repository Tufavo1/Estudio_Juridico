export const PESO_MAXIMO_IMAGEN = 5 * 1024 * 1024;

export type ResultadoImagen =
  { ok: true; tipo: 'jpg' | 'png' | 'webp' } | { ok: false; error: string };

export function validarImagen(_nombre: string, _contenido: Uint8Array): ResultadoImagen {
  throw new Error('sin implementar');
}
