// Pruebas de cómo se arma el servicio según el modo del sitio.

import { describe, expect, it, vi } from 'vitest';
import {
  crearAdaptadoresSimulados,
  PASE_SIMULADO,
} from '../../src/lib/contacto/adaptadores-simulados';
import { atenderContacto, noEncontrado, type Servicio } from '../../src/lib/contacto/servicio';
import { SITIO } from '../../src/lib/sitio';

const valida = {
  nombre: 'Persona de prueba',
  correo: 'persona@example.com',
  tipo: 'familia',
  mensaje: 'Consulta de prueba para el servicio.',
  consentimiento: true,
  turnstileToken: PASE_SIMULADO,
};

// Solicitud y configuración de ejemplo.
const solicitud = (cambios: Record<string, unknown> = {}) =>
  new Request('https://sitio.test/api/contacto', {
    method: 'POST',
    headers: { origin: 'https://sitio.test', 'content-type': 'application/json' },
    body: JSON.stringify({ ...valida, ...cambios }),
  });

const servicio = (cambios: Partial<Servicio> = {}): Servicio => ({
  maqueta: true,
  leerOpciones: async () => ({ tipos: ['familia'], whatsapp: 'https://wa.me/56900000000' }),
  registrar: vi.fn(),
  ...cambios,
});

