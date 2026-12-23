// @ts-check
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import segunEntorno from './src/integrations/entorno.mjs';

export default defineConfig({
  // Sin sesiones: evita que el adaptador pida un espacio KV que no se usa.
  session: false,
  integrations: [segunEntorno()],
  vite: { plugins: [tailwindcss()] },
});
