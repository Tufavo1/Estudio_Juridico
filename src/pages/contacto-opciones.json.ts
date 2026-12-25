// Archivo JSON con las opciones que necesita el servicio de contacto.

import type { APIRoute } from 'astro';
import { obtenerOpcionesContacto } from '../datos';

// Se genera al compilar. Así el código del servidor no lleva el contenido del sitio, que incluye
// lo que está oculto.
export const GET: APIRoute = async () => Response.json(await obtenerOpcionesContacto());
