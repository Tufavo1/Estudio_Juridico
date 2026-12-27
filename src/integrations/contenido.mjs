// Integración de Astro que trae el contenido de la base antes de compilar y deja publicada su
// versión, para que el panel sepa qué está en línea.

import { writeFile } from 'node:fs/promises';
import { abrirLocal, consultaLocal } from '../../scripts/d1-local.mjs';
import { consultaRest } from '../lib/d1/consulta';
import { escribirContenido } from '../lib/d1/escribir';
import { leerPublicado } from '../lib/d1/leer';
import { origenContenido, raizContenido } from '../lib/origen';

/** `D1_LOCAL` apunta a una base local, para ensayar sin cuenta ni red. */
async function leerBase(env) {
  if (!env.D1_LOCAL) return leerPublicado(consultaRest(env));
  const local = await abrirLocal(env.D1_LOCAL);
  try {
    return await leerPublicado(consultaLocal(local.db));
  } finally {
    await local.cerrar();
  }
}

/** @returns {import('astro').AstroIntegration} */
export default function contenido(env = process.env) {
  // Los datos iniciales no tienen número de versión.
  let version = 0;
  return {
    name: 'contenido',
    hooks: {
      'astro:config:setup': async ({ command, logger }) => {
        if (command === 'preview' || origenContenido(env) !== 'd1') return;
        const copia = await leerBase(env);
        await escribirContenido(copia, raizContenido(env));
        version = copia.version;
        logger.info(`Contenido de la base, versión ${version}: ${copia.entradas.length} entradas.`);
      },
      'astro:build:done': async ({ dir }) => {
        await writeFile(new URL('version.json', dir), JSON.stringify({ version }));
      },
    },
  };
}
