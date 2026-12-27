// Peso máximo de cada imagen publicada. Lo que lo supera se vuelve a comprimir al compilar, así una
// foto pesada subida en el panel no vuelve lenta la página.

import sharp from 'sharp';

/** Límites por uso de la imagen. */
export const LIMITES = { portada: 350 * 1024, contenido: 150 * 1024, retrato: 200 * 1024 };

/** Archivos con un límite propio. Cada excepción se anota con su motivo. Hoy no hay ninguna. */
export const EXCEPCIONES: Record<string, { limite: number; motivo: string }> = {};

/** El uso se reconoce por el nombre con que el panel guarda el archivo. */
export function categoriaDe(nombre: string): keyof typeof LIMITES {
  if (/^portada-/.test(nombre)) return 'portada';
  if (/^foto[-_.]/.test(nombre)) return 'retrato';
  return 'contenido';
}

export const limiteDe = (nombre: string): number =>
  EXCEPCIONES[nombre]?.limite ?? LIMITES[categoriaDe(nombre)];

/**
 * Devuelve la imagen dentro del límite y en su mismo formato. Primero baja la calidad. Si no
 * basta, reduce el tamaño. La nueva copia no lleva metadatos.
 */
export async function ajustarPeso(original: Buffer, limite: number): Promise<Buffer> {
  if (original.length <= limite) return original;
  const { format, width = 0 } = await sharp(original).metadata();
  const formato = format === 'heif' ? 'avif' : format === 'jpeg' ? 'jpeg' : 'webp';
  // AVIF rinde más por punto de calidad que los otros dos.
  const calidades = formato === 'avif' ? [50, 40, 32] : [72, 62, 52, 42];
  for (let escala = 1; escala > 0.2; escala *= 0.85) {
    for (const quality of calidades) {
      const imagen = sharp(original).resize({ width: Math.round(width * escala) });
      const salida = await imagen[formato]({ quality }).toBuffer();
      if (salida.length <= limite) return salida;
    }
  }
  throw new Error(`No fue posible dejar la imagen bajo ${Math.round(limite / 1024)} KB.`);
}
