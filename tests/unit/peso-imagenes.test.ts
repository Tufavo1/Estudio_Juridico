// Límites de peso de las imágenes publicadas.

import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { ajustarPeso, categoriaDe, limiteDe, LIMITES } from '../../src/lib/peso-imagenes';

// Ruido puro: lo que peor se comprime, con datos de cámara para revisar que no pasen.
const ruido = (formato: 'webp' | 'avif' | 'jpeg') => {
  const puntos = { width: 1200, height: 800, channels: 3 as const };
  const imagen = sharp(randomBytes(1200 * 800 * 3), { raw: puntos }).withExif({
    IFD0: { Copyright: 'Marca de prueba' },
  });
  return imagen.toFormat(formato, { quality: 95 }).toBuffer();
};

describe('peso de las imágenes', () => {
  it.each([
    ['portada-ancha.Ab1.webp', 'portada'],
    ['portada-compartir.Ab1.jpg', 'portada'],
    ['foto-muestra.Ab1.avif', 'retrato'],
    ['foto.Ab1.webp', 'retrato'],
    ['imagen-muestra.Ab1.webp', 'contenido'],
    ['imagenNosotros.Ab1.webp', 'contenido'],
  ])('%s es de %s', (nombre, categoria) => {
    expect(categoriaDe(nombre)).toBe(categoria);
    expect(limiteDe(nombre)).toBe(LIMITES[categoria as keyof typeof LIMITES]);
  });

  it('usa 350, 150 y 200 KB', () => {
    expect(LIMITES).toEqual({ portada: 350 * 1024, contenido: 150 * 1024, retrato: 200 * 1024 });
  });

  it.each(['webp', 'avif', 'jpeg'] as const)(
    'baja una %s pesada hasta el límite, en su formato y sin metadatos',
    async (formato) => {
      const original = await ruido(formato);
      expect(original.length).toBeGreaterThan(LIMITES.contenido);
      const salida = await ajustarPeso(original, LIMITES.contenido);
      expect(salida.length).toBeLessThanOrEqual(LIMITES.contenido);
      const datos = await sharp(salida).metadata();
      expect(datos.format).toBe((await sharp(original).metadata()).format);
      expect(datos.exif).toBeUndefined();
    },
    60_000,
  );

  it('no toca una imagen que ya cumple', async () => {
    const chica = await sharp({
      create: { width: 40, height: 40, channels: 3, background: '#406080' },
    })
      .webp()
      .toBuffer();
    expect(await ajustarPeso(chica, LIMITES.contenido)).toBe(chica);
  });
});
