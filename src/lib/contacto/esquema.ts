export type Consulta = {
  nombre: string;
  correo?: string;
  telefono?: string;
  tipo: string;
  mensaje: string;
};
export type Errores = Record<string, string>;
export type Validacion =
  { ok: true; consulta: Consulta; pase: string } | { ok: false; errores: Errores };

export function validarContacto(_datos: unknown, _tipos: string[]): Validacion {
  throw new Error('sin implementar');
}
