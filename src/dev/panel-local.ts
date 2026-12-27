// Panel para probar en este equipo, sin cuenta de Cloudflare: el ingreso es simulado y se elige el
// rol. Es una entrada aparte que la compilación publicada no incluye.

import { contactoEnWorker, type EntornoContacto } from '../lib/contacto/ruta';
import { atenderVisita } from '../lib/metricas/visita';
import { atenderPanel, type EntornoPanel } from '../lib/panel/atender';
import { cabeceras, responder } from '../lib/panel/http';
import { archivo } from '../lib/panel/pantalla';
import { esContacto, esRutaPanel, esVisita } from '../lib/rutas-worker';

const MARCA = 'INGRESO SIMULADO SOLO PARA DESARROLLO';

export const CUENTAS: Record<string, string> = {
  administrador: 'administrador@estudio.example',
  editor: 'editor@estudio.example',
  lector: 'lector@estudio.example',
};

const rolElegido = (solicitud: Request) =>
  /(?:^|;\s*)panel_rol=(\w+)/.exec(solicitud.headers.get('cookie') ?? '')?.[1] ?? '';

const elegir = () =>
  archivo(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Ingreso de prueba</title><link rel="stylesheet" href="/admin/panel.css"></head><body><main class="aviso-acceso"><h1>Ingreso de prueba</h1><p class="nota">${MARCA}</p><p>Esta pantalla solo existe en este equipo. No comprueba quién eres. Elige con qué rol quieres probar el panel.</p><ul class="accesos">${Object.keys(
      CUENTAS,
    )
      .map((rol) => `<li><a class="boton" href="/entrar?rol=${rol}">Entrar como ${rol}</a></li>`)
      .join('')}</ul></main></body></html>`,
    'text/html',
  );

/** Imita la salida de Access: borra la cookie y solo vuelve a una dirección de este mismo sitio. */
function salir(url: URL) {
  const porDefecto = `${url.origin}/ingresar#salida`;
  let destino = porDefecto;
  try {
    const pedida = new URL(url.searchParams.get('returnTo') ?? porDefecto, url);
    if (pedida.origin === url.origin) destino = pedida.href;
  } catch {
    // Una dirección mal escrita se ignora.
  }
  return new Response(null, {
    status: 303,
    headers: {
      ...cabeceras(),
      Location: destino,
      'Set-Cookie': 'panel_rol=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict',
    },
  });
}

/** La sesión de prueba se declara como simulada para que la pantalla lo diga. */
async function marcarSimulada(respuesta: Response) {
  if (!respuesta.ok) return respuesta;
  const datos = (await respuesta.json()) as object;
  return Response.json({ ...datos, simulado: true }, { headers: respuesta.headers });
}

type EntornoLocal = EntornoPanel &
  EntornoContacto & { LISTO: { fetch: (url: string) => Promise<Response> } };

const esperar = () =>
  new Response(
    '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="refresh" content="2"><title>Preparando</title></head><body><p>Preparando el panel. Esta página se actualiza sola.</p></body></html>',
    {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': '2',
      },
    },
  );

export default {
  async fetch(solicitud: Request, env: EntornoLocal) {
    const url = new URL(solicitud.url);
    // Aunque alguien lo publicara por error, solo responde en este equipo.
    if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
      return new Response(MARCA, { status: 403 });
    }
    if (url.pathname === '/entrar' || esRutaPanel(url.pathname)) {
      if (!(await env.LISTO.fetch(url.href)).ok) return esperar();
    }
    if (url.pathname === '/cdn-cgi/access/logout') return salir(url);
    if (url.pathname === '/entrar') {
      const rol = url.searchParams.get('rol') ?? '';
      if (!Object.hasOwn(CUENTAS, rol)) return elegir();
      return new Response(null, {
        status: 303,
        headers: {
          Location: '/admin',
          'Set-Cookie': `panel_rol=${rol}; Path=/; HttpOnly; SameSite=Strict`,
        },
      });
    }
    // El estilo de la pantalla de ingreso no requiere haber entrado.
    if (esRutaPanel(url.pathname)) {
      const estilo = url.pathname === '/admin/panel.css';
      // Access responde 401 a los pedidos de la pantalla cuando la sesión venció.
      const deLaPantalla = solicitud.headers.get('x-requested-with') === 'XMLHttpRequest';
      const respuesta = await atenderPanel(solicitud, env, {
        identificar: async () =>
          CUENTAS[rolElegido(solicitud)] ?? (estilo ? CUENTAS['lector']! : null),
        pedir: (destino, opciones) => fetch(destino, opciones),
        cerrado: async () =>
          deLaPantalla
            ? responder(401, { mensaje: 'Tu sesión terminó.' })
            : new Response(null, {
                status: 303,
                headers: { ...cabeceras(), Location: new URL('/entrar', url).href },
              }),
      });
      return url.pathname === '/api/admin/sesion' ? marcarSimulada(respuesta) : respuesta;
    }
    if (esContacto(url.pathname)) return contactoEnWorker(solicitud, url, env);
    if (esVisita(url.pathname)) return atenderVisita(solicitud, url, env);
    return env.ASSETS.fetch(url);
  },
};
