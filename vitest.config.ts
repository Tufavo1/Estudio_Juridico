// Pruebas unitarias con Vitest y cobertura mínima de src/lib.

import { defineConfig } from 'vitest/config';
import { pantallaPanel } from './src/panel/compilar.mjs';

export default defineConfig({
  plugins: [pantallaPanel()],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/lib/**'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
