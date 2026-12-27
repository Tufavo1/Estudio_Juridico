// El respaldo es un solo archivo que arma y lee el navegador.

export type Respaldo = {
  formato: 1;
  fecha: string;
  entradas: Record<string, unknown>[];
  imagenes: Record<string, unknown>[];
};

export function leerRespaldo(texto: string): Respaldo {
  let valor: Partial<Respaldo> | null = null;
  try {
    valor = JSON.parse(texto) as Partial<Respaldo>;
  } catch {
    // Se informa abajo, con el mismo mensaje.
  }
  if (valor?.formato !== 1 || !Array.isArray(valor.entradas) || !Array.isArray(valor.imagenes)) {
    throw new Error('Este archivo no es un respaldo del panel.');
  }
  return valor as Respaldo;
}
