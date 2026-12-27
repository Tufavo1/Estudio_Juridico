// Primer administrador, administración de usuarios, política de acceso y actividad.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CUENTAS, cuerpoToken, montarPanel } from '../helpers/panel';

let panel: Awaited<ReturnType<typeof montarPanel>>;
beforeEach(async () => {
  panel = await montarPanel();
}, 60_000);
afterEach(() => panel?.cerrar());

const usuario = async (correo: string) =>
  (await panel.consultar('SELECT rol, estado FROM usuarios WHERE correo = ?1', [correo]))[0];
const RUTA = '/api/admin/usuarios';

describe('primer administrador', () => {
  const inicial = 'inicial@estudio.example';
  const entrar = async (correo: string) =>
    panel.pedir('anonimo', 'GET', '/api/admin/sesion', {
      token: await panel.clave.firmar(cuerpoToken(correo)),
    });

  it('solo actúa con la tabla vacía y para ese correo', async () => {
    panel.env.ADMIN_INICIAL = ' Inicial@Estudio.example ';
    expect((await entrar(inicial)).estado).toBe(403);
    await panel.consultar('DELETE FROM usuarios');
    expect((await entrar('otra@estudio.example')).estado).toBe(403);
    expect(await panel.consultar('SELECT 1 FROM usuarios')).toHaveLength(0);
    const r = await entrar(inicial);
    expect(r.datos.usuario).toMatchObject({ correo: inicial, rol: 'administrador' });
    expect(await panel.consultar('SELECT 1 FROM usuarios')).toHaveLength(1);
  });

  it('dos ingresos a la vez crean uno solo', async () => {
    panel.env.ADMIN_INICIAL = inicial;
    await panel.consultar('DELETE FROM usuarios');
    const respuestas = await Promise.all([entrar(inicial), entrar(inicial)]);
    expect(respuestas.map((r) => r.estado)).toEqual([200, 200]);
    expect(await panel.consultar('SELECT 1 FROM usuarios')).toHaveLength(1);
  });
});

describe('administrar usuarios', () => {
  const nueva = 'nueva@estudio.example';

  it('sin token queda pendiente y explica el paso manual', async () => {
    const r = await panel.pedir('administrador', 'POST', RUTA, {
      json: { correo: ' Nueva@Estudio.example ', nombre: 'Persona ficticia', rol: 'editor' },
    });
    expect(r.estado).toBe(201);
    expect(r.datos.acceso).toMatchObject({ sincronizado: false });
    expect(r.datos.acceso.mensaje).toMatch(/Cloudflare.*primer(a vez| ingreso)/);
    expect(await usuario(nueva)).toMatchObject({ rol: 'editor', estado: 'pendiente' });
    const repetida = await panel.pedir('administrador', 'POST', RUTA, {
      json: { correo: nueva, rol: 'lector' },
    });
    expect(repetida.estado).toBe(409);
    const activada = await panel.pedir('administrador', 'PATCH', RUTA, {
      json: { correo: nueva, estado: 'activo' },
    });
    expect(activada.estado).toBe(200);
    expect(await usuario(nueva)).toMatchObject({ estado: 'activo' });
  });

  it.each([
    { correo: 'sin-arroba', rol: 'editor' },
    // Aceptado antes: lo encontró el análisis de seguridad del panel.
    { correo: 'https://sitio.example/?nueva@estudio.example', rol: 'editor' },
    { correo: 'nueva@estudio.example/ruta', rol: 'editor' },
    { correo: 'nueva@estudio..example', rol: 'editor' },
    { correo: nueva, rol: 'jefe' },
    { correo: `${'a'.repeat(260)}@estudio.example`, rol: 'lector' },
    { rol: 'lector' },
  ])('rechaza datos que no valen', async (json) => {
    expect((await panel.pedir('administrador', 'POST', RUTA, { json })).estado).toBe(422);
  });

  it('no deja quitar, suspender ni degradar al último administrador', async () => {
    const correo = CUENTAS.administrador;
    for (const [metodo, json] of [
      ['PATCH', { correo, rol: 'editor' }],
      ['PATCH', { correo, estado: 'suspendido' }],
      ['DELETE', { correo }],
    ] as const) {
      const r = await panel.pedir('administrador', metodo, RUTA, { json });
      expect(r.estado, r.texto).toBe(409);
    }
    expect(await usuario(correo)).toMatchObject({ rol: 'administrador', estado: 'activo' });
  });

  it('dos degradaciones a la vez dejan siempre un administrador', async () => {
    await panel.consultar("UPDATE usuarios SET rol = 'administrador' WHERE correo = ?1", [
      CUENTAS.editor,
    ]);
    await Promise.all([
      panel.pedir('administrador', 'PATCH', RUTA, {
        json: { correo: CUENTAS.editor, rol: 'lector' },
      }),
      panel.pedir('editor', 'PATCH', RUTA, {
        json: { correo: CUENTAS.administrador, rol: 'lector' },
      }),
    ]);
    const [fila] = await panel.consultar(
      "SELECT COUNT(*) AS n FROM usuarios WHERE rol = 'administrador' AND estado = 'activo'",
    );
    expect(Number(fila!['n'])).toBeGreaterThanOrEqual(1);
  });

  it('el cambio de rol y la suspensión rigen en la solicitud siguiente', async () => {
    expect((await panel.pedir('editor', 'GET', '/api/admin/sesion')).datos.usuario.rol).toBe(
      'editor',
    );
    await panel.pedir('administrador', 'PATCH', RUTA, {
      json: { correo: CUENTAS.editor, rol: 'lector' },
    });
    expect((await panel.pedir('editor', 'GET', '/api/admin/sesion')).datos.usuario.rol).toBe(
      'lector',
    );
    await panel.pedir('administrador', 'DELETE', RUTA, { json: { correo: CUENTAS.editor } });
    expect((await panel.pedir('editor', 'GET', '/api/admin/sesion')).estado).toBe(403);
  });
});

