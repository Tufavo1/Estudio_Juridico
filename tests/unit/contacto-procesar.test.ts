// Pruebas del servicio de contacto sin red ni servidor.

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LIMITE_CUERPO,
  procesarContacto,
  type Dependencias,
} from '../../src/lib/contacto/procesar';

const URL_SERVICIO = 'https://sitio.test/api/contacto';
const ENLACE = 'https://wa.me/56912345678?text=Hola';
const SECRETO = 'dato-privado';

const valida = {
  nombre: `Persona ${SECRETO}`,
  correo: `${SECRETO}@example.com`,
  tipo: 'familia',
  mensaje: `Consulta con ${SECRETO} dentro.`,
  consentimiento: true,
  turnstileToken: 'pase',
  sitio_web: '',
};

// Dependencias falsas que se pueden cambiar en cada caso.
function dependencias(cambios: Partial<Dependencias> = {}) {
  return {
    tipos: ['familia'],
    enlaceWhatsapp: ENLACE,
    verificarTurnstile: vi
      .fn<NonNullable<Dependencias['verificarTurnstile']>>()
      .mockResolvedValue(true),
    enviarCorreo: vi.fn<NonNullable<Dependencias['enviarCorreo']>>().mockResolvedValue(undefined),
    registrar: vi.fn<Dependencias['registrar']>(),
    ...cambios,
  };
}

// Construye una solicitud HTTP como la del formulario.
function solicitud(
  cuerpo: BodyInit | null = JSON.stringify(valida),
  encabezados: Record<string, string> = {},
  metodo = 'POST',
) {
  return new Request(URL_SERVICIO, {
    method: metodo,
    headers: {
      origin: 'https://sitio.test',
      'content-type': 'application/json',
      ...encabezados,
    },
    body: cuerpo,
    ...(cuerpo instanceof ReadableStream && { duplex: 'half' }),
  });
}

const json = (cambios: Record<string, unknown>) => JSON.stringify({ ...valida, ...cambios });

afterEach(() => vi.restoreAllMocks());