// Solo existen en la maqueta.
describe('adaptadores simulados', () => {
  it('RF-21 solo existen en modo maqueta', () => {
    expect(crearAdaptadoresSimulados(false)).toBeNull();
    expect(crearAdaptadoresSimulados(true)).not.toBeNull();
  });

  it('PU-09 el verificador simulado acepta solo su pase', async () => {
    const { verificarTurnstile } = crearAdaptadoresSimulados(true)!;
    const senal = new AbortController().signal;
    expect(await verificarTurnstile(PASE_SIMULADO, senal)).toBe(true);
    expect(await verificarTurnstile('otro', senal)).toBe(false);
  });

  it('RNF-16 el envío simulado no usa la red ni la consola', async () => {
    const red = vi.spyOn(globalThis, 'fetch');
    const consola = vi.spyOn(console, 'log');
    const { enviarCorreo } = crearAdaptadoresSimulados(true)!;
    await enviarCorreo({ nombre: 'x', tipo: 'otra', mensaje: 'y' }, new AbortController().signal);
    expect(red).not.toHaveBeenCalled();
    expect(consola).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

// Comportamiento completo y fallos al leer las opciones.
describe('servicio en el sitio', () => {
  it('RF-21 en la maqueta responde 200 a una consulta válida', async () => {
    expect((await atenderContacto(solicitud(), servicio())).status).toBe(200);
  });

  it('PA-07 responde 403 ante un pase distinto', async () => {
    const respuesta = await atenderContacto(solicitud({ turnstileToken: 'x' }), servicio());
    expect(respuesta.status).toBe(403);
  });

  it('usa como tipos las áreas publicadas y otra', async () => {
    expect((await atenderContacto(solicitud({ tipo: 'otra' }), servicio())).status).toBe(200);
    expect((await atenderContacto(solicitud({ tipo: 'penal' }), servicio())).status).toBe(400);
  });

  it('RF-21 fuera de la maqueta y sin adaptador real responde 502', async () => {
    const respuesta = await atenderContacto(solicitud(), servicio({ maqueta: false }));
    expect(respuesta.status).toBe(502);
    expect(await respuesta.json()).toMatchObject({ ok: false });
  });

  it('PU-12 si no puede leer las opciones responde 502 sin detalles', async () => {
    const leerOpciones = () => Promise.reject(new Error('detalle interno'));
    const respuesta = await atenderContacto(solicitud(), servicio({ leerOpciones }));
    expect(respuesta.status).toBe(502);
    expect(await respuesta.text()).not.toContain('detalle interno');
  });

  it('una ruta desconocida de la API responde 404 con encabezados', () => {
    const respuesta = noEncontrado();
    expect(respuesta.status).toBe(404);
    expect(respuesta.headers.get('x-content-type-options')).toBe('nosniff');
    expect(respuesta.headers.get('cache-control')).toBe('no-store');
  });
});

// Qué verificación y qué envío se usan según las claves. Todo falso y sin red.
describe('modos del servicio', () => {
  const CORREO = { RESEND_API_KEY: 'clave-falsa', CORREO_DESTINO: 'destino@example.com' };
  const SECRETO = 'secreto-falso-de-turnstile';
  const COMPLETAS = { ...CORREO, TURNSTILE_SECRETO: SECRETO };
  const PUBLICA = 'clave-publica-falsa';
  const TOKEN = 'token-falso-de-prueba';
  const hostname = new URL(SITIO.url).hostname;

  const red = (verificacion: object = { success: true, hostname, action: 'contacto' }) =>
    vi.fn<typeof fetch>(async (direccion) =>
      String(direccion).includes('/siteverify') ? Response.json(verificacion) : new Response('{}'),
    );
  const destinos = (pedir: ReturnType<typeof red>) =>
    pedir.mock.calls.map(([direccion]) => new URL(String(direccion)).hostname);

  const probar = async (cambios: Partial<Servicio>, token = TOKEN) => {
    const registrar = vi.fn();
    const pedir = red();
    const respuesta = await atenderContacto(
      solicitud({ turnstileToken: token }),
      servicio({ registrar, pedir, ...cambios }),
    );
    const cuerpo = (await respuesta.json()) as Record<string, unknown>;
    return { estado: respuesta.status, cuerpo, pedir, registrar };
  };

  it.each([
    ['sin el secreto', { claves: CORREO, claveSitio: PUBLICA }],
    ['sin la clave de sitio', { claves: COMPLETAS, claveSitio: '' }],
    ['sin ninguna de las dos', { claves: CORREO, claveSitio: '' }],
  ])('el correo real %s no envía y se puede diagnosticar', async (_caso, cambios) => {
    const { estado, cuerpo, pedir, registrar } = await probar(cambios, PASE_SIMULADO);
    expect(estado).toBe(502);
    expect(cuerpo).toMatchObject({ ok: false, whatsapp: 'https://wa.me/56900000000' });
    expect(pedir).not.toHaveBeenCalled();
    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 502, resultado: 'sin_turnstile' }),
    );
  });

  it('el pase simulado nunca autoriza un correo real', async () => {
    const pedir = red({ success: false, 'error-codes': ['invalid-input-response'] });
    const { estado } = await probar(
      { claves: COMPLETAS, claveSitio: PUBLICA, pedir },
      PASE_SIMULADO,
    );
    expect(estado).toBe(403);
    expect(destinos(pedir)).toEqual(['challenges.cloudflare.com']);
  });

  it.each([true, false])('con todo configurado verifica y envía (maqueta %s)', async (maqueta) => {
    const { estado, cuerpo, pedir } = await probar({
      maqueta,
      claves: COMPLETAS,
      claveSitio: PUBLICA,
    });
    expect(estado).toBe(200);
    expect(cuerpo).toEqual({ ok: true });
    expect(destinos(pedir)).toEqual(['challenges.cloudflare.com', 'api.resend.com']);
  });

  it('un token rechazado no envía ni deja rastro del secreto o del token', async () => {
    const pedir = red({ success: false, 'error-codes': ['timeout-or-duplicate'] });
    const { estado, cuerpo, registrar } = await probar({
      claves: COMPLETAS,
      claveSitio: PUBLICA,
      pedir,
    });
    expect(estado).toBe(403);
    expect(pedir).toHaveBeenCalledTimes(1);
    const visto = JSON.stringify([cuerpo, registrar.mock.calls]);
    expect(visto).not.toMatch(new RegExp(`${SECRETO}|${TOKEN}|duplicate`));
  });

  it('con Turnstile y sin claves de correo verifica de verdad y simula el envío', async () => {
    const claves = { TURNSTILE_SECRETO: SECRETO };
    const { estado, cuerpo, pedir } = await probar({ claves, claveSitio: PUBLICA });
    expect(estado).toBe(200);
    expect(cuerpo).toEqual({ ok: true, simulado: true });
    expect(destinos(pedir)).toEqual(['challenges.cloudflare.com']);
  });

  it.each([
    ['solo el secreto', { claves: { TURNSTILE_SECRETO: SECRETO }, claveSitio: '' }],
    ['solo la clave de sitio', { claves: {}, claveSitio: PUBLICA }],
  ])('a medias, %s, responde 502', async (_caso, cambios) => {
    const { estado, pedir } = await probar(cambios, PASE_SIMULADO);
    expect(estado).toBe(502);
    expect(pedir).not.toHaveBeenCalled();
  });
});
