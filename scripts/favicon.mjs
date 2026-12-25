// Genera el favicon provisional con las iniciales del Estudio, blanco sobre azul marino.

import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#14233f"/><text x="32" y="43" text-anchor="middle" font-family="Georgia, 'Source Serif 4', serif" font-size="30" font-weight="600" fill="#fff">AL</text></svg>\n`;
await writeFile('public/favicon.svg', svg);
const png = (lado) =>
  sharp(Buffer.from(svg), { density: (72 * lado) / 64 })
    .resize(lado, lado)
    .png()
    .toBuffer();
await writeFile('public/favicon-96.png', await png(96));
await writeFile(
  'public/apple-touch-icon.png',
  await sharp(await png(180))
    .flatten({ background: '#14233f' })
    .toBuffer(),
);
// Un ICO puede llevar un PNG dentro: cabecera, una entrada y la imagen.
const icono = await png(32);
const cabecera = Buffer.alloc(22);
cabecera.writeUInt16LE(1, 2);
cabecera.writeUInt16LE(1, 4);
cabecera.set([32, 32], 6);
cabecera.writeUInt16LE(1, 10);
cabecera.writeUInt16LE(32, 12);
cabecera.writeUInt32LE(icono.length, 14);
cabecera.writeUInt32LE(22, 18);
await writeFile('public/favicon.ico', Buffer.concat([cabecera, icono]));
