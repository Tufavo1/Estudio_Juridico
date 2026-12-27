// Sesión: salida, vencimiento, cuenta sin acceso y el ingreso simulado de desarrollo.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import local from '../../src/dev/panel-local';
import { sinAcceso } from '../../src/lib/panel/pantalla';
import { filas } from '../../src/lib/panel/base';
import { urlSalida } from '../../src/lib/panel/salida';
import { alPerderAcceso, pedir } from '../../src/panel/api';
import { montarPanel } from '../helpers/panel';

const LOCAL = 'http://127.0.0.1:8788';
let panel: Awaited<ReturnType<typeof montarPanel>>;
beforeAll(async () => {
  panel = await montarPanel();
  await filas(
    panel.env.BD!,
    `INSERT OR IGNORE INTO usuarios (correo, rol, estado)
     VALUES ('editor@estudio.example', 'editor', 'activo')`,
  );
});
afterEach(() => vi.unstubAllGlobals());

const enLocal = (ruta: string, rol = '', headers: Record<string, string> = {}) =>
  local.fetch(
    new Request(LOCAL + ruta, {
      headers: { ...(rol && { cookie: `panel_rol=${rol}` }), ...headers },
    }),
    {
      ...panel.env,
      LISTO: { fetch: async () => new Response(null, { status: 204 }) },
    } as never,
  );
const XHR = { 'x-requested-with': 'XMLHttpRequest' };

describe('dirección de salida', () => {
  it('cierra la sesión de Access y vuelve a la página de ingreso', () => {
    expect(urlSalida('https://estudio.example')).toBe(
      '/cdn-cgi/access/logout?returnTo=https%3A%2F%2Festudio.example%2Fingresar%23salida',
    );
  });
});

describe('panel local', () => {
  it('al salir borra la cookie del rol y vuelve a una dirección del mismo origen', async () => {
    const r = await enLocal(urlSalida(LOCAL), 'editor');
    expect(r.status).toBe(303);
    expect(r.headers.get('location')).toBe(`${LOCAL}/ingresar#salida`);
    expect(r.headers.get('set-cookie')).toMatch(/^panel_rol=;.*Max-Age=0/);
    expect(r.headers.get('cache-control')).toBe('no-store');
  });

  it.each([
    'https://otro.example/x',
    '//otro.example',
    'http://127.0.0.1.otro.example',
    'javascript:alert(1)',
    'http://[',
  ])('no redirige fuera del sitio: %s', async (destino) => {
    const r = await enLocal(`/cdn-cgi/access/logout?returnTo=${encodeURIComponent(destino)}`);
    expect(r.headers.get('location')).toBe(`${LOCAL}/ingresar#salida`);
  });

  it('sin rol responde 401 a la pantalla y redirige a quien navega', async () => {
    const r = await enLocal('/api/admin/sesion', '', XHR);
    expect(r.status).toBe(401);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(await r.json()).toMatchObject({ ok: false });
    expect((await enLocal('/admin')).status).toBe(303);
  });

  it('marca la sesión como simulada', async () => {
    const r = await enLocal('/api/admin/sesion', 'editor', XHR);
    expect(await r.json()).toMatchObject({ simulado: true, usuario: { rol: 'editor' } });
  });

  it('el servidor publicado no marca nada como simulado', async () => {
    const r = await panel.pedir('editor', 'GET', '/api/admin/sesion');
    expect(r.texto).not.toContain('simulado');
  });

  it('la elección de rol dice que es de prueba', async () => {
    const html = await (await enLocal('/entrar')).text();
    expect(html).toContain('Ingreso de prueba');
    expect(html).toContain('No comprueba quién eres');
  });
});

describe('cuenta sin acceso', () => {
  it('la API lo distingue de un rol sin permiso', async () => {
    const sin = await panel.pedir('suspendido', 'GET', '/api/admin/sesion');
    expect(sin.estado).toBe(403);
    expect(JSON.parse(sin.texto)).toMatchObject({ sinAcceso: true });
    const rol = await panel.pedir('lector', 'GET', '/api/admin/usuarios');
    expect(rol.estado).toBe(403);
    expect(rol.texto).not.toContain('sinAcceso');
  });

  it('recibe solo el estilo y las letras de su página, nunca los archivos del panel', async () => {
    const estilo = await panel.pedir('extrano', 'GET', '/admin/acceso.css');
    expect(estilo.estado).toBe(200);
    const letras = [...estilo.texto.matchAll(/\/admin\/[\w-]+\.woff2/g)].map(([ruta]) => ruta);
    expect(letras.length).toBeGreaterThan(0);
    for (const ruta of letras) {
      expect(ruta).toContain('/admin/acceso-');
      expect((await panel.pedir('extrano', 'GET', ruta)).estado).toBe(200);
    }
    for (const ruta of ['/admin/panel.css', '/admin/panel.js']) {
      expect((await panel.pedir('extrano', 'GET', ruta)).estado).toBe(403);
    }
    expect((await panel.pedir('anonimo', 'GET', '/admin/acceso.css')).estado).toBe(404);
  });

  it('la página escapa su mensaje y permite cerrar sesión', async () => {
    const r = sinAcceso('<img src=x onerror="a">', 'https://estudio.example');
    expect(r.status).toBe(403);
    expect(r.headers.get('cache-control')).toBe('no-store');
    const html = await r.text();
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=&quot;a&quot;&gt;');
    expect(html).toContain('href="/admin/acceso.css"');
    expect(html).toContain(urlSalida('https://estudio.example'));
  });
});

describe('pedidos de la pantalla', () => {
  const responder = (respuesta: Response) => {
    const red = vi.fn(async () => respuesta);
    vi.stubGlobal('fetch', red);
    return red;
  };
  const avisos: string[] = [];
  alPerderAcceso((tipo) => avisos.push(tipo));
  const probar = async (respuesta: Response) => {
    avisos.length = 0;
    responder(respuesta);
    await pedir('/api/admin/sesion').catch(() => {});
    return [...avisos];
  };

  it('se identifica como pedido de la pantalla y no sigue redirecciones', async () => {
    const red = responder(Response.json({ ok: true }));
    await pedir('/api/admin/sesion');
    expect(red).toHaveBeenCalledWith('/api/admin/sesion', {
      method: 'GET',
      redirect: 'manual',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
  });

  it('avisa que la sesión terminó ante 401, una redirección o algo que no es JSON', async () => {
    expect(await probar(Response.json({ ok: false }, { status: 401 }))).toEqual(['sesion']);
    expect(await probar(new Response('<html>Ingresa</html>'))).toEqual(['sesion']);
    const redirigida = Response.json({ ok: true });
    Object.defineProperty(redirigida, 'type', { value: 'opaqueredirect' });
    expect(await probar(redirigida)).toEqual(['sesion']);
  });

  it('distingue la cuenta sin acceso y no confunde otros fallos', async () => {
    const sin = Response.json({ ok: false, sinAcceso: true }, { status: 403 });
    expect(await probar(sin)).toEqual(['acceso']);
    expect(await probar(Response.json({ ok: false }, { status: 403 }))).toEqual([]);
    expect(await probar(new Response('<h1>502</h1>', { status: 502 }))).toEqual([]);
  });
});
