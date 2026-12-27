// El respaldo de publicación no hace nada si faltan los datos para leer la base.

import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe('npm run publicar', () => {
  it('sin las variables se detiene, dice cuáles faltan y no compila', () => {
    const r = spawnSync(process.execPath, ['scripts/publicar.mjs'], {
      env: { PATH: process.env['PATH'] ?? '' },
      encoding: 'utf8',
      timeout: 20_000,
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(
      /CLOUDFLARE_ACCOUNT_ID, D1_BASE_ID, D1_TOKEN, PUBLIC_TURNSTILE_CLAVE_SITIO/,
    );
    expect(r.stdout).toBe('');
  });
});
