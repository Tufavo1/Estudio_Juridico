// Identidad del panel: el token que Cloudflare Access agrega a cada solicitud. Solo vale firmado
// con RS256 por el equipo configurado, para esta aplicación, vigente y con correo.

export type EntornoAcceso = { ACCESS_EQUIPO?: string; ACCESS_AUD?: string };

const EQUIPO = /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/;
const LARGO_TOKEN = 8192;
const VIGENCIA_CLAVES = 3_600_000;
// Mínimo entre dos lecturas de claves: un identificador inventado no genera pedidos sin fin.
const ESPERA = 60_000;
const HOLGURA = 60;

const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

const bytes = (parte: string) =>
  Uint8Array.from(atob(parte.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const objeto = (parte: string): Record<string, unknown> =>
  JSON.parse(new TextDecoder().decode(bytes(parte))) as Record<string, unknown>;

export const normalizarCorreo = (correo: unknown) =>
  typeof correo === 'string' ? correo.trim().toLowerCase() : '';

export function crearVerificador(
  pedir: typeof fetch = (destino, opciones) => fetch(destino, opciones),
  ahora: () => number = Date.now,
) {
  let claves = new Map<string, CryptoKey>();
  let leidas = 0;
  let intento = -Infinity;

  async function leerClaves(equipo: string) {
    const respuesta = await pedir(`${equipo}/cdn-cgi/access/certs`);
    if (!respuesta.ok) throw new Error('Sin claves');
    const { keys } = (await respuesta.json()) as { keys: (JsonWebKey & { kid: string })[] };
    const nuevas = new Map<string, CryptoKey>();
    for (const clave of keys) {
      nuevas.set(clave.kid, await crypto.subtle.importKey('jwk', clave, RSA, false, ['verify']));
    }
    claves = nuevas;
    leidas = ahora();
  }

  async function buscarClave(equipo: string, kid: string) {
    const vigente = claves.has(kid) && ahora() - leidas < VIGENCIA_CLAVES;
    if (!vigente && ahora() - intento >= ESPERA) {
      // Sin claves todavía, varias solicitudes pueden leerlas a la vez y ninguna queda afuera.
      if (claves.size > 0) intento = ahora();
      // Si el servicio falla se sigue con las claves que ya había.
      await leerClaves(equipo).catch(() => {});
      intento = ahora();
    }
    return claves.get(kid);
  }

  /** Devuelve el correo, o nulo si el token no sirve. */
  return async function identificar(
    solicitud: Request,
    { ACCESS_EQUIPO: equipo, ACCESS_AUD: aud }: EntornoAcceso,
  ): Promise<string | null> {
    if (!equipo || !aud || !EQUIPO.test(equipo)) return null;
    const token = solicitud.headers.get('cf-access-jwt-assertion') ?? '';
    const partes = token.split('.');
    if (token.length > LARGO_TOKEN || partes.length !== 3) return null;
    try {
      const [cabecera, cuerpo, firma] = partes as [string, string, string];
      const { alg, kid } = objeto(cabecera);
      if (alg !== 'RS256' || typeof kid !== 'string') return null;
      const clave = await buscarClave(equipo, kid);
      const datos = new TextEncoder().encode(`${cabecera}.${cuerpo}`);
      if (!clave || !(await crypto.subtle.verify(RSA.name, clave, bytes(firma), datos)))
        return null;
      const { iss, aud: para, exp, nbf, email } = objeto(cuerpo);
      const segundos = ahora() / 1000;
      if (iss !== equipo || ![para].flat().includes(aud)) return null;
      if (typeof exp !== 'number' || exp <= segundos - HOLGURA) return null;
      if (nbf !== undefined && !(typeof nbf === 'number' && nbf <= segundos + HOLGURA)) return null;
      return normalizarCorreo(email) || null;
    } catch {
      return null;
    }
  };
}
