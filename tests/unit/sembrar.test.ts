// Pruebas del comando que carga los datos iniciales, sobre una base local.

import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { crearD1 } from '../helpers/d1.mjs';

const sembrar = (argumentos: string[], env: Record<string, string> = {}) =>
  spawnSync(process.execPath, ['scripts/sembrar.mjs', ...argumentos], {
    encoding: 'utf8',
    env: { PATH: process.env['PATH'] ?? '', ...env },
  });

describe('comando de datos iniciales', () => {
  it('carga una base local y dice cuánto cargó', async () => {
    const base = await crearD1();
    await base.soltar();
    const hecho = sembrar(['--local', base.carpeta]);
    expect(hecho.stderr).not.toMatch(/Error/);
    expect(hecho.status).toBe(0);
    expect(hecho.stdout).toMatch(/\d+ entradas y \d+ imágenes/);
    await base.cerrar();
  }, 60_000);

  it('sin claves no hace nada y dice cuáles faltan', () => {
    const hecho = sembrar([]);
    expect(hecho.status).toBe(1);
    expect(hecho.stderr).toMatch(/CLOUDFLARE_ACCOUNT_ID, D1_BASE_ID, D1_TOKEN/);
  });
});
