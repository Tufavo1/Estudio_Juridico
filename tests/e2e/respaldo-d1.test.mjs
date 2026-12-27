// Respaldo con el Worker compilado: restaurado en una base vacía, el sitio compila igual.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { SALIDA } from '../helpers/compilado.mjs';
import { crearCopia } from '../helpers/copia.mjs';
import { iniciarCompilado } from '../helpers/panel-compilado.mjs';

let origen;
let destino;
let copia;

before(async () => {
  origen = await iniciarCompilado();
  destino = await iniciarCompilado({ sembrada: false });
  copia = crearCopia();
});
after(async () => {
  await origen?.cerrar();
  await destino?.cerrar();
  copia?.eliminar();
});

const cambio = (json) => ({
  method: 'POST',
  body: JSON.stringify(json),
  headers: {
    'content-type': 'application/json',
    origin: 'https://estudio.example',
    'sec-fetch-site': 'same-origin',
    'x-panel': '1',
  },
});

async function datos(panel, ruta, opciones) {
  const respuesta = await panel.pedir(ruta, opciones);
  const cuerpo = await respuesta.json();
  assert.equal(respuesta.status, 200, `${ruta}: ${JSON.stringify(cuerpo)}`);
  return cuerpo;
}

/** El mismo recorrido que hará la pantalla: bajar todo por partes y subirlo por partes. */
async function copiar() {
  const indice = await datos(origen, '/api/admin/respaldo');
  for (const ruta of indice.imagenes) {
    const imagen = await datos(origen, `/api/admin/respaldo/imagen?ruta=${ruta}`);
    await datos(destino, '/api/admin/respaldo/restaurar/imagen', cambio(imagen));
  }
  for (const { coleccion, slug } of indice.entradas) {
    const entrada = await datos(origen, `/api/admin/respaldo/entrada/${coleccion}/${slug}`);
    await datos(destino, '/api/admin/respaldo/restaurar/entrada', cambio(entrada));
  }
  return indice;
}

/** Compila desde la base de un panel y devuelve la huella de cada archivo. */
async function compilar(panel) {
  await panel.soltar();
  copia.compilar({ ORIGEN_CONTENIDO: 'd1', D1_LOCAL: panel.carpeta });
  const raiz = copia.ruta(SALIDA);
  return readdirSync(raiz, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name !== 'version.json')
    .map((e) => join(e.parentPath, e.name))
    .map((ruta) => [relative(raiz, ruta), readFileSync(ruta)])
    .map(([ruta, contenido]) => `${ruta} ${createHash('sha256').update(contenido).digest('hex')}`)
    .sort();
}

describe('respaldo y restauración', () => {
  it('en una base vacía da el mismo sitio', async () => {
    await origen.consultar("UPDATE imagenes SET alt = 'Descripción ficticia'");
    const indice = await copiar();
    assert.ok(indice.entradas.length > 10 && indice.imagenes.length > 5);
    const filas = (panel, sql) => panel.consultar(sql);
    for (const sql of [
      'SELECT coleccion, slug, estado, orden, datos, cuerpo FROM contenido ORDER BY 1, 2',
      'SELECT ruta, alt FROM imagenes ORDER BY ruta',
      'SELECT ruta, ancho, alto, bytes, huella FROM imagen_archivos ORDER BY ruta, ancho',
    ]) {
      assert.deepEqual(await filas(destino, sql), await filas(origen, sql), sql);
    }
    assert.deepEqual(await compilar(destino), await compilar(origen));
  });
});
