// Publicación efectiva: vuelta a una versión anterior, rastro de cada solicitud, historial y
// reintentos. El servicio de compilación es falso y su dirección nunca debe salir.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { leerPublicado } from '../../src/lib/d1/leer';
import { AREA, CUENTAS, HOOK, montarPanel, type Quien } from '../helpers/panel';

const BUILD = '0f8fad5b-d9cb-469f-a165-70867728950e';
const aceptar = (result: object = { build_uuid: BUILD }) =>
  Response.json({ success: true, errors: [], messages: [], result });

let panel: Awaited<ReturnType<typeof montarPanel>>;
let hook: () => Promise<Response>;
beforeEach(async () => {
  panel = await montarPanel({ DEPLOY_HOOK: HOOK });
  hook = async () => aceptar();
  const base = panel.red.getMockImplementation()!;
  panel.red.mockImplementation(async (destino, init) =>
    String(destino) === HOOK ? hook() : base(destino, init),
  );
}, 60_000);
afterEach(() => panel?.cerrar());

const hooks = () => panel.red.mock.calls.filter(([destino]) => String(destino) === HOOK).length;
const publicar = async (quien: Quien = 'administrador') => {
  let r = await panel.pedir(quien, 'POST', '/api/admin/publicar');
  while (r.datos.estado === 'revisando') {
    r = await panel.pedir(quien, 'POST', '/api/admin/publicar');
  }
  return r;
};
const estado = async (quien: Quien = 'editor') =>
  (await panel.pedir(quien, 'GET', '/api/admin/publicacion')).datos;
const historial = async (quien: Quien = 'administrador') =>
  (await panel.pedir(quien, 'GET', '/api/admin/publicaciones')).datos.publicaciones;
const version = async () =>
  Number((await panel.consultar('SELECT version FROM sitio'))[0]!['version']);
const enLinea = async (numero?: number) => {
  panel.sitio.version = numero ?? (await version());
  return estado();
};
const cambiarFamilia = (texto: string) =>
  panel.consultar("UPDATE contenido SET cuerpo = ?1 WHERE slug = 'familia'", [texto]);
const cambiarAjustes = (horario: string) =>
  panel.consultar(
    "UPDATE contenido SET datos = json_set(datos, '$.horario', ?1) WHERE coleccion = 'ajustes'",
    [horario],
  );
const envejecer = () =>
  panel.consultar("UPDATE publicaciones SET pedida = datetime('now', '-11 minutes')");
const registro = () =>
  panel.consultar('SELECT version, estado, detalle FROM publicaciones ORDER BY id');

/** Dos publicaciones en línea y después el sitio vuelve a mostrar la primera. */
async function revertir() {
  await publicar();
  await enLinea();
  const anterior = panel.sitio.version;
  await cambiarFamilia('Segunda versión ficticia.');
  await publicar();
  await enLinea();
  const ultima = panel.sitio.version;
  panel.sitio.version = anterior;
  return { anterior, ultima };
}

describe('el sitio vuelve a una versión anterior', () => {
  it('lo dice en vez de afirmar que está al día y no cambia lo publicado', async () => {
    const { ultima } = await revertir();
    const r = await estado();
    expect(r).toMatchObject({
      estado: 'revertida',
      mensaje: 'El sitio muestra una versión anterior a la última publicada.',
      publicada: ultima,
      revertida: true,
    });
  });

  it('solo quien administra vuelve a publicar, con lo aprobado, y queda confirmado', async () => {
    const { ultima } = await revertir();
    const antes = hooks();
    const negado = await publicar('editor');
    expect(negado.estado, negado.texto).toBe(403);
    expect(negado.datos.mensaje).toMatch(/versión anterior.*administra/i);
    expect(hooks()).toBe(antes);
    expect((await publicar()).datos.estado).toBe('publicando');
    expect(hooks()).toBe(antes + 1);
    expect((await leerPublicado(panel.consultar)).version).toBe(ultima);
    expect(await estado()).toMatchObject({ estado: 'publicando', revertida: true });
    expect((await enLinea(ultima)).estado).toBe('publicado');
    expect((await registro()).at(-1)).toMatchObject({ version: ultima, estado: 'publicada' });
  });

  it('una compilación desde archivos, con versión cero, también es anterior', async () => {
    await revertir();
    expect((await enLinea(0)).estado).toBe('revertida');
  });

  it('un número mayor que el de la base, tras restaurarla, no se da por al día', async () => {
    const { ultima } = await revertir();
    const r = await enLinea((await version()) + 5);
    expect(r).toMatchObject({ estado: 'sin_verificar', publicada: ultima });
  });

  it.each([
    ['falla', () => Promise.reject(new Error('sin red'))],
    ['responde con error', async () => new Response('', { status: 404 })],
    ['no es JSON', async () => new Response('<html>')],
    ['no trae número', async () => Response.json({ version: 'x' })],
  ])('si version.json %s no cambia nada ni afirma que está al día', async (_n, falla) => {
    const { ultima } = await revertir();
    const filas = await registro();
    panel.env.ASSETS = { fetch: falla };
    const r = await estado();
    expect(r).toMatchObject({ estado: 'sin_verificar', publicada: ultima, revertida: false });
    expect(r.mensaje).toBe('No pudimos comprobar qué versión muestra el sitio.');
    const antes = hooks();
    expect((await publicar()).datos.estado).toBe('sin_verificar');
    expect(hooks()).toBe(antes);
    expect(await registro()).toEqual(filas);
  });
});

