// Integración de Astro que revisa el peso de las imágenes ya compiladas y comprime las que se pasan.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ajustarPeso, limiteDe } from '../lib/peso-imagenes';

const SALIDA = '.cloudflare/output/v1/workers/default/assets/_astro';

/** @returns {import('astro').AstroIntegration} */
export default function pesoImagenes() {
  return {
    name: 'peso-de-imagenes',
    hooks: {
      'astro:build:done': async ({ logger }) => {
        for (const nombre of readdirSync(SALIDA)) {
          if (!/\.(avif|webp|jpe?g)$/.test(nombre)) continue;
          const ruta = `${SALIDA}/${nombre}`;
          const original = readFileSync(ruta);
          const ajustada = await ajustarPeso(original, limiteDe(nombre));
          if (ajustada === original) continue;
          writeFileSync(ruta, ajustada);
          logger.info(`${nombre}: ${original.length} a ${ajustada.length} bytes`);
        }
      },
    },
  };
}
