// Pruebas de la comparación de capturas.

import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { compararImagenes } from '../helpers/comparar-imagenes.ts';

// Imagen de un solo color generada en memoria.
const lienzo = (ancho: number, alto: number, r: number) =>
  sharp({ create: { width: ancho, height: alto, channels: 3, background: { r, g: 0, b: 0 } } })
    .png()
    .toBuffer();

// Qué diferencias se toleran y cuáles se informan.
describe('comparación visual', () => {
  it('acepta imágenes iguales y diferencias de tono imperceptibles', async () => {
    const referencia = await lienzo(20, 20, 100);
    expect(await compararImagenes(referencia, referencia)).toMatchObject({ iguales: true });
    expect(await compararImagenes(referencia, await lienzo(20, 20, 108))).toMatchObject({
      iguales: true,
    });
  });

  it('rechaza un cambio de color y una parte distinta', async () => {
    const referencia = await lienzo(100, 100, 100);
    expect(await compararImagenes(referencia, await lienzo(100, 100, 200))).toMatchObject({
      iguales: false,
    });
    const parche = await sharp(referencia)
      .composite([{ input: await lienzo(10, 10, 255), left: 0, top: 0 }])
      .png()
      .toBuffer();
    expect(await compararImagenes(referencia, parche)).toMatchObject({ iguales: false });
  });

  it('rechaza un tamaño distinto', async () => {
    const resultado = await compararImagenes(await lienzo(20, 20, 0), await lienzo(20, 21, 0));
    expect(resultado).toEqual({ iguales: false, motivo: 'tamaño 20x20 frente a 20x21' });
  });
});
