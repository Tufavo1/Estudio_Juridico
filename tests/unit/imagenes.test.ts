import { describe, expect, it } from 'vitest';
import { PESO_MAXIMO_IMAGEN, validarImagen } from '../../src/lib/imagenes';

const JPG = [0xff, 0xd8, 0xff, 0xe0];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP = [...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP')];

const archivo = (firma: number[], peso = 100) => {
  const contenido = new Uint8Array(peso);
  contenido.set(firma.slice(0, peso));
  return contenido;
};

describe('validarImagen', () => {
  it.each([
    ['foto.jpg', JPG, 'jpg'],
    ['FOTO.JPEG', JPG, 'jpg'],
    ['foto.png', PNG, 'png'],
    ['foto.final.webp', WEBP, 'webp'],
  ])('PU-25 acepta %s', (nombre, firma, tipo) => {
    expect(validarImagen(nombre, archivo(firma))).toEqual({ ok: true, tipo });
  });

  it('PU-25 acepta un archivo de exactamente 5 MB', () => {
    expect(validarImagen('a.png', archivo(PNG, PESO_MAXIMO_IMAGEN)).ok).toBe(true);
  });

  it('PU-25 rechaza un archivo de más de 5 MB', () => {
    expect(validarImagen('a.png', archivo(PNG, PESO_MAXIMO_IMAGEN + 1))).toEqual({
      ok: false,
      error: 'La imagen no puede pesar más de 5 MB.',
    });
  });

  it.each([
    ['foto.gif', [...Buffer.from('GIF89a')]],
    ['dibujo.svg', [...Buffer.from('<svg onload=alert(1)>')]],
    ['foto', JPG],
    ['foto.jpg.exe', JPG],
    ['foto.jpg', [...Buffer.from('<script>')]],
    ['foto.png', JPG],
    ['foto.webp', [...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WAVE')]],
  ])('PU-25 rechaza %s cuando la extensión o la firma no corresponden', (nombre, firma) => {
    expect(validarImagen(nombre, archivo(firma))).toEqual({
      ok: false,
      error: 'Usa una imagen JPG, PNG o WebP.',
    });
  });

  it('PU-25 rechaza un archivo vacío', () => {
    expect(validarImagen('foto.jpg', new Uint8Array()).ok).toBe(false);
  });
});
