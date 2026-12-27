// Respaldo por partes y restauración con las mismas reglas que al guardar.

import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AREA, montarPanel } from '../helpers/panel';

let panel: Awaited<ReturnType<typeof montarPanel>>;
beforeEach(async () => {
  panel = await montarPanel();
}, 60_000);
afterEach(() => panel?.cerrar());

const RESPALDO = '/api/admin/respaldo';
const admin = async (metodo: string, ruta: string, json?: unknown) =>
  panel.pedir('administrador', metodo, ruta, json === undefined ? {} : { json });
const restaurar = (que: 'entrada' | 'imagen', json: unknown) =>
  admin('POST', `${RESPALDO}/restaurar/${que}`, json);
const jpg = async (ancho: number) =>
  (
    await sharp({ create: { width: ancho, height: 100, channels: 3, background: '#335' } })
      .jpeg()
      .toBuffer()
  ).toString('base64');

describe('descargar', () => {
  it('lista todo y entrega cada entrada e imagen', async () => {
    await panel.consultar("INSERT INTO imagenes (ruta, alt) VALUES ('areas/x.jpg', 'Ficticia')");
    await panel.consultar(
      "INSERT INTO imagen_archivos VALUES ('areas/x.jpg', 200, 100, 3, 'h', 'YWJj')",
    );
    const r = (await admin('GET', RESPALDO)).datos;
    expect(r.formato).toBe(1);
    expect(r.fecha).toMatch(/^\d{4}-\d\d-\d\dT.*Z$/);
    expect(r.entradas).toContainEqual({ coleccion: 'areas', slug: 'familia' });
    expect(r.imagenes).toEqual(['areas/x.jpg']);
    const entrada = (await admin('GET', `${RESPALDO}/entrada/areas/familia`)).datos;
    expect(entrada).toMatchObject({
      coleccion: 'areas',
      slug: 'familia',
      estado: 'publicado',
      orden: 0,
      datos: AREA,
      cuerpo: 'Texto ficticio.',
    });
    const imagen = (await admin('GET', `${RESPALDO}/imagen?ruta=areas/x.jpg`)).datos;
    expect(imagen).toMatchObject({
      ruta: 'areas/x.jpg',
      alt: 'Ficticia',
      archivos: [{ ancho: 200, alto: 100, datos: 'YWJj' }],
    });
    expect((await admin('GET', `${RESPALDO}/imagen?ruta=nada`)).estado).toBe(404);
    expect((await admin('GET', `${RESPALDO}/entrada/areas/nada`)).estado).toBe(404);
  });
});

const ENTRADA = {
  coleccion: 'areas',
  slug: 'familia',
  estado: 'publicado',
  orden: 3,
  datos: { ...AREA, titulo: 'Desde el respaldo' },
  cuerpo: 'Texto del respaldo.',
};
const versiones = () => panel.consultar('SELECT revision FROM versiones');

