// Pruebas sobre el contenido de ejemplo que trae el repositorio.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { leerIniciales } from '../../src/lib/d1/semilla';
import { validarImagen } from '../../src/lib/imagenes';

// Los campos que estas pruebas miran.
type Campos = Record<
  'titulo' | 'nombre' | 'autor' | 'area' | 'video' | 'texto' | 'razonSocial' | 'rut',
  string
> &
  Record<'domicilio' | 'correo' | 'whatsapp', string> & {
    preguntas: unknown[];
    valores: unknown[];
    entrevista: { titulo: string };
    primeraConsulta: { modalidad: string };
  };

// Lee el contenido igual que la carga de los datos iniciales.
const { entradas } = leerIniciales('src');
const de = (coleccion: string) =>
  entradas
    .filter((e) => e.coleccion === coleccion)
    .map(({ slug, estado, orden, datos }) => ({
      slug,
      estado,
      orden,
      entry: datos as Campos,
    }));
const leer = async () => ({
  areas: de('areas'),
  equipo: de('equipo'),
  articulos: de('articulos'),
  testimonios: de('testimonios'),
  portada: de('portada')[0]!.entry,
  ajustes: de('ajustes')[0]!.entry,
});

const imagenes = () =>
  readdirSync('src/assets/contenido', { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name));

// Que todo dato de demostración se reconozca como ficticio.
describe('datos de demostración', () => {
  it('RF-03 hay áreas de Penal, Penal económico y Familia, en ese orden, y una sin publicar', async () => {
    const { areas } = await leer();
    const publicadas = areas
      .filter((a) => a.estado === 'publicado')
      .sort((a, b) => a.orden - b.orden)
      .map((a) => a.entry.titulo);
    expect(publicadas).toEqual(['Penal', 'Penal económico', 'Familia']);
    expect(areas.filter((a) => a.estado !== 'publicado')).toHaveLength(1);
  });

  it('RF-07 dos perfiles ficticios son visibles y el tercero está oculto', async () => {
    const { equipo } = await leer();
    const visibles = equipo.map((p) => [p.entry['nombre'], p.estado === 'publicado']).sort();
    expect(visibles).toEqual([
      ['Bruno Ejemplo Lagos', false],
      ['Elena Ejemplo Salas', true],
      ['Tomás Ejemplo Rivas', true],
    ]);
  });

  it('RF-32 hay tres artículos publicados, un borrador y un video', async () => {
    const { articulos } = await leer();
    expect(articulos.filter((a) => a.estado === 'publicado')).toHaveLength(3);
    expect(articulos.filter((a) => a.estado === 'borrador')).toHaveLength(1);
    expect(articulos.some((a) => a.entry['video'] && a.estado === 'publicado')).toBe(true);
  });

  it('RF-33 hay tres testimonios de ejemplo visibles y uno oculto', async () => {
    const { testimonios } = await leer();
    expect(testimonios.filter((t) => t.estado === 'publicado')).toHaveLength(3);
    expect(testimonios.filter((t) => t.estado !== 'publicado')).toHaveLength(1);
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

  it('RF-26 los datos legales se reconocen como ficticios y no hay primera consulta', async () => {
    const { ajustes } = await leer();
    expect(ajustes.razonSocial).toContain('ficticia');
    expect(ajustes.rut).toContain('ficticio');
    expect(ajustes.domicilio).toContain('Ficticia');
    expect(ajustes.correo).toMatch(/@example\.com$/);
    expect(ajustes.whatsapp).toBe('+56 9 8389 6471');
    expect(ajustes.primeraConsulta.modalidad).toBe('no');
  });

  it('el contenido no conserva texto de relleno', () => {
    const archivos = readdirSync('src/content', { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => join(e.parentPath, e.name));
    expect(archivos.length).toBeGreaterThan(0);
    for (const ruta of archivos)
      expect(readFileSync(ruta, 'utf8'), ruta).not.toMatch(/lorem|ipsum/i);
  });

  it('PU-24 el autor y el área de cada artículo existen', async () => {
    const { articulos, areas, equipo } = await leer();
    for (const { entry } of articulos) {
      expect(equipo.map((p) => p.slug)).toContain(entry.autor);
      expect(areas.map((a) => a.slug)).toContain(entry.area);
    }
  });

  it('RF-11 las imágenes de artículos no repiten las de otras secciones', () => {
    // La regla es sobre los artículos: fuera de ellos el propietario puede reutilizar una foto.
    const contenidos = imagenes().map((ruta) => ({
      ruta,
      bytes: readFileSync(ruta).toString('base64'),
    }));
    for (const articulo of contenidos.filter(({ ruta }) => ruta.includes('/articulos/'))) {
      const iguales = contenidos.filter(({ bytes }) => bytes === articulo.bytes);
      expect(iguales, articulo.ruta).toHaveLength(1);
    }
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
