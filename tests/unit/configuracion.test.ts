// Pruebas de la configuración: qué se carga en cada entorno, seguridad y direcciones.

import { readFileSync } from 'node:fs';
import type { AstroIntegration } from 'astro';
import { describe, expect, it, vi } from 'vitest';
import config from '../../astro.config.mjs';
import worker from '../../cloudflare.config';
import segunEntorno from '../../src/integrations/entorno.mjs';
import { SITIO } from '../../src/lib/sitio';
import { CACHE, encabezadosSeguridad, politicaCsp } from '../../src/lib/seguridad';

// Ejecuta la integración como lo haría Astro y devuelve lo que agregó.
async function configurar(command: 'dev' | 'build' | 'preview') {
  const injectRoute = vi.fn();
  const updateConfig = vi.fn();
  const gancho = (segunEntorno() as AstroIntegration).hooks['astro:config:setup'];
  await gancho?.({ command, injectRoute, updateConfig } as never);
  return {
    rutas: injectRoute.mock.calls.map(([ruta]) => ruta.pattern as string),
    integraciones: ((updateConfig.mock.calls[0]?.[0].integrations ?? []) as AstroIntegration[]).map(
      (i) => i.name,
    ),
  };
}

// La muestra de componentes solo existe en desarrollo.
describe('entornos', () => {
  it('RNF-12 la muestra existe solo en desarrollo, sin panel ni integraciones extra', async () => {
    const dev = await configurar('dev');
    expect(dev.rutas).toEqual(['/muestra']);
    expect(dev.integraciones).toEqual([]);

    for (const comando of ['build', 'preview'] as const) {
      const publicado = await configurar(comando);
      expect(publicado.rutas).toEqual([]);
      expect(publicado.integraciones).toEqual([
        '@astrojs/cloudflare',
        '@astrojs/sitemap',
        'seguro-de-produccion',
        'revisar-imagenes',
        'peso-de-imagenes',
        'limpiar-salida',
      ]);
    }
  });
});

// Política de contenido y opciones de seguridad.
describe('configuración de seguridad', () => {
  it('PU-21 public/_headers coincide con los encabezados definidos', () => {
    const bloque = (ruta: string, lineas: [string, string][]) =>
      `${ruta}\n${lineas.map(([nombre, valor]) => `  ${nombre}: ${valor}\n`).join('')}`;
    // Los archivos con huella quitan la caché de las páginas antes de poner la suya: si no,
    // Cloudflare junta las dos en un solo encabezado.
    const esperado =
      bloque('/*', [...Object.entries(encabezadosSeguridad()), ['Cache-Control', CACHE.paginas]]) +
      `/_astro/*\n  ! Cache-Control\n  Cache-Control: ${CACHE.conHuella}\n`;
    expect(readFileSync('public/_headers', 'utf8')).toBe(esperado);
  });

  it('PU-21 Astro usa la política definida y no resalta código', () => {
    expect(config.security?.csp).toEqual(politicaCsp());
    expect(config.markdown?.syntaxHighlight).toBe(false);
  });
});

// Forma de las direcciones publicadas.
describe('direcciones', () => {
  it('se publica solo en su subdominio, sin direcciones alternativas sin protección', () => {
    const dominio = 'mockup-estudio-juridico.dinovance.cl';
    expect(SITIO.url).toBe(`https://${dominio}`);
    expect(worker).toMatchObject({
      worker: { domains: [dominio], workersDev: false, previewUrls: false },
    });
  });

  it('las páginas se sirven sin barra final, igual que su dirección canónica', () => {
    expect(config.trailingSlash).toBe('never');
    expect(config.build?.format).toBe('file');
  });
});

it('lo que deja `npm run panel` no se revisa como código propio', () => {
  expect(readFileSync('eslint.config.mjs', 'utf8')).toContain("'.panel-local/'");
  expect(readFileSync('.prettierignore', 'utf8')).toContain('.panel-local/');
});
