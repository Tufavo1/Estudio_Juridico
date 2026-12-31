// Servicio de contacto: revisa la solicitud, valida, verifica a la persona y envía, sin guardar
// nada.

import { encabezadosSeguridad } from '../seguridad';
import { validarContacto, type Consulta, type Errores } from './esquema';

// Tamaño máximo de la solicitud, en bytes.
export const LIMITE_CUERPO = 10 * 1024;
// Cuánto se lee como máximo de un cuerpo que ya se rechazó por tamaño.
const LIMITE_DESCARTE = 1024 * 1024;

/** Lo único que se anota en el registro de cada solicitud. */
export type Evento = {
  id: string;
  duracionMs: number;
  estado: number;
  resultado:
    | 'enviado'
    | 'descartado'
    | 'invalido'
    | 'rechazado'
    | 'sin_verificar'
    | 'sin_cupo'
    | 'envio_fallido'
    // Hay correo real y falta configurar Turnstile.
    | 'sin_turnstile';
};

/**
 * Lo que el servicio recibe desde fuera (inyección de dependencias), para poder probarlo sin red.
 */
export type Dependencias = {
  tipos: string[];
  enlaceWhatsapp: string | null;
  // En null cuando no hay adaptador configurado.
  verificarTurnstile: ((pase: string, senal: AbortSignal) => Promise<boolean>) | null;
  enviarCorreo: ((consulta: Consulta, senal: AbortSignal) => Promise<void>) | null;
  registrar: (evento: Evento) => void;
  // Devuelve falso si se agotó el tope de envíos. Sin indicar, no hay tope.
  tomarCupo?: (() => Promise<boolean>) | undefined;
  // Indica que no se envía porque falta configurar Turnstile.
  faltaTurnstile?: boolean;
  // Avisa que una consulta se aceptó, para contarla.
  alEnviar?: ((consulta: Consulta) => Promise<void>) | undefined;
  limiteMs?: number;
  // Se informa en la respuesta para que el formulario no diga que llegó algo que no salió.
  simulado?: boolean;
};

// Tiempo máximo para leer, para verificar, para enviar y para descartar un cuerpo rechazado.
const LIMITE_MS = 5000;

/** Respuesta JSON con los encabezados de seguridad y sin caché. */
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

// Cuerpo de error con un mensaje general.
const error = (mensaje: string): { ok: false; errores: Errores } => ({
  ok: false,
  errores: { general: mensaje },
});

/**
 * Lee y bota lo que falta de un cuerpo rechazado, con tope de bytes y de tiempo. Si se responde
 * con datos en camino, la conexión se corta y quien envía puede ver un error en vez del rechazo.
 */
async function descartarResto(
  lector: ReadableStreamDefaultReader<Uint8Array>,
  recibidos: number,
  ms: number,
): Promise<void> {
  const leer = async () => {
    let total = recibidos;
    while (total <= LIMITE_DESCARTE) {
      const { done, value } = await lector.read();
      if (done) return;
      // Un trozo vacío también cuenta, para que el ciclo siempre termine.
      total += value.byteLength || 1;
    }
    await lector.cancel();
  };
  try {
    await conLimite(leer, ms);
  } catch {
    // El rechazo ya está decidido y un corte al leer no lo cambia. Se suelta lo que quede.
    lector.cancel().catch(() => {});
  }
}

/** Lee hasta el límite. Sin texto si lo supera, y siempre con los bytes recibidos. */
async function leerHastaLimite(
  lector: ReadableStreamDefaultReader<Uint8Array>,
): Promise<{ texto: string | null; total: number }> {
  const decodificador = new TextDecoder('utf-8', { fatal: true });
  let texto = '';
  let total = 0;
  while (true) {
    const { done, value } = await lector.read();
    if (done) return { texto: texto + decodificador.decode(), total };
    total += value.byteLength;
    if (total > LIMITE_CUERPO) return { texto: null, total };
    texto += decodificador.decode(value, { stream: true });
  }
}

/**
 * Devuelve null si supera el límite. Cuenta los bytes recibidos, no los declarados. Falla si el
 * cuerpo deja de llegar.
 */
