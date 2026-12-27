// Sobre el Worker compilado: el panel se entrega solo con acceso, y lo de desarrollo no está.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { COMPILADO, iniciarCompilado, modulos } from '../helpers/panel-compilado.mjs';

let panel;
before(async () => {
  panel = await iniciarCompilado();
});
after(() => panel?.cerrar());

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

describe('panel compilado', () => {
  it('RNF-12 sin token o con uno falso no existe', async () => {
    for (const ruta of ['/admin', '/admin/panel.js', '/api/admin/sesion']) {
      assert.equal((await panel.pedir(ruta, { correo: null })).status, 404, ruta);
      const falso = { 'cf-access-jwt-assertion': 'a.b.c' };
      assert.equal((await panel.pedir(ruta, { correo: null, headers: falso })).status, 404, ruta);
    }
  });

  it('con acceso entrega la pantalla con una política sin excepciones', async () => {
    const pagina = await panel.pedir('/admin');
    assert.equal(pagina.status, 200);
    const csp = pagina.headers.get('content-security-policy');
    assert.match(csp, /default-src 'none'/);
    assert.doesNotMatch(csp, /unsafe|\*|https:/);
    assert.equal(pagina.headers.get('cache-control'), 'no-store');
    assert.equal(pagina.headers.get('x-robots-tag'), 'noindex');
    const html = await pagina.text();
    assert.doesNotMatch(html, /<style|<script(?![^>]*\ssrc=)|\sstyle=|\son\w+=/i);
    for (const [ruta, tipo] of [
      ['/admin/panel.js', 'text/javascript'],
      ['/admin/panel.css', 'text/css'],
    ]) {
      const archivo = await panel.pedir(ruta);
      assert.equal(archivo.status, 200, ruta);
      assert.match(archivo.headers.get('content-type'), new RegExp(tipo), ruta);
      assert.equal(archivo.headers.get('cache-control'), 'no-store', ruta);
    }
  });

  it('sin cuenta activa responde 403 y no muestra datos', async () => {
    const respuesta = await panel.pedir('/api/admin/sesion', { correo: 'otra@estudio.example' });
    assert.equal(respuesta.status, 403);
  });

  it('crea, sube una imagen y revisa todo antes de publicar', async () => {
    const creada = await panel.pedir(
      '/api/admin/contenido/areas',
      cambio({ datos: { titulo: 'Área de prueba' } }),
    );
    assert.equal(creada.status, 201, await creada.clone().text());
    const imagen = readFileSync('public/apple-touch-icon.png');
    const subida = await panel.pedir('/api/admin/imagenes?nombre=prueba', {
      method: 'POST',
      body: imagen,
      headers: { ...cambio({}).headers, 'content-type': 'image/png' },
    });
    assert.equal(subida.status, 201, await subida.clone().text());
    const { imagen: guardada } = await subida.json();
    const archivo = await panel.pedir(`/api/admin/imagenes/archivo?ruta=${guardada.ruta}`);
    assert.deepEqual(Buffer.from(await archivo.arrayBuffer()), imagen);
    let respuesta;
    let datos;
    for (let i = 0; i < 20; i += 1) {
      respuesta = await panel.pedir('/api/admin/publicar', cambio({}));
      datos = await respuesta.json();
      if (datos.estado !== 'revisando') break;
    }
    // El contenido inicial completo pasa la misma revisión que la compilación.
    assert.equal(datos.estado, 'publicando', JSON.stringify(datos));
  });

  it('cuenta una visita y entrega resumen, reportes y CSV', async () => {
    const visita = await panel.pedir('/api/visita', {
      correo: null,
      method: 'POST',
      body: JSON.stringify({ tipo: 'visita', ruta: '/', nuevo: true, ancho: 390 }),
      headers: { origin: 'https://estudio.example', 'user-agent': 'Mozilla/5.0 Firefox/140.0' },
    });
    assert.equal(visita.status, 204);
    const resumen = await (await panel.pedir('/api/admin/resumen')).json();
    assert.deepEqual(resumen.hoy, { visitas: 1, consultas: 0 });
    assert.match(resumen.medicionDesde, /^\d{4}-\d\d-\d\d$/);
    const reporte = await (await panel.pedir('/api/admin/reportes?dias=90')).json();
    assert.equal(reporte.porDia.length, 90);
    assert.equal(reporte.porDia.at(-1).dia, resumen.medicionDesde);
    assert.equal(reporte.ingresos.length, 1);
    const csv = await panel.pedir('/api/admin/reportes/csv?dias=7');
    assert.equal(csv.status, 200);
    assert.match(await csv.text(), /"Página","\/","1"/);
  });

  it('el ingreso simulado de desarrollo no está en lo que se publica', () => {
    const publicado = modulos()
      .map((archivo) => readFileSync(archivo, 'utf8'))
      .join();
    assert.match(publicado, /Panel del estudio/);
    assert.doesNotMatch(publicado, /INGRESO SIMULADO|panel_rol|administrador@estudio\.example/);
  });

  it('lo publicado no trae la elección de rol ni su cookie, ni marca sesiones simuladas', async () => {
    const publicado = modulos()
      .map((archivo) => readFileSync(archivo, 'utf8'))
      .join();
    assert.doesNotMatch(publicado, /\/entrar\?rol|Entrar como|panel_rol|simulado:(?:!0|true)/);
    const sesion = await panel.pedir('/api/admin/sesion');
    assert.equal('simulado' in (await sesion.json()), false);
    assert.doesNotMatch(sesion.headers.get('set-cookie') ?? '', /panel_rol/);
  });

  it('ningún archivo del panel queda entre los archivos públicos', () => {
    const carpeta = join(COMPILADO, 'assets');
    const publicos = readdirSync(carpeta, { recursive: true, withFileTypes: true }).filter((a) =>
      a.isFile(),
    );
    const delPanel = publicos.filter((archivo) => {
      const ruta = join(archivo.parentPath, archivo.name);
      return (
        /[\\/]admin([\\/.]|$)/i.test(ruta.slice(carpeta.length)) ||
        /Panel del estudio|api\/admin/.test(readFileSync(ruta, 'utf8'))
      );
    });
    assert.deepEqual(delPanel, []);
  });
});
