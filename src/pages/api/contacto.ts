import type { APIRoute } from 'astro';
import { atenderContacto, type Opciones } from '../../lib/contacto/servicio';
import { SITIO } from '../../lib/sitio';

export const prerender = false;

async function leerOpciones(origen: URL): Promise<Opciones> {
  // En desarrollo no hay runtime de Workers y el contenido se lee directo.
  if (import.meta.env.DEV) {
    const { obtenerOpcionesContacto } = await import('../../datos');
    return obtenerOpcionesContacto();
  }
  const { env } = await import('cloudflare:workers');
  const respuesta = await env.ASSETS.fetch(new URL('/contacto-opciones.json', origen));
  if (!respuesta.ok) throw new Error('Sin opciones de contacto.');
  return respuesta.json();
}

export const ALL: APIRoute = ({ request, url }) =>
  atenderContacto(request, {
    maqueta: SITIO.maqueta,
    leerOpciones: () => leerOpciones(url),
    registrar: (evento) => console.log(JSON.stringify(evento)),
  });
