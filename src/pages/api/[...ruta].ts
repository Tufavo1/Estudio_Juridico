// Atrapa las rutas de la API que no existen y responde 404 en JSON.

import type { APIRoute } from 'astro';
import { noEncontrado } from '../../lib/contacto/servicio';

export const prerender = false;

export const ALL: APIRoute = () => noEncontrado();
