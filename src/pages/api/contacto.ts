// Ruta /api/contacto en desarrollo. Publicado, la atiende antes la entrada del Worker, que no carga
// Astro para no pasarse del tiempo de CPU del plan gratuito.

import type { APIRoute } from 'astro';
import { contactoEnWorker, registrar } from '../../lib/contacto/ruta';
import { atenderContacto } from '../../lib/contacto/servicio';
import { SITIO } from '../../lib/sitio';

// No se genera al compilar: se atiende en cada solicitud.
export const prerender = false;

// En desarrollo corre sobre Node, sin secretos del Worker: el contenido se lee directo y el envío
// queda simulado.
export const ALL: APIRoute = async ({ request, url }) => {
  if (import.meta.env.DEV) {
    const { obtenerOpcionesContacto } = await import('../../datos');
    return atenderContacto(request, {
      maqueta: SITIO.maqueta,
      claves: {},
      leerOpciones: obtenerOpcionesContacto,
      registrar,
    });
  }
  const { env } = await import('cloudflare:workers');
  return contactoEnWorker(request, url, env);
};
