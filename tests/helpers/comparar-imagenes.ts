// Comparación de capturas punto por punto, para la regresión visual.

import sharp from 'sharp';

/** Diferencia de un canal a partir de la cual un punto cuenta como distinto. */
const TONO = 16;
/** Parte de puntos distintos que se tolera, por el suavizado de bordes. */
const PARTE = 0.001;

export type Comparacion =
  { iguales: true; parte: number } | { iguales: false; parte?: number; motivo: string };

// Decodifica la imagen a una matriz de colores sin transparencia.
const puntos = (imagen: Buffer) =>
  sharp(imagen).removeAlpha().raw().toBuffer({ resolveWithObject: true });

/** Indica si dos imágenes son iguales dentro de la tolerancia. */
export async function compararImagenes(referencia: Buffer, actual: Buffer): Promise<Comparacion> {
  const [a, b] = await Promise.all([puntos(referencia), puntos(actual)]);
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) {
    const medida = ({ width, height }: { width: number; height: number }) => `${width}x${height}`;
    return { iguales: false, motivo: `tamaño ${medida(a.info)} frente a ${medida(b.info)}` };
  }
  let distintos = 0;
  for (let i = 0; i < a.data.length; i += 3) {
    if ([0, 1, 2].some((c) => Math.abs(a.data[i + c]! - b.data[i + c]!) > TONO)) distintos += 1;
  }
  const parte = distintos / (a.data.length / 3);
  if (parte <= PARTE) return { iguales: true, parte };
  return { iguales: false, parte, motivo: `${(parte * 100).toFixed(2)} % de puntos distintos` };
}
