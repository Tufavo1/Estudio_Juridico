// Deja lo leído de la base como archivos, con la misma forma que el contenido del repositorio.

import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { stringify } from 'yaml';
import { COLECCIONES, conImagenes, PREFIJO_IMAGEN } from './colecciones.ts';
import type { Copia } from './leer.ts';
import { frontmatter } from './revisar.ts';

/** Reemplaza `raiz` entera, para que no quede nada de una lectura anterior. */
export async function escribirContenido({ entradas, imagenes }: Copia, raiz: string) {
  await rm(raiz, { recursive: true, force: true });
  const guardar = async (ruta: string, contenido: string | Uint8Array) => {
    await mkdir(dirname(ruta), { recursive: true });
    await writeFile(ruta, contenido);
  };
  for (const coleccion of Object.keys(COLECCIONES)) {
    await mkdir(join(raiz, 'content', coleccion), { recursive: true });
  }
  for (const entrada of entradas) {
    const { coleccion, slug, cuerpo } = entrada;
    const { extension } = COLECCIONES[coleccion];
    const datos = conImagenes(coleccion, frontmatter(entrada), (ruta) => PREFIJO_IMAGEN + ruta);
    const yaml = stringify(datos);
    await guardar(
      join(raiz, 'content', coleccion, `${slug}.${extension}`),
      extension === 'md' ? `---\n${yaml}---\n${cuerpo}` : yaml,
    );
  }
  for (const { ruta, contenido } of imagenes) {
    await guardar(join(raiz, 'assets/contenido', ruta), contenido);
  }
}
