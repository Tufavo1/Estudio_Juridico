import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { leer } from '../helpers/compilado.mjs';

const CONTENIDO = 'src/content';
const copia = mkdtempSync(join(tmpdir(), 'contenido-'));
const compilar = () => execFileSync('npm', ['run', 'build'], { stdio: 'pipe' });

function ocultar(carpeta, patron, reemplazo) {
  for (const nombre of readdirSync(join(CONTENIDO, carpeta))) {
    const ruta = join(CONTENIDO, carpeta, nombre);
    writeFileSync(ruta, readFileSync(ruta, 'utf8').replace(patron, reemplazo));
  }
}

before(() => {
  cpSync(CONTENIDO, copia, { recursive: true });
  ocultar('areas', /^publicada: true$/m, 'publicada: false');
  ocultar('equipo', /^visible: true$/m, 'visible: false');
  ocultar('testimonios', /^visible: true$/m, 'visible: false');
  ocultar('articulos', /^estado: 'publicado'$/m, "estado: 'borrador'");
  const portada = join(CONTENIDO, 'portada', 'index.yaml');
  writeFileSync(
    portada,
    readFileSync(portada, 'utf8').replace(/^entrevista:[\s\S]*$/m, 'preguntas: []\n'),
  );
  compilar();
});

// Se repone el contenido y se vuelve a compilar, para no dejar la salida vacía.
after(() => {
  rmSync(CONTENIDO, { recursive: true });
  cpSync(copia, CONTENIDO, { recursive: true });
  rmSync(copia, { recursive: true });
  compilar();
});

describe('Sitio sin contenido publicado', () => {
  it('PE-25 la portada no muestra las secciones vacías', () => {
    const secciones = [...leer('index.html').matchAll(/<section id="([^"]+)"/g)].map(
      ([, id]) => id,
    );
    assert.deepEqual(secciones, ['inicio', 'nosotros', 'contacto']);
  });

  it('los listados explican que todavía no hay contenido', () => {
    assert.match(leer('areas.html'), /Todavía no hay áreas publicadas/);
    assert.match(leer('equipo.html'), /Todavía no hay perfiles publicados/);
    assert.match(leer('articulos.html'), /Todavía no hay artículos publicados/);
  });
});
