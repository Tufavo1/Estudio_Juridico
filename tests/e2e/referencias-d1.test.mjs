// Ocultar un área o un perfil que un artículo usa da el mismo sitio desde la base que desde los
// archivos, y no queda ningún enlace a una página que no existe.

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { leerIniciales, sembrar } from '../../src/lib/d1/semilla.ts';
import { SALIDA } from '../helpers/compilado.mjs';
import { crearCopia } from '../helpers/copia.mjs';
import { crearD1 } from '../helpers/d1.mjs';

const copia = crearCopia();
let base;

/** Las páginas publicadas y su contenido. */
function paginas() {
  const raiz = copia.ruta(SALIDA);
  return new Map(
    readdirSync(raiz, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && /\.(html|xml|json)$/.test(e.name))
      .map((e) => join(e.parentPath, e.name))
      .filter((ruta) => !ruta.endsWith('version.json'))
      .map((ruta) => [relative(raiz, ruta), readFileSync(ruta, 'utf8')]),
  );
}

/** Enlaces internos a áreas, equipo y artículos que no tienen página. */
const rotos = (salida) =>
  [...salida].flatMap(([pagina, texto]) =>
    [...texto.matchAll(/href="\/((?:areas|equipo|articulos)\/[\w-]+)"/g)]
      .filter(([, ruta]) => !existsSync(join(copia.ruta(SALIDA), `${ruta}.html`)))
      .map(([, ruta]) => `${pagina} -> ${ruta}`),
  );

/** Oculta las mismas entradas en los archivos y en la base, y compila de las dos formas. */
async function compilarSin(ocultas) {
  for (const [archivo, campo] of ocultas) {
    const ruta = copia.ruta(`src/content/${archivo}`);
    const texto = readFileSync(ruta, 'utf8');
    writeFileSync(ruta, texto.replace(new RegExp(`^${campo}: true$`, 'm'), `${campo}: false`));
  }
  copia.compilar();
  const archivos = paginas();
  assert.deepEqual(rotos(archivos), []);
  const { abrirLocal, consultaLocal } = await import('../../scripts/d1-local.mjs');
  const local = await abrirLocal(base.carpeta);
  for (const [archivo] of ocultas) {
    const [coleccion, nombre] = archivo.split('/');
    await consultaLocal(local.db)(
      "UPDATE contenido SET estado = 'oculto' WHERE coleccion = ?1 AND slug = ?2",
      [coleccion, nombre.replace(/\.md$/, '')],
    );
  }
  await local.cerrar();
  copia.compilar({ ORIGEN_CONTENIDO: 'd1', D1_LOCAL: base.carpeta });
  return { archivos, desdeD1: paginas() };
}

before(async () => {
  base = await crearD1();
  await sembrar(base.consultar, leerIniciales(copia.ruta('src')));
  await base.soltar();
});
after(async () => {
  await base.cerrar();
  copia.eliminar();
});

describe('referencias a entradas ocultas', () => {
  it('área y persona que un artículo usa: mismo sitio y sin enlaces rotos', async () => {
    const { archivos, desdeD1 } = await compilarSin([
      ['areas/penal.md', 'publicada'],
      ['equipo/socia-b.md', 'visible'],
    ]);
    assert.ok(!desdeD1.has('areas/penal.html'));
    assert.deepEqual(rotos(desdeD1), []);
    assert.deepEqual([...desdeD1].sort(), [...archivos].sort());
  });

  it('todo el equipo oculto: la compilación desde la base sigue saliendo igual', async () => {
    const { archivos, desdeD1 } = await compilarSin([
      ['equipo/socio-a.md', 'visible'],
      ['equipo/socio-c.md', 'visible'],
    ]);
    assert.deepEqual(rotos(desdeD1), []);
    assert.deepEqual([...desdeD1].sort(), [...archivos].sort());
  });
});
