// Envío real del correo mediante la API HTTP de Resend.

import type { Consulta } from './esquema';

const DIRECCION = 'https://api.resend.com/emails';
// El remitente de prueba de Resend funciona sin configurar DNS y solo entrega al dueño de la cuenta.
const REMITENTE = 'Formulario del sitio <onboarding@resend.dev>';

// Clave, destinatario y, en las pruebas, un fetch falso.
export type ConfiguracionResend = { clave: string; destino: string; pedir?: typeof fetch };

// Cuánto dura la clave que identifica un envío repetido.
const VENTANA_MS = 60 * 60 * 1000;

/**
 * Huella SHA-256 del correo y de la hora en curso. Si la misma consulta se reintenta, Resend
 * reconoce la clave y no manda otro correo. No se guarda ni se registra.
 */
async function claveDeEnvio(correo: string): Promise<string> {
  const datos = new TextEncoder().encode(`${Math.floor(Date.now() / VENTANA_MS)}\n${correo}`);
  const huella = new Uint8Array(await crypto.subtle.digest('SHA-256', datos));
  return `contacto-${[...huella].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

// Cuerpo del correo en texto plano.
const cuerpoDe = ({ nombre, correo, telefono, tipo, mensaje }: Consulta) =>
  [
    `Nombre: ${nombre}`,
    `Correo: ${correo ?? 'No indicado'}`,
    `Teléfono: ${telefono ?? 'No indicado'}`,
    `Tipo de consulta: ${tipo}`,
    '',
    mensaje,
    '',
    'Enviado desde la maqueta del sitio',
  ].join('\n');

/** Envía la consulta por la API de Resend. El error no lleva la clave ni datos de la consulta. */
export function crearEnvioResend({ clave, destino, pedir }: ConfiguracionResend) {
  return async (consulta: Consulta, senal: AbortSignal): Promise<void> => {
    // Sin `this`: en Workers, `fetch` llamado como método de otro objeto lanza un error.
    const enviar = pedir ?? fetch;
    const correo = JSON.stringify({
      from: REMITENTE,
      to: [destino],
      subject: `Consulta (${consulta.tipo}): ${consulta.nombre}`,
      text: cuerpoDe(consulta),
      ...(consulta.correo && { reply_to: consulta.correo }),
    });
    const respuesta = await enviar(DIRECCION, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${clave}`,
        'Content-Type': 'application/json',
        // Sin un agente declarado Resend responde 403.
        'User-Agent': 'maqueta-estudio/1.0',
        'Idempotency-Key': await claveDeEnvio(correo),
      },
      body: correo,
      signal: senal,
    });
    if (!respuesta.ok) throw new Error(`Resend respondió ${respuesta.status}`);
  };
}
