// Pruebas de los datos iniciales: salen del contenido actual y nunca pisan lo ya editado.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { leerIniciales, sembrar } from '../../src/lib/d1/semilla';
import { crearD1 } from '../helpers/d1.mjs';

let base: Awaited<ReturnType<typeof crearD1>>;
const q = (sql: string, params: unknown[] = []) => base.consultar(sql, params);
const iniciales = leerIniciales('src');
const cuenta = async () =>
  (
    await q(
      'SELECT (SELECT COUNT(*) FROM contenido) c, (SELECT COUNT(*) FROM imagenes) i, (SELECT COUNT(*) FROM imagen_archivos) a',
    )
  )[0];
const estado = async (coleccion: string, slug: string) =>
  (
    await q('SELECT estado FROM contenido WHERE coleccion = ?1 AND slug = ?2', [coleccion, slug])
  )[0]?.['estado'];

beforeAll(async () => {
  base = await crearD1();
  await sembrar(base.consultar, iniciales);
}, 60_000);
afterAll(() => base.cerrar());

describe('datos iniciales', () => {
  it('carga todas las entradas y sus imágenes con ancho y alto', async () => {
    expect(await cuenta()).toEqual({
      c: iniciales.entradas.length,
      i: iniciales.imagenes.length,
      a: iniciales.imagenes.length,
    });
    const archivos = await q('SELECT ancho, alto, bytes FROM imagen_archivos');
    expect(archivos.every((f) => Number(f['ancho']) > 0 && Number(f['alto']) > 0)).toBe(true);
  });

  it('no convierte borradores ni perfiles ocultos en públicos', async () => {
    expect(await estado('articulos', 'articulo-de-ejemplo-borrador')).toBe('borrador');
    expect(await estado('areas', 'area-no-publicada')).toBe('oculto');
    expect(await estado('articulos', 'articulo-de-ejemplo-1')).toBe('publicado');
  });

  it('solo incluye las imágenes que el contenido usa', () => {
    const rutas = iniciales.imagenes.map((i) => i.ruta);
    expect(rutas).toContain('articulos/articulo-de-ejemplo-1/imagen-muestra.jpg');
    expect(rutas).not.toContain('articulos/articulo-de-ejemplo-1/imagen.jpg');
  });

  it('repetirlos no duplica ni pisa lo editado', async () => {
    await q("UPDATE contenido SET cuerpo = 'editado en el panel' WHERE slug = 'familia'");
    await q("UPDATE contenido SET estado = 'oculto' WHERE slug = 'penal'");
    const antes = await cuenta();
    await sembrar(base.consultar, iniciales);
    expect(await cuenta()).toEqual(antes);
    expect(await estado('areas', 'penal')).toBe('oculto');
    const [fila] = await q("SELECT cuerpo FROM contenido WHERE slug = 'familia'");
    expect(fila!['cuerpo']).toBe('editado en el panel');
  });

  it('no revive lo que se borró', async () => {
    await q("DELETE FROM contenido WHERE slug = 'articulo-de-ejemplo-3'");
    await sembrar(base.consultar, iniciales);
    expect(await estado('articulos', 'articulo-de-ejemplo-3')).toBeUndefined();
  });
});

it('rechaza una imagen que después no se podría restaurar desde un respaldo', async () => {
  const contenido = Buffer.alloc(400 * 1024 + 1);
  await expect(
    sembrar(base.consultar, { entradas: [], imagenes: [{ ruta: 'areas/enorme.jpg', contenido }] }),
  ).rejects.toThrow('areas/enorme.jpg pesa más de 400 KB');
  expect(await q("SELECT 1 FROM imagenes WHERE ruta = 'areas/enorme.jpg'")).toEqual([]);
});
