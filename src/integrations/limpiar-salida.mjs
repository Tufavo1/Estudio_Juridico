// Integración de Astro que limpia la compilación terminada.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Carpeta donde el adaptador de Cloudflare deja el resultado.
const SALIDA = '.cloudflare/output/v1/workers';
// Líneas con las que el empaquetador anota de qué archivo viene cada trozo.
const MARCAS_DE_MODULO = /^\/\/ (?:\\0|src\/|node_modules\/).*\n/gm;

/**
 * Deja la salida sin datos del equipo donde se compiló.
 *
 * Astro escribe en el código del servidor la ruta de la carpeta donde se compiló. En Workers no se
 * usa y revela el nombre del equipo y del usuario, así que se reemplaza.
 *
 * @returns {import('astro').AstroIntegration}
 */
export default function limpiarSalida() {
  return {
    name: 'limpiar-salida',
    hooks: {
      'astro:build:done': () => {
        const raiz = process.cwd();
        const entradas = readdirSync(SALIDA, { recursive: true, withFileTypes: true });
        for (const entrada of entradas) {
          if (!entrada.isFile() || !/\.(mjs|js|json)$/.test(entrada.name)) continue;
          const ruta = `${entrada.parentPath}/${entrada.name}`;
          const texto = readFileSync(ruta, 'utf8');
          const limpio = texto
            .replaceAll(pathToFileURL(raiz).href, 'file:///sitio')
            .replaceAll(raiz, '/sitio')
            .replace(MARCAS_DE_MODULO, '');
          if (limpio !== texto) writeFileSync(ruta, limpio);
        }
      },
    },
  };
}
