// Pruebas de la validación de imágenes.

import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { PESO_MAXIMO_IMAGEN, validarImagen } from '../../src/lib/imagenes';

// Firmas de cada formato y archivos de mentira.
const JPG = [0xff, 0xd8, 0xff, 0xe0];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP = [...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP')];

const archivo = (firma: number[], peso = 100) => {
  const contenido = new Uint8Array(peso);
  contenido.set(firma.slice(0, peso));
  return contenido;
};

// Un AVIF verdadero, generado al momento, y la cabecera de una foto HEIC de teléfono.
const AVIF = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#406080' } })
  .avif()
  .toBuffer();
const caja = (tipo: string, ...marcas: string[]) => {
  const cuerpo = Buffer.from(`${tipo}\0\0\0\0${marcas.join('')}`);
  const salida = Buffer.concat([Buffer.alloc(4), Buffer.from('ftyp'), cuerpo]);
  salida.writeUInt32BE(salida.length, 0);
  return salida;
};
const HEIC = Buffer.concat([caja('heic', 'mif1', 'heic'), AVIF.subarray(AVIF.readUInt32BE(0))]);
const AVIF_ANIMADO = Buffer.concat([
  caja('avis', 'avis', 'msf1'),
  AVIF.subarray(AVIF.readUInt32BE(0)),
]);
const ERROR_TIPO = 'Usa una imagen JPG, PNG, WebP o AVIF.';

// Peso, extensión y firma.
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
      error: ERROR_TIPO,
    });
  });

  it.each([
    ['foto.avif', AVIF],
    ['FOTO.AVIF', AVIF],
    ['animada.avif', AVIF_ANIMADO],
  ])('PU-25 acepta %s por su contenido', (nombre, contenido) => {
    expect(validarImagen(nombre, contenido)).toEqual({ ok: true, tipo: 'avif' });
  });

  it.each([
    ['una foto HEIC renombrada', 'foto.avif', HEIC],
    ['una foto HEIC', 'foto.heic', HEIC],
    ['un AVIF cortado a la mitad', 'foto.avif', AVIF.subarray(0, AVIF.length / 2)],
    ['solo la cabecera de un AVIF', 'foto.avif', AVIF.subarray(0, AVIF.readUInt32BE(0))],
    ['un AVIF llamado .jpg', 'foto.jpg', AVIF],
    ['un JPG llamado .avif', 'foto.avif', Buffer.from(JPG)],
  ])('PU-25 rechaza %s', (_caso, nombre, contenido) => {
    expect(validarImagen(nombre, contenido)).toEqual({ ok: false, error: ERROR_TIPO });
  });

  it('PU-25 rechaza un AVIF de más de 5 MB', () => {
    const pesado = Buffer.concat([AVIF, Buffer.alloc(PESO_MAXIMO_IMAGEN)]);
    expect(validarImagen('foto.avif', pesado)).toEqual({
      ok: false,
      error: 'La imagen no puede pesar más de 5 MB.',
    });
  });

  it('PU-25 rechaza un archivo vacío', () => {
    expect(validarImagen('foto.jpg', new Uint8Array()).ok).toBe(false);
  });
});
