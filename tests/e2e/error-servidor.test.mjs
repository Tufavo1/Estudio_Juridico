import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { encabezadosSeguridad } from '../../src/lib/seguridad.ts';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Ruta que solo existe durante esta prueba, para provocar un error que nadie atrapa.
const RUTA = 'src/pages/api/fallo-de-prueba.ts';
const compilar = () => execFileSync('npm', ['run', 'build'], { stdio: 'pipe' });

let detener;
before(async () => {
  writeFileSync(
    RUTA,
    `export const prerender = false;
export const ALL = () => {
  throw new Error('detalle interno de la prueba');
};
`,
  );
  compilar();
  detener = await iniciarVistaPrevia([]);
});

after(() => {
  detener?.();
  rmSync(RUTA);
  compilar();
});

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
    assert.doesNotMatch(html, /detalle interno/);
  });
});
