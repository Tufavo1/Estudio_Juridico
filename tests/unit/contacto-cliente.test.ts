import { describe, expect, it, vi } from 'vitest';
import { enviarConsulta } from '../../src/lib/contacto/cliente';

const responde = (estado: number, cuerpo: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(cuerpo), { status: estado }));

const enviar = (pedir: typeof fetch, limiteMs = 1000) =>
  enviarConsulta({ nombre: 'x' }, { pedir, limiteMs });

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
    ['un código no previsto', responde(500, { ok: false })],
    ['un 413', responde(413, { errores: {} })],
    ['un 200 sin ok', responde(200, {})],
    ['un 400 sin errores', responde(400, {})],
    ['algo que no es JSON', vi.fn(async () => new Response('<html>', { status: 200 }))],
  ])('trata como respuesta inesperada %s', async (_caso, pedir) => {
    expect(await enviar(pedir)).toEqual({ estado: 'inesperado' });
  });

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
