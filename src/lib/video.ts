export type Video = { proveedor: 'youtube' | 'vimeo'; id: string; incrustacion: string };

export function analizarVideo(_enlace: string): Video | null {
  throw new Error('sin implementar');
}
