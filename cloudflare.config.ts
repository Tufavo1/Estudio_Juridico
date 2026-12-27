// Publicación en Cloudflare Workers: nombre, dominio y entrega de los archivos.

import { bindings, defineConfig } from 'cf/config';

// La base del panel se declara solo si se conoce su identificador. Sin él no se crea ninguna y el
// panel queda cerrado.
const base = process.env['D1_BASE_ID'];

export default defineConfig({
  worker: {
    name: 'estudio-sitio-web',
    compatibilityDate: '2026-12-01',
    // Una sola entrada: la protección de acceso se configura sobre este nombre, y una dirección
    // alterna de workers.dev quedaría abierta.
    domains: ['mockup-estudio-juridico.dinovance.cl'],
    workersDev: false,
    previewUrls: false,
    // Entrada propia: resuelve el contacto y el panel antes de cargar Astro.
    entrypoint: './src/worker.ts',
    env: { BD: base ? bindings.d1({ id: base }) : undefined },
    // Entrega 404.html con código 404 en las direcciones que no existen.
    assets: { notFoundHandling: '404-page', runWorkerFirst: ['/api/*', '/admin', '/admin/*'] },
  },
});
