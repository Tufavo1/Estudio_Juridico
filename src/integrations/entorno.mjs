// @ts-check
// Integración de Astro que decide qué piezas se cargan según el comando que se ejecuta.

import sitemap from '@astrojs/sitemap';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';
import limpiarSalida from './limpiar-salida.mjs';
import pesoImagenes from './peso-imagenes.mjs';
import seguroProduccion from './seguro-produccion.mjs';
import revisionDeImagenes from './revisar-imagenes.mjs';

/**
 * Separa lo que se usa en desarrollo de lo que se publica.
 *
 * Con `astro dev`: Keystatic y React, sobre Node, más la muestra de componentes. El panel
 * en modo local escribe archivos en disco y el runtime de Workers no puede hacerlo.
 *
 * En los demás comandos: solo el adaptador de Cloudflare. El panel local no
 * tiene inicio de sesión, así que no puede existir en una compilación.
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
          updateConfig({ integrations: [react(), keystatic()] });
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
            sitemap(),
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
