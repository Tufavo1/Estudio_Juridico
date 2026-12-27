// Papelera de imágenes: un editor las aparta y las recupera, pero solo quien administra las borra
// para siempre, y nunca una que esté en uso o en la versión aprobada.

import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AREA, HOOK, montarPanel, type Quien } from '../helpers/panel';

let panel: Awaited<ReturnType<typeof montarPanel>>;
let ruta: string;
const png = await sharp({
  create: { width: 40, height: 30, channels: 3, background: '#406080' },
})
  .png()
  .toBuffer();

const subir = async () =>
  (
    await panel.pedir('editor', 'POST', '/api/admin/imagenes?nombre=ficticia', {
      cuerpo: new Uint8Array(png),
      cabeceras: { 'content-type': 'image/png' },
    })
  ).datos.imagen.ruta as string;

beforeEach(async () => {
  panel = await montarPanel({ DEPLOY_HOOK: HOOK });
  ruta = await subir();
}, 60_000);
afterEach(() => panel?.cerrar());

const sobre = (metodo: string, sufijo: string) => (quien: Quien) =>
  panel.pedir(quien, metodo, `/api/admin/imagenes${sufijo}`, { json: { ruta } });
const aPapelera = sobre('POST', '/papelera');
const restaurar = sobre('POST', '/restaurar');
const borrar = sobre('DELETE', '');
const imagenes = () => panel.consultar('SELECT ruta FROM imagenes');
const enPapelera = async () =>
  (await panel.pedir('lector', 'GET', '/api/admin/imagenes')).datos.imagenes[0].papelera;
const crearArea = (imagen: string, estado = 'publicado') =>
  panel.pedir('editor', 'POST', '/api/admin/contenido/areas', {
    json: { datos: { ...AREA, imagen }, cuerpo: 'Ficticia.', estado },
  });

describe('quién puede', () => {
  it('un editor no borra para siempre y la imagen sigue', async () => {
    expect((await borrar('editor')).estado).toBe(403);
    await aPapelera('editor');
    expect((await borrar('editor')).estado).toBe(403);
    expect(await imagenes()).toHaveLength(1);
  });

  it.each([
    ['anonimo', 404, 404, 404],
    ['extrano', 403, 403, 403],
    ['suspendido', 403, 403, 403],
    ['lector', 403, 403, 403],
    ['editor', 200, 200, 403],
    ['administrador', 200, 200, 200],
    // La cuenta pendiente se activa al entrar y vale lo que diga su rol, aquí editor.
    ['pendiente', 200, 200, 403],
  ] as const)('%s: apartar %i, restaurar %i, borrar %i', async (quien, a, b, c) => {
    await panel.consultar("UPDATE usuarios SET rol = 'editor' WHERE estado = 'pendiente'");
    expect((await aPapelera(quien)).estado).toBe(a);
    expect((await restaurar(quien)).estado).toBe(b);
    await aPapelera('administrador');
    expect((await borrar(quien)).estado).toBe(c);
  });
});

