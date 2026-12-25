// Ruta POST /api/contacto, la única parte del sitio que se ejecuta en el servidor.

import type { APIRoute } from 'astro';
import { atenderContacto, type Claves, type Opciones } from '../../lib/contacto/servicio';
import { SITIO } from '../../lib/sitio';

// No se genera al compilar: se atiende en cada solicitud.
export const prerender = false;

// Áreas válidas y WhatsApp: en producción se leen del archivo generado al compilar.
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

// En desarrollo corre sobre Node, sin secretos del Worker, y el envío queda simulado.
async function leerClaves(): Promise<Claves> {
  if (import.meta.env.DEV) return {};
  const { env } = await import('cloudflare:workers');
  return env;
}

// Entrega la solicitud al servicio, que anota un registro sin datos personales.
export const ALL: APIRoute = async ({ request, url }) =>
  atenderContacto(request, {
    maqueta: SITIO.maqueta,
    claves: await leerClaves(),
    leerOpciones: () => leerOpciones(url),
    registrar: (evento) => console.log(JSON.stringify(evento)),
  });
