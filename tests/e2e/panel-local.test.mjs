// `npm run panel`: sitio y panel en este equipo, con ingreso simulado y los tres roles.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { By, until } from 'selenium-webdriver';
import { abrirNavegador, NAVEGADORES, fijarTamano } from '../helpers/navegador.mjs';

const PUERTO = Number(process.env.PUERTO_PRUEBAS ?? 4329);
const BASE = `http://127.0.0.1:${PUERTO}`;
const carpeta = mkdtempSync(join(tmpdir(), 'panel-'));
let proceso;

before(async () => {
  proceso = spawn(process.execPath, ['scripts/panel.mjs', '--sin-compilar'], {
    env: { ...process.env, PANEL_PUERTO: String(PUERTO), PANEL_CARPETA: carpeta },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((listo, falla) => {
    proceso.stdout.on('data', (parte) => String(parte).includes('/entrar') && listo());
    proceso.on('exit', () => falla(new Error('El panel local no arrancó.')));
  });
});
after(async () => {
  if (proceso?.exitCode === null) {
    proceso.removeAllListeners('exit');
    const fin = new Promise((listo) => proceso.on('exit', listo));
    proceso.kill();
    await fin;
  }
  rmSync(carpeta, { recursive: true, force: true, maxRetries: 3 });
});

const pedir = (ruta, rol, opciones = {}) =>
  fetch(BASE + ruta, {
    redirect: 'manual',
    ...opciones,
    headers: { ...(rol && { cookie: `panel_rol=${rol}` }), ...opciones.headers },
  });

describe('panel local', () => {
  it('sirve el sitio y lleva al ingreso de prueba', async () => {
    assert.equal((await pedir('/')).status, 200);
    assert.equal((await pedir('/areas')).status, 200);
    assert.equal((await pedir('/no-existe')).status, 404);
    const sinRol = await pedir('/admin');
    assert.equal(sinRol.status, 303);
    assert.match(sinRol.headers.get('location'), /\/entrar$/);
  });

  it('los tres roles entran y solo quien puede cambia algo', async () => {
    for (const rol of ['administrador', 'editor', 'lector']) {
      const sesion = await (await pedir('/api/admin/sesion', rol)).json();
      assert.equal(sesion.usuario.rol, rol);
      const creada = await pedir('/api/admin/contenido/areas', rol, {
        method: 'POST',
        body: JSON.stringify({ datos: { titulo: `Área de ${rol}` } }),
        headers: {
          'content-type': 'application/json',
          origin: BASE,
          'sec-fetch-site': 'same-origin',
          'x-panel': '1',
        },
      });
      assert.equal(creada.status, rol === 'lector' ? 403 : 201, rol);
    }
  });

  for (const navegador of NAVEGADORES) {
    it(`la pantalla carga su script y su estilo en ${navegador}`, async () => {
      const driver = await abrirNavegador(navegador);
      try {
        // En el teléfono quién entró no va en la barra: se mira a ancho de escritorio.
        await fijarTamano(driver, 1280, 900);
        await driver.get(`${BASE}/entrar?rol=editor`);
        const aviso = await driver.findElement(By.id('sesion'));
        await driver.wait(until.elementTextContains(aviso, 'Editor'), 10_000);
        // El estilo llegó: la cabecera lleva el azul de la marca.
        const fondo = await driver.findElement(By.css('.cabecera')).getCssValue('background-color');
        assert.match(fondo, /^rgba?\(20, 35, 63/);
      } finally {
        await driver.quit();
      }
    });
  }
});
