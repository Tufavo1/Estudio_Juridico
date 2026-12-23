import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validarImagen } from '../lib/imagenes';

const CARPETA = 'src/assets/contenido';

/** Devuelve un problema por cada imagen que no se puede publicar. */
export function revisarImagenes(carpeta = CARPETA) {
  return readdirSync(carpeta, { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile())
    .map((entrada) => join(entrada.parentPath, entrada.name))
    .sort()
    .flatMap((ruta) => {
      const resultado = validarImagen(ruta, readFileSync(ruta));
      return resultado.ok ? [] : [`${ruta}: ${resultado.error}`];
    });
}

/**
 * El panel no permite limitar el peso ni el tipo al subir, así que se revisa al compilar. Una
 * compilación fallida deja en línea la versión anterior.
 *
 * @returns {import('astro').AstroIntegration}
 */
export default function revisionDeImagenes() {
  return {
    name: 'revisar-imagenes',
    hooks: {
      'astro:build:start': () => {
        const problemas = revisarImagenes();
        if (problemas.length > 0) {
          throw new Error(`Hay imágenes que no se pueden publicar.\n${problemas.join('\n')}`);
        }
      },
    },
  };
}
