import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'estudio-sitio-web',
    compatibilityDate: '2026-12-01',
    // Entrega 404.html con código 404 en las direcciones que no existen.
    assets: { notFoundHandling: '404-page', runWorkerFirst: ['/api/*'] },
  },
});
