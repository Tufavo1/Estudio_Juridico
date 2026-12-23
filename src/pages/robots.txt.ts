import type { APIRoute } from 'astro';
import { SITIO } from '../lib/sitio';

// Se permite rastrear aun en la maqueta: un buscador bloqueado no alcanza a leer el noindex.
export const GET: APIRoute = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${SITIO.url}/sitemap-index.xml\n`);
