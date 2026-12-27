// Sobre el Worker compilado: el panel todavía no existe para nadie y la versión publicada se puede
// consultar.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

describe('panel cerrado', () => {
  it('RNF-12 /admin y su API responden 404 sin caché, con las cabeceras de seguridad', async () => {
    for (const ruta of ['/admin', '/admin/', '/admin/usuarios', '/api/admin', '/api/admin/x']) {
      for (const metodo of ['GET', 'POST']) {
        const respuesta = await fetch(URL_BASE + ruta, {
          method: metodo,
          redirect: 'manual',
          headers: { 'cf-access-jwt-assertion': 'inventado' },
        });
        const caso = `${metodo} ${ruta}`;
        assert.equal(respuesta.status, 404, caso);
        assert.match(respuesta.headers.get('cache-control'), /^no-store/, caso);
        assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff', caso);
        assert.equal(respuesta.headers.get('x-robots-tag'), 'noindex', caso);
      }
    }
  });

  // El servidor de archivos distingue mayúsculas: estas variantes no llegan al Worker. Por eso
  // ningún archivo del panel puede quedar publicado.
  it('RNF-12 con otras mayúsculas tampoco hay nada', async () => {
    for (const ruta of ['/ADMIN', '/Admin/usuarios', '/API/admin']) {
      const respuesta = await fetch(URL_BASE + ruta, { redirect: 'manual' });
      assert.equal(respuesta.status, 404, ruta);
      assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff', ruta);
    }
  });

  it('publica la versión del contenido y nada más', async () => {
    const respuesta = await fetch(`${URL_BASE}/version.json`);
    assert.equal(respuesta.status, 200);
    assert.deepEqual(await respuesta.json(), { version: 0 });
  });
});
