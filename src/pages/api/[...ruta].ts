import type { APIRoute } from 'astro';
import { noEncontrado } from '../../lib/contacto/servicio';

export const prerender = false;

export const ALL: APIRoute = () => noEncontrado();
