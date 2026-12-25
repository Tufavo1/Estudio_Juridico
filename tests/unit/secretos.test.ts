// Pruebas de la búsqueda de claves.

import { describe, expect, it } from 'vitest';
import { buscarSecretos } from '../../scripts/secretos.mjs';

// Las claves de ejemplo se arman al ejecutar, para que este archivo no dispare la búsqueda.
const de = (...partes: string[]) => partes.join('');
const letras = 'Ab1'.repeat(14);

// Formas de clave que deben detectarse.
describe('búsqueda de claves', () => {
  it.each([
    ['clave privada', de('-----BEGIN ', 'RSA PRIVATE KEY-----')],
    ['token de GitHub', de('ghp', '_', letras.slice(0, 36))],
    ['token de GitHub', de('github', '_pat_', letras)],
    ['clave de AWS', de('AKIA', 'ABCDEFGHIJKLMNOP')],
    ['clave de Google', de('AIza', letras.slice(0, 35))],
    ['secreto asignado', de('TURNSTILE_SECRET_KEY=', '0x4AAAAAAA', letras)],
    ['secreto asignado', de('api_key: "', letras, '"')],
    ['token de portador', de('Authorization: Bearer ', letras)],
    ['clave de Resend', de('re', '_', letras.slice(0, 8), '_', letras.slice(0, 24))],
  ])('PNF-10 detecta una %s', (tipo, linea) => {
    expect(buscarSecretos(`antes\n${linea}\ndespués`)).toEqual([{ linea: 2, tipo }]);
  });

  it.each([
    'CLOUDFLARE_API_TOKEN=${{ secrets.TOKEN }}',
    'TURNSTILE_SECRET_KEY=[Por definir]',
    'const token = formulario.dataset.pase;',
    "turnstileToken: 'pase-simulado',",
    'const re_de_video = /youtube/;',
    'RESEND_API_KEY=re_[Por definir]',
    '"integrity": "sha512-cEGMFiVFQeiSaqTgvt1zRTyqzU8hnbo6tsxBvrCW8ZxEHkieH9EuEvWrbkU"',
  ])('PNF-10 no confunde %s', (linea) => {
    expect(buscarSecretos(linea)).toEqual([]);
  });
});
