import { readFileSync } from 'node:fs';
import type { AstroIntegration } from 'astro';
import { describe, expect, it, vi } from 'vitest';
import config from '../../astro.config.mjs';
import segunEntorno from '../../src/integrations/entorno.mjs';
import { encabezadosSeguridad, politicaCsp } from '../../src/lib/seguridad';

async function configurar(command: 'dev' | 'build' | 'preview') {
  const injectRoute = vi.fn();
  const updateConfig = vi.fn();
  const gancho = (segunEntorno() as AstroIntegration).hooks['astro:config:setup'];
  await gancho?.({ command, injectRoute, updateConfig } as never);
  return {
    rutas: injectRoute.mock.calls.map(([ruta]) => ruta.pattern as string),
    integraciones: (updateConfig.mock.calls[0]?.[0].integrations as AstroIntegration[]).map(
      (i) => i.name,
    ),
  };
}

describe('entornos', () => {
  it('RNF-12 la muestra de componentes y el panel existen solo en desarrollo', async () => {
    const dev = await configurar('dev');
    expect(dev.rutas).toEqual(['/muestra']);
    expect(dev.integraciones).toContain('keystatic');

    for (const comando of ['build', 'preview'] as const) {
      const publicado = await configurar(comando);
      expect(publicado.rutas).toEqual([]);
      expect(publicado.integraciones).toEqual([
        '@astrojs/cloudflare',
        '@astrojs/sitemap',
        'revisar-imagenes',
        'limpiar-salida',
      ]);
    }
  });
});

describe('configuración de seguridad', () => {
  it('PU-21 public/_headers coincide con los encabezados definidos', () => {
    const esperado = `/*\n${Object.entries(encabezadosSeguridad())
      .map(([nombre, valor]) => `  ${nombre}: ${valor}\n`)
      .join('')}`;
    expect(readFileSync('public/_headers', 'utf8')).toBe(esperado);
  });

  it('PU-21 Astro usa la política definida y no resalta código', () => {
    expect(config.security?.csp).toEqual(politicaCsp());
    expect(config.markdown?.syntaxHighlight).toBe(false);
  });
});

describe('direcciones', () => {
  it('las páginas se sirven sin barra final, igual que su dirección canónica', () => {
    expect(config.trailingSlash).toBe('never');
    expect(config.build?.format).toBe('file');
  });
});
