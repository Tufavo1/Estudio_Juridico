// Pruebas de la verificación con Turnstile usando un siteverify falso.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACCION, crearVerificadorTurnstile } from '../../src/lib/contacto/turnstile';

// Valores falsos: ninguna prueba usa claves reales ni llega a la red.
const SECRETO = 'secreto-falso-de-prueba';
const TOKEN = 'token-falso-de-prueba';
const HOSTNAME = 'sitio.test';
const BUENA = { success: true, hostname: HOSTNAME, action: ACCION };

const responde = (cuerpo: unknown, estado = 200) =>
  vi.fn<typeof fetch>(async () =>
    typeof cuerpo === 'string'
      ? new Response(cuerpo, { status: estado })
      : Response.json(cuerpo, { status: estado }),
  );

const verificar = (pedir: typeof fetch, senal = new AbortController().signal) =>
  crearVerificadorTurnstile({ secreto: SECRETO, hostname: HOSTNAME, pedir })(TOKEN, senal);

afterEach(() => vi.restoreAllMocks());

describe('verificación con Turnstile', () => {
  it('acepta un token válido y pregunta solo con el secreto y el token', async () => {
    const pedir = responde(BUENA);
    const senal = new AbortController().signal;
    expect(await verificar(pedir, senal)).toBe(true);
    const [direccion, opciones] = pedir.mock.calls[0]!;
    expect(direccion).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(opciones!.method).toBe('POST');
    expect(opciones!.signal).toBe(senal);
    // Sin la IP de quien envía.
    expect(JSON.parse(opciones!.body as string)).toEqual({ secret: SECRETO, response: TOKEN });
  });

  it.each([
    ['inválido', { success: false, 'error-codes': ['invalid-input-response'] }],
    ['vencido o repetido', { success: false, 'error-codes': ['timeout-or-duplicate'] }],
    ['de otro sitio', { ...BUENA, hostname: 'otro.example' }],
    ['de una clave de prueba', { success: true, hostname: 'example.com' }],
    ['de otra acción', { ...BUENA, action: 'otra' }],
    ['sin acción', { success: true, hostname: HOSTNAME }],
    ['con éxito que no es booleano', { ...BUENA, success: 'true' }],
    ['con respuesta vacía', null],
  ])('rechaza un token %s', async (_caso, cuerpo) => {
    expect(await verificar(responde(cuerpo))).toBe(false);
  });

  it.each([
    ['un error HTTP', responde(BUENA, 500)],
    ['un JSON roto', responde('{"success":tr')],
    ['la red caída', vi.fn<typeof fetch>(() => Promise.reject(new TypeError('sin red')))],
    [
      'el plazo vencido',
      vi.fn<typeof fetch>(() => Promise.reject(new DOMException('aborted', 'AbortError'))),
    ],
  ])('ante %s falla cerrado, sin escribir nada', async (_caso, pedir) => {
    const consola = (['log', 'warn', 'error', 'info'] as const).map((m) => vi.spyOn(console, m));
    expect(await verificar(pedir)).toBe(false);
    for (const espia of consola) expect(espia).not.toHaveBeenCalled();
  });
});
