// Pruebas del teléfono, el enlace y el código QR.

import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { enlaceWhatsapp, normalizarTelefono, qrSvg } from '../../src/lib/whatsapp';

/** Reconstruye los módulos oscuros a partir del trazo del SVG que genera `qrcode`. */
// Comprueban que los cuadros del SVG coincidan con los del código esperado.
function modulosDelSvg(svg: string): { lado: number; oscuros: string[] } {
  const margen = 4;
  const lado = Number(/viewBox="0 0 (\d+) \d+"/.exec(svg)?.[1]) - margen * 2;
  const trazo = /stroke="#000000" d="([^"]+)"/.exec(svg)?.[1] ?? '';
  const oscuros: string[] = [];
  let x = 0;
  let y = 0;
  for (const [, orden, valores = ''] of trazo.matchAll(/([Mmh])([\d. -]+)/g)) {
    const [a = 0, b = 0] = valores.trim().split(/[ ]+/).map(Number);
    if (orden === 'M') [x, y] = [a, b];
    else if (orden === 'm') [x, y] = [x + a, y + b];
    else
      for (let i = 0; i < a; i += 1, x += 1)
        oscuros.push(`${Math.floor(y) - margen},${x - margen}`);
  }
  return { lado, oscuros: oscuros.sort() };
}

function modulosEsperados(texto: string): { lado: number; oscuros: string[] } {
  const { size, data } = QRCode.create(texto, { errorCorrectionLevel: 'M' }).modules;
  const oscuros: string[] = [];
  data.forEach((valor, i) => {
    if (valor) oscuros.push(`${Math.floor(i / size)},${i % size}`);
  });
  return { lado: size, oscuros: oscuros.sort() };
}

// Formatos de teléfono.
describe('normalizarTelefono', () => {
  it.each([
    '912345678',
    '9 1234 5678',
    '+56912345678',
    '+56 9 1234 5678',
    '56912345678',
    ' (+56) 9-1234-5678 ',
  ])('PU-05 normaliza "%s"', (telefono) => {
    expect(normalizarTelefono(telefono)).toBe('+56912345678');
  });

  it.each([
    '',
    '812345678',
    '91234567',
    '9123456789',
    '+54912345678',
    '9 1234 567a',
    '++56912345678',
    '9+12345678',
    '[Por definir]',
  ])('PU-05 rechaza "%s"', (telefono) => {
    expect(normalizarTelefono(telefono)).toBeNull();
  });
});

// Enlace y mensaje codificado.
describe('enlaceWhatsapp', () => {
  it('PU-14 usa el número normalizado y codifica el mensaje', () => {
    expect(enlaceWhatsapp('+56 9 1234 5678', 'Hola, ¿atienden? & más #1')).toBe(
      'https://wa.me/56912345678?text=Hola%2C%20%C2%BFatienden%3F%20%26%20m%C3%A1s%20%231',
    );
  });

  it('PU-14 no arma un enlace con un número sin definir', () => {
    expect(enlaceWhatsapp('[Por definir]', 'Hola')).toBeNull();
  });
});

// Contenido del código QR.
describe('qrSvg', () => {
  const enlace = 'https://wa.me/56912345678?text=Hola';

  it('PU-15 el QR contiene el mismo enlace del botón', async () => {
    const svg = await qrSvg(enlace);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(modulosDelSvg(svg)).toEqual(modulosEsperados(enlace));
  });

  it('PU-15 el QR de otro enlace es distinto', async () => {
    const svg = await qrSvg(`${enlace}!`);
    expect(modulosDelSvg(svg)).not.toEqual(modulosEsperados(enlace));
  });
});
