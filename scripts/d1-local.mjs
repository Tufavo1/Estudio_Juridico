// Base D1 local, en el mismo runtime de Workers, para pruebas y ensayos sin cuenta ni red.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';

export const MIGRACIONES = 'migrations';

/** Cada sentencia de una migración termina en punto y coma seguido de una línea en blanco. */
export const sentencias = (sql) =>
  sql
    .split(/;[ \t]*\r?\n[ \t]*\r?\n/)
    .map((s) =>
      s
        .replace(/^\s*--.*$/gm, '')
        .trim()
        .replace(/;$/, ''),
    )
    .filter(Boolean);

/** Aplica las migraciones. Todas se pueden repetir. */
export async function migrar(consultar) {
  for (const archivo of readdirSync(MIGRACIONES).sort()) {
    for (const sql of sentencias(readFileSync(join(MIGRACIONES, archivo), 'utf8'))) {
      await consultar(sql);
    }
  }
}

export async function abrirLocal(carpeta) {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          modules: true,
          script: 'export default {}',
          compatibilityDate: '2026-08-01',
          d1Databases: { DB: 'contenido' },
        },
      ],
      resourcePersistencePath: carpeta,
    }),
  );
  return { db: await mf.getD1Database('DB'), cerrar: () => mf.dispose() };
}

export const consultaLocal =
  (db) =>
  async (sql, parametros = []) =>
    (
      await db
        .prepare(sql)
        .bind(...parametros)
        .all()
    ).results;
