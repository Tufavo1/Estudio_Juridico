// Publica el archivo /robots.txt al compilar.

import type { APIRoute } from 'astro';
import { generarRobots } from '../lib/robots';
import { SITIO } from '../lib/sitio';

export const GET: APIRoute = () =>
  new Response(generarRobots(SITIO.url), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
