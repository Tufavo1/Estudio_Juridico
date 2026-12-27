// Pruebas de la entrada del Worker: el panel cerrado y el contacto sin pasar por Astro.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import configuracion from '../../cloudflare.config';

const astro = vi.hoisted(() => vi.fn(async () => new Response('astro')));
vi.mock('@astrojs/cloudflare/handler', () => ({ handle: astro }));
const { default: worker } = await import('../../src/worker');

const env = {
  ASSETS: {
    fetch: vi.fn(async (url: URL | Request) => {
      const ruta = new URL(url instanceof Request ? url.url : url).pathname;
      return ruta === '/404'
        ? new Response('<h1>No encontrada</h1>', { headers: { 'content-type': 'text/html' } })
        : Response.json({ tipos: ['familia'], whatsapp: null });
    }),
  },
};
const pedir = (ruta: string, opciones?: RequestInit) =>
  worker.fetch(new Request(`https://estudio.example${ruta}`, opciones), env as never, {} as never);

beforeEach(() => astro.mockClear());

describe('panel todavía cerrado', () => {
  it.each(['/admin', '/admin/', '/ADMIN', '/admin/usuarios', '/%61dmin', '/admin%2F'])(
    'RNF-12 %s responde 404 sin pasar por Astro',
    async (ruta) => {
      const respuesta = await pedir(ruta);
      expect(respuesta.status).toBe(404);
      expect(respuesta.headers.get('cache-control')).toBe('no-store, no-transform');
      expect(respuesta.headers.get('x-robots-tag')).toBe('noindex');
      expect(respuesta.headers.get('x-content-type-options')).toBe('nosniff');
      expect(astro).not.toHaveBeenCalled();
    },
  );

  it.each(['/api/admin', '/api/admin/contenido', '/API/Admin/x', '/api/%61dmin'])(
    'RNF-12 %s responde 404 en JSON, con cualquier método y con cabeceras inventadas',
    async (ruta) => {
      const respuesta = await pedir(ruta, {
        method: 'POST',
        headers: {
          'cf-access-jwt-assertion': 'inventado',
          'cf-access-authenticated-user-email': 'persona@estudio.example',
        },
      });
      expect(respuesta.status).toBe(404);
      expect(respuesta.headers.get('cache-control')).toBe('no-store');
      expect(await respuesta.json()).toMatchObject({ ok: false });
      expect(astro).not.toHaveBeenCalled();
    },
  );

  it('si falta la página de error igual responde 404', async () => {
    env.ASSETS.fetch.mockRejectedValueOnce(new Error('sin archivos'));
    expect((await pedir('/admin')).status).toBe(404);
  });
});

describe('contacto y resto del sitio', () => {
  it('atiende /api/contacto, también escrito con códigos, sin pasar por Astro', async () => {
    for (const ruta of ['/api/contacto', '/api/%63ontacto']) {
      const respuesta = await pedir(ruta);
      expect(respuesta.status).toBe(405);
      expect(respuesta.headers.get('allow')).toBe('POST');
    }
    expect(astro).not.toHaveBeenCalled();
  });

  it.each(['/', '/administracion', '/api/contacto/', '/api/Contacto', '/api/nada', '/%E0%A4%A'])(
    'deja %s a Astro, como hasta ahora',
    async (ruta) => {
      await pedir(ruta);
      expect(astro).toHaveBeenCalledOnce();
    },
  );

  it('el Worker se ejecuta antes que los archivos en la API y en el panel', () => {
    expect(configuracion).toMatchObject({
      worker: {
        entrypoint: './src/worker.ts',
        assets: { runWorkerFirst: ['/api/*', '/admin', '/admin/*'] },
      },
    });
  });
});
