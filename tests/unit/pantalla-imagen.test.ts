// Reducción de imágenes en el navegador, dentro de los límites que acepta el servidor.

import { MINIATURA, ORIGINAL } from '../../src/lib/panel/imagenes';
import { describe, expect, it, vi } from 'vitest';
import { encajar, LIMITES, reducir } from '../../src/panel/logica/imagen';

const falso = (peso: (ancho: number, calidad: number) => number, tipo = 'image/webp') =>
  vi.fn(async (ancho: number, _alto: number, pedido: string, calidad: number) => ({
    size: peso(ancho, calidad),
    type: pedido === 'image/webp' ? tipo : pedido,
  }));

describe('medidas', () => {
  it('encaja el lado mayor sin agrandar', () => {
    expect(encajar(4000, 3000, 2400)).toEqual({ ancho: 2400, alto: 1800 });
    expect(encajar(3000, 6000, 2400)).toEqual({ ancho: 1200, alto: 2400 });
    expect(encajar(300, 200, 2400)).toEqual({ ancho: 300, alto: 200 });
    expect(encajar(5000, 1, 480)).toEqual({ ancho: 480, alto: 1 });
  });

  it('usa los límites del contrato', () => {
    expect(LIMITES).toEqual({
      original: { lado: 2400, bytes: 400 * 1024 },
      miniatura: { lado: 480, bytes: 100 * 1024 },
    });
  });
});

describe('peso', () => {
  it('baja la calidad antes que el tamaño', async () => {
    const dibujar = falso((_ancho, calidad) => (calidad > 0.7 ? 500_000 : 300_000));
    const r = await reducir(4000, 3000, LIMITES.original, dibujar);
    expect(r).toMatchObject({ ancho: 2400, alto: 1800 });
    expect(r.archivo.size).toBe(300_000);
  });

  it('si no alcanza, achica la imagen', async () => {
    const r = await reducir(
      4000,
      3000,
      LIMITES.original,
      falso((ancho) => ancho * 400),
    );
    expect(r.ancho).toBeLessThan(2400);
    expect(r.archivo.size).toBeLessThanOrEqual(LIMITES.original.bytes);
  });

  it('usa JPG cuando el navegador no sabe hacer WebP', async () => {
    const r = await reducir(
      100,
      100,
      LIMITES.original,
      falso(() => 10, 'image/png'),
    );
    expect(r.archivo.type).toBe('image/jpeg');
  });

  it('avisa si no hay forma de cumplir', async () => {
    await expect(
      reducir(
        100,
        100,
        LIMITES.original,
        falso(() => 1e9),
      ),
    ).rejects.toThrow('demasiado pesada');
  });
});

it('reduce hasta los mismos máximos que exige el servidor', () => {
  expect(LIMITES.original).toEqual(ORIGINAL);
  expect(LIMITES.miniatura).toEqual(MINIATURA);
});
