/** Quita las tildes para comparar o construir direcciones. */
// Utilidades de texto.

export function sinTildes(texto: string): string {
  // La forma NFD separa las tildes de la letra para poder quitarlas.
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

// Palabras que no cuentan para las iniciales.
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y']);

/** Iniciales de un nombre, para mostrar cuando no hay foto. */
export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter((palabra) => palabra !== '' && !PARTICULAS.has(palabra.toLowerCase()))
    .slice(0, 2)
    .map((palabra) => [...palabra][0]?.toUpperCase())
    .join('');
}
