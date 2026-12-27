// Pruebas de la lectura para compilar: solo lo publicado, completo y válido, o un error claro.

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { leerPublicado } from '../../src/lib/d1/leer';
import { leerIniciales, sembrar } from '../../src/lib/d1/semilla';
import { crearD1 } from '../helpers/d1.mjs';

let base: Awaited<ReturnType<typeof crearD1>>;
const q = (sql: string, params: unknown[] = []) => base.consultar(sql, params);
const iniciales = leerIniciales('src');
const poner = (slug: string, campo: string, valor: unknown) =>
  q(`UPDATE contenido SET datos = json_set(datos, '$.${campo}', ?1) WHERE slug = ?2`, [
    valor,
    slug,
  ]);

beforeAll(async () => {
  base = await crearD1();
}, 60_000);
beforeEach(async () => {
  for (const tabla of ['contenido', 'imagenes', 'imagen_archivos', 'siembra']) {
    await q(`DELETE FROM ${tabla}`);
  }
  await sembrar(base.consultar, iniciales);
}, 60_000);
afterAll(() => base.cerrar());

describe('lectura para compilar', () => {
  it('entrega solo lo publicado y solo sus imágenes', async () => {
    const copia = await leerPublicado(base.consultar);
    const slugs = copia.entradas.map((e) => e.slug);
    expect(slugs).toContain('familia');
    expect(slugs).not.toContain('area-no-publicada');
    expect(slugs).not.toContain('articulo-de-ejemplo-borrador');
    const rutas = copia.imagenes.map((i) => i.ruta);
    expect(rutas.join()).not.toMatch(/area-no-publicada|borrador/);
    expect(copia.version).toBeGreaterThan(0);
  });

  it('un enlace a una página que no está publicada detiene la compilación', async () => {
    await q("UPDATE contenido SET cuerpo = cuerpo || ?1 WHERE slug = 'familia'", [
      '\n\n[otra](/areas/area-no-publicada)',
    ]);
    await expect(leerPublicado(base.consultar)).rejects.toThrow(
      'areas/familia: enlaza a /areas/area-no-publicada, que no está publicada.',
    );
  });

  it('un borrador incompleto no impide publicar', async () => {
    await q("UPDATE contenido SET datos = '{}' WHERE slug = 'articulo-de-ejemplo-borrador'");
    await expect(leerPublicado(base.consultar)).resolves.toBeDefined();
  });

  it.each([
    ['la base no responde', async () => {}, /No se pudo leer la base/],
    ['no hay contenido', () => q('DELETE FROM contenido'), /ajustes.*portada|portada.*ajustes/s],
    [
      'no queda ningún área publicada',
      () => q("UPDATE contenido SET estado = 'oculto' WHERE coleccion = 'areas'"),
      /área publicada/,
    ],
    ['un dato no es válido', () => poner('familia', 'icono', 'nada'), /areas\/familia.*icono/s],
    [
      'algo publicado no tiene texto',
      () => q("UPDATE contenido SET cuerpo = ' ' WHERE slug = 'familia'"),
      /areas\/familia.*texto/s,
    ],
    [
      'hay una promesa de resultados',
      () => poner('familia', 'resumen', 'Resultado garantizado'),
      /areas\/familia.*garantizado/s,
    ],
    [
      'falta una imagen',
      () => q("DELETE FROM imagen_archivos WHERE ruta LIKE 'areas/familia/%'"),
      /areas\/familia\/.*falta/s,
    ],
    [
      'una imagen llegó a medias',
      () =>
        q(
          "UPDATE imagen_archivos SET datos = substr(datos, 1, 400) WHERE ruta LIKE 'areas/familia/%'",
        ),
      /areas\/familia\/.*dañada/s,
    ],
    [
      'una ruta de imagen intenta salir de su carpeta',
      () => poner('familia', 'imagen', '../../secreto.jpg'),
      /areas\/familia.*imagen/s,
    ],
  ])('se detiene si %s', async (_caso, romper, mensaje) => {
    await romper();
    const caida = _caso === 'la base no responde';
    const consultar = caida
      ? async () => {
          throw new Error('tiempo agotado');
        }
      : base.consultar;
    await expect(leerPublicado(consultar)).rejects.toThrow(mensaje);
  });

  it('vuelve a leer si el contenido cambia a mitad, y se rinde si no para', async () => {
    let cambios = 1;
    const consultar = async (sql: string, params?: unknown[]) => {
      const filas = await base.consultar(sql, params);
      if (sql.includes('FROM contenido') && cambios > 0) {
        cambios -= 1;
        await q("UPDATE contenido SET orden = orden + 1 WHERE slug = 'familia'");
      }
      return filas;
    };
    await expect(leerPublicado(consultar)).resolves.toBeDefined();
    cambios = 100;
    await expect(leerPublicado(consultar)).rejects.toThrow(/cambió/);
  });
});
