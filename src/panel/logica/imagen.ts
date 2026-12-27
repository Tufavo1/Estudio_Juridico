// Cuánto reducir una imagen antes de subirla. El dibujo lo hace quien llama, así se puede probar.

export const LIMITES = {
  original: { lado: 2400, bytes: 400 * 1024 },
  miniatura: { lado: 480, bytes: 100 * 1024 },
};

export function encajar(ancho: number, alto: number, lado: number) {
  const factor = Math.min(1, lado / Math.max(ancho, alto));
  return {
    ancho: Math.max(1, Math.round(ancho * factor)),
    alto: Math.max(1, Math.round(alto * factor)),
  };
}

type Archivo = { size: number; type: string };
export type Dibujar<A extends Archivo> = (
  ancho: number,
  alto: number,
  tipo: string,
  calidad: number,
) => Promise<A>;

const CALIDADES = [0.86, 0.76, 0.66, 0.56];

/** Primero baja la calidad y después el tamaño, hasta caber en el límite. */
export async function reducir<A extends Archivo>(
  ancho: number,
  alto: number,
  limite: { lado: number; bytes: number },
  dibujar: Dibujar<A>,
) {
  let tipo = 'image/webp';
  for (let lado = limite.lado; lado >= 64; lado = Math.floor(lado * 0.8)) {
    const medida = encajar(ancho, alto, lado);
    for (const calidad of CALIDADES) {
      let archivo = await dibujar(medida.ancho, medida.alto, tipo, calidad);
      if (archivo.type !== tipo) {
        tipo = 'image/jpeg';
        archivo = await dibujar(medida.ancho, medida.alto, tipo, calidad);
      }
      if (archivo.size <= limite.bytes) return { ...medida, archivo };
    }
  }
  throw new Error('La imagen es demasiado pesada. Prueba con otra.');
}
