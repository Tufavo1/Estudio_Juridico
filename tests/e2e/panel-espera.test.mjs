// `npm run panel` mientras carga la base: pide esperar en vez de fallar.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

const PUERTO = Number(process.env.PUERTO_PRUEBAS ?? 4329);
const BASE = `http://127.0.0.1:${PUERTO}`;

const carpeta = mkdtempSync(join(tmpdir(), 'espera-'));
const proceso = spawn(process.execPath, ['scripts/panel.mjs', '--sin-compilar'], {
  env: { ...process.env, PANEL_PUERTO: String(PUERTO), PANEL_CARPETA: carpeta },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let listo = false;
proceso.stdout.on('data', (parte) => (listo ||= String(parte).includes('/entrar')));
after(async () => {
  const fin = new Promise((resolver) => proceso.on('exit', resolver));
  proceso.kill();
  await fin;
  rmSync(carpeta, { recursive: true, force: true, maxRetries: 3 });
});

const pedir = (ruta) =>
  fetch(BASE + ruta, { redirect: 'manual', headers: { cookie: 'panel_rol=editor' } });

describe('arranque del panel local', () => {
  it('responde 503 con un aviso hasta que la base está lista, y nunca 500', async () => {
    const vistos = [];
    while (!listo) {
      for (const ruta of ['/entrar', '/admin', '/api/admin/sesion']) {
        const respuesta = await pedir(ruta).catch(() => null);
        if (!respuesta) continue;
        vistos.push(respuesta.status);
        if (respuesta.status === 503) {
          assert.equal(respuesta.headers.get('retry-after'), '2', ruta);
          assert.match(await respuesta.text(), /Preparando/, ruta);
        }
      }
      await new Promise((resolver) => setTimeout(resolver, 50));
      assert.equal(proceso.exitCode, null, 'el panel se cerró');
    }
    assert.ok(vistos.includes(503), `respuestas: ${[...new Set(vistos)]}`);
    assert.deepEqual(
      vistos.filter((estado) => estado >= 500 && estado !== 503),
      [],
    );
    assert.equal((await pedir('/api/admin/sesion')).status, 200);
  });
});
