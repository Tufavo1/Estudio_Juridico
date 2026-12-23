import type { Loader } from 'astro/loaders';

export function exigirCuerpo(
  _cargador: Loader,
  _esPublico: (datos: Record<string, unknown>) => boolean,
): Loader {
  throw new Error('sin implementar');
}
