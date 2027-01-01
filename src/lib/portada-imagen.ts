// Genera al compilar las versiones de la foto de portada que se suba en el panel: la ancha, el
// recorte para teléfono y la de compartir. Así el propietario no tiene que preparar nada.

import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';
import { raizContenido } from './origen';

export const PORTADA_YAML = `${raizContenido()}/content/portada/index.yaml`;
const SALIDA = 'src/generado';

interface Enfoque {
  x: number;
  y: number;
}

/**
 * Mayor recorte con la proporción pedida, reducido por `escala`, centrado en el punto de interés y
 * sin salirse de la foto.
 */
export function recorte(
  ancho: number,
  alto: number,
  proporcion: number,
  escala: number,
  enfoque: Enfoque,
) {
  const height = Math.round(Math.min(alto * escala, ancho / proporcion));
  const width = Math.min(ancho, Math.round(height * proporcion));
  const situar = (punto: number, total: number, parte: number) =>
    Math.min(total - parte, Math.max(0, Math.round((total * punto) / 100 - parte / 2)));
  return {
    left: situar(enfoque.x, ancho, width),
    top: situar(enfoque.y, alto, height),
    width,
    height,
  };
}

/** Lee del archivo que escribe el panel la ruta de la foto y el punto de interés. */
export function leerPortada(yaml: string): { imagen?: string; enfoque: Enfoque } {
  const ruta = /^imagenHero:[ \t]*(['"]?)([^'"\r\n]+)\1[ \t]*$/m.exec(yaml)?.[2]?.trim();
  const bloque = /^enfoque:[ \t]*\r?\n((?:[ \t]+.*\r?\n?)*)/m.exec(yaml)?.[1] ?? '';
  const valor = (eje: 'x' | 'y') => {
    const visto = new RegExp(`^[ \\t]+${eje}:[ \\t]*(\\d+)`, 'm').exec(bloque)?.[1];
    return visto === undefined ? 50 : Math.min(100, Number(visto));
  };
  const enfoque = { x: valor('x'), y: valor('y') };
  return ruta && ruta !== 'null' ? { imagen: ruta, enfoque } : { enfoque };
}

/** Escribe las tres versiones y su hoja en `src/generado`, o las borra si no hay foto. */
export async function prepararPortada(raiz = process.cwd()): Promise<void> {
  const yaml = join(raiz, PORTADA_YAML);
  const salida = (nombre: string) => join(raiz, SALIDA, nombre);
  const { imagen, enfoque } = leerPortada(await readFile(yaml, 'utf8'));
  const origen = imagen && resolve(dirname(yaml), imagen);
  const foto = origen && existsSync(origen) ? origen : null;

  if (!foto) {
    for (const nombre of [
      'portada-ancha.jpg',
      'portada-movil.jpg',
      'portada-compartir.jpg',
      'portada-enfoque.css',
    ]) {
      await rm(salida(nombre), { force: true });
    }
    return;
  }
  await mkdir(join(raiz, SALIDA), { recursive: true });

  // Se respeta la orientación de la cámara y se limita el ancho, que es el mayor que se sirve.
  const base = await sharp(foto)
    .rotate()
    .resize({ width: 2400, withoutEnlargement: true })
    .toBuffer();
  const { width = 0, height = 0 } = await sharp(base).metadata();

  const jpg = { quality: 82, mozjpeg: true };
  // El panel del texto y su fundido los dibuja la hoja, así que la foto va limpia.
  await sharp(base).jpeg(jpg).toFile(salida('portada-ancha.jpg'));
  await sharp(base)
    .extract(recorte(width, height, 4 / 3, 0.65, enfoque))
    .jpeg(jpg)
    .toFile(salida('portada-movil.jpg'));
  // En computador la foto se recorta con CSS. El centro es el valor de partida y ahí manda la
  // composición del diseño. La política de contenido impide el estilo en línea, así que va en hoja.
  if (enfoque.x === 50 && enfoque.y === 50)
    await rm(salida('portada-enfoque.css'), { force: true });
  else {
    await writeFile(
      salida('portada-enfoque.css'),
      `@container (width >= 60rem) {\n  .portada .portada-foto {\n    object-position: ${enfoque.x}% ${enfoque.y}%;\n  }\n}\n`,
    );
  }
  // Versión para compartir en redes, en la proporción que ellas muestran.
  await sharp(base)
    .extract(recorte(width, height, 1200 / 630, 1, enfoque))
    .resize(1200, 630)
    .jpeg(jpg)
    .toFile(salida('portada-compartir.jpg'));
}
