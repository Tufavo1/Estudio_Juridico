/**
 * Adaptadores SIMULADOS para la maqueta: no verifican personas, no envían y no guardan. Los reales
 * (Turnstile y correo) se escriben aparte y reemplazan a estos.
 */
import type { Dependencias } from './procesar';

export const PASE_SIMULADO = 'pase-simulado';

type Adaptadores = {
  verificarTurnstile: NonNullable<Dependencias['verificarTurnstile']>;
  enviarCorreo: NonNullable<Dependencias['enviarCorreo']>;
};

/** Fuera de la maqueta no entrega nada, y el servicio responde que no pudo enviar. */
export function crearAdaptadoresSimulados(maqueta: boolean): Adaptadores | null {
  if (!maqueta) return null;
  return {
    verificarTurnstile: async (pase) => pase === PASE_SIMULADO,
    enviarCorreo: async () => {},
  };
}
