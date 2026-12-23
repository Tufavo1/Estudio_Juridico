export type Servicio = {
  maqueta: boolean;
  leerOpciones: () => Promise<{ tipos: string[]; whatsapp: string | null }>;
  registrar: (evento: unknown) => void;
};
export async function atenderContacto(_solicitud: Request, _servicio: Servicio): Promise<Response> {
  throw new Error('sin implementar');
}
export function noEncontrado(): Response {
  throw new Error('sin implementar');
}
