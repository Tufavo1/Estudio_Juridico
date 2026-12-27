// Monta el panel sobre una base local, con usuarios y contenido ficticios y tokens firmados como
// los de Cloudflare Access.

import { vi } from 'vitest';
import { crearVerificador } from '../../src/lib/panel/acceso';
import { atenderPanel, type EntornoPanel } from '../../src/lib/panel/atender';
import { crearD1 } from './d1.mjs';

export const ORIGEN = 'https://estudio.example';
export const EQUIPO = 'https://estudio.cloudflareaccess.com';
export const AUD = 'aplicacion-de-prueba';
export const HOOK = 'https://api.cloudflare.example/deploy_hooks/clave-muy-secreta';

export const CUENTAS = {
  administrador: 'administradora@estudio.example',
  editor: 'editora@estudio.example',
  lector: 'lectora@estudio.example',
  suspendido: 'suspendida@estudio.example',
  pendiente: 'pendiente@estudio.example',
  extrano: 'desconocida@estudio.example',
} as const;
export type Quien = keyof typeof CUENTAS | 'anonimo';

export const AREA = {
  titulo: 'Área ficticia',
  icono: 'users',
  resumen: 'Resumen ficticio de prueba.',
};

const base64url = (dato: ArrayBuffer | string) => Buffer.from(dato as string).toString('base64url');

export async function crearClave(kid: string) {
  const par = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const publica = { ...(await crypto.subtle.exportKey('jwk', par.publicKey)), kid };
  const firmar = async (cuerpo: object, cabecera: object = { alg: 'RS256', kid }) => {
    const datos = `${base64url(JSON.stringify(cabecera))}.${base64url(JSON.stringify(cuerpo))}`;
    const firma = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      par.privateKey,
      new TextEncoder().encode(datos),
    );
    return `${datos}.${base64url(firma)}`;
  };
  return { kid, publica, firmar };
}

export const cuerpoToken = (correo: string, cambios: object = {}) => {
  const ahora = Math.floor(Date.now() / 1000);
  return {
    iss: EQUIPO,
    aud: [AUD],
    email: correo,
    iat: ahora,
    nbf: ahora - 5,
    exp: ahora + 600,
    ...cambios,
  };
};

export async function montarPanel(extra: Partial<EntornoPanel> = {}) {
  const d1 = await crearD1();
  const clave = await crearClave('clave-1');
  const sitio = { version: 0 };
  // Todo lo que el panel pide por red pasa por aquí: claves, publicación y política de acceso.
  const red = vi.fn<typeof fetch>(async (destino) => {
    if (String(destino) === `${EQUIPO}/cdn-cgi/access/certs`) {
      return Response.json({ keys: [clave.publica] });
    }
    return new Response('{}', { status: 200 });
  });
  const env: EntornoPanel = {
    BD: d1.db,
    ACCESS_EQUIPO: EQUIPO,
    ACCESS_AUD: AUD,
    ASSETS: { fetch: async () => Response.json({ version: sitio.version }) },
    ...extra,
  };
  const identificar = crearVerificador(red);

  async function sembrarBase() {
    for (const [rol, correo] of Object.entries(CUENTAS)) {
      if (rol === 'extrano') continue;
      const estado = rol === 'suspendido' || rol === 'pendiente' ? rol : 'activo';
      await d1.consultar('INSERT INTO usuarios (correo, rol, estado) VALUES (?1, ?2, ?3)', [
        correo,
        estado === 'activo' ? rol : 'administrador',
        estado,
      ]);
    }
    const entrada = (coleccion: string, slug: string, datos: object, cuerpo = '') =>
      d1.consultar(
        `INSERT INTO contenido (coleccion, slug, estado, datos, cuerpo)
         VALUES (?1, ?2, 'publicado', ?3, ?4)`,
        [coleccion, slug, JSON.stringify(datos), cuerpo],
      );
    await entrada('areas', 'familia', AREA, 'Texto ficticio.');
    await entrada('ajustes', 'ajustes', {
      nombre: 'Estudio ficticio',
      razonSocial: 'Ficticio',
      rut: '11.111.111-1',
      domicilio: 'Calle ficticia 1',
      correo: 'contacto@estudio.example',
      whatsapp: '+56 9 1234 5678',
      mensajeInicial: 'Hola',
      horario: 'Lunes a viernes',
      mapa: 'https://www.google.com/maps/embed?pb=ficticio',
      redes: [],
    });
    await entrada('portada', 'portada', {
      titulo: 'Portada ficticia',
      bajada: 'Bajada ficticia',
      nosotros: 'Texto ficticio',
      valores: ['Claridad'],
      preguntas: [],
    });
  }
  await sembrarBase();

  type Opciones = {
    json?: unknown;
    cuerpo?: BodyInit;
    cabeceras?: Record<string, string | null>;
    token?: string;
  };
  async function pedir(quien: Quien, metodo: string, ruta: string, opciones: Opciones = {}) {
    const cabeceras = new Headers();
    const token =
      opciones.token ??
      (quien === 'anonimo' ? '' : await clave.firmar(cuerpoToken(CUENTAS[quien])));
    if (token) cabeceras.set('cf-access-jwt-assertion', token);
    let cuerpo = opciones.cuerpo;
    if (metodo !== 'GET' && metodo !== 'HEAD') {
      cabeceras.set('origin', ORIGEN);
      cabeceras.set('sec-fetch-site', 'same-origin');
      cabeceras.set('x-panel', '1');
      if (cuerpo === undefined) {
        cabeceras.set('content-type', 'application/json');
        cuerpo = JSON.stringify(opciones.json ?? {});
      }
    }
    for (const [nombre, valor] of Object.entries(opciones.cabeceras ?? {})) {
      if (valor === null) cabeceras.delete(nombre);
      else cabeceras.set(nombre, valor);
    }
    const respuesta = await atenderPanel(
      new Request(ORIGEN + ruta, { method: metodo, headers: cabeceras, body: cuerpo ?? null }),
      env,
      { identificar, pedir: red, cerrado: async () => new Response('cerrado', { status: 404 }) },
    );
    const texto = await respuesta.clone().text();
    const datos = respuesta.headers.get('content-type')?.includes('json')
      ? JSON.parse(texto)
      : null;
    return { estado: respuesta.status, datos, texto, cabeceras: respuesta.headers, respuesta };
  }

  return { ...d1, env, red, sitio, clave, pedir };
}