async function leerCuerpo(solicitud: Request, ms: number): Promise<string | null> {
  const lector = solicitud.body?.getReader();
  if (!lector) return '';
  if (Number(solicitud.headers.get('content-length')) > LIMITE_CUERPO) {
    await descartarResto(lector, 0, ms);
    return null;
  }
  try {
    const { texto, total } = await conLimite(() => leerHastaLimite(lector), ms);
    if (texto === null) await descartarResto(lector, total, ms);
    return texto;
  } catch (falla) {
    lector.cancel().catch(() => {});
    throw falla;
  }
}

// Ejecuta una tarea con plazo: si vence, la aborta (AbortController) y falla.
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

// Resultado interno: la etiqueta para el registro y la respuesta para el navegador.
type Salida = { resultado: Evento['resultado']; respuesta: Response };

// Pasa la solicitud por las comprobaciones en orden y se detiene en la primera que falla.
async function resolver(solicitud: Request, deps: Dependencias): Promise<Salida> {
  const salida = (
    resultado: Evento['resultado'],
    estado: number,
    cuerpo: object,
    extra?: Record<string, string>,
  ) => ({ resultado, respuesta: responder(estado, cuerpo, extra) });
  const rechazo = (estado: number, mensaje: string, extra?: Record<string, string>) =>
    salida('rechazado', estado, error(mensaje), extra);

  // Método, configuración, origen y formato se revisan antes de leer el cuerpo.
  if (solicitud.method !== 'POST') return rechazo(405, 'Método no permitido.', { Allow: 'POST' });
  const envioFallido = (resultado: Evento['resultado'] = 'envio_fallido') =>
    salida(resultado, 502, {
      ...error('No pudimos enviar tu consulta. Escríbenos por WhatsApp.'),
      ...(deps.enlaceWhatsapp && { whatsapp: deps.enlaceWhatsapp }),
    });
  const { verificarTurnstile, enviarCorreo } = deps;
  // Falla cerrado: sin adaptadores no hay ninguna respuesta que diga que se envió.
  if (!verificarTurnstile || !enviarCorreo) {
    return envioFallido(deps.faltaTurnstile ? 'sin_turnstile' : 'envio_fallido');
  }
  if (solicitud.headers.get('origin') !== new URL(solicitud.url).origin) {
    return rechazo(403, 'Envía tu consulta desde el formulario del sitio.');
  }
  const tipo = solicitud.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (tipo !== 'application/json') return rechazo(415, 'El formato no es válido.');

  // Plazo para cada espera externa.
  const limite = deps.limiteMs ?? LIMITE_MS;
  // Lectura del cuerpo con límite de tamaño y conversión desde JSON.
  let datos: unknown;
  try {
    const cuerpo = await leerCuerpo(solicitud, limite);
    if (cuerpo === null) return rechazo(413, 'La consulta es demasiado grande.');
    datos = JSON.parse(cuerpo);
  } catch {
    return salida('invalido', 400, error('No pudimos leer tu consulta.'));
  }

  const exito = { ok: true, ...(deps.simulado && { simulado: true }) };
  // Campo trampa: se responde como éxito para no avisar al robot.
  if ((datos as { sitio_web?: unknown } | null)?.sitio_web) {
    return salida('descartado', 200, exito);
  }

  // Validación de los campos.
  const validacion = validarContacto(datos, deps.tipos);
  if (!validacion.ok) {
    return salida('invalido', 400, { ok: false, errores: validacion.errores });
  }

  // Verificación de que la consulta la envía una persona.
  let verificado = false;
  // Envío del correo, con el mismo plazo.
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

  // Se cuenta recién aquí: solo lo válido y verificado gasta cupo. Si la base falla no se frena.
  if (deps.tomarCupo && !(await deps.tomarCupo().catch(() => true))) {
    return salida('sin_cupo', 429, {
      ...error('Ya recibimos muchas consultas por este formulario. Escríbenos por WhatsApp.'),
      ...(deps.enlaceWhatsapp && { whatsapp: deps.enlaceWhatsapp }),
    });
  }

  try {
    await conLimite((s) => enviarCorreo(validacion.consulta, s), limite);
  } catch {
    return envioFallido();
  }
  // Si no se puede contar, la consulta ya salió igual.
  await deps.alEnviar?.(validacion.consulta).catch(() => {});
  return salida('enviado', 200, exito);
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
