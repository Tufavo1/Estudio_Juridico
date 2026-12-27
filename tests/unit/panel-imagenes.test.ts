// Imágenes: se comprueban por contenido y medidas, no cambian y no se borran si están en uso.

import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dimensiones } from '../../src/lib/panel/dimensiones';
import { AREA, montarPanel } from '../helpers/panel';

let panel: Awaited<ReturnType<typeof montarPanel>>;
beforeEach(async () => {
  panel = await montarPanel();
}, 60_000);
afterEach(() => panel?.cerrar());

const lienzo = (width: number, height: number, channels: 3 | 4 = 3) =>
  sharp({
    create: { width, height, channels, background: { r: 20, g: 90, b: 60, alpha: 0.5 } },
  });
const jpg = await lienzo(800, 600).jpeg().toBuffer();
const png = await lienzo(321, 123).png().toBuffer();
const mini = await lienzo(320, 240).jpeg().toBuffer();

const subir = (cuerpo: Buffer, tipo: string, ruta = '/api/admin/imagenes?nombre=Foto Uno') =>
  panel.pedir('editor', 'POST', ruta, {
    cuerpo: new Uint8Array(cuerpo),
    cabeceras: { 'content-type': tipo },
  });
const miniatura = (ruta: string, cuerpo = mini) =>
  subir(cuerpo, 'image/jpeg', `/api/admin/imagenes/miniatura?ruta=${ruta}`);
// Borrar para siempre es de quien administra.
const borrar = (ruta: string) =>
  panel.pedir('administrador', 'DELETE', '/api/admin/imagenes', { json: { ruta } });

describe('medidas', () => {
  it.each([
    ['JPEG', lienzo(801, 603).jpeg()],
    ['JPEG progresivo', lienzo(801, 603).jpeg({ progressive: true })],
    ['PNG', lienzo(801, 603).png()],
    ['WebP con pérdida', lienzo(801, 603).webp()],
    ['WebP sin pérdida', lienzo(801, 603).webp({ lossless: true })],
    ['WebP con transparencia', lienzo(801, 603, 4).webp()],
    ['AVIF', lienzo(801, 603).avif()],
  ])('lee las de un %s', async (_nombre, imagen) => {
    expect(dimensiones(await imagen.toBuffer())).toEqual({ ancho: 801, alto: 603 });
  });

  it('devuelve nulo si no puede leerlas', () => {
    expect(dimensiones(Buffer.from([0xff, 0xd8, 0xff, 0xd9]))).toBeNull();
    expect(dimensiones(Buffer.from('nada'))).toBeNull();
  });
});

describe('subir', () => {
  it('guarda con huella en el nombre, con miniatura, y la sirve con su tipo', async () => {
    const r = await subir(jpg, 'image/jpeg');
    expect(r.estado).toBe(201);
    const { ruta } = r.datos.imagen;
    expect(ruta).toMatch(/^panel\/foto-uno-[0-9a-f]{16}\.jpg$/);
    expect((await miniatura(ruta)).estado).toBe(201);
    expect((await miniatura(ruta)).estado).toBe(409);
    expect((await subir(jpg, 'image/jpeg')).datos.imagen.ruta).toBe(ruta);
    for (const [consulta, esperado] of [
      ['', jpg],
      ['&miniatura=1', mini],
    ] as const) {
      const archivo = await panel.pedir(
        'lector',
        'GET',
        `/api/admin/imagenes/archivo?ruta=${ruta}${consulta}`,
      );
      expect(archivo.cabeceras.get('content-type')).toBe('image/jpeg');
      expect(archivo.cabeceras.get('x-content-type-options')).toBe('nosniff');
      expect(archivo.cabeceras.get('cache-control')).toBe('no-store');
      expect(Buffer.from(await archivo.respuesta.arrayBuffer())).toEqual(esperado);
    }
    const lista = (await panel.pedir('lector', 'GET', '/api/admin/imagenes')).datos.imagenes;
    expect(lista).toEqual([
      expect.objectContaining({ ruta, ancho: 800, alto: 600, miniatura: true, usos: [] }),
    ]);
  });

  it.each([
    ['un SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml', 415],
    ['un SVG disfrazado', Buffer.from('<svg onload="alert(1)"/>'), 'image/png', 422],
    ['un HTML disfrazado', Buffer.from('<!doctype html><script></script>'), 'image/jpeg', 422],
    ['un PNG dicho JPEG', png, 'image/jpeg', 422],
    ['una firma sin imagen', Buffer.from([0xff, 0xd8, 0xff, 0xd9]), 'image/jpeg', 422],
    ['más de 400 KB', Buffer.concat([jpg, Buffer.alloc(410_000)]), 'image/jpeg', 413],
  ])('rechaza %s', async (_nombre, cuerpo, tipo, esperado) => {
    expect((await subir(cuerpo, tipo)).estado).toBe(esperado);
    expect(await panel.consultar('SELECT 1 FROM imagenes')).toHaveLength(0);
  });

  it('rechaza medidas excesivas y datos de ubicación dentro de la foto', async () => {
    expect((await subir(await lienzo(2500, 100).jpeg().toBuffer(), 'image/jpeg')).estado).toBe(422);
    const conExif = await lienzo(400, 300)
      .jpeg()
      .withExif({ IFD0: { Copyright: 'ficticio' } })
      .toBuffer();
    expect((await subir(conExif, 'image/jpeg')).datos.mensaje).toMatch(/datos/);
  });

  it('el texto alternativo se edita y el archivo no', async () => {
    const { ruta } = (await subir(png, 'image/png')).datos.imagen;
    const r = await panel.pedir('editor', 'PATCH', '/api/admin/imagenes', {
      json: { ruta, alt: 'Descripción ficticia' },
    });
    expect(r.estado).toBe(200);
    const [fila] = await panel.consultar('SELECT alt FROM imagenes');
    expect(fila!['alt']).toBe('Descripción ficticia');
  });
});

