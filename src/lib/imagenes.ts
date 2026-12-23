export const PESO_MAXIMO_IMAGEN = 5 * 1024 * 1024;

type Tipo = 'jpg' | 'png' | 'webp';
export type ResultadoImagen = { ok: true; tipo: Tipo } | { ok: false; error: string };

const tieneBytes = (contenido: Uint8Array, desde: number, firma: number[]) =>
  firma.every((byte, i) => contenido[desde + i] === byte);

const ascii = (texto: string) => Array.from(texto, (letra) => letra.charCodeAt(0));

const FIRMAS: Record<Tipo, (contenido: Uint8Array) => boolean> = {
  jpg: (c) => tieneBytes(c, 0, [0xff, 0xd8, 0xff]),
  png: (c) => tieneBytes(c, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  webp: (c) => tieneBytes(c, 0, ascii('RIFF')) && tieneBytes(c, 8, ascii('WEBP')),
};

const EXTENSIONES: Record<string, Tipo> = { jpg: 'jpg', jpeg: 'jpg', png: 'png', webp: 'webp' };

/** Revisa extensión y firma. No comprueba que el resto del archivo esté sano. */
export function validarImagen(nombre: string, contenido: Uint8Array): ResultadoImagen {
  if (contenido.length > PESO_MAXIMO_IMAGEN) {
    return { ok: false, error: 'La imagen no puede pesar más de 5 MB.' };
  }
  const extension = /\.([a-z]+)$/i.exec(nombre)?.[1]?.toLowerCase() ?? '';
  const tipo = EXTENSIONES[extension];
  if (!tipo || !FIRMAS[tipo](contenido)) {
    return { ok: false, error: 'Usa una imagen JPG, PNG o WebP.' };
  }
  return { ok: true, tipo };
}
