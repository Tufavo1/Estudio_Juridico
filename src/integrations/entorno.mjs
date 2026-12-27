// @ts-check
// Integración de Astro que decide qué piezas se cargan según el comando que se ejecuta.

import sitemap from '@astrojs/sitemap';
import cloudflare from '@astrojs/cloudflare';
import limpiarSalida from './limpiar-salida.mjs';
import pesoImagenes from './peso-imagenes.mjs';
import seguroProduccion from './seguro-produccion.mjs';
import revisionDeImagenes from './revisar-imagenes.mjs';

/**
 * Separa lo que se usa en desarrollo de lo que se publica.
 *
 * Con `astro dev`: solo la muestra de componentes, sobre Node.
 *
 * En los demás comandos: el adaptador de Cloudflare y las revisiones de la compilación.
 *
 * @returns {import('astro').AstroIntegration}
 */
export default function segunEntorno() {
  return {
    name: 'segun-entorno',
    hooks: {
      'astro:config:setup': ({ command, injectRoute, updateConfig }) => {
        if (command === 'dev') {
          // Está fuera de src/pages para que no pueda entrar en una compilación.
          injectRoute({ pattern: '/muestra', entrypoint: './src/dev/muestra.astro' });
          return;
        }
        // Sin puerto de depuración ni estado en disco, para que varias vistas previas puedan
        // correr a la vez sin disputárselos. El sitio no guarda nada.
        const adapter = cloudflare({
          imageService: 'compile',
          inspectorPort: false,
          persistState: false,
        });
        // El servicio de contacto se ejecuta en el servidor. Astro pide el adaptador en `adapter`,
        // y como se agrega desde una integración debe ir además en la lista para que actúe.
        updateConfig({
          adapter,
          integrations: [
            adapter,
            // La entrada al panel no es contenido para buscadores.
            sitemap({ filter: (pagina) => !pagina.endsWith('/ingresar') }),
            seguroProduccion(),
            revisionDeImagenes(),
            pesoImagenes(),
            limpiarSalida(),
          ],
        });
      },
    },
  };
}