// Comprobaciones, verificación, envío, registro y tiempos límite.
describe('servicio de contacto', () => {
  it('PU-01 responde 200 y envía la consulta una sola vez', async () => {
    const deps = dependencias();
    const respuesta = await procesarContacto(solicitud(), deps);

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ok: true });
    expect(deps.verificarTurnstile).toHaveBeenCalledWith('pase', expect.any(AbortSignal));
    expect(deps.enviarCorreo).toHaveBeenCalledOnce();
    expect(deps.registrar).toHaveBeenCalledWith({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      estado: 200,
      resultado: 'enviado',
      duracionMs: expect.any(Number),
    });
  });

  it('PU-01 acepta el tipo de contenido con juego de caracteres', async () => {
    const tipo = { 'content-type': 'Application/JSON; charset=utf-8' };
    const respuesta = await procesarContacto(solicitud(undefined, tipo), dependencias());
    expect(respuesta.status).toBe(200);
  });

  it('PU-02 responde 400 con los errores por campo y no envía', async () => {
    const deps = dependencias();
    const respuesta = await procesarContacto(solicitud(json({ nombre: '' })), deps);

    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toEqual({ ok: false, errores: { nombre: expect.any(String) } });
    expect(deps.enviarCorreo).not.toHaveBeenCalled();
  });

  it.each(['{', '', 'null', '[1]', '"texto"'])(
    'PU-01 responde 400 ante el cuerpo %j',
    async (cuerpo) => {
      const respuesta = await procesarContacto(solicitud(cuerpo), dependencias());
      expect(respuesta.status).toBe(400);
      expect(await respuesta.json()).toMatchObject({ errores: { general: expect.any(String) } });
    },
  );

  it('PU-01 responde 400 ante un cuerpo que no es UTF-8', async () => {
    const respuesta = await procesarContacto(solicitud(new Uint8Array([0xff])), dependencias());
    expect(respuesta.status).toBe(400);
  });

  it('PU-08 responde 200 sin verificar ni enviar cuando cae en el campo trampa', async () => {
    const deps = dependencias();
    const cuerpo = json({ sitio_web: 'http://spam.test', nombre: '' });
    const respuesta = await procesarContacto(solicitud(cuerpo), deps);

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ok: true });
    expect(deps.verificarTurnstile).not.toHaveBeenCalled();
    expect(deps.enviarCorreo).not.toHaveBeenCalled();
  });

  it.each([
    ['dice que no', vi.fn().mockResolvedValue(false)],
    ['lanza un error', vi.fn().mockRejectedValue(new Error('caído'))],
    [
      'falla de inmediato',
      vi.fn(() => {
        throw new Error('caído');
      }),
    ],
    ['no responde', vi.fn(() => new Promise<boolean>(() => {}))],
    ['responde algo que no es true', vi.fn().mockResolvedValue('sí')],
  ])('PU-09 responde 403 si el verificador %s', async (_caso, verificarTurnstile) => {
    const deps = dependencias({ verificarTurnstile, limiteMs: 20 });
    const respuesta = await procesarContacto(solicitud(), deps);

    expect(respuesta.status).toBe(403);
    expect(deps.enviarCorreo).not.toHaveBeenCalled();
  });

  it.each([
    [
      403,
      'Envía tu consulta desde el formulario del sitio.',
      solicitud(undefined, { origin: 'x' }),
    ],
    [400, 'No pudimos leer tu consulta.', solicitud('{')],
    [
      403,
      'No pudimos verificar tu envío. Intenta de nuevo.',
      solicitud(json({ turnstileToken: '' })),
    ],
  ])('PU-10 el error %i trata de tú: %s', async (_estado, general, pedido) => {
    const respuesta = await procesarContacto(pedido, dependencias());
    expect(await respuesta.json()).toMatchObject({ errores: { general } });
  });

  it('PU-09 avisa al verificador que se canceló al pasar el tiempo', async () => {
    let senal: AbortSignal | undefined;
    const verificarTurnstile: Dependencias['verificarTurnstile'] = (_pase, s) => {
      senal = s;
      return new Promise(() => {});
    };
    await procesarContacto(solicitud(), dependencias({ verificarTurnstile, limiteMs: 20 }));
    expect(senal?.aborted).toBe(true);
  });

  it('PU-09 responde 403 sin consultar cuando no llega el pase', async () => {
    const deps = dependencias();
    const respuesta = await procesarContacto(solicitud(json({ turnstileToken: '' })), deps);
    expect(respuesta.status).toBe(403);
    expect(deps.verificarTurnstile).not.toHaveBeenCalled();
  });

  it.each(['https://otro.test', 'https://sitio.test.otro.cl', 'http://sitio.test', 'null', ''])(
    'PU-10 responde 403 ante el origen "%s"',
    async (origin) => {
      const deps = dependencias();
      const respuesta = await procesarContacto(solicitud(undefined, { origin }), deps);
      expect(respuesta.status).toBe(403);
      expect(deps.enviarCorreo).not.toHaveBeenCalled();
    },
  );

  it.each(['GET', 'PUT', 'DELETE', 'OPTIONS'])(
    'PU-10 responde 405 al método %s e indica POST',
    async (metodo) => {
      const respuesta = await procesarContacto(solicitud(null, {}, metodo), dependencias());
      expect(respuesta.status).toBe(405);
      expect(respuesta.headers.get('allow')).toBe('POST');
    },
  );

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'application/jsonx', ''])(
    'PU-11 responde 415 ante el tipo "%s"',
    async (tipo) => {
      const solicitado = solicitud(undefined, { 'content-type': tipo });
      expect((await procesarContacto(solicitado, dependencias())).status).toBe(415);
    },
  );

  it('PU-11 responde 413 sobre 10 KB aunque Content-Length diga menos', async () => {
    const deps = dependencias();
    const cuerpo = 'a'.repeat(LIMITE_CUERPO + 1);
    const respuesta = await procesarContacto(solicitud(cuerpo, { 'content-length': '10' }), deps);
    expect(respuesta.status).toBe(413);
    expect(deps.enviarCorreo).not.toHaveBeenCalled();
  });

  it('PU-11 mide bytes y no caracteres', async () => {
    const cuerpo = json({ extra: 'ñ'.repeat(LIMITE_CUERPO / 2) });
    expect(cuerpo.length).toBeLessThan(LIMITE_CUERPO);
    expect((await procesarContacto(solicitud(cuerpo), dependencias())).status).toBe(413);
  });

  it('PU-11 acepta un cuerpo de exactamente 10 KB', async () => {
    const base = json({});
    const cuerpo = base + ' '.repeat(LIMITE_CUERPO - Buffer.byteLength(base));
    expect((await procesarContacto(solicitud(cuerpo), dependencias())).status).toBe(200);
  });

  it('PU-11 deja de leer un cuerpo sin fin', async () => {
    let cancelado = false;
    const sinFin = new ReadableStream({
      pull: (control) => control.enqueue(new Uint8Array(4096)),
      cancel: () => {
        cancelado = true;
      },
    });
    const respuesta = await procesarContacto(solicitud(sinFin), dependencias());
    expect(respuesta.status).toBe(413);
    expect(cancelado).toBe(true);
  });

  it('PU-11 responde 413 si Content-Length ya declara más de 10 KB', async () => {
    const declarado = solicitud(undefined, { 'content-length': '20000' });
    expect((await procesarContacto(declarado, dependencias())).status).toBe(413);
  });

  // Cuerpo que se entrega a medida que se lee y anota si se leyó entero o se canceló.
  function cuerpoVigilado(trozos: number) {
    const estado = { entregados: 0, terminado: false, cancelado: false };
    const flujo = new ReadableStream<Uint8Array>(
      {
        pull: (control) => {
          if (estado.entregados / 4096 === trozos) {
            estado.terminado = true;
            control.close();
            return;
          }
          estado.entregados += 4096;
          control.enqueue(new Uint8Array(4096));
        },
        cancel: () => {
          estado.cancelado = true;
        },
      },
      { highWaterMark: 0 },
    );
    return { flujo, estado };
  }

  const largos: [string, Record<string, string>][] = [
    ['con largo declarado', { 'content-length': '2000000' }],
    ['sin largo declarado', {}],
  ];

  it.each(largos)('PU-11 descarta el resto antes del 413 %s', async (_caso, encabezados) => {
    const { flujo, estado } = cuerpoVigilado(64);
    const respuesta = await procesarContacto(solicitud(flujo, encabezados), dependencias());

    expect(respuesta.status).toBe(413);
    expect(estado).toEqual({ entregados: 64 * 4096, terminado: true, cancelado: false });
  });

  it.each(largos)('PU-11 descarta solo hasta un tope %s', async (_caso, encabezados) => {
    const { flujo, estado } = cuerpoVigilado(Infinity);
    const respuesta = await procesarContacto(solicitud(flujo, encabezados), dependencias());

    expect(respuesta.status).toBe(413);
    expect(estado.cancelado).toBe(true);
    expect(estado.entregados).toBeGreaterThan(1024 * 1024);
    expect(estado.entregados).toBeLessThan(2 * 1024 * 1024);
  });

  it.each(largos)('PU-11 mantiene el 413 si falla la lectura %s', async (_caso, encabezados) => {
    let trozos = 0;
    const roto = new ReadableStream({
      pull: (control) => {
        if (trozos++ < 4) control.enqueue(new Uint8Array(4096));
        else control.error(new Error('corte'));
      },
    });
    const respuesta = await procesarContacto(solicitud(roto, encabezados), dependencias());
    expect(respuesta.status).toBe(413);
  });

  it('PU-11 no espera sin plazo un cuerpo que deja de llegar', async () => {
    let cancelado = false;
    const detenido = new ReadableStream({
      cancel: () => {
        cancelado = true;
      },
    });
    const declarado = solicitud(detenido, { 'content-length': '20000' });
    const respuesta = await procesarContacto(declarado, dependencias({ limiteMs: 20 }));

    expect(respuesta.status).toBe(413);
    expect(cancelado).toBe(true);
  });

  it('PU-11 no espera sin plazo una consulta pequeña que deja de llegar', async () => {
    let cancelado = false;
    const aMedias = new ReadableStream({
      start: (control) => control.enqueue(new TextEncoder().encode('{')),
      cancel: () => {
        cancelado = true;
      },
    });
    const deps = dependencias({ limiteMs: 20 });
    const respuesta = await procesarContacto(solicitud(aMedias), deps);

    expect(respuesta.status).toBe(400);
    expect(cancelado).toBe(true);
    expect(deps.enviarCorreo).not.toHaveBeenCalled();
  });

  it.each([
    ['rechaza', vi.fn().mockRejectedValue(new Error(`smtp ${SECRETO}`))],
    ['no responde', vi.fn(() => new Promise<void>(() => {}))],
  ])('PU-12 responde 502 con WhatsApp si el correo %s', async (_caso, enviarCorreo) => {
    const respuesta = await procesarContacto(
      solicitud(),
      dependencias({ enviarCorreo, limiteMs: 20 }),
    );
    const cuerpo = await respuesta.text();

    expect(respuesta.status).toBe(502);
    expect(JSON.parse(cuerpo)).toEqual({
      ok: false,
      errores: { general: 'No pudimos enviar tu consulta. Escríbenos por WhatsApp.' },
      whatsapp: ENLACE,
    });
    expect(cuerpo).not.toContain('smtp');
  });

  it('PU-12 omite el enlace si el número de WhatsApp no está definido', async () => {
    const deps = dependencias({
      enlaceWhatsapp: null,
      enviarCorreo: vi.fn().mockRejectedValue(new Error('x')),
    });
    const respuesta = await procesarContacto(solicitud(), deps);
    expect(await respuesta.json()).not.toHaveProperty('whatsapp');
  });

  it('PU-13 no registra el contenido de la consulta en ningún resultado', async () => {
    const consola = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    const registrar = vi.fn();
    const falla = vi.fn().mockRejectedValue(new Error(SECRETO));

    await procesarContacto(solicitud(), dependencias({ registrar }));
    await procesarContacto(solicitud(), dependencias({ registrar, enviarCorreo: falla }));
    await procesarContacto(solicitud(), dependencias({ registrar, verificarTurnstile: falla }));
    await procesarContacto(solicitud(`{"${SECRETO}`), dependencias({ registrar }));
    await procesarContacto(solicitud(json({ tipo: SECRETO })), dependencias({ registrar }));

    expect(registrar).toHaveBeenCalledTimes(5);
    expect(JSON.stringify(registrar.mock.calls)).not.toContain(SECRETO);
    for (const espia of consola) expect(espia).not.toHaveBeenCalled();
  });

  it.each([
    ['correo', { enviarCorreo: null }],
    ['verificador', { verificarTurnstile: null }],
  ])('sin adaptador de %s responde 502 y nunca dice que envió', async (_caso, cambios) => {
    for (const cuerpo of [json({}), json({ sitio_web: 'robot' }), json({ nombre: '' })]) {
      const respuesta = await procesarContacto(solicitud(cuerpo), dependencias(cambios));
      expect(respuesta.status).toBe(502);
      expect(await respuesta.json()).toMatchObject({ ok: false, whatsapp: ENLACE });
    }
  });

  it('sin adaptadores sigue respondiendo 405 a otros métodos', async () => {
    const deps = dependencias({ enviarCorreo: null, verificarTurnstile: null });
    expect((await procesarContacto(solicitud(null, {}, 'GET'), deps)).status).toBe(405);
  });

  it('PU-13 un registro que falla no cambia la respuesta', async () => {
    const registrar = vi.fn(() => {
      throw new Error('sin espacio');
    });
    const respuesta = await procesarContacto(solicitud(), dependencias({ registrar }));
    expect(respuesta.status).toBe(200);
  });

  it.each([
    [200, solicitud()],
    [400, solicitud('{')],
    [405, solicitud(null, {}, 'GET')],
  ])('PU-21 la respuesta %i lleva no-store y encabezados de seguridad', async (estado, pedido) => {
    const respuesta = await procesarContacto(pedido, dependencias());

    expect(respuesta.status).toBe(estado);
    expect(respuesta.headers.get('cache-control')).toBe('no-store');
    expect(respuesta.headers.get('x-content-type-options')).toBe('nosniff');
    expect(respuesta.headers.get('strict-transport-security')).toContain('max-age');
    expect(respuesta.headers.get('content-security-policy')).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
    expect(respuesta.headers.get('content-type')).toContain('application/json');
  });
});
