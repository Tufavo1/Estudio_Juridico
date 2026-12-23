export function slugDesdeTitulo(titulo: string): string {
  return (
    titulo
      // La forma NFD separa las tildes de la letra para poder quitarlas.
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}
