// POST /api/visita. Responde siempre 204, para no dar pistas. No lee la IP, y el agente de usuario
// solo sirve para descartar robots: no se guarda ni se registra.

import type { Base } from '../panel/base';
import { leerBytes } from '../panel/http';
import { encabezadosSeguridad } from '../seguridad';
import { contar, type Suceso } from './contar';

export type EntornoVisita = {
  ASSETS: { fetch: (url: URL, opciones?: RequestInit) => Promise<Response> };
  BD?: Base | undefined;
};

const LARGO = 1024;
// Cookie que deja el panel: las visitas del equipo no se cuentan.
export const SIN_MEDIR = 'sin_medir=1';
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|scrap/i;
// Direcciones de página, sin extensión ni datos. Las de error y el panel no cuentan.
const PAGINA = /^\/(?!(?:404|500|admin|api)(?:\/|$))(?:[a-z0-9-]+(?:\/[\w-]+)?)?$/;
const DOMINIO = /^(?=.{4,100}$)(?:[a-z0-9-]+\.)+[a-z]{2,}$/;

function dominio(valor: unknown, propio: string) {
  if (typeof valor !== 'string') return null;
  const limpio = valor.toLowerCase().replace(/^(?:www|m)\./, '');
  return DOMINIO.test(limpio) && limpio !== propio ? limpio : null;
}

const dispositivo = (ancho: number) =>
  ancho < 768 ? 'movil' : ancho < 1024 ? 'tableta' : 'escritorio';

async function sucesos(solicitud: Request, url: URL, env: EntornoVisita): Promise<Suceso[]> {
  const agente = solicitud.headers.get('user-agent') ?? '';
  if (
    solicitud.method !== 'POST' ||
    solicitud.headers.get('origin') !== url.origin ||
    !agente.startsWith('Mozilla/') ||
    ROBOT.test(agente) ||
    solicitud.headers.get('cookie')?.split(/;\s*/).includes(SIN_MEDIR)
  ) {
    return [];
  }
  const texto = new TextDecoder().decode(await leerBytes(solicitud, LARGO));
  const { tipo, ruta, procedencia, ancho, nuevo } = (JSON.parse(texto) ?? {}) as Record<
    string,
    unknown
  >;
  if ((tipo !== 'visita' && tipo !== 'whatsapp') || typeof ruta !== 'string') return [];
  if (!PAGINA.test(ruta)) return [];
  // Solo cuentan páginas que existan en la compilación.
  const pagina = await env.ASSETS.fetch(new URL(ruta, url), { method: 'HEAD' });
  if (pagina.status !== 200) return [];
  if (tipo === 'whatsapp') return [['whatsapp', '']];
  const origen = dominio(procedencia, url.hostname);
  return [
    ['pagina', ruta],
    ...(nuevo === true ? [['visitante', ''] as Suceso] : []),
    ...(origen ? [['origen', origen] as Suceso] : []),
    ...(typeof ancho === 'number' && ancho > 0
      ? [['dispositivo', dispositivo(ancho)] as Suceso]
      : []),
  ];
}

export async function atenderVisita(solicitud: Request, url: URL, env: EntornoVisita) {
  try {
    if (env.BD) {
      const lista = await sucesos(solicitud, url, env);
      if (lista.length > 0) await contar(env.BD, lista);
    }
  } catch {
    // Medir nunca puede molestar a quien visita ni contar nada de lo enviado.
  }
  return new Response(null, {
    status: 204,
    headers: { ...encabezadosSeguridad(), 'Cache-Control': 'no-store' },
  });
}
