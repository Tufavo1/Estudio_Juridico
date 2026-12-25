// Acceso a los archivos de la compilación que revisan las pruebas.

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export const SALIDA = '.cloudflare/output/v1/workers/default/assets';

/** Todos los archivos publicados. */
export const archivos = () =>
  readdirSync(SALIDA, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name));

export const leer = (ruta, raiz = '.') => readFileSync(join(raiz, SALIDA, ruta), 'utf8');

/** Rutas publicadas según el mapa del sitio, sin el dominio. */
export const rutasDelSitio = () =>
  [...leer('sitemap-0.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url).pathname,
  );

/** Cada página HTML con su contenido. */
export const paginasHtml = () =>
  archivos()
    .filter((ruta) => ruta.endsWith('.html'))
    .map((ruta) => ({ archivo: relative(SALIDA, ruta), html: readFileSync(ruta, 'utf8') }));
