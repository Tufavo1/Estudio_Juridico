// Límite de peso y tipos admitidos.
// Validación de las imágenes subidas: peso, extensión y firma del archivo.

export const PESO_MAXIMO_IMAGEN = 5 * 1024 * 1024;

type Tipo = 'jpg' | 'png' | 'webp' | 'avif';
export type ResultadoImagen = { ok: true; tipo: Tipo } | { ok: false; error: string };

const tieneBytes = (contenido: Uint8Array, desde: number, firma: number[]) =>
  firma.every((byte, i) => contenido[desde + i] === byte);

const ascii = (texto: string) => Array.from(texto, (letra) => letra.charCodeAt(0));

const texto = (contenido: Uint8Array, desde: number) =>
  String.fromCharCode(...contenido.subarray(desde, desde + 4));

/** Cajas de primer nivel del archivo, o null si alguna declara más bytes de los que hay. */
function cajas(contenido: Uint8Array): { tipo: string; fin: number }[] | null {
  const vista = new DataView(contenido.buffer, contenido.byteOffset, contenido.byteLength);
  const lista = [];
  for (let inicio = 0; inicio < contenido.length;) {
    if (inicio + 8 > contenido.length) return null;
    let largo = vista.getUint32(inicio);
    // El valor 1 indica un largo de 64 bits y el 0, que la caja llega hasta el final.
    if (largo === 1 && inicio + 16 <= contenido.length) {
      largo = Number(vista.getBigUint64(inicio + 8));
    } else if (largo === 0) largo = contenido.length - inicio;
    if (largo < 8 || inicio + largo > contenido.length) return null;
    lista.push({ tipo: texto(contenido, inicio + 4), fin: inicio + largo });
    inicio += largo;
  }
  return lista;
}

/**
 * AVIF comparte contenedor con HEIC: se exige la marca avif o avis en la caja ftyp, y que el
 * archivo esté completo, con su descripción y sus datos.
 */
function esAvif(contenido: Uint8Array): boolean {
  const lista = cajas(contenido);
  if (lista?.[0]?.tipo !== 'ftyp') return false;
  const marcas = [texto(contenido, 8)];
  for (let i = 16; i + 4 <= lista[0].fin; i += 4) marcas.push(texto(contenido, i));
  if (/^hei|^hev/.test(marcas[0]!) || !marcas.some((m) => m === 'avif' || m === 'avis')) {
    return false;
  }
  const tipos = lista.map((caja) => caja.tipo);
  return tipos.includes('mdat') && (tipos.includes('meta') || tipos.includes('moov'));
}

// Primeros bytes que identifican cada formato (magic numbers), sin confiar en la extensión.
const FIRMAS: Record<Tipo, (contenido: Uint8Array) => boolean> = {
  jpg: (c) => tieneBytes(c, 0, [0xff, 0xd8, 0xff]),
  png: (c) => tieneBytes(c, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  webp: (c) => tieneBytes(c, 0, ascii('RIFF')) && tieneBytes(c, 8, ascii('WEBP')),
  avif: esAvif,
};

const EXTENSIONES: Record<string, Tipo> = {
  jpg: 'jpg',
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
};

/**
 * Revisa extensión y contenido. No decodifica la imagen: si los datos internos están dañados, la
 * compilación falla al procesarla.
 */
export function validarImagen(nombre: string, contenido: Uint8Array): ResultadoImagen {
  if (contenido.length > PESO_MAXIMO_IMAGEN) {
    return { ok: false, error: 'La imagen no puede pesar más de 5 MB.' };
  }
  const extension = /\.([a-z]+)$/i.exec(nombre)?.[1]?.toLowerCase() ?? '';
  const tipo = EXTENSIONES[extension];
  if (!tipo || !FIRMAS[tipo](contenido)) {
    return { ok: false, error: 'Usa una imagen JPG, PNG, WebP o AVIF.' };
  }
  return { ok: true, tipo };
}
