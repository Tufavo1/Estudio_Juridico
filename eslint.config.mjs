// Reglas de análisis estático (ESLint) para JavaScript, TypeScript y Astro.

import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // Documentacion/ es material de trabajo del propietario, sin versionar: no es parte del sitio.
  globalIgnores([
    'dist/',
    '.astro/',
    '.cloudflare/',
    '.wrangler/',
    '.panel-local/',
    'coverage/',
    'reports/',
    'Documentacion/',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  astro.configs.recommended,
  { languageOptions: { globals: globals.node } },
  // La pantalla del panel corre en el navegador.
  { files: ['src/panel/**'], languageOptions: { globals: globals.browser } },
);
