// La vista previa sirve lo ya compilado: no debe rehacer la foto de portada.

import type { AstroIntegration } from 'astro';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import portada from '../../src/integrations/portada.mjs';
import { prepararPortada } from '../../src/lib/portada-imagen';

vi.mock('../../src/lib/portada-imagen', () => ({
  PORTADA_YAML: 'src/content/portada/index.yaml',
  prepararPortada: vi.fn(),
}));

const arrancar = async (command: 'dev' | 'build' | 'preview') => {
  const gancho = (portada() as AstroIntegration).hooks['astro:config:setup'];
  await gancho?.({ command } as never);
};

describe('integración de la foto de portada', () => {
  beforeEach(() => vi.mocked(prepararPortada).mockClear());

  it.each(['dev', 'build'] as const)('con %s prepara la foto', async (command) => {
    await arrancar(command);
    expect(prepararPortada).toHaveBeenCalledOnce();
  });

  it('con preview no la toca', async () => {
    await arrancar('preview');
    expect(prepararPortada).not.toHaveBeenCalled();
  });
});
