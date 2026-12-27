// Entrada del panel y su API. Primero la identidad, después el usuario, la ruta, el permiso y, en
// los cambios, el origen. Lo que no está en la tabla de rutas no existe.

import type { EntornoAcceso } from './acceso';
import type { Base } from './base';
import { leerJson, Rechazo, responder, type Cuerpo } from './http';
import { puede, PERMISOS, RESERVADAS, type Permiso } from './permisos';
import type { EntornoPolitica } from './politica';
import * as usuarios from './usuarios';

export type EntornoPanel = EntornoAcceso &
  EntornoPolitica & {
    BD?: Base;
    ADMIN_INICIAL?: string;
    // Archivos del sitio compilado.
    ASSETS: { fetch: (url: URL) => Promise<Response> };
  };

export type Dependencias = {
  identificar: (solicitud: Request, env: EntornoPanel) => Promise<string | null>;
  pedir: typeof fetch;
  // Lo que se entrega a quien no está identificado: como si el panel no existiera.
  cerrado: () => Promise<Response>;
};

type Contexto = {
  solicitud: Request;
  url: URL;
  env: EntornoPanel;
  bd: Base;
  usuario: usuarios.Usuario;
  pedir: typeof fetch;
  p: string[];
  cuerpo: Cuerpo;
  tipo: string;
};

type Ruta = {
  metodo: string;
  patron: RegExp;
  permiso: Permiso;
  accion: (c: Contexto) => Response | Promise<Response>;
  // Tamaño máximo del JSON, si no es el común.
  limite?: number;
};

// Tamaño máximo de una solicitud JSON.
const LIMITE_JSON = 220 * 1024;

const ruta = (metodo: string, patron: string, permiso: Permiso, accion: Ruta['accion']): Ruta => ({
  metodo,
  patron: new RegExp(`^${patron}$`),
  permiso,
  accion,
});

export const RUTAS: Ruta[] = [
  ruta('GET', '/api/admin/sesion', 'ver', ({ usuario }) =>
    responder(200, {
      usuario,
      permisos: Object.keys(PERMISOS).filter((p) => puede(usuario.rol, p as Permiso)),
    }),
  ),
  ruta('GET', '/api/admin/usuarios', 'administrar', (c) => usuarios.listarUsuarios(c.bd)),
  ruta('POST', '/api/admin/usuarios', 'administrar', (c) =>
    usuarios.crearUsuario(c.bd, c.env, c.pedir, c.usuario, c.cuerpo),
  ),
  ruta('PATCH', '/api/admin/usuarios', 'administrar', (c) =>
    usuarios.cambiarUsuario(c.bd, c.env, c.pedir, c.usuario, c.cuerpo),
  ),
  ruta('DELETE', '/api/admin/usuarios', 'administrar', (c) =>
    usuarios.quitarUsuario(c.bd, c.env, c.pedir, c.usuario, c.cuerpo),
  ),
  ruta('GET', '/api/admin/actividad', 'administrar', (c) =>
    usuarios.listarActividad(c.bd, c.url.searchParams.get('antes')),
  ),
];

const SIN_ACCESO =
  'Tu cuenta no tiene acceso al panel. Pide a la persona administradora que la active.';

const SOBRE_RESERVADA = new RegExp(
  `^/api/admin/(?:contenido|cambios|orden)/(?:${RESERVADAS.join('|')})(?:/|$)`,
);

/** Lo reservado, como los datos del estudio, solo lo cambia quien administra. */
function permisoDe({ metodo, permiso }: Ruta, direccion: string): Permiso {
  return metodo !== 'GET' && SOBRE_RESERVADA.test(direccion) ? 'administrar' : permiso;
}

/** Los cambios solo valen si los pide la propia pantalla del panel. */
function comprobarOrigen(solicitud: Request, url: URL) {
  const cabecera = (nombre: string) => solicitud.headers.get(nombre);
  if (
    cabecera('origin') !== url.origin ||
    cabecera('sec-fetch-site') !== 'same-origin' ||
    cabecera('x-panel') !== '1'
  ) {
    throw new Rechazo(403, 'La solicitud no viene del panel. Recarga la página.');
  }
  const tipo = cabecera('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
  if (tipo !== 'application/json') throw new Rechazo(415, 'El formato no es válido.');
  return tipo;
}

async function resolver(
  c: Omit<Contexto, 'usuario' | 'p' | 'cuerpo' | 'tipo'>,
  correo: string,
): Promise<Response> {
  const { solicitud, url, env, bd } = c;
  const direccion = url.pathname;
  const usuario = await usuarios.ingresar(bd, correo, env.ADMIN_INICIAL);
  if (!usuario) {
    // La marca distingue esta negativa de la de un rol sin permiso.
    return responder(403, { mensaje: SIN_ACCESO, sinAcceso: true });
  }
  const candidatas = RUTAS.filter((r) => r.patron.test(direccion));
  if (candidatas.length === 0) return responder(404, { mensaje: 'No existe.' });
  const elegida = candidatas.find((r) => r.metodo === solicitud.method);
  if (!elegida) {
    const permitidos = candidatas.map((r) => r.metodo).join(', ');
    return responder(405, { mensaje: 'Método no permitido.' }, { Allow: permitidos });
  }
  if (!puede(usuario.rol, permisoDe(elegida, direccion))) {
    return responder(403, { mensaje: 'Tu rol no permite esta acción.' });
  }
  const tipo = elegida.metodo === 'GET' ? '' : comprobarOrigen(solicitud, url);
  const cuerpo =
    tipo === 'application/json' ? await leerJson(solicitud, elegida.limite ?? LIMITE_JSON) : {};
  const p = elegida.patron.exec(direccion)!.slice(1);
  const respuesta = await elegida.accion({ ...c, usuario, p, cuerpo, tipo });
  return respuesta;
}

export async function atenderPanel(
  solicitud: Request,
  env: EntornoPanel,
  { identificar, pedir, cerrado }: Dependencias,
): Promise<Response> {
  const bd = env.BD;
  const correo = bd ? await identificar(solicitud, env) : null;
  if (!bd || !correo) return cerrado();
  try {
    return await resolver({ solicitud, url: new URL(solicitud.url), env, bd, pedir }, correo);
  } catch (error) {
    if (error instanceof Rechazo) {
      const { estado, message: mensaje, problemas } = error;
      return responder(estado, { mensaje, ...(problemas && { problemas }) });
    }
    // Solo el tipo de fallo: el mensaje podría llevar datos.
    console.error('panel: fallo interno', (error as Error).name);
    return responder(500, { mensaje: 'Algo falló. Intenta de nuevo.' });
  }
}
