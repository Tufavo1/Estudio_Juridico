// @ts-check
// Configuración de Astro: direcciones, seguridad e integraciones.

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import segunEntorno from './src/integrations/entorno.mjs';
import portada from './src/integrations/portada.mjs';
import { politicaCsp } from './src/lib/seguridad';
import { SITIO } from './src/lib/sitio';

// Sitio estático salvo el servicio de contacto, con política de contenido (CSP).
export default defineConfig({
  // Se usa en las URL canónicas y en el mapa del sitio.
  site: SITIO.url,
  // Cada página es un archivo y su dirección no lleva barra final.
  trailingSlash: 'never',
  build: { format: 'file' },
  // Sin sesiones: evita que el adaptador pida un espacio KV que no se usa.
  session: false,
  security: {
    csp: politicaCsp(),
    // El servicio de contacto revisa el origen de toda solicitud y responde con su propio formato.
    checkOrigin: false,
  },
  // El resaltado de código usa estilos en línea, que la política no permite, y no se necesita.
  markdown: { syntaxHighlight: false },
  devToolbar: { enabled: false },
  integrations: [portada(), segunEntorno()],
  // Las fuentes pequeñas no se incrustan como data:, que la política bloquearía.
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
    // El código del servidor va compacto y sin comentarios.
    environments: { ssr: { build: { rolldownOptions: { output: { comments: false } } } } },
  },
});
