/** Celular chileno en formato +569XXXXXXXX, o null si no lo es. */
export function normalizarTelefono(telefono: string): string | null {
  const limpio = telefono.replace(/[\s().-]/g, '');
  const numero = /^(?:\+?56)?(9\d{8})$/.exec(limpio)?.[1];
  return numero ? `+56${numero}` : null;
}
