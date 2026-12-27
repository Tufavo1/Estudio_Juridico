// Pruebas del envío desde el navegador con un fetch falso.

import { describe, expect, it, vi } from 'vitest';
import { enviarConsulta } from '../../src/lib/contacto/cliente';

// Simula una respuesta del servicio.
const responde = (estado: number, cuerpo: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(cuerpo), { status: estado }));

const enviar = (pedir: typeof fetch, limiteMs = 1000) =>
  enviarConsulta({ nombre: 'x' }, { pedir, limiteMs });

// Cada respuesta se traduce a un estado del formulario.
describe('envío desde el formulario', () => {
  it('RF-21 envía JSON al servicio y reconoce el éxito', async () => {
    const pedir = responde(200, { ok: true });
    expect(await enviar(pedir)).toEqual({ estado: 'exito' });
    expect(pedir).toHaveBeenCalledWith(
      '/api/contacto',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"nombre":"x"}',
      }),
    );
  });

  it('distingue un envío simulado de uno real', async () => {
    expect(await enviar(responde(200, { ok: true, simulado: true }))).toEqual({
      estado: 'exito',
      simulado: true,
    });
  });

  it('RF-17 entrega los errores por campo de un 400', async () => {
    const errores = { nombre: 'Escribe tu nombre.' };
    expect(await enviar(responde(400, { ok: false, errores }))).toEqual({
      estado: 'validacion',
      errores,
    });
  });

  it.each([
    [403, 'rechazado'],
    [502, 'fallo'],
  ])('entrega el mensaje del servidor ante un %i', async (codigo, estado) => {
    const cuerpo = { ok: false, errores: { general: 'Mensaje.' } };
    expect(await enviar(responde(codigo, cuerpo))).toEqual({ estado, mensaje: 'Mensaje.' });
  });

  it.each([
    [413, 'demasiado_larga'],
    [415, 'tipo_no_admitido'],
    [429, 'limite'],
    [500, 'no_disponible'],
    [503, 'no_disponible'],
    [504, 'no_disponible'],
  ])('reconoce un %i aunque el cuerpo sea JSON sin datos útiles', async (codigo, estado) => {
    expect(await enviar(responde(codigo, { ok: false }))).toEqual({ estado });
  });

  it.each([413, 415, 429, 500, 502, 503, 504])(
    'un %i con HTML de la infraestructura no rompe el envío',
    async (codigo) => {
      const pedir = vi.fn(async () => new Response('<html>Error</html>', { status: codigo }));
      const { estado } = await enviar(pedir);
      expect(estado).toBe(
        { 413: 'demasiado_larga', 415: 'tipo_no_admitido', 429: 'limite' }[codigo] ??
          'no_disponible',
      );
    },
  );

  it.each([
    ['un 200 sin ok', responde(200, {})],
    ['un 400 sin errores', responde(400, {})],
    ['un código no previsto', responde(418, { ok: false })],
  ])('trata como respuesta inesperada %s', async (_caso, pedir) => {
    expect(await enviar(pedir)).toEqual({ estado: 'inesperado' });
  });

  it.each([200, 400, 403])(
    'una respuesta %i que no es JSON se trata como servicio no disponible',
    async (codigo) => {
      const pedir = vi.fn(async () => new Response('<html>', { status: codigo }));
      expect(await enviar(pedir)).toEqual({ estado: 'no_disponible' });
    },
  );

  it('reconoce que no hay conexión', async () => {
    const pedir = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(await enviar(pedir)).toEqual({ estado: 'sin_conexion' });
  });

  it('deja de esperar pasado el límite', async () => {
    const pedir = vi.fn(
      (_url: unknown, opciones?: RequestInit) =>
        new Promise<Response>((_, rechazar) => {
          opciones?.signal?.addEventListener('abort', () => rechazar(opciones.signal?.reason));
        }),
    );
    expect(await enviar(pedir as typeof fetch, 20)).toEqual({ estado: 'tiempo' });
  });
});

describe('límite del servidor', () => {
  it('muestra el mensaje que trae un 429 del propio servicio', async () => {
    const pedir = async () =>
      Response.json(
        { ok: false, errores: { general: 'Escríbenos por WhatsApp.' } },
        { status: 429 },
      );
    expect(await enviar(pedir as typeof fetch)).toEqual({
      estado: 'limite',
      mensaje: 'Escríbenos por WhatsApp.',
    });
  });
});
