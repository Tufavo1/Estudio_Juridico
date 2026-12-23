import type { Consulta } from './esquema';

export const LIMITE_CUERPO = 10 * 1024;

export type Evento = {
  estado: number;
  resultado:
    'enviado' | 'descartado' | 'invalido' | 'rechazado' | 'sin_verificar' | 'envio_fallido';
};

export type Dependencias = {
  tipos: string[];
  enlaceWhatsapp: string | null;
  verificarTurnstile: (pase: string, senal: AbortSignal) => Promise<boolean>;
  enviarCorreo: (consulta: Consulta, senal: AbortSignal) => Promise<void>;
  registrar: (evento: Evento) => void;
  limiteMs?: number;
};

export function procesarContacto(_solicitud: Request, _deps: Dependencias): Promise<Response> {
  throw new Error('sin implementar');
}