describe('borrar', () => {
  it('no borra una imagen en uso, tampoco desde la papelera ni desde lo publicado', async () => {
    const { ruta } = (await subir(png, 'image/png')).datos.imagen;
    const creada = await panel.pedir('editor', 'POST', '/api/admin/contenido/areas', {
      json: { datos: { ...AREA, imagen: ruta }, cuerpo: 'Ficticia.', estado: 'publicado' },
    });
    const entrada = `/api/admin/contenido/areas/${creada.datos.entrada.slug}`;
    expect((await borrar(ruta)).datos.mensaje).toContain('areas/area-ficticia');
    panel.sitio.version = Number(
      (await panel.consultar('SELECT version FROM sitio'))[0]!['version'],
    );
    await panel.pedir('editor', 'GET', '/api/admin/publicacion');
    await panel.pedir('editor', 'PUT', entrada, {
      json: { revision: 1, datos: AREA, cuerpo: 'Sin foto.' },
    });
    // La página publicada todavía la muestra.
    expect((await borrar(ruta)).estado).toBe(409);
    panel.sitio.version = Number(
      (await panel.consultar('SELECT version FROM sitio'))[0]!['version'],
    );
    await panel.pedir('editor', 'GET', '/api/admin/publicacion');
    await panel.pedir('editor', 'POST', `${entrada}/papelera`, { json: { revision: 2 } });
    await panel.pedir('editor', 'POST', '/api/admin/imagenes/papelera', { json: { ruta } });
    expect((await borrar(ruta)).estado).toBe(200);
    expect(await panel.consultar('SELECT 1 FROM imagen_archivos')).toHaveLength(0);
  });

  it('la lista dice el título de cada lugar que la usa', async () => {
    const { ruta } = (await subir(png, 'image/png')).datos.imagen;
    await panel.pedir('editor', 'POST', '/api/admin/contenido/areas', {
      json: { datos: { ...AREA, titulo: 'Sucesiones ficticias', imagen: ruta }, cuerpo: 'x' },
    });
    const r = await panel.pedir('lector', 'GET', '/api/admin/imagenes');
    expect(r.datos.titulos['areas/sucesiones-ficticias']).toBe('Sucesiones ficticias');
  });

  it('una entrada en la papelera sigue contando', async () => {
    const { ruta } = (await subir(png, 'image/png')).datos.imagen;
    await panel.consultar(
      `INSERT INTO contenido (coleccion, slug, estado, datos)
       VALUES ('portada', 'vieja', 'papelera', ?1)`,
      [JSON.stringify({ entrevista: { imagen: ruta } })],
    );
    expect((await borrar(ruta)).estado).toBe(409);
    expect((await borrar('panel/nada.png')).estado).toBe(404);
  });
});
