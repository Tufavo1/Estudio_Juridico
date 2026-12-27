// Pruebas de la lectura por la API de D1, sin red: la clave viaja solo en la cabecera.

import { describe, expect, it, vi } from 'vitest';
import { consultaRest } from '../../src/lib/d1/consulta';

const env = { CLOUDFLARE_ACCOUNT_ID: 'cuenta', D1_BASE_ID: 'base', D1_TOKEN: 'clave-de-prueba' };
const contesta = (cuerpo: unknown, status = 200) =>
  vi.fn<typeof fetch>(async () => {
    const texto = typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo);
    return new Response(texto, { status });
  });

describe('consulta por la API', () => {
  it('envía la sentencia con sus parámetros y devuelve las filas', async () => {
    const pedir = contesta({ success: true, result: [{ success: true, results: [{ a: 1 }] }] });
    expect(await consultaRest(env, pedir)('SELECT ?1', [7])).toEqual([{ a: 1 }]);
    const [url, init] = pedir.mock.calls[0]!;
    expect(url).toBe('https://api.cloudflare.com/client/v4/accounts/cuenta/d1/database/base/query');
    expect(init?.headers).toMatchObject({ authorization: 'Bearer clave-de-prueba' });
    expect(JSON.parse(String(init?.body))).toEqual({ sql: 'SELECT ?1', params: ['7'] });
  });

  it.each([
    ['responde con error', contesta({ success: false, errors: [{ message: 'no' }] }, 403), /403/],
    ['dice que no pudo', contesta({ success: false, errors: [{ message: 'tabla' }] }), /tabla/],
    ['contesta algo que no es JSON', contesta('<html>'), /respuesta/],
    ['no trae resultados', contesta({ success: true, result: [] }), /respuesta/],
    ['no contesta', vi.fn(async () => Promise.reject(new Error('sin red'))), /sin red/],
  ])('falla si el servicio %s, sin mostrar la clave', async (_caso, pedir, mensaje) => {
    const fallo = await consultaRest(env, pedir)('SELECT 1').catch((e: Error) => e);
    expect(String((fallo as Error).message)).toMatch(mensaje);
    expect(String((fallo as Error).message)).not.toContain('clave-de-prueba');
  });

  it('dice qué variables faltan', () => {
    expect(() => consultaRest({})).toThrow(/CLOUDFLARE_ACCOUNT_ID, D1_BASE_ID, D1_TOKEN/);
  });
});
