// Pruebas del envío con Resend usando un fetch falso.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { PASE_SIMULADO } from '../../src/lib/contacto/adaptadores-simulados';
import { crearEnvioResend } from '../../src/lib/contacto/resend';
import { atenderContacto, type Servicio } from '../../src/lib/contacto/servicio';
import { SITIO } from '../../src/lib/sitio';

// Valores falsos: ninguna prueba usa claves reales ni llega a la red.
const CLAVE = 'clave-falsa-de-prueba';
const DESTINO = 'destino@example.com';
const SECRETO = 'dato-privado';
const VERIFICACION = 'secreto-falso-de-turnstile';
const TOKEN = 'token-falso-de-prueba';

const consulta = {
  nombre: 'Persona de prueba',
  correo: 'persona@example.com',
  telefono: '+56912345678',
  tipo: 'familia',
  mensaje: 'Consulta de prueba.\nSegunda línea.',
};

// Fetch falso y atajos para enviar y leer lo que se pidió.
// Atiende también la verificación, que siempre aprueba.
const red = (estado = 200) =>
  vi.fn<typeof fetch>(async (direccion) =>
    String(direccion).includes('/siteverify')
      ? Response.json({ success: true, hostname: HOSTNAME, action: 'contacto' })
      : new Response('{"message":"detalle"}', { status: estado }),
  );
const HOSTNAME = new URL(SITIO.url).hostname;
const correos = (pedir: ReturnType<typeof red>) =>
  pedir.mock.calls.filter(([direccion]) => String(direccion) === 'https://api.resend.com/emails');

const enviar = async (
  pedir: typeof fetch,
  datos = consulta,
  senal = new AbortController().signal,
) => crearEnvioResend({ clave: CLAVE, destino: DESTINO, pedir })(datos, senal);

const peticion = (pedir: ReturnType<typeof red>) => {
  const [direccion, opciones] = correos(pedir)[0]!;
  return {
    direccion,
    opciones: opciones!,
    encabezados: opciones!.headers as Record<string, string>,
    cuerpo: JSON.parse(opciones!.body as string) as Record<string, unknown>,
  };
};

afterEach(() => vi.restoreAllMocks());

// Forma de la petición a la API y manejo de errores.
describe('envío con Resend', () => {
  it('envía las cabeceras y el cuerpo en texto plano', async () => {
    const pedir = red();
    const senal = new AbortController().signal;
    await enviar(pedir, consulta, senal);
    const { direccion, opciones, encabezados, cuerpo } = peticion(pedir);

    expect(direccion).toBe('https://api.resend.com/emails');
    expect(opciones.method).toBe('POST');
    expect(opciones.signal).toBe(senal);
    expect(encabezados).toEqual({
      Authorization: `Bearer ${CLAVE}`,
      'Content-Type': 'application/json',
      'User-Agent': 'maqueta-estudio/1.0',
      'Idempotency-Key': expect.stringMatching(/^contacto-[0-9a-f]{64}$/),
    });
    expect(cuerpo).toEqual({
      from: 'Formulario del sitio <onboarding@resend.dev>',
      to: [DESTINO],
      subject: 'Consulta (familia): Persona de prueba',
      text: [
        'Nombre: Persona de prueba',
        'Correo: persona@example.com',
        'Teléfono: +56912345678',
        'Tipo de consulta: familia',
        '',
        'Consulta de prueba.\nSegunda línea.',
        '',
        'Enviado desde la maqueta del sitio',
      ].join('\n'),
      reply_to: 'persona@example.com',
    });
  });

  it('sin correo no pone reply_to y lo dice en el texto', async () => {
    const pedir = red();
    const sinCorreo = { ...consulta, correo: undefined };
    await enviar(pedir, sinCorreo as unknown as typeof consulta);
    const { cuerpo } = peticion(pedir);
    expect(cuerpo).not.toHaveProperty('reply_to');
    expect(cuerpo['text']).toContain('Correo: No indicado');
  });

  const clavesDe = (pedir: ReturnType<typeof red>) =>
    pedir.mock.calls.map(([, o]) => (o!.headers as Record<string, string>)['Idempotency-Key']);

  it('cada envío lleva su propia clave de idempotencia', async () => {
    const pedir = red();
    await enviar(pedir);
    await enviar(pedir, { ...consulta, mensaje: 'Otra consulta de prueba.' });
    expect(new Set(clavesDe(pedir)).size).toBe(2);
  });

  it('el mismo envío reintentado repite la clave, sin llevar datos, y cambia tras una hora', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2030-01-01T10:05:00Z') });
    const pedir = red();
    await enviar(pedir);
    vi.setSystemTime(new Date('2030-01-01T10:55:00Z'));
    await enviar(pedir);
    vi.setSystemTime(new Date('2030-01-01T11:05:00Z'));
    await enviar(pedir);
    const [primera, reintento, despues] = clavesDe(pedir);
    expect(reintento).toBe(primera);
    expect(despues).not.toBe(primera);
    expect(primera).not.toMatch(/persona|familia|912345678/i);
    vi.useRealTimers();
  });

  it.each([403, 429, 500])('un %i lanza un error sin datos', async (estado) => {
    const error = await enviar(red(estado)).then(
      () => null,
      (e: Error) => e,
    );
    expect(error?.message).toBe(`Resend respondió ${estado}`);
    expect(String(error?.stack)).not.toMatch(
      new RegExp(`${CLAVE}|${DESTINO}|persona@example|detalle`),
    );
  });
});

