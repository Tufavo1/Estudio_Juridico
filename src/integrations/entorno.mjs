import sitemap from '@astrojs/sitemap';
// @ts-check
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';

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
        }
        const integrations =
          command === 'dev'
            ? [react(), keystatic()]
            : [cloudflare({ imageService: 'compile' }), sitemap()];
        updateConfig({ integrations });
      },
    },
  };
}
