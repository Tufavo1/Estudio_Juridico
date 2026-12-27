// Identidad: solo un token de Cloudflare Access bien firmado, vigente y de esta aplicación.

import { describe, expect, it, vi } from 'vitest';
import { crearVerificador } from '../../src/lib/panel/acceso';
import { AUD, crearClave, cuerpoToken, EQUIPO } from '../helpers/panel';

const clave = await crearClave('clave-1');
const otra = await crearClave('clave-1');
const nueva = await crearClave('clave-2');
const env = { ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD };
const certs = (...claves: { publica: object }[]) =>
  vi.fn<typeof fetch>(async () => Response.json({ keys: claves.map((c) => c.publica) }));
const conToken = (token: string) =>
  new Request('https://estudio.example/admin', {
    headers: { 'cf-access-jwt-assertion': token },
  });
const CORREO = 'Persona@Estudio.example';
const b64 = (valor: object) => Buffer.from(JSON.stringify(valor)).toString('base64url');

describe('token de acceso', () => {
  it('acepta un token válido y normaliza el correo', async () => {
    const identificar = crearVerificador(certs(clave));
    const token = await clave.firmar(cuerpoToken(CORREO));
    expect(await identificar(conToken(token), env)).toBe('persona@estudio.example');
  });

  const ahora = () => Math.floor(Date.now() / 1000);
  it.each([
    ['vencido', () => ({ exp: ahora() - 120 })],
    ['aún no vigente', () => ({ nbf: ahora() + 600 })],
    ['de otra aplicación', () => ({ aud: ['otra'] })],
    ['de otro equipo', () => ({ iss: 'https://otro.cloudflareaccess.com' })],
    ['sin correo', () => ({ email: undefined })],
    ['con correo vacío', () => ({ email: ' ' })],
    ['sin vencimiento', () => ({ exp: undefined })],
  ])('rechaza un token %s', async (_nombre, cambios) => {
    const identificar = crearVerificador(certs(clave));
    const token = await clave.firmar(cuerpoToken(CORREO, cambios()));
    expect(await identificar(conToken(token), env)).toBeNull();
  });

  it('rechaza firma falsa, alg none, HS256, basura y tokens gigantes', async () => {
    const identificar = crearVerificador(certs(clave));
    const cuerpo = b64(cuerpoToken(CORREO));
    for (const token of [
      await otra.firmar(cuerpoToken(CORREO)),
      `${b64({ alg: 'none', kid: 'clave-1' })}.${cuerpo}.`,
      `${b64({ alg: 'HS256', kid: 'clave-1' })}.${cuerpo}.${b64({ a: 1 })}`,
      await clave.firmar(cuerpoToken(CORREO), { alg: 'RS512', kid: 'clave-1' }),
      'a.b.c',
      'sinpuntos',
      `${await clave.firmar(cuerpoToken(CORREO))}.extra`,
      await clave.firmar(cuerpoToken(CORREO, { relleno: 'x'.repeat(9000) })),
      '',
    ]) {
      expect(await identificar(conToken(token), env), token.slice(0, 40)).toBeNull();
    }
  });

  it('sin configuración o con un equipo que no es de Access no pide nada ni acepta', async () => {
    const red = certs(clave);
    const identificar = crearVerificador(red);
    const token = await clave.firmar(cuerpoToken(CORREO));
    for (const config of [
      {},
      { ACCESS_EQUIPO: EQUIPO },
      { ACCESS_AUD: AUD },
      { ACCESS_EQUIPO: 'https://malo.example', ACCESS_AUD: AUD },
    ]) {
      expect(await identificar(conToken(token), config)).toBeNull();
    }
    expect(red).not.toHaveBeenCalled();
  });

  it('un identificador de clave inventado no provoca pedidos sin fin', async () => {
    let reloj = Date.now();
    const red = certs(clave);
    const identificar = crearVerificador(red, () => reloj);
    await identificar(conToken(await clave.firmar(cuerpoToken(CORREO))), env);
    for (let i = 0; i < 20; i += 1) {
      const token = await clave.firmar(cuerpoToken(CORREO), { alg: 'RS256', kid: `falso-${i}` });
      expect(await identificar(conToken(token), env)).toBeNull();
    }
    expect(red).toHaveBeenCalledTimes(1);
    reloj += 61_000;
    const token = await clave.firmar(cuerpoToken(CORREO), { alg: 'RS256', kid: 'falso' });
    await identificar(conToken(token), env);
    await identificar(conToken(token), env);
    expect(red).toHaveBeenCalledTimes(2);
  });

  it('toma la clave nueva tras una rotación y sobrevive a una caída del servicio', async () => {
    let reloj = Date.now();
    const red = certs(clave);
    const identificar = crearVerificador(red, () => reloj);
    const vieja = await clave.firmar(cuerpoToken(CORREO, { exp: ahora() + 9000 }));
    expect(await identificar(conToken(vieja), env)).not.toBeNull();
    red.mockImplementation(async () => Response.json({ keys: [clave.publica, nueva.publica] }));
    reloj += 61_000;
    const token = await nueva.firmar(cuerpoToken(CORREO));
    expect(await identificar(conToken(token), env)).not.toBeNull();
    red.mockRejectedValue(new Error('caído'));
    reloj += 3_700_000;
    expect(await identificar(conToken(vieja), env)).not.toBeNull();
  });

  it('si nunca pudo leer las claves, no acepta y espera antes de insistir', async () => {
    const red = vi.fn<typeof fetch>(async () => new Response('no', { status: 500 }));
    const identificar = crearVerificador(red);
    const token = await clave.firmar(cuerpoToken(CORREO));
    expect(await identificar(conToken(token), env)).toBeNull();
    expect(await identificar(conToken(token), env)).toBeNull();
    expect(red).toHaveBeenCalledTimes(1);
  });
});
