export const PASE_SIMULADO = '';
export function crearAdaptadoresSimulados(_maqueta: boolean): {
  verificarTurnstile: (pase: string, senal: AbortSignal) => Promise<boolean>;
  enviarCorreo: (consulta: unknown, senal: AbortSignal) => Promise<void>;
} | null {
  throw new Error('sin implementar');
}
