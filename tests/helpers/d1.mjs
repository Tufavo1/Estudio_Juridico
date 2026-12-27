// Base D1 local y desechable para las pruebas, con las mismas migraciones que la real.

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirLocal, consultaLocal, migrar } from '../../scripts/d1-local.mjs';

export { MIGRACIONES, migrar, sentencias } from '../../scripts/d1-local.mjs';

/**
 * Devuelve la consulta, la carpeta donde quedan los datos y cómo cerrar.
 * @returns {Promise<{ consultar: import('../../src/lib/d1/consulta').Consultar, carpeta: string, db: any,
 *   soltar: () => Promise<void>, cerrar: () => Promise<void> }>}
 */
export async function crearD1({ migrada = true } = {}) {
  const carpeta = mkdtempSync(join(tmpdir(), 'd1-'));
  const base = await abrirLocal(carpeta);
  const consultar = consultaLocal(base.db);
  if (migrada) await migrar(consultar);
  let abierta = true;
  const soltar = async () => {
    if (abierta) await base.cerrar();
    abierta = false;
  };
  return {
    consultar,
    db: base.db,
    carpeta,
    soltar,
    cerrar: async () => {
      await soltar();
      rmSync(carpeta, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}
