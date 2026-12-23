import { crearAdaptadoresSimulados } from './adaptadores-simulados';
import { procesarContacto, responder, type Dependencias } from './procesar';

export type Opciones = { tipos: string[]; whatsapp: string | null };

export type Servicio = {
  maqueta: boolean;
  leerOpciones: () => Promise<Opciones>;
  registrar: Dependencias['registrar'];
};

/** Arma las dependencias del servicio según el modo del sitio. */
export async function atenderContacto(solicitud: Request, servicio: Servicio): Promise<Response> {
  let opciones: Opciones | null = null;
  try {
    opciones = await servicio.leerOpciones();
  } catch {
    // Sin las opciones no se puede validar, así que se trata como envío fallido.
  }
  const adaptadores = opciones && crearAdaptadoresSimulados(servicio.maqueta);
  return procesarContacto(solicitud, {
    tipos: opciones?.tipos ?? [],
    enlaceWhatsapp: opciones?.whatsapp ?? null,
    verificarTurnstile: adaptadores?.verificarTurnstile ?? null,
    enviarCorreo: adaptadores?.enviarCorreo ?? null,
    registrar: servicio.registrar,
  });
}

export const noEncontrado = () =>
  responder(404, { ok: false, errores: { general: 'Ruta no encontrada.' } });
