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

const imagen = (copia) => copia.ruta('src/assets/contenido/areas/familia/imagen.webp');

describe('Contenido que no se puede publicar', () => {
  it('rechaza una imagen de más de 5 MB', () => {
    const informe = fallo((copia) => {
      const grande = Buffer.concat([readFileSync(imagen(copia)), Buffer.alloc(PESO_MAXIMO_IMAGEN)]);
      writeFileSync(imagen(copia), grande);
    });
    assert.match(informe, /familia[\\/]imagen\.webp: La imagen no puede pesar más de 5 MB\./);
  });

  it('rechaza un archivo que no es JPG, PNG ni WebP, aunque se llame así', () => {
    const informe = fallo((copia) => writeFileSync(imagen(copia), '<svg></svg>'));
    assert.match(informe, /familia[\\/]imagen\.webp: Usa una imagen JPG, PNG o WebP\./);
  });

  it('explica la entrevista incompleta', () => {
    const informe = fallo((copia) => {
      const ruta = copia.ruta('src/content/portada/index.yaml');
      const original = readFileSync(ruta, 'utf8');
      const sinEnlace = original.replace(/('?enlace'?:).*$/m, "$1 '',");
      assert.notEqual(sinEnlace, original);
      writeFileSync(ruta, sinEnlace);
    });
    assert.match(informe, /La entrevista está incompleta: falta enlace/);
  });
});