describe('restaurar entradas', () => {
  it('crea lo que falta y reemplaza lo que existe, guardando la versión anterior', async () => {
    const nueva = await restaurar('entrada', { ...ENTRADA, slug: 'nueva', estado: 'oculto' });
    expect(nueva.datos).toMatchObject({ ok: true, resultado: 'creada' });
    const otra = await restaurar('entrada', ENTRADA);
    expect(otra.datos.resultado).toBe('reemplazada');
    expect(await versiones()).toHaveLength(1);
    const leida = (await admin('GET', '/api/admin/contenido/areas/familia')).datos.entrada;
    expect(leida).toMatchObject({ orden: 3, revision: 2, cuerpo: 'Texto del respaldo.' });
    // Repetir no cambia nada.
    expect((await restaurar('entrada', ENTRADA)).datos.resultado).toBe('igual');
    expect(await versiones()).toHaveLength(1);
    expect(panel.red.mock.calls.filter(([d]) => !String(d).endsWith('/certs'))).toHaveLength(0);
  });

  it.each([
    ['una colección que no existe', { coleccion: 'usuarios' }],
    ['una dirección no válida', { slug: '../x' }],
    ['un estado que no vale', { estado: 'activo' }],
    ['un orden que no es número', { orden: 'uno' }],
    ['un orden negativo', { orden: -1 }],
    ['un orden con decimales', { orden: 1.5 }],
    ['un campo desconocido', { datos: { ...AREA, rol: 'administrador' } }],
    ['una imagen que no existe', { datos: { ...AREA, imagen: 'panel/nada.png' } }],
    ['algo publicado sin texto', { cuerpo: '' }],
    ['una promesa de resultados', { cuerpo: 'Garantizamos ganar tu juicio.' }],
  ])('rechaza %s', async (_nombre, cambios) => {
    expect((await restaurar('entrada', { ...ENTRADA, ...cambios })).estado).toBe(422);
    expect(await versiones()).toHaveLength(0);
  });

  it('no crea una segunda portada ni oculta los ajustes', async () => {
    const portada = (await admin('GET', `${RESPALDO}/entrada/portada/portada`)).datos;
    expect((await restaurar('entrada', { ...portada, slug: 'otra' })).estado).toBe(409);
    expect((await restaurar('entrada', { ...portada, estado: 'oculto' })).estado).toBe(422);
  });
});

describe('restaurar imágenes', () => {
  it('guarda la imagen y su miniatura, y reemplaza si cambió', async () => {
    const archivos = [
      { ancho: 1, alto: 1, datos: await jpg(800) },
      { ancho: 1, alto: 1, datos: await jpg(300) },
    ];
    const imagen = { ruta: 'areas/x.jpg', alt: 'Ficticia', archivos };
    expect((await restaurar('imagen', imagen)).estado).toBe(200);
    // Las medidas salen del archivo, no de lo que diga la copia.
    const filas = await panel.consultar('SELECT ancho FROM imagen_archivos ORDER BY ancho');
    expect(filas.map((f) => f['ancho'])).toEqual([300, 800]);
    await restaurar('imagen', { ...imagen, alt: 'Otra', archivos: [archivos[1]] });
    expect(await panel.consultar('SELECT ancho FROM imagen_archivos')).toHaveLength(1);
    const [fila] = await panel.consultar('SELECT alt FROM imagenes');
    expect(fila!['alt']).toBe('Otra');
  });

  it('usa el mismo máximo de 400 KB que al subir', async () => {
    const base = Buffer.from(await jpg(400), 'base64');
    for (const [relleno, estado] of [
      [390_000, 200],
      [420_000, 413],
    ] as const) {
      const contenido = Buffer.concat([base, Buffer.alloc(relleno)]);
      const huella = createHash('sha256').update(contenido).digest('hex').slice(0, 16);
      for (const ruta of ['areas/grande.jpg', `panel/grande-${huella}.jpg`]) {
        const imagen = { ruta, alt: '', archivos: [{ datos: contenido.toString('base64') }] };
        expect((await restaurar('imagen', imagen)).estado, ruta).toBe(estado);
      }
    }
  });

  it.each([
    ['una ruta fuera de la biblioteca', { ruta: '../x.jpg' }],
    ['otro tipo de archivo', { archivos: [{ datos: Buffer.from('<svg/>').toString('base64') }] }],
    ['texto que no es base64', { archivos: [{ datos: '%%%' }] }],
    ['sin archivos', { archivos: [] }],
    ['demasiados archivos', { archivos: [{}, {}, {}, {}] }],
    ['un nombre del panel que no corresponde', { ruta: 'panel/x-0000000000000000.jpg' }],
  ])('rechaza %s', async (_nombre, cambios) => {
    const imagen = { ruta: 'areas/x.jpg', alt: '', archivos: [{ datos: await jpg(400) }] };
    expect((await restaurar('imagen', { ...imagen, ...cambios })).estado).toBe(422);
    expect(await panel.consultar('SELECT 1 FROM imagenes')).toHaveLength(0);
  });
});
