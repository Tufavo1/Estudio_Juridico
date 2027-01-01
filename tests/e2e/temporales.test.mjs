// Cada corrida con navegadores deja su carpeta temporal como la encontró, pase o falle. Sin esto
// Chrome llena /tmp con perfiles que nadie borra.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { NAVEGADORES } from '../helpers/navegador.mjs';

const AYUDA = pathToFileURL(resolve('tests/helpers/navegador.mjs')).href;

// Una corrida de prueba aparte que abre un navegador y, si se pide, falla.
const corrida = (navegador, falla) => `
import { after, it } from 'node:test';
import { abrirNavegador } from '${AYUDA}';
let driver;
after(() => driver?.quit());
it('abre el navegador', async () => {
  driver = await abrirNavegador('${navegador}');
  await driver.get('data:text/html,ficticio');
  if (${falla}) throw new Error('fallo buscado');
});
`;

// Las carpetas van sin anidar y con nombres cortos: Chrome no abre si la ruta de su socket pasa
// de 107 letras.
let raiz;
const creadas = [];
const carpeta = () => {
  const nueva = mkdtempSync(join(tmpdir(), 't-'));
  creadas.push(nueva);
  return nueva;
};
before(() => {
  raiz = carpeta();
});
after(() => {
  for (const c of creadas) rmSync(c, { recursive: true, force: true, maxRetries: 5 });
});

const correr = (navegador, falla) => {
  const temporal = carpeta();
  const archivo = join(raiz, `${navegador}-${falla}.test.mjs`);
  writeFileSync(archivo, corrida(navegador, falla));
  const entorno = { ...process.env, TMPDIR: temporal };
  // Sin esta variable el proceso hijo no corre como prueba anidada.
  delete entorno.NODE_TEST_CONTEXT;
  return new Promise((listo) => {
    execFile(process.execPath, [archivo], { env: entorno }, (error, salida) =>
      listo({ codigo: error?.code ?? 0, salida, restos: readdirSync(temporal) }),
    );
  });
};

describe('Temporales de los navegadores de prueba', () => {
  for (const navegador of NAVEGADORES) {
    for (const falla of [false, true]) {
      it(`${navegador}: una corrida que ${falla ? 'falla' : 'termina bien'} no deja restos`, async () => {
        const { codigo, salida, restos } = await correr(navegador, falla);
        assert.equal(codigo, falla ? 1 : 0, salida);
        assert.deepEqual(restos, []);
      });
    }
  }
});
