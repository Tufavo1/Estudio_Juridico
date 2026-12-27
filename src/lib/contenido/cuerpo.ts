// Exige que las entradas publicadas tengan contenido.

import type { Loader } from 'astro/loaders';
import { tieneTexto } from './texto-escrito';

/** Envuelve un cargador para que la compilación falle si algo publicado no tiene texto. */
export function exigirCuerpo(
  cargador: Loader,
  esPublico: (datos: Record<string, unknown>) => boolean,
): Loader {
  return {
    ...cargador,
    load: async (contexto) => {
      await cargador.load(contexto);
      for (const entrada of contexto.store.values()) {
        if (esPublico(entrada.data) && !tieneTexto(entrada.body)) {
          throw new Error(
            `${contexto.collection}: "${entrada.id}" está publicada y no tiene contenido.`,
          );
        }
      }
    },
  };
}
