// @ts-check
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';

/**
 * Separa lo que se usa en desarrollo de lo que se publica.
 *
 * Con `astro dev`: Keystatic y React, sobre Node. El panel en modo local escribe
 * archivos en disco y el runtime de Workers no puede hacerlo.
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
      'astro:config:setup': ({ command, updateConfig }) => {
        const integrations =
          command === 'dev' ? [react(), keystatic()] : [cloudflare({ imageService: 'compile' })];
        updateConfig({ integrations });
      },
    },
  };
}
