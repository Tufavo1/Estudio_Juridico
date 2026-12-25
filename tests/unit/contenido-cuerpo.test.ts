// Pruebas de la exigencia de contenido en lo publicado.

import type { Loader, LoaderContext } from 'astro/loaders';
import { describe, expect, it } from 'vitest';
import { exigirCuerpo } from '../../src/lib/contenido/cuerpo';

type Entrada = { id: string; body?: string; data: Record<string, unknown> };

// Cargador falso con las entradas de cada caso.
function cargar(entradas: Entrada[]) {
  const interno: Loader = { name: 'falso', load: async () => {} };
  const contexto = { store: { values: () => entradas }, collection: 'areas' };
  return exigirCuerpo(interno, (d) => d['publicada'] === true).load(
    contexto as unknown as LoaderContext,
  );
}

// Publicadas sin texto y borradores.
describe('cuerpo de las entradas publicadas', () => {
  it('PU-24 acepta entradas publicadas con texto y borradores vacíos', async () => {
    await expect(
      cargar([
        { id: 'a', body: 'Lorem.', data: { publicada: true } },
        { id: 'b', body: '', data: { publicada: false } },
      ]),
    ).resolves.toBeUndefined();
  });

  it.each([undefined, '', '  \n\n ', '\\\n', '<br />'])(
    'PU-24 detiene la carga si una entrada publicada tiene el cuerpo %j',
    async (body) => {
      const entrada = {
        id: 'vacia',
        data: { publicada: true },
        ...(body !== undefined && { body }),
      };
      await expect(cargar([entrada])).rejects.toThrow('areas: "vacia"');
    },
  );
});
