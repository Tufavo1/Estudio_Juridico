// Compila la pantalla del panel (TypeScript y estilos) y la entrega como texto al Worker, así no
// queda ningún archivo del panel entre los públicos.

import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ID = 'virtual:pantalla-panel';
const CARPETA = fileURLToPath(new URL('.', import.meta.url));

export function pantallaPanel() {
  return {
    name: 'pantalla-panel',
    resolveId: (id) => (id === ID ? `\0${ID}` : null),
    async load(id) {
      if (id !== `\0${ID}`) return null;
      for (const archivo of readdirSync(CARPETA, { recursive: true })) {
        if (/\.(ts|css)$/.test(archivo)) this.addWatchFile(CARPETA + archivo);
      }
      const { output } = await build({
        configFile: false,
        logLevel: 'silent',
        publicDir: false,
        build: {
          write: false,
          minify: true,
          cssCodeSplit: false,
          modulePreload: false,
          rolldownOptions: { input: `${CARPETA}app.ts`, output: { codeSplitting: false } },
        },
      });
      const codigo = output.find((parte) => parte.type === 'chunk').code;
      const estilo = output.find((parte) => parte.fileName.endsWith('.css')).source;
      return `export const codigo = ${JSON.stringify(codigo)};
export const estilo = ${JSON.stringify(String(estilo))};`;
    },
  };
}
