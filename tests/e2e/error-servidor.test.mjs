// Comprueba la respuesta ante un error inesperado del servidor.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { encabezadosSeguridad } from '../../src/lib/seguridad.ts';
import { crearCopia } from '../helpers/copia.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Ruta que solo existe en una copia del proyecto, para provocar un error que nadie atrapa.
let copia;
let detener;
before(async () => {
  copia = crearCopia();
  writeFileSync(
    copia.ruta('src/pages/api/fallo-de-prueba.ts'),
    `export const prerender = false;
export const ALL = () => {
  throw new Error('detalle interno de la prueba');
};
`,
  );
  copia.compilar();
  detener = await iniciarVistaPrevia({ raiz: copia.raiz, salida: [] });
});

after(() => {
  detener?.();
  copia?.eliminar();
});

// Página de error y ausencia de detalles internos.
describe('Error inesperado del servidor', () => {
  it('RNF-23 responde 500 con la página del sitio y sin detalles internos', async () => {
    const respuesta = await fetch(`${URL_BASE}/api/fallo-de-prueba`);
    assert.equal(respuesta.status, 500);
    for (const nombre of Object.keys(encabezadosSeguridad())) {
      assert.ok(respuesta.headers.get(nombre), `falta ${nombre}`);
    }
    const html = await respuesta.text();
    assert.match(html, /<h1[^>]*>Algo falló de nuestro lado<\/h1>/);
    assert.match(html, /href="\/"/);
    assert.match(html, /href="\/contacto"/);
    // La página promete WhatsApp, así que trae el enlace real.
    assert.match(html, /href="https:\/\/wa\.me\/\d+/);
    assert.doesNotMatch(html, /detalle interno/);
  });
});
