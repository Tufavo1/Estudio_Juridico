// Integración de Astro que prepara la foto de portada antes de compilar y cada vez que el panel
// guarda la portada durante el desarrollo.

import { resolve } from 'node:path';
import { PORTADA_YAML, prepararPortada } from '../lib/portada-imagen';

/** @returns {import('astro').AstroIntegration} */
export default function portada() {
  return {
    name: 'foto-de-portada',
    hooks: {
      // La vista previa sirve lo ya compilado. Rehacer la foto ahí recargaba a un servidor de
      // desarrollo abierto en la misma carpeta.
      'astro:config:setup': ({ command }) =>
        command === 'preview' ? undefined : prepararPortada(),
      'astro:server:setup': ({ server, logger }) => {
        const yaml = resolve(PORTADA_YAML);
        server.watcher.add(yaml);
        server.watcher.on('change', (ruta) => {
          if (resolve(ruta) !== yaml) return;
          // Una foto dañada no debe tumbar el servidor: se avisa y queda la anterior.
          prepararPortada().catch((error) => logger.error(String(error)));
        });
      },
    },
  };
}
