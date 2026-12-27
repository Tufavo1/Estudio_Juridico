// Une el servicio de contacto con el envío que corresponda según el modo y las claves.

import { crearAdaptadoresSimulados } from './adaptadores-simulados';
import { procesarContacto, responder, type Dependencias } from './procesar';
import { crearEnvioResend } from './resend';

/** Áreas válidas y enlace de WhatsApp que el servicio necesita. */
export type Opciones = { tipos: string[]; whatsapp: string | null };

// Secretos del Worker. Sin ellos la maqueta simula el envío.
export type Claves = { RESEND_API_KEY?: string | undefined; CORREO_DESTINO?: string | undefined };

/** Configuración que entrega la ruta /api/contacto en cada solicitud. */
export type Servicio = {
  maqueta: boolean;
  claves?: Claves;
  pedir?: typeof fetch;
  limiteMs?: number;
  leerOpciones: () => Promise<Opciones>;
  registrar: Dependencias['registrar'];
  tomarCupo?: Dependencias['tomarCupo'];
  alEnviar?: Dependencias['alEnviar'];
};

/** Con las dos claves envía de verdad. Con una sola es una mala configuración y no se envía. */
function elegirEnvio(
  { claves = {}, pedir }: Servicio,
  simulado: Dependencias['enviarCorreo'],
): { enviarCorreo: Dependencias['enviarCorreo']; simulado: boolean } {
  const { RESEND_API_KEY: clave, CORREO_DESTINO: destino } = claves;
  if (clave && destino) {
    const envio = crearEnvioResend({ clave, destino, ...(pedir && { pedir }) });
    return { enviarCorreo: envio, simulado: false };
  }
  if (clave || destino) return { enviarCorreo: null, simulado: false };
  return { enviarCorreo: simulado, simulado: simulado !== null };
}

/** Arma las dependencias del servicio según el modo del sitio. */
export async function atenderContacto(solicitud: Request, servicio: Servicio): Promise<Response> {
  let opciones: Opciones | null = null;
  try {
    opciones = await servicio.leerOpciones();
  } catch {
    // Sin las opciones no se puede validar, así que se trata como envío fallido.
  }
  const adaptadores = opciones && crearAdaptadoresSimulados(servicio.maqueta);
  const envio = elegirEnvio(servicio, adaptadores?.enviarCorreo ?? null);
  return procesarContacto(solicitud, {
    tipos: opciones?.tipos ?? [],
    enlaceWhatsapp: opciones?.whatsapp ?? null,
    verificarTurnstile: adaptadores?.verificarTurnstile ?? null,
    ...(opciones ? envio : { enviarCorreo: null }),
    registrar: servicio.registrar,
    tomarCupo: servicio.tomarCupo,
    alEnviar: servicio.alEnviar,
    ...(servicio.limiteMs !== undefined && { limiteMs: servicio.limiteMs }),
  });
}

/** Respuesta 404 en JSON para rutas de la API que no existen. */
export const noEncontrado = () =>
  responder(404, { ok: false, errores: { general: 'Ruta no encontrada.' } });
