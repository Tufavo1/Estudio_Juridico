// Pruebas de las versiones de la foto de portada que se generan al compilar.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { leerPortada, prepararPortada, recorte } from '../../src/lib/portada-imagen';

describe('recorte según el punto de interés', () => {
  it('centra el recorte sobre el punto', () => {
    expect(recorte(2400, 1600, 4 / 3, 0.65, { x: 50, y: 50 })).toEqual({
      left: 507,
      top: 280,
      width: 1387,
      height: 1040,
    });
  });

  it('no se sale de la foto aunque el punto esté en una esquina', () => {
    const r = recorte(2400, 1600, 4 / 3, 0.65, { x: 100, y: 0 });
    expect(r.left + r.width).toBe(2400);
    expect(r.top).toBe(0);
  });

  it('en una foto vertical el ancho manda', () => {
    const r = recorte(800, 1600, 2, 1, { x: 50, y: 50 });
    expect(r).toEqual({ left: 0, top: 600, width: 800, height: 400 });
  });
});

describe('lectura de la portada del panel', () => {
  it('entiende la ruta con o sin comillas y el punto de interés', () => {
    expect(
      leerPortada(
        "imagenHero: '../../assets/contenido/portada/a.jpg'\nenfoque:\n  x: 70\n  y: 45\n",
      ),
    ).toEqual({ imagen: '../../assets/contenido/portada/a.jpg', enfoque: { x: 70, y: 45 } });
  });

  it('sin foto ni punto de interés usa el centro', () => {
    expect(leerPortada('titulo: Hola\nimagenHero: null\n')).toEqual({ enfoque: { x: 50, y: 50 } });
  });
});

describe('archivos generados', () => {
  let raiz: string;
  const generado = (nombre: string) => join(raiz, 'src/generado', nombre);
  const portada = (texto: string) =>
    writeFileSync(join(raiz, 'src/content/portada/index.yaml'), texto);

  beforeEach(async () => {
    raiz = mkdtempSync(join(tmpdir(), 'portada-'));
    mkdirSync(join(raiz, 'src/content/portada'), { recursive: true });
    mkdirSync(join(raiz, 'src/assets/contenido/portada'), { recursive: true });
    await sharp({ create: { width: 1200, height: 800, channels: 3, background: 'white' } })
      .jpeg()
      .toFile(join(raiz, 'src/assets/contenido/portada/foto.jpg'));
  });
  afterEach(() => rmSync(raiz, { recursive: true, force: true }));

  it('crea la versión ancha sin velo, con el ancho limitado, y el recorte de teléfono', async () => {
    portada('imagenHero: ../../assets/contenido/portada/foto.jpg\n');
    await prepararPortada(raiz);
    const ancha = sharp(generado('portada-ancha.jpg'));
    expect(await ancha.metadata()).toMatchObject({ width: 1200, height: 800 });
    const { data } = await ancha.raw().toBuffer({ resolveWithObject: true });
    const rojo = (x: number) => data[(400 * 1200 + x) * 3]!;
    // El panel liso del texto lo dibuja la hoja, así que la foto no se oscurece ni se desenfoca.
    expect(rojo(60)).toBeGreaterThan(240);
    expect(rojo(1140)).toBeGreaterThan(240);
    expect(await sharp(generado('portada-movil.jpg')).metadata()).toMatchObject({
      width: 693,
      height: 520,
    });
    expect(await sharp(generado('portada-compartir.jpg')).metadata()).toMatchObject({
      width: 1200,
      height: 630,
    });
  });

  it('una foto más grande se sirve a 2400 de ancho como mucho', async () => {
    await sharp({ create: { width: 3000, height: 2000, channels: 3, background: 'white' } })
      .jpeg()
      .toFile(join(raiz, 'src/assets/contenido/portada/foto.jpg'));
    portada('imagenHero: ../../assets/contenido/portada/foto.jpg\n');
    await prepararPortada(raiz);
    expect(await sharp(generado('portada-ancha.jpg')).metadata()).toMatchObject({
      width: 2400,
      height: 1600,
    });
  });

  it('el punto de interés elegido llega a la foto de computador', async () => {
    const foto = 'imagenHero: ../../assets/contenido/portada/foto.jpg\n';
    portada(`${foto}enfoque:\n  x: 70\n  y: 45\n`);
    await prepararPortada(raiz);
    expect(readFileSync(generado('portada-enfoque.css'), 'utf8')).toContain(
      'object-position: 70% 45%',
    );
    // En el centro, que es el valor de partida, manda la composición del diseño.
    portada(`${foto}enfoque:\n  x: 50\n  y: 50\n`);
    await prepararPortada(raiz);
    expect(existsSync(generado('portada-enfoque.css'))).toBe(false);
  });

  it('sin foto borra lo generado antes', async () => {
    portada('imagenHero: ../../assets/contenido/portada/foto.jpg\n');
    await prepararPortada(raiz);
    portada('titulo: Sin foto\n');
    await prepararPortada(raiz);
    expect(existsSync(generado('portada-ancha.jpg'))).toBe(false);
    expect(existsSync(generado('portada-movil.jpg'))).toBe(false);
    expect(existsSync(generado('portada-compartir.jpg'))).toBe(false);
  });
});
