import { encabezadosSeguridad } from '../seguridad';
import { validarContacto, type Consulta, type Errores } from './esquema';

export const LIMITE_CUERPO = 10 * 1024;

export type Evento = {
  id: string;
  duracionMs: number;
  estado: number;
  resultado:
    'enviado' | 'descartado' | 'invalido' | 'rechazado' | 'sin_verificar' | 'envio_fallido';
};

export type Dependencias = {
  tipos: string[];
  enlaceWhatsapp: string | null;
  // En null cuando no hay adaptador configurado.
  verificarTurnstile: ((pase: string, senal: AbortSignal) => Promise<boolean>) | null;
  enviarCorreo: ((consulta: Consulta, senal: AbortSignal) => Promise<void>) | null;
  registrar: (evento: Evento) => void;
  limiteMs?: number;
};

const LIMITE_MS = 5000;

export function responder(
  estado: number,
  cuerpo: object,
  extra: Record<string, string> = {},
): Response {
  return Response.json(cuerpo, {
    status: estado,
    headers: {
      ...encabezadosSeguridad(),
      // Una respuesta JSON no carga nada, así que su política es la más cerrada.
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Cache-Control': 'no-store',
      ...extra,
    },
  });
}

const error = (mensaje: string): { ok: false; errores: Errores } => ({
  ok: false,
  errores: { general: mensaje },
});

/** Devuelve null si supera el límite. Cuenta los bytes recibidos, no los declarados. */
async function leerCuerpo(solicitud: Request): Promise<string | null> {
  if (Number(solicitud.headers.get('content-length')) > LIMITE_CUERPO) return null;
  const decodificador = new TextDecoder('utf-8', { fatal: true });
  const lector = solicitud.body?.getReader();
  let texto = '';
  let total = 0;
  while (lector) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > LIMITE_CUERPO) {
      await lector.cancel();
      return null;
    }
    texto += decodificador.decode(value, { stream: true });
  }
  return texto + decodificador.decode();
}

async function conLimite<T>(tarea: (senal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const control = new AbortController();
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const vencido = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => {
      control.abort();
      rechazar(new Error('Sin respuesta a tiempo'));
    }, ms);
  });
  try {
    return await Promise.race([tarea(control.signal), vencido]);
  } finally {
    clearTimeout(reloj);
  }
}

type Salida = { resultado: Evento['resultado']; respuesta: Response };

async function resolver(solicitud: Request, deps: Dependencias): Promise<Salida> {
  const salida = (
    resultado: Evento['resultado'],
    estado: number,
    cuerpo: object,
    extra?: Record<string, string>,
  ) => ({ resultado, respuesta: responder(estado, cuerpo, extra) });
  const rechazo = (estado: number, mensaje: string, extra?: Record<string, string>) =>
    salida('rechazado', estado, error(mensaje), extra);

  if (solicitud.method !== 'POST') return rechazo(405, 'Método no permitido.', { Allow: 'POST' });
  const envioFallido = () =>
    salida('envio_fallido', 502, {
      ...error('No pudimos enviar tu consulta. Escríbenos por WhatsApp.'),
      ...(deps.enlaceWhatsapp && { whatsapp: deps.enlaceWhatsapp }),
    });
  const { verificarTurnstile, enviarCorreo } = deps;
  // Falla cerrado: sin adaptadores no hay ninguna respuesta que diga que se envió.
  if (!verificarTurnstile || !enviarCorreo) return envioFallido();
  if (solicitud.headers.get('origin') !== new URL(solicitud.url).origin) {
    return rechazo(403, 'Envía tu consulta desde el formulario del sitio.');
  }
  const tipo = solicitud.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (tipo !== 'application/json') return rechazo(415, 'El formato no es válido.');

  let datos: unknown;
  try {
    const cuerpo = await leerCuerpo(solicitud);
    if (cuerpo === null) return rechazo(413, 'La consulta es demasiado grande.');
    datos = JSON.parse(cuerpo);
  } catch {
    return salida('invalido', 400, error('No pudimos leer tu consulta.'));
  }

  // Campo trampa: se responde como éxito para no avisar al robot.
  if ((datos as { sitio_web?: unknown } | null)?.sitio_web) {
    return salida('descartado', 200, { ok: true });
  }

  const validacion = validarContacto(datos, deps.tipos);
  if (!validacion.ok) {
    return salida('invalido', 400, { ok: false, errores: validacion.errores });
  }

  const limite = deps.limiteMs ?? LIMITE_MS;
  let verificado = false;
  try {
    verificado =
      validacion.pase !== '' &&
      (await conLimite((s) => verificarTurnstile(validacion.pase, s), limite)) === true;
  } catch {
    // Falla cerrado: sin una respuesta afirmativa no se envía.
  }
  if (!verificado) {
    return salida('sin_verificar', 403, error('No pudimos verificar tu envío. Intenta de nuevo.'));
  }

  try {
    await conLimite((s) => enviarCorreo(validacion.consulta, s), limite);
  } catch {
    return envioFallido();
  }
  return salida('enviado', 200, { ok: true });
}

/** Atiende `POST /api/contacto`. No guarda la consulta ni la escribe en registros. */
export async function procesarContacto(solicitud: Request, deps: Dependencias): Promise<Response> {
  const inicio = Date.now();
  const { resultado, respuesta } = await resolver(solicitud, deps);
  try {
    // Solo estos cuatro datos: nada de la consulta ni de quién la envía.
    deps.registrar({
      id: crypto.randomUUID(),
      estado: respuesta.status,
      resultado,
      duracionMs: Date.now() - inicio,
    });
  } catch {
    // Un registro caído no puede hacer fallar un envío ya realizado.
  }
  return respuesta;
}
