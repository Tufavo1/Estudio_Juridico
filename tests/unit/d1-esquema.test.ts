// Pruebas del esquema de la base: migraciones repetibles, restricciones y versión del contenido.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearD1, migrar } from '../helpers/d1.mjs';

let base: Awaited<ReturnType<typeof crearD1>>;
const q = (sql: string, params: unknown[] = []) => base.consultar(sql, params);
const version = async () => Number((await q('SELECT version FROM sitio'))[0]!['version']);
const alta = (slug: string, estado: string) =>
  q('INSERT INTO contenido (coleccion, slug, estado, datos) VALUES (?1, ?2, ?3, ?4)', [
    'articulos',
    slug,
    estado,
    '{}',
  ]);

beforeAll(async () => {
  base = await crearD1();
}, 60_000);
afterAll(() => base.cerrar());

describe('esquema', () => {
  it('crea las tablas previstas', async () => {
    const tablas = (await q("SELECT name FROM sqlite_master WHERE type = 'table'")).map(
      (f) => f['name'],
    );
    expect(tablas).toEqual(
      expect.arrayContaining([
        'contenido',
        'versiones',
        'imagenes',
        'imagen_archivos',
        'usuarios',
        'actividad',
        'metricas',
        'sitio',
        'publicaciones',
        'siembra',
        'imagenes_papelera',
      ]),
    );
  });

  it('aplicar las migraciones otra vez no falla ni borra datos', async () => {
    await alta('conservado', 'borrador');
    await migrar(base.consultar);
    expect(await q('SELECT slug FROM contenido')).toEqual([{ slug: 'conservado' }]);
  });

  it('rechaza estados, colecciones y datos que no corresponden', async () => {
    await expect(alta('x', 'publico')).rejects.toThrow();
    await expect(
      q(
        "INSERT INTO contenido (coleccion, slug, estado, datos) VALUES ('otra','a','borrador','{}')",
      ),
    ).rejects.toThrow();
    await expect(
      q(
        "INSERT INTO contenido (coleccion, slug, estado, datos) VALUES ('areas','a','borrador','x')",
      ),
    ).rejects.toThrow();
    await expect(alta('conservado', 'borrador')).rejects.toThrow();
    await expect(
      q("INSERT INTO usuarios (correo, rol) VALUES ('a@estudio.example', 'dueño')"),
    ).rejects.toThrow();
  });

  it('un borrador no cambia la versión pública y publicar sí', async () => {
    const antes = await version();
    await alta('nuevo', 'borrador');
    await q("UPDATE contenido SET cuerpo = 'texto' WHERE slug = 'nuevo'");
    expect(await version()).toBe(antes);
    await q("UPDATE contenido SET estado = 'publicado' WHERE slug = 'nuevo'");
    expect(await version()).toBe(antes + 1);
    const [fila] = await q("SELECT cambio FROM contenido WHERE slug = 'nuevo'");
    expect(fila!['cambio']).toBe(antes + 1);
  });

  it('editar, mover a la papelera y borrar lo publicado cambia la versión', async () => {
    const antes = await version();
    await q("UPDATE contenido SET cuerpo = 'otro' WHERE slug = 'nuevo'");
    await q("UPDATE contenido SET estado = 'papelera' WHERE slug = 'nuevo'");
    await alta('breve', 'publicado');
    await q("DELETE FROM contenido WHERE slug = 'breve'");
    expect(await version()).toBe(antes + 4);
  });

  it('las consultas de la compilación usan índices', async () => {
    const plan = await q(
      "EXPLAIN QUERY PLAN SELECT * FROM contenido WHERE estado = 'publicado' ORDER BY coleccion, orden, slug",
    );
    expect(plan.map((p) => p['detail']).join(' ')).toMatch(/USING INDEX/);
  });
});

describe('migraciones con el CLI de Cloudflare en local', () => {
  it('se aplican una vez y la segunda no queda nada pendiente', () => {
    const carpeta = mkdtempSync(join(tmpdir(), 'cf-d1-'));
    const aplicar = () =>
      execFileSync(
        process.execPath,
        [
          'node_modules/cf/bin/cf',
          'd1',
          'migrations',
          'apply',
          '11111111-2222-4333-8444-555555555555',
          '--local',
          '--persist-to',
          carpeta,
          '--dir',
          'migrations',
        ],
        { encoding: 'utf8', stdio: 'pipe' },
      );
    try {
      aplicar();
      expect(aplicar()).not.toMatch(/0001_/);
    } finally {
      rmSync(carpeta, { recursive: true, force: true });
    }
  }, 60_000);
});
