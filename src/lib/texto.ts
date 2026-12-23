export function sinTildes(texto: string): string {
  // La forma NFD separa las tildes de la letra para poder quitarlas.
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y']);

export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter((palabra) => palabra !== '' && !PARTICULAS.has(palabra.toLowerCase()))
    .slice(0, 2)
    .map((palabra) => [...palabra][0]?.toUpperCase())
    .join('');
}
