// Publicación en Cloudflare Workers: nombre, dominio y entrega de los archivos.

import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'estudio-sitio-web',
    compatibilityDate: '2026-12-01',
    // Una sola entrada: la protección de acceso se configura sobre este nombre, y una dirección
    // alterna de workers.dev quedaría abierta.
    domains: ['mockup-estudio-juridico.dinovance.cl'],
    workersDev: false,
    previewUrls: false,
    // Entrega 404.html con código 404 en las direcciones que no existen.
    assets: { notFoundHandling: '404-page', runWorkerFirst: ['/api/*'] },
  },
});