describe('si no se sabe qué muestra el sitio', () => {
  it('un editor no publica, quien administra sí', async () => {
    await revertir();
    await cambiarFamilia('Tercera versión ficticia.');
    expect((await publicar('editor')).estado).toBe(403);
    panel.env.ASSETS = { fetch: () => Promise.reject(new Error('sin red')) };
    const antes = hooks();
    const r = await publicar('editor');
    expect(r.estado, r.texto).toBe(503);
    expect(r.datos.mensaje).toMatch(/No pudimos comprobar/);
    expect(hooks()).toBe(antes);
    expect((await publicar()).datos.estado).toBe('publicando');
  });
});

describe('mientras el servicio no contesta', () => {
  it('no se borra una entrada de la versión aprobada anterior, por si la solicitud falla', async () => {
    await publicar();
    await enLinea();
    await panel.consultar(
      `INSERT INTO contenido (coleccion, slug, estado, datos, cuerpo)
       VALUES ('areas', 'otra', 'publicado', ?1, 'Texto ficticio.')`,
      [JSON.stringify(AREA)],
    );
    await publicar();
    const ruta = '/api/admin/contenido/areas/otra';
    await panel.pedir('editor', 'POST', `${ruta}/papelera`, { json: { revision: 1 } });
    let borrado = 0;
    hook = async () => {
      const r = await panel.pedir('administrador', 'DELETE', ruta, { json: { revision: 2 } });
      borrado = r.estado;
      return new Response('', { status: 500 });
    };
    expect((await publicar()).estado).toBe(502);
    expect(borrado).toBe(409);
    const { entradas } = await leerPublicado(panel.consultar);
    expect(entradas.map((e) => e.slug)).toContain('otra');
  });
});

describe('rastro de cada solicitud', () => {
  const detalle = async () => JSON.parse(String((await registro()).at(-1)!['detalle']));

  it('guarda el identificador de la compilación y si ya estaba en cola', async () => {
    await publicar();
    expect(await detalle()).toEqual({ build: BUILD });
    await envejecer();
    hook = async () => aceptar({ build_uuid: BUILD, status: 'queued', already_exists: true });
    await publicar();
    expect(await detalle()).toEqual({ build: BUILD, reutilizada: true });
  });

  it.each([
    ['sin cuerpo', async () => new Response('')],
    ['con otro cuerpo', async () => new Response('listo')],
    ['con un identificador que no vale', async () => aceptar({ build_uuid: HOOK })],
  ])('una respuesta correcta %s se acepta sin identificador', async (_n, respuesta) => {
    hook = respuesta;
    expect((await publicar()).datos.estado).toBe('publicando');
    expect(await detalle()).toEqual({});
  });

  it.each([
    ['rechaza', 'rechazada', async () => new Response(HOOK, { status: 500 })],
    ['dice que no', 'rechazada', async () => Response.json({ success: false, errors: [HOOK] })],
    ['no responde', 'sin_respuesta', () => Promise.reject(new Error(HOOK))],
  ])('si el servicio %s queda el motivo %s y nada externo', async (_n, motivo, falla) => {
    hook = falla;
    expect((await publicar()).estado).toBe(502);
    expect((await registro()).at(-1)!['estado']).toBe('fallida');
    expect(await detalle()).toEqual({ motivo });
    expect((await historial())[0]).toMatchObject({ estado: 'fallida', motivo });
  });

  it('la dirección del servicio no aparece en respuestas, base, actividad ni registros', async () => {
    const escrito: string[] = [];
    const espias = (['log', 'error', 'warn', 'info'] as const).map((nivel) =>
      vi.spyOn(console, nivel).mockImplementation((...partes) => {
        escrito.push(partes.join(' '));
      }),
    );
    const respuestas = [];
    for (const falla of [
      () => Promise.reject(new Error(HOOK)),
      async () => Response.json({ success: false, errors: [HOOK] }),
      async () => aceptar({ build_uuid: HOOK, worker: HOOK }),
    ]) {
      hook = falla;
      respuestas.push(
        await publicar(),
        await panel.pedir('administrador', 'GET', '/api/admin/publicaciones'),
      );
    }
    espias.forEach((espia) => espia.mockRestore());
    const base = [
      await registro(),
      await panel.consultar('SELECT * FROM actividad'),
      respuestas.map((r) => r.texto),
      escrito,
    ];
    expect(JSON.stringify(base)).not.toContain('clave-muy-secreta');
  });
});

