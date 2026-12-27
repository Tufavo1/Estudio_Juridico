// El sitio compilado desde la base D1 local debe ser el mismo que el de los datos iniciales, sin
// borradores ni HTML peligroso, y una base que falla debe detener la compilación.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { leerIniciales, sembrar } from '../../src/lib/d1/semilla.ts';
import { SALIDA } from '../helpers/compilado.mjs';
import { crearCopia } from '../helpers/copia.mjs';
import { crearD1 } from '../helpers/d1.mjs';

const copia = crearCopia();
let base;
let iniciales;
let desdeD1;
let version;

/** Cada archivo publicado con su huella. */
function publicado() {
  const raiz = copia.ruta(SALIDA);
  return new Map(
    readdirSync(raiz, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => join(e.parentPath, e.name))
      .map((ruta) => [relative(raiz, ruta), readFileSync(ruta)]),
  );
}
const resumen = (archivos) =>
  [...archivos]
    .filter(([nombre]) => nombre !== 'version.json')
    .map(([nombre, datos]) => `${nombre} ${createHash('sha256').update(datos).digest('hex')}`)
    .sort();
const texto = (archivos) =>
  [...archivos]
    .filter(([nombre]) => /\.(html|xml|json|txt|js)$/.test(nombre))
    .map(([, datos]) => datos.toString())
    .join('\n');
const desdeLaBase = () => ({ ORIGEN_CONTENIDO: 'd1', D1_LOCAL: base.carpeta });

/** La compilación debe fallar y explicar por qué. */
function fallaCon(entorno, mensaje) {
  assert.throws(
    () => copia.compilar(entorno),
    (error) => mensaje.test(`${error.stdout}${error.stderr}`),
  );
}

before(async () => {
  base = await crearD1();
  await sembrar(base.consultar, leerIniciales(copia.ruta('src')));
  version = Number((await base.consultar('SELECT version FROM sitio'))[0].version);
  await base.soltar();
  copia.compilar();
  iniciales = publicado();
  copia.compilar(desdeLaBase());
  desdeD1 = publicado();
});

after(async () => {
  await base.cerrar();
  copia.eliminar();
});

describe('compilación desde D1', () => {
  it('publica exactamente los mismos archivos que los datos iniciales', () => {
    assert.ok(iniciales.size > 100);
    assert.deepEqual(resumen(desdeD1), resumen(iniciales));
  });

  it('deja un archivo público que solo dice la versión del contenido', () => {
    assert.deepEqual(JSON.parse(desdeD1.get('version.json')), { version });
    assert.deepEqual(JSON.parse(iniciales.get('version.json')), { version: 0 });
  });

  it('no incluye borradores ni entradas ocultas', () => {
    for (const salida of [iniciales, desdeD1]) {
      assert.doesNotMatch(
        texto(salida),
        /juicio oral penal|Recursos ante tribunales|area-no-publicada|ejemplo-borrador/,
      );
    }
  });

  it('publica lo editado en la base y limpia el HTML del texto', async () => {
    const otra = await abrir();
    await otra.consultar("UPDATE contenido SET cuerpo = cuerpo || ?1 WHERE slug = 'familia'", [
      '\n\nPárrafo nuevo de la base.<script>alert(1)</script>\n\n<img src=x onerror=alert(2)>\n\n[pulsa](javascript:alert(3))\n',
    ]);
    await otra.soltar();
    copia.compilar(desdeLaBase());
    const pagina = publicado().get('areas/familia.html').toString();
    assert.match(pagina, /Párrafo nuevo de la base/);
    // Lo escrito entre las etiquetas quitadas queda como texto, que no se ejecuta.
    assert.doesNotMatch(pagina, /<script>alert|onerror|javascript:|src="x"/);
  });

  it('falla con un mensaje claro si la base no tiene las tablas', async () => {
    const vacia = await crearD1({ migrada: false });
    await vacia.soltar();
    fallaCon({ ORIGEN_CONTENIDO: 'd1', D1_LOCAL: vacia.carpeta }, /No se pudo leer la base/);
    await vacia.cerrar();
  });

  it('falla si faltan las claves, sin usar los datos iniciales', () => {
    fallaCon({ ORIGEN_CONTENIDO: 'd1' }, /Faltan variables para leer la base/);
  });

  it('falla si el contenido llegó a medias', async () => {
    const otra = await abrir();
    await otra.consultar("DELETE FROM imagen_archivos WHERE ruta LIKE 'areas/familia/%'");
    await otra.soltar();
    fallaCon(desdeLaBase(), /falta la imagen/);
  });

  it('en Workers Builds exige declarar el origen', () => {
    fallaCon({ WORKERS_CI: '1', ORIGEN_CONTENIDO: '' }, /ORIGEN_CONTENIDO/);
  });

  it('en Workers Builds exige la clave de sitio de Turnstile', () => {
    fallaCon(
      { WORKERS_CI: '1', ORIGEN_CONTENIDO: 'iniciales', PUBLIC_TURNSTILE_CLAVE_SITIO: '' },
      /PUBLIC_TURNSTILE_CLAVE_SITIO/,
    );
  });
});

/** Reabre la base de la prueba para cambiarla. */
async function abrir() {
  const { abrirLocal, consultaLocal } = await import('../../scripts/d1-local.mjs');
  const local = await abrirLocal(base.carpeta);
  return { consultar: consultaLocal(local.db), soltar: local.cerrar };
}
