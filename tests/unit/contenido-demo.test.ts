import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createReader } from '@keystatic/core/reader';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import panel from '../../keystatic.config';
import { validarImagen } from '../../src/lib/imagenes';

const lector = createReader(process.cwd(), panel);
const leer = async () => ({
  areas: await lector.collections.areas.all(),
  equipo: await lector.collections.equipo.all(),
  articulos: await lector.collections.articulos.all(),
  testimonios: await lector.collections.testimonios.all(),
  portada: await lector.singletons.portada.readOrThrow(),
  ajustes: await lector.singletons.ajustes.readOrThrow(),
});

const imagenes = () =>
  readdirSync('src/assets/contenido', { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name));

describe('datos de demostración', () => {
  it('RF-03 hay áreas de Familia, Penal, una por definir y una sin publicar', async () => {
    const { areas } = await leer();
    const publicadas = areas.filter((a) => a.entry.publicada).map((a) => a.entry.titulo);
    expect(publicadas.sort()).toEqual(['Familia', 'Penal', 'Área por definir'].sort());
    expect(areas.filter((a) => !a.entry.publicada)).toHaveLength(1);
  });

  it('RF-07 Socio A y Socia B son visibles y Socio C está oculto', async () => {
    const { equipo } = await leer();
    const visibles = equipo.map((p) => [p.entry.nombre, p.entry.visible]).sort();
    expect(visibles).toEqual([
      ['Socia B', true],
      ['Socio A', true],
      ['Socio C', false],
    ]);
  });

  it('RF-32 hay tres artículos publicados, un borrador y un video', async () => {
    const { articulos } = await leer();
    expect(articulos.filter((a) => a.entry.estado === 'publicado')).toHaveLength(3);
    expect(articulos.filter((a) => a.entry.estado === 'borrador')).toHaveLength(1);
    expect(articulos.some((a) => a.entry.video && a.entry.estado === 'publicado')).toBe(true);
  });

  it('RF-33 hay tres testimonios de ejemplo visibles y uno oculto', async () => {
    const { testimonios } = await leer();
    expect(testimonios.filter((t) => t.entry.visible)).toHaveLength(3);
    expect(testimonios.filter((t) => !t.entry.visible)).toHaveLength(1);
    for (const { entry } of testimonios) {
      expect(entry.autor).toContain('Cliente de ejemplo');
      expect(entry.texto).toContain('no es un testimonio real');
    }
  });

  it('RF-10 la portada trae entrevista, valores y cinco preguntas', async () => {
    const { portada } = await leer();
    expect(portada.preguntas).toHaveLength(5);
    expect(portada.valores.length).toBeGreaterThan(0);
    expect(portada.entrevista.titulo).not.toBe('');
  });

  it('RF-26 los ajustes no inventan datos legales ni primera consulta', async () => {
    const { ajustes } = await leer();
    for (const campo of ['razonSocial', 'rut', 'domicilio', 'correo'] as const) {
      expect(ajustes[campo]).toBe('[Por definir]');
    }
    expect(ajustes.whatsapp).toBe('+56 9 0000 0000');
    expect(ajustes.primeraConsulta.modalidad).toBe('no');
  });

  it('PU-24 el autor y el área de cada artículo existen', async () => {
    const { articulos, areas, equipo } = await leer();
    for (const { entry } of articulos) {
      expect(equipo.map((p) => p.slug)).toContain(entry.autor);
      expect(areas.map((a) => a.slug)).toContain(entry.area);
    }
  });

  it('RF-11 las imágenes de artículos no repiten las de otras secciones', () => {
    const contenidos = imagenes().map((ruta) => readFileSync(ruta).toString('base64'));
    expect(new Set(contenidos).size).toBe(contenidos.length);
  });

  it('las imágenes de artículos se distinguen del fondo de las secciones', async () => {
    // Los dos fondos claros de la paleta.
    const fondos = ['#ffffff', '#f6f7f9'];
    for (const ruta of imagenes().filter((r) => r.includes('/articulos/'))) {
      const [r, g, b] = await sharp(ruta)
        .extract({ left: 4, top: 4, width: 1, height: 1 })
        .raw()
        .toBuffer();
      const esquina = [r, g, b].map((v) => v!.toString(16).padStart(2, '0')).join('');
      const distancia = fondos.map((f) =>
        Math.max(
          ...[0, 2, 4].map((i) =>
            Math.abs(parseInt(esquina.slice(i, i + 2), 16) - parseInt(f.slice(i + 1, i + 3), 16)),
          ),
        ),
      );
      expect(Math.min(...distancia), `${ruta}: #${esquina}`).toBeGreaterThan(16);
    }
  });

  it('PU-25 las imágenes de demostración son válidas', () => {
    expect(imagenes().length).toBeGreaterThan(0);
    for (const ruta of imagenes()) {
      expect(validarImagen(ruta, readFileSync(ruta)), ruta).toMatchObject({ ok: true });
    }
  });
});
