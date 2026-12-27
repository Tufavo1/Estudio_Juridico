// Entrada del Worker. El contacto y el panel se resuelven aquí. El resto lo atiende Astro.

import { handle } from '@astrojs/cloudflare/handler';
import { contactoEnWorker, type EntornoContacto } from './lib/contacto/ruta';
import { noEncontrado } from './lib/contacto/servicio';
import { crearVerificador } from './lib/panel/acceso';
import { atenderVisita } from './lib/metricas/visita';
import { atenderPanel, type EntornoPanel } from './lib/panel/atender';
import { esContacto, esRutaPanel, esVisita } from './lib/rutas-worker';
import { encabezadosSeguridad } from './lib/seguridad';

const CABECERAS = { ...encabezadosSeguridad(), 'X-Robots-Tag': 'noindex' };

// Las claves de Cloudflare Access se guardan entre solicitudes.
const identificar = crearVerificador();
const pedir: typeof fetch = (destino, opciones) => fetch(destino, opciones);

type Entorno = EntornoContacto & EntornoPanel;

/** Sin identidad válida el panel responde como si no existiera. */
async function cerrado(url: URL, env: EntornoContacto): Promise<Response> {
  if (/^\/+api/i.test(url.pathname)) return noEncontrado();
  // Se entrega la página de error del sitio, nunca un archivo bajo la dirección pedida.
  const pagina = await env.ASSETS.fetch(new URL('/404', url)).catch(() => null);
  return new Response(pagina?.ok ? pagina.body : 'No encontrado', {
    status: 404,
    headers: {
      ...CABECERAS,
      'Content-Type': pagina?.ok ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
    },
  });
}

export default {
  fetch(solicitud: Request, env: Entorno, contexto: Parameters<typeof handle>[2]) {
    const url = new URL(solicitud.url);
    if (esRutaPanel(url.pathname)) {
      return atenderPanel(solicitud, env, { identificar, pedir, cerrado: () => cerrado(url, env) });
    }
    if (esContacto(url.pathname)) return contactoEnWorker(solicitud, url, env);
    if (esVisita(url.pathname)) return atenderVisita(solicitud, url, env);
    return handle(solicitud, env as Parameters<typeof handle>[1], contexto);
  },
};