// Solicitud y servicio para probar qué envío se elige.
const solicitud = (cambios: Record<string, unknown> = {}) =>
  new Request('https://sitio.test/api/contacto', {
    method: 'POST',
    headers: { origin: 'https://sitio.test', 'content-type': 'application/json' },
    body: JSON.stringify({
      nombre: `Persona ${SECRETO}`,
      correo: `${SECRETO}@example.com`,
      tipo: 'familia',
      mensaje: `Consulta con ${SECRETO} dentro.`,
      consentimiento: true,
      turnstileToken: TOKEN,
      ...cambios,
    }),
  });

const servicio = (cambios: Partial<Servicio> = {}): Servicio => ({
  maqueta: true,
  claveSitio: 'clave-publica-falsa',
  claves: { RESEND_API_KEY: CLAVE, CORREO_DESTINO: DESTINO, TURNSTILE_SECRETO: VERIFICACION },
  leerOpciones: async () => ({ tipos: ['familia'], whatsapp: null }),
  registrar: vi.fn(),
  ...cambios,
});

// Envío real, simulado o ninguno según las claves.
describe('elección del envío', () => {
  it('quien consulta no elige destinatario, remitente ni formato', async () => {
    const pedir = red();
    const html = '<a href="https://otro.example">pulsa</a>';
    const respuesta = await atenderContacto(
      solicitud({
        to: ['ajeno@example.com'],
        cc: 'ajeno@example.com',
        bcc: 'ajeno@example.com',
        from: 'ajeno@example.com',
        destino: 'ajeno@example.com',
        html,
        nombre: html,
        mensaje: `${html} en el mensaje`,
      }),
      servicio({ pedir }),
    );
    expect(respuesta.status).toBe(200);
    const { cuerpo } = peticion(pedir);
    expect(Object.keys(cuerpo).sort()).toEqual(['from', 'reply_to', 'subject', 'text', 'to']);
    expect(cuerpo['to']).toEqual([DESTINO]);
    expect(cuerpo['from']).toBe('Formulario del sitio <onboarding@resend.dev>');
    // El HTML viaja como texto plano: no se interpreta.
    expect(cuerpo['text']).toContain(`${html} en el mensaje`);
  });

  it.each(['a@example.com, b@example.com', 'a@example.com;b@example.com'])(
    'un correo con varios destinatarios se rechaza: %s',
    async (correo) => {
      const pedir = red();
      const respuesta = await atenderContacto(solicitud({ correo }), servicio({ pedir }));
      expect(respuesta.status).toBe(400);
      expect(pedir).not.toHaveBeenCalled();
    },
  );

  it('con las dos claves envía de verdad y no dice que sea simulado', async () => {
    const pedir = red();
    const respuesta = await atenderContacto(solicitud(), servicio({ pedir }));
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ok: true });
    expect(correos(pedir)).toHaveLength(1);
  });

  it('sin claves en la maqueta lo simula y lo dice', async () => {
    const pedir = red();
    const respuesta = await atenderContacto(
      solicitud({ turnstileToken: PASE_SIMULADO }),
      servicio({ claves: {}, claveSitio: '', pedir }),
    );
    expect(await respuesta.json()).toEqual({ ok: true, simulado: true });
    expect(pedir).not.toHaveBeenCalled();
  });

  it.each([
    ['solo la clave', { RESEND_API_KEY: CLAVE }],
    ['solo el destino', { CORREO_DESTINO: DESTINO }],
  ])('con %s falla cerrado', async (_caso, claves) => {
    const pedir = red();
    const respuesta = await atenderContacto(solicitud(), servicio({ claves, pedir }));
    expect(respuesta.status).toBe(502);
    expect(pedir).not.toHaveBeenCalled();
  });

  it('fuera de la maqueta no hay verificación y no envía', async () => {
    const pedir = red();
    const claves = { RESEND_API_KEY: CLAVE, CORREO_DESTINO: DESTINO };
    const respuesta = await atenderContacto(
      solicitud({ turnstileToken: PASE_SIMULADO }),
      servicio({ maqueta: false, claves, claveSitio: '', pedir }),
    );
    expect(respuesta.status).toBe(502);
    expect(pedir).not.toHaveBeenCalled();
  });

  it.each([403, 429, 500])(
    'un %i de Resend responde 502 sin filtrar la clave ni la consulta',
    async (estado) => {
      const registrar = vi.fn();
      const consola = [vi.spyOn(console, 'log'), vi.spyOn(console, 'error')];
      const respuesta = await atenderContacto(
        solicitud(),
        servicio({ pedir: red(estado), registrar }),
      );
      expect(respuesta.status).toBe(502);
      const visto = (await respuesta.text()) + JSON.stringify(registrar.mock.calls);
      expect(visto).not.toMatch(
        new RegExp(`${CLAVE}|${DESTINO}|${SECRETO}|${VERIFICACION}|${TOKEN}|detalle`),
      );
      for (const espia of consola) expect(espia).not.toHaveBeenCalled();
    },
  );

  it('si Resend no responde a tiempo se aborta y responde 502', async () => {
    let senal: AbortSignal | undefined;
    const pedir = vi.fn<typeof fetch>((direccion, opciones) => {
      if (String(direccion).includes('/siteverify')) return red()(direccion, opciones);
      senal = opciones!.signal!;
      return new Promise<Response>(() => {});
    });
    const respuesta = await atenderContacto(solicitud(), servicio({ pedir, limiteMs: 20 }));
    expect(respuesta.status).toBe(502);
    expect(senal?.aborted).toBe(true);
  });

  it.each([
    ['real', {}, { ok: true }],
    ['simulado', { claves: {}, claveSitio: '' }, { ok: true, simulado: true }],
  ])('el campo trampa no envía y responde como un éxito %s', async (_modo, cambios, cuerpo) => {
    const pedir = red();
    const respuesta = await atenderContacto(
      solicitud({ sitio_web: 'http://robot.example' }),
      servicio({ ...cambios, pedir }),
    );
    expect(await respuesta.json()).toEqual(cuerpo);
    expect(pedir).not.toHaveBeenCalled();
  });
});