describe('papelera', () => {
  it('aparta, recupera y borra para siempre, y todo queda anotado', async () => {
    expect((await borrar('administrador')).datos.mensaje).toMatch(/papelera/);
    expect((await restaurar('editor')).estado).toBe(409);
    expect((await aPapelera('editor')).estado).toBe(200);
    expect(await enPapelera()).toBe(true);
    expect((await aPapelera('editor')).estado).toBe(409);
    expect((await restaurar('editor')).estado).toBe(200);
    expect(await enPapelera()).toBe(false);
    await aPapelera('editor');
    expect((await borrar('administrador')).estado).toBe(200);
    expect(await imagenes()).toHaveLength(0);
    expect(await panel.consultar('SELECT 1 FROM imagen_archivos')).toHaveLength(0);
    expect(await panel.consultar('SELECT 1 FROM imagenes_papelera')).toHaveLength(0);
    expect((await aPapelera('editor')).estado).toBe(404);
    const acciones = await panel.consultar(
      'SELECT accion FROM actividad WHERE objeto = ?1 ORDER BY id',
      [ruta],
    );
    expect(acciones.map((a) => a['accion'])).toEqual([
      'subir imagen',
      'imagen a la papelera',
      'restaurar imagen',
      'imagen a la papelera',
      'borrar imagen',
    ]);
  });

  it('una imagen en uso no se aparta ni se borra', async () => {
    await crearArea(ruta, 'borrador');
    const r = await aPapelera('editor');
    expect(r.estado).toBe(409);
    expect(r.datos.mensaje).toContain('areas/area-ficticia');
    expect((await borrar('administrador')).estado).toBe(409);
    expect(await enPapelera()).toBe(false);
  });

  it('tampoco la que usa la versión aprobada que aún no está en línea', async () => {
    await panel.pedir('administrador', 'POST', '/api/admin/publicar');
    panel.sitio.version = Number(
      (await panel.consultar('SELECT version FROM sitio'))[0]!['version'],
    );
    await panel.pedir('editor', 'GET', '/api/admin/publicacion');
    await crearArea(ruta);
    const aprobada = await panel.pedir('editor', 'POST', '/api/admin/publicar');
    expect(aprobada.datos.estado).toBe('publicando');
    await panel.pedir('editor', 'PUT', '/api/admin/contenido/areas/area-ficticia', {
      json: { revision: 1, datos: AREA, cuerpo: 'Sin foto.' },
    });
    expect((await aPapelera('editor')).estado).toBe(409);
    expect((await borrar('administrador')).estado).toBe(409);
    expect(await imagenes()).toHaveLength(1);
  });

  it('ni la de la versión aprobada anterior mientras el servicio no contesta', async () => {
    const publicar = () => panel.pedir('administrador', 'POST', '/api/admin/publicar');
    await publicar();
    panel.sitio.version = Number(
      (await panel.consultar('SELECT version FROM sitio'))[0]!['version'],
    );
    await panel.pedir('editor', 'GET', '/api/admin/publicacion');
    await crearArea(ruta);
    await publicar();
    await panel.pedir('editor', 'PUT', '/api/admin/contenido/areas/area-ficticia', {
      json: { revision: 1, datos: AREA, cuerpo: 'Sin foto.' },
    });
    const base = panel.red.getMockImplementation()!;
    let apartada = 0;
    panel.red.mockImplementation(async (destino, init) => {
      if (String(destino) !== HOOK) return base(destino, init);
      apartada = (await aPapelera('editor')).estado;
      return new Response('', { status: 500 });
    });
    expect((await publicar()).estado).toBe(502);
    expect(apartada).toBe(409);
  });

  it('apartada no se puede elegir ni recuperar con una versión anterior', async () => {
    await crearArea(ruta, 'borrador');
    const entrada = '/api/admin/contenido/areas/area-ficticia';
    await panel.pedir('editor', 'PUT', entrada, {
      json: { revision: 1, datos: AREA, cuerpo: 'Sin foto.' },
    });
    await aPapelera('editor');
    const r = await crearArea(ruta);
    expect(r.estado).toBe(422);
    expect(r.datos.mensaje).toMatch(/papelera/);
    const version = await panel.pedir('editor', 'POST', `${entrada}/historial/1/restaurar`, {
      json: { revision: 2 },
    });
    expect(version.estado).toBe(422);
  });

  it('no se publica nada que la muestre, aunque ya estuviera revisado', async () => {
    await crearArea(ruta);
    // Simula que se apartó en el mismo momento en que se guardaba la entrada.
    await panel.consultar('INSERT INTO imagenes_papelera (ruta) VALUES (?1)', [ruta]);
    const r = await panel.pedir('administrador', 'POST', '/api/admin/publicar');
    expect(r.estado, r.texto).toBe(422);
    expect(r.datos.problemas).toContainEqual(
      expect.objectContaining({ donde: 'areas/area-ficticia', campo: 'imagen' }),
    );
  });

  it('volver a subirla o restaurarla desde un respaldo la saca de la papelera', async () => {
    const copia = (
      await panel.pedir('administrador', 'GET', `/api/admin/respaldo/imagen?ruta=${ruta}`)
    ).datos;
    await aPapelera('editor');
    await subir();
    expect(await enPapelera()).toBe(false);
    await aPapelera('editor');
    const r = await panel.pedir('administrador', 'POST', '/api/admin/respaldo/restaurar/imagen', {
      json: { ruta: copia.ruta, alt: copia.alt, archivos: copia.archivos },
    });
    expect(r.estado, r.texto).toBe(200);
    expect(await enPapelera()).toBe(false);
  });
});
