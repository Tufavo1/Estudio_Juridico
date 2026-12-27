// Respuestas y lectura de solicitudes del panel: sin caché, sin indexar y con límites de tamaño.

import { encabezadosSeguridad } from '../seguridad';

export const cabeceras = (csp = "default-src 'none'; frame-ancestors 'none'") => ({
  ...encabezadosSeguridad(),
  'Content-Security-Policy': csp,
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex',
});

export const responder = (estado: number, cuerpo: object, extra: Record<string, string> = {}) =>
  Response.json(
    { ok: estado < 400, ...cuerpo },
    { status: estado, headers: { ...cabeceras(), ...extra } },
  );

export type Problema = { donde: string; campo: string; mensaje: string };

/** Un rechazo previsto, con un mensaje que se puede mostrar. */
export class Rechazo extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
    readonly problemas?: Problema[],
  ) {
    super(mensaje);
  }
}

export const DEMASIADO_GRANDE = 'Lo que enviaste es demasiado grande.';

/** Cuenta los bytes que llegan, no los declarados. */
export async function leerBytes(solicitud: Request, maximo: number): Promise<Uint8Array> {
  if (Number(solicitud.headers.get('content-length')) > maximo) {
    throw new Rechazo(413, DEMASIADO_GRANDE);
  }
  const partes: Uint8Array[] = [];
  let total = 0;
  const lector = solicitud.body?.getReader();
  while (lector) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > maximo) {
      await lector.cancel();
      throw new Rechazo(413, DEMASIADO_GRANDE);
    }
    partes.push(value);
  }
  if (partes.length === 1) return partes[0]!;
  const junto = new Uint8Array(total);
  let desde = 0;
  for (const parte of partes) {
    junto.set(parte, desde);
    desde += parte.byteLength;
  }
  return junto;
}

export type Cuerpo = Record<string, unknown>;

export const esObjeto = (valor: unknown): valor is Cuerpo =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

export async function leerJson(solicitud: Request, maximo: number): Promise<Cuerpo> {
  const bytes = await leerBytes(solicitud, maximo);
  let valor: unknown;
  try {
    valor = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Rechazo(400, 'No pudimos leer lo que enviaste.');
  }
  if (!esObjeto(valor)) throw new Rechazo(400, 'No pudimos leer lo que enviaste.');
  return valor;
}