describe('usuario pendiente', () => {
  const estadoDe = async () => (await usuario(CUENTAS.pendiente))!['estado'];

  it('se activa en su primer ingreso, con el rol que le dieron', async () => {
    await panel.consultar("UPDATE usuarios SET rol = 'lector' WHERE correo = ?1", [
      CUENTAS.pendiente,
    ]);
    const respuestas = await Promise.all(
      [1, 2].map(() => panel.pedir('pendiente', 'GET', '/api/admin/sesion')),
    );
    expect(respuestas.map((r) => r.estado)).toEqual([200, 200]);
    expect(respuestas[0]!.datos.usuario.rol).toBe('lector');
    expect(await estadoDe()).toBe('activo');
    const actividad = await panel.consultar(
      'SELECT accion FROM actividad WHERE correo = ?1 ORDER BY accion',
      [CUENTAS.pendiente],
    );
    expect(actividad.map((a) => a['accion'])).toEqual(['activar', 'ingreso']);
  });

  it('sin un token válido sigue pendiente, y suspendido nunca se activa', async () => {
    await panel.pedir('anonimo', 'GET', '/api/admin/sesion', { token: 'a.b.c' });
    expect(await estadoDe()).toBe('pendiente');
    expect((await panel.pedir('suspendido', 'GET', '/api/admin/sesion')).estado).toBe(403);
    expect((await usuario(CUENTAS.suspendido))!['estado']).toBe('suspendido');
  });
});

describe('política de Access', () => {
  const nueva = 'nueva@estudio.example';
  const politica = {
    id: 'p1',
    name: 'Panel',
    decision: 'allow',
    include: [{ email: { email: CUENTAS.administrador } }],
    exclude: [],
    session_duration: '24h',
    created_at: 'x',
  };
  const configurar = (actual: object = politica) => {
    Object.assign(panel.env, {
      ACCESS_API_TOKEN: 'token-secreto-de-prueba',
      ACCESS_CUENTA_ID: 'cuenta',
      ACCESS_POLITICA_ID: 'p1',
    });
    const enviados: { include: unknown[]; created_at?: string; session_duration?: string }[] = [];
    const base = panel.red.getMockImplementation()!;
    panel.red.mockImplementation(async (destino, init) => {
      if (!String(destino).startsWith('https://api.cloudflare.com/')) return base(destino, init);
      expect(String(destino)).toBe(
        'https://api.cloudflare.com/client/v4/accounts/cuenta/access/policies/p1',
      );
      if (init?.method === 'PUT') enviados.push(JSON.parse(String(init.body)));
      return Response.json({ success: true, result: actual });
    });
    return enviados;
  };

  it('agrega el correo sin perder lo que la política ya tiene', async () => {
    const enviados = configurar();
    const r = await panel.pedir('administrador', 'POST', RUTA, {
      json: { correo: nueva, rol: 'editor' },
    });
    expect(r.datos.acceso.sincronizado).toBe(true);
    expect(await usuario(nueva)).toMatchObject({ estado: 'activo' });
    expect(enviados[0]!.include).toEqual([...politica.include, { email: { email: nueva } }]);
    expect(enviados[0]!.session_duration).toBe('24h');
    expect(enviados[0]!.created_at).toBeUndefined();
    expect(r.texto).not.toContain('token-secreto');
  });

  it('si la API falla queda pendiente, sin mostrar el token', async () => {
    configurar();
    const base = panel.red.getMockImplementation()!;
    panel.red.mockImplementation(async (destino, init) => {
      if (String(destino).includes('api.cloudflare.com')) throw new Error('token-secreto');
      return base(destino, init);
    });
    const r = await panel.pedir('administrador', 'POST', RUTA, {
      json: { correo: nueva, rol: 'editor' },
    });
    expect(r.estado).toBe(201);
    expect(r.datos.acceso.sincronizado).toBe(false);
    expect(r.texto).not.toContain('token-secreto');
    expect(await usuario(nueva)).toMatchObject({ estado: 'pendiente' });
  });

  it('no toca una política que no sea de permitir', async () => {
    const enviados = configurar({ ...politica, decision: 'bypass' });
    const r = await panel.pedir('administrador', 'POST', RUTA, {
      json: { correo: nueva, rol: 'editor' },
    });
    expect(r.datos.acceso.sincronizado).toBe(false);
    expect(enviados).toHaveLength(0);
  });

  it('al quitar a alguien saca su correo', async () => {
    const enviados = configurar({
      ...politica,
      include: [...politica.include, { email: { email: CUENTAS.lector } }],
    });
    await panel.pedir('administrador', 'DELETE', RUTA, { json: { correo: CUENTAS.lector } });
    expect(enviados[0]!.include).toEqual(politica.include);
  });
});

describe('actividad', () => {
  it('anota un ingreso por persona y día, y los cambios sin contenido', async () => {
    await panel.pedir('editor', 'GET', '/api/admin/sesion');
    await panel.pedir('editor', 'GET', '/api/admin/sesion');
    await panel.pedir('editor', 'POST', '/api/admin/contenido/areas', {
      json: { datos: { titulo: 'Texto reservado' }, estado: 'borrador' },
    });
    const r = await panel.pedir('administrador', 'GET', '/api/admin/actividad');
    const propias = r.datos.actividad.filter(
      (a: { correo: string }) => a.correo === CUENTAS.editor,
    );
    expect(propias.map((a: { accion: string }) => a.accion).sort()).toEqual(['crear', 'ingreso']);
    expect(r.texto).not.toContain('Texto reservado');
  });
});
