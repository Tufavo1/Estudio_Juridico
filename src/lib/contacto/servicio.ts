// Une el servicio de contacto con el envío que corresponda según el modo y las claves.

import { SITIO } from '../sitio';
import { crearAdaptadoresSimulados } from './adaptadores-simulados';
import { procesarContacto, responder, type Dependencias } from './procesar';
import { crearEnvioResend } from './resend';
import { crearVerificadorTurnstile } from './turnstile';

/** Áreas válidas y enlace de WhatsApp que el servicio necesita. */
export type Opciones = { tipos: string[]; whatsapp: string | null };

// Secretos del Worker. Sin ellos la maqueta simula el envío.
export type Claves = {
  RESEND_API_KEY?: string | undefined;
  CORREO_DESTINO?: string | undefined;
  TURNSTILE_SECRETO?: string | undefined;
};

/** Configuración que entrega la ruta /api/contacto en cada solicitud. */
export type Servicio = {
  maqueta: boolean;
  claves?: Claves;
  // Clave pública de Turnstile con la que se compiló el formulario.
  claveSitio?: string;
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

/**
 * Con el secreto y la clave de sitio verifica de verdad. El pase simulado solo vale si no hay nada
 * de Turnstile y el envío también es simulado. Lo demás queda sin verificador y no envía.
 */
function elegirVerificacion(
  { claves = {}, claveSitio, pedir }: Servicio,
  simulada: Dependencias['verificarTurnstile'],
  correoReal: boolean,
): Dependencias['verificarTurnstile'] {
  const secreto = claves.TURNSTILE_SECRETO;
  if (secreto && claveSitio) {
    const { hostname } = new URL(SITIO.url);
    return crearVerificadorTurnstile({ secreto, hostname, ...(pedir && { pedir }) });
  }
  return secreto || claveSitio || correoReal ? null : simulada;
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
  const correoReal = envio.enviarCorreo !== null && !envio.simulado;
  const verificarTurnstile = opciones
    ? elegirVerificacion(servicio, adaptadores?.verificarTurnstile ?? null, correoReal)
    : null;
  return procesarContacto(solicitud, {
    tipos: opciones?.tipos ?? [],
    enlaceWhatsapp: opciones?.whatsapp ?? null,
    verificarTurnstile,
    ...(opciones ? envio : { enviarCorreo: null }),
    // Para distinguir en el registro la falta de Turnstile de otros fallos.
    faltaTurnstile: correoReal && verificarTurnstile === null,
    registrar: servicio.registrar,
    tomarCupo: servicio.tomarCupo,
    alEnviar: servicio.alEnviar,
    ...(servicio.limiteMs !== undefined && { limiteMs: servicio.limiteMs }),
  });
}

/** Respuesta 404 en JSON para rutas de la API que no existen. */
export const noEncontrado = () =>
  responder(404, { ok: false, errores: { general: 'Ruta no encontrada.' } });
