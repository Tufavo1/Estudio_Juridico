// Comprueba que la compilación falle con contenido que no se puede publicar.

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { after, describe, it } from 'node:test';
import { PESO_MAXIMO_IMAGEN } from '../../src/lib/imagenes.ts';
import { crearCopia } from '../helpers/copia.mjs';

const copias = [];
after(() => copias.forEach((copia) => copia.eliminar()));

/** Compila una copia alterada, que debe fallar, y devuelve lo que se informó. */
function fallo(alterar) {
  const copia = crearCopia();
  copias.push(copia);
  alterar(copia);
  try {
    copia.compilar();
  } catch (error) {
    return `${error.stdout}${error.stderr}`;
  }
  assert.fail('La compilación debió fallar.');
}

// El nombre de la imagen se lee del contenido, porque cambia con la que se suba en el panel.
const NOMBRE = /^imagen:.*\/(imagen[\w-]*\.\w+)/m.exec(
  readFileSync('src/content/areas/familia.md', 'utf8'),
)[1];
const imagen = (copia) => copia.ruta(`src/assets/contenido/areas/familia/${NOMBRE}`);

// Cada caso altera una copia del proyecto.
describe('Contenido que no se puede publicar', () => {
  it('rechaza una imagen de más de 5 MB', () => {
    const informe = fallo((copia) => {
      const grande = Buffer.concat([readFileSync(imagen(copia)), Buffer.alloc(PESO_MAXIMO_IMAGEN)]);
      writeFileSync(imagen(copia), grande);
    });
    assert.match(informe, new RegExp(`familia.${NOMBRE}: La imagen no puede pesar más de 5 MB\\.`));
  });

  it('rechaza un archivo que no es JPG, PNG, WebP ni AVIF, aunque se llame así', () => {
    const informe = fallo((copia) => writeFileSync(imagen(copia), '<svg></svg>'));
    assert.match(informe, new RegExp(`familia.${NOMBRE}: Usa una imagen JPG, PNG, WebP o AVIF\\.`));
  });

  it('explica la entrevista incompleta', () => {
    const informe = fallo((copia) => {
      const ruta = copia.ruta('src/content/portada/index.yaml');
      const original = readFileSync(ruta, 'utf8');
      // Sirve para las dos formas de YAML: en bloque o entre llaves, donde queda la coma.
      const sinEnlace = original.replace(/('?enlace'?:)[^\n]*?(,?)$/m, "$1 ''$2");
      assert.notEqual(sinEnlace, original);
      writeFileSync(ruta, sinEnlace);
    });
    assert.match(informe, /La entrevista está incompleta: falta enlace/);
  });

  it('no publica el sitio real con datos de ejemplo, y dice cuáles', () => {
    const informe = fallo((copia) => {
      const sitio = copia.ruta('src/lib/sitio.ts');
      writeFileSync(sitio, readFileSync(sitio, 'utf8').replace('maqueta: true', 'maqueta: false'));
    });
    assert.match(informe, /No se puede publicar/);
    assert.match(informe, /src\/content\/ajustes\/index\.yaml: .*ficticia/);
    assert.doesNotMatch(informe, /ejemplo-borrador/);
    assert.match(informe, /X-Robots-Tag/);
  });
});
