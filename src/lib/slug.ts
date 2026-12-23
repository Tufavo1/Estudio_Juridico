import { sinTildes } from './texto';

export function slugDesdeTitulo(titulo: string): string {
  return sinTildes(titulo)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