describe('historial', () => {
  it('entrega las últimas veinte con su estado y quién pidió solo a quien administra', async () => {
    for (let i = 1; i <= 22; i += 1) {
      await panel.consultar(
        `INSERT INTO publicaciones (version, estado, pedida, pedida_por)
         VALUES (?1, 'fallida', datetime('now', '-1 hour'), ?2)`,
        [String(i), CUENTAS.editor],
      );
    }
    await panel.consultar(
      `INSERT INTO publicaciones (version, pedida, detalle)
       VALUES (900, datetime('now', '-11 minutes'), ?1), (901, datetime('now'), '')`,
      [JSON.stringify({ build: BUILD, reutilizada: true })],
    );
    const todas = await historial();
    expect(todas).toHaveLength(20);
    expect(todas[0]).toMatchObject({ version: 901, estado: 'pedida', terminada: null });
    expect(todas[0].pedida).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    expect(todas[1]).toMatchObject({
      version: 900,
      estado: 'sin_confirmar',
      build: BUILD,
      reutilizada: true,
    });
    expect(todas[2]).toMatchObject({ estado: 'fallida', pedidaPor: CUENTAS.editor });
    for (const quien of ['editor', 'lector'] as const) {
      const propias = await historial(quien);
      expect(propias).toHaveLength(20);
      expect(JSON.stringify(propias)).not.toContain('pedidaPor');
      expect(JSON.stringify(propias)).not.toContain('@');
    }
  });

  it('muestra en línea lo que el sitio ya confirmó', async () => {
    await publicar();
    panel.sitio.version = await version();
    const [ultima] = await historial();
    expect(ultima).toMatchObject({ estado: 'publicada', build: BUILD });
    expect(ultima.terminada).toMatch(/Z$/);
  });
});

describe('reintentos y duplicados', () => {
  it('sin confirmar tras diez minutos, dos reintentos a la vez llaman una sola vez', async () => {
    await publicar();
    const aprobada = await version();
    await publicar();
    expect(hooks()).toBe(1);
    await envejecer();
    await Promise.all([publicar(), publicar()]);
    expect(hooks()).toBe(2);
    expect((await registro()).map((f) => f['version'])).toEqual([aprobada, aprobada]);
  });

  it('un reintento que falla conserva la versión aprobada y se repite de inmediato', async () => {
    await publicar();
    const aprobada = await version();
    await envejecer();
    hook = async () => new Response('', { status: 429 });
    expect((await publicar()).estado).toBe(502);
    expect((await leerPublicado(panel.consultar)).version).toBe(aprobada);
    hook = async () => aceptar();
    expect((await publicar()).datos.estado).toBe('publicando');
    expect(hooks()).toBe(3);
    expect((await leerPublicado(panel.consultar)).version).toBe(aprobada);
  });

  it('un fallo lento de quien administra no deja aprobado lo reservado para un editor', async () => {
    await publicar();
    await enLinea();
    await cambiarAjustes('Horario ficticio nuevo');
    let responder!: (r: Response) => void;
    let llamado!: () => void;
    const enCurso = new Promise<void>((listo) => (llamado = listo));
    hook = () => {
      llamado();
      return new Promise((listo) => (responder = listo));
    };
    const administrador = publicar();
    await enCurso;
    hook = async () => aceptar();
    await panel.consultar(
      `INSERT INTO contenido (coleccion, slug, estado, datos, cuerpo)
       VALUES ('areas', 'posterior', 'publicado', ?1, 'Texto ficticio.')`,
      [JSON.stringify(AREA)],
    );
    const editor = await publicar('editor');
    responder(new Response('', { status: 500 }));
    expect((await administrador).estado).toBe(502);
    expect(editor.estado, editor.texto).toBe(403);
    expect((await registro()).map((f) => f['estado'])).toEqual(['publicada', 'fallida']);
  });
});
