// Las fotos AVIF subidas en el panel se publican, con medidas y sin metadatos.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import sharp from 'sharp';
import { leer } from '../helpers/compilado.mjs';
import { crearCopia } from '../helpers/copia.mjs';

// La imagen se crea en la copia, con datos EXIF como los de una cámara.
let copia;
before(async () => {
  copia = crearCopia();
  const foto = await sharp({
    create: { width: 1200, height: 800, channels: 3, background: '#406080' },
  })
    .withExif({ IFD0: { Copyright: 'Marca de prueba en EXIF' } })
    .avif()
    .toBuffer();
  assert.ok((await sharp(foto).metadata()).exif, 'la foto de prueba no lleva EXIF');
  writeFileSync(copia.ruta('src/assets/contenido/areas/familia/prueba.avif'), foto);
  const area = copia.ruta('src/content/areas/familia.md');
  const texto = readFileSync(area, 'utf8');
  writeFileSync(area, texto.replace(/(^imagen: .*\/)imagen[\w-]*\.\w+/m, '$1prueba.avif'));
  copia.compilar();
});
after(() => copia?.eliminar());

describe('Fotos AVIF', () => {
  it('la página la muestra con ancho y alto', () => {
    const [imagen] = leer('areas/familia.html', copia.raiz).match(/<img\b[^>]*prueba[^>]*>/) ?? [];
    assert.ok(imagen, 'la página no muestra la foto');
    assert.match(imagen, /width="\d+"/);
    assert.match(imagen, /height="\d+"/);
  });

  it('lo publicado no lleva sus metadatos', async () => {
    const salida = copia.ruta('.cloudflare/output');
    const publicadas = readdirSync(salida, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && e.name.startsWith('prueba.'))
      .map((e) => join(e.parentPath, e.name));
    assert.ok(publicadas.length > 0);
    for (const ruta of publicadas) {
      const { exif, xmp, iptc } = await sharp(ruta).metadata();
      assert.deepEqual([exif, xmp, iptc], [undefined, undefined, undefined], ruta);
    }
  });
});
