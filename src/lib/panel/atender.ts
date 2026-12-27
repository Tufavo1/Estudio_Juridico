// Entrada del panel y su API. Primero la identidad, después el usuario, la ruta, el permiso y, en
// los cambios, el origen. Lo que no está en la tabla de rutas no existe.

import type { Coleccion } from '../d1/colecciones';
import { SIN_MEDIR } from '../metricas/visita';
import type { EntornoAcceso } from './acceso';
import type { Base } from './base';
import * as contenido from './contenido';
import { leerJson, Rechazo, responder, type Cuerpo } from './http';
import * as imagenes from './imagenes';
import { ARCHIVOS, DE_ACCESO, sinAcceso } from './pantalla';
import { puede, PERMISOS, RESERVADAS, type Permiso } from './permisos';
import type { EntornoPolitica } from './politica';
import * as publicacion from './publicacion';
import * as reportes from './reportes';
import * as respaldo from './respaldo';
import * as usuarios from './usuarios';

export type EntornoPanel = EntornoAcceso &
  EntornoPolitica &
  publicacion.EntornoPublicacion & { BD?: Base; ADMIN_INICIAL?: string };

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
  // Qué se espera en el cuerpo. Sin indicar, JSON en todo lo que no sea GET.
  binario?: boolean;
  // Tamaño máximo del JSON, si no es el común.
  limite?: number;
};

// Tamaño máximo de una solicitud JSON. Restaurar una imagen la trae codificada.
const LIMITE_JSON = 220 * 1024;
const LIMITE_IMAGEN = 1_100_000;
// Marca el navegador de quien usa el panel, para no contar sus visitas al sitio.
const COOKIE_SIN_MEDIR = `${SIN_MEDIR}; Path=/api/visita; Max-Age=34560000; HttpOnly; Secure; SameSite=Strict`;

const COLECCION = '(areas|equipo|articulos|testimonios|portada|ajustes)';
const SLUG = '([\\w-]{1,90})';
const ENTRADA = `/api/admin/contenido/${COLECCION}/${SLUG}`;

const ruta = (
  metodo: string,
  patron: string,
  permiso: Permiso,
  accion: Ruta['accion'],
  binario?: boolean,
): Ruta => ({
  metodo,
  patron: new RegExp(`^${patron}$`),
  permiso,
  accion,
  ...(binario && { binario }),
});

const de = (c: Contexto) => [c.p[0] as Coleccion, c.p[1]!] as const;
type ConCuerpo = (
  bd: Base,
  usuario: usuarios.Usuario,
  coleccion: Coleccion,
  slug: string,
  cuerpo: Cuerpo,
) => Promise<Response>;
const sobreEntrada = (accion: ConCuerpo) => (c: Contexto) =>
  accion(c.bd, c.usuario, ...de(c), c.cuerpo);

const PANTALLA = Object.keys(ARCHIVOS).map((direccion) =>
  ruta('GET', direccion.replace(/\./g, '\\.'), 'ver', () => ARCHIVOS[direccion]!()),
);

export const RUTAS: Ruta[] = [
  ...PANTALLA,
  ruta('GET', '/api/admin/sesion', 'ver', ({ usuario }) =>
    responder(200, {
      usuario,
      permisos: Object.keys(PERMISOS).filter((p) => puede(usuario.rol, p as Permiso)),
    }),
  ),
  ruta('GET', '/api/admin/contenido', 'ver', (c) => contenido.listar(c.bd, c.url.searchParams)),
  ruta('POST', `/api/admin/contenido/${COLECCION}`, 'editar', (c) =>
    contenido.crear(c.bd, c.usuario, c.p[0] as Coleccion, c.cuerpo),
  ),
  ruta('GET', ENTRADA, 'ver', (c) => contenido.leer(c.bd, ...de(c))),
  ruta('PUT', ENTRADA, 'editar', sobreEntrada(contenido.editar)),
  ruta('DELETE', ENTRADA, 'administrar', sobreEntrada(contenido.borrar)),
  ruta('POST', `${ENTRADA}/estado`, 'editar', sobreEntrada(contenido.cambiarEstado)),
  ruta('POST', `${ENTRADA}/duplicar`, 'editar', (c) =>
    contenido.duplicar(c.bd, c.usuario, ...de(c)),
  ),
  ruta('POST', `${ENTRADA}/papelera`, 'editar', sobreEntrada(contenido.mandarAPapelera)),
  ruta('POST', `${ENTRADA}/restaurar`, 'editar', sobreEntrada(contenido.sacarDePapelera)),
  ruta('GET', `${ENTRADA}/historial`, 'ver', (c) => contenido.historial(c.bd, ...de(c))),
  ruta('GET', `${ENTRADA}/historial/(\\d{1,9})`, 'ver', (c) =>
    contenido.leerVersion(c.bd, ...de(c), c.p[2]!),
  ),
  ruta('POST', `${ENTRADA}/historial/(\\d{1,9})/restaurar`, 'editar', (c) =>
    contenido.restaurarVersion(c.bd, c.usuario, ...de(c), c.p[2]!, c.cuerpo),
  ),
  ruta('POST', `/api/admin/orden/${COLECCION}`, 'editar', (c) =>
    contenido.ordenar(c.bd, c.usuario, c.p[0] as Coleccion, c.cuerpo),
  ),
  ruta('GET', '/api/admin/cambios', 'ver', (c) => publicacion.listarCambios(c.bd, c.env, c.url)),
  ruta(
    'POST',
    `/api/admin/cambios/${COLECCION}/${SLUG}/descartar`,
    'editar',
    sobreEntrada(publicacion.descartar),
  ),
  ruta('POST', '/api/admin/publicar', 'editar', (c) =>
    publicacion.publicar(c.bd, c.env, c.pedir, c.url, c.usuario),
  ),
  ruta('GET', '/api/admin/publicacion', 'ver', (c) =>
    publicacion.estadoPublicacion(c.bd, c.env, c.url),
  ),
  ruta('GET', '/api/admin/publicaciones', 'ver', (c) =>
    publicacion.historialPublicaciones(c.bd, c.env, c.url, c.usuario),
  ),
  ruta('GET', '/api/admin/imagenes', 'ver', (c) => imagenes.listarImagenes(c.bd)),
  ruta('GET', '/api/admin/imagenes/archivo', 'ver', (c) =>
    imagenes.servir(c.bd, c.url.searchParams),
  ),
  ruta(
    'POST',
    '/api/admin/imagenes',
    'editar',
    (c) => imagenes.subir(c.bd, c.usuario, c.solicitud, c.tipo, c.url.searchParams),
    true,
  ),
  ruta(
    'POST',
    '/api/admin/imagenes/miniatura',
    'editar',
    (c) => imagenes.subirMiniatura(c.bd, c.solicitud, c.tipo, c.url.searchParams),
    true,
  ),
  ruta('PATCH', '/api/admin/imagenes', 'editar', (c) =>
    imagenes.describirImagen(c.bd, c.usuario, c.cuerpo),
  ),
  ruta('POST', '/api/admin/imagenes/papelera', 'editar', (c) =>
    imagenes.mandarAPapelera(c.bd, c.usuario, c.cuerpo),
  ),
  ruta('POST', '/api/admin/imagenes/restaurar', 'editar', (c) =>
    imagenes.sacarDePapelera(c.bd, c.usuario, c.cuerpo),
  ),
  ruta('DELETE', '/api/admin/imagenes', 'administrar', (c) =>
    imagenes.borrarImagen(c.bd, c.usuario, c.cuerpo),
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
  ruta('GET', '/api/admin/resumen', 'ver', (c) => reportes.resumen(c.bd, c.env, c.url, c.usuario)),
  ruta('GET', '/api/admin/reportes', 'ver', (c) =>
    reportes.reportes(c.bd, c.url.searchParams, c.usuario),
  ),
  ruta('GET', '/api/admin/reportes/csv', 'ver', (c) =>
    reportes.descargarCsv(c.bd, c.url.searchParams),
  ),
  ruta('GET', '/api/admin/respaldo', 'administrar', (c) => respaldo.indice(c.bd)),
  ruta('GET', `/api/admin/respaldo/entrada/${COLECCION}/${SLUG}`, 'administrar', (c) =>
    respaldo.copiarEntrada(c.bd, ...de(c)),
  ),
  ruta('GET', '/api/admin/respaldo/imagen', 'administrar', (c) =>
    respaldo.copiarImagen(c.bd, c.url.searchParams),
  ),
  ruta('POST', '/api/admin/respaldo/restaurar/entrada', 'administrar', (c) =>
    respaldo.restaurarEntrada(c.bd, c.usuario, c.cuerpo),
  ),
  {
    ...ruta('POST', '/api/admin/respaldo/restaurar/imagen', 'administrar', (c) =>
      respaldo.restaurarImagen(c.bd, c.usuario, c.cuerpo),
    ),
    limite: LIMITE_IMAGEN,
  },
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
function comprobarOrigen(solicitud: Request, url: URL, ruta: Ruta) {
  const cabecera = (nombre: string) => solicitud.headers.get(nombre);
  if (
    cabecera('origin') !== url.origin ||
    cabecera('sec-fetch-site') !== 'same-origin' ||
    cabecera('x-panel') !== '1'
  ) {
    throw new Rechazo(403, 'La solicitud no viene del panel. Recarga la página.');
  }
  const tipo = cabecera('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
  const vale = ruta.binario ? imagenes.esTipoImagen(tipo) : tipo === 'application/json';
  if (!vale) throw new Rechazo(415, 'El formato no es válido.');
  return tipo;
}

async function resolver(
  c: Omit<Contexto, 'usuario' | 'p' | 'cuerpo' | 'tipo'>,
  correo: string,
): Promise<Response> {
  const { solicitud, url, env, bd } = c;
  const direccion = url.pathname;
  if (solicitud.method === 'GET' && Object.hasOwn(DE_ACCESO, direccion)) {
    return DE_ACCESO[direccion]!();
  }
  const usuario = await usuarios.ingresar(bd, correo, env.ADMIN_INICIAL);
  if (!usuario) {
    // La marca distingue esta negativa de la de un rol sin permiso.
    return /^\/api/i.test(direccion)
      ? responder(403, { mensaje: SIN_ACCESO, sinAcceso: true })
      : sinAcceso(SIN_ACCESO, url.origin);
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
  const tipo = elegida.metodo === 'GET' ? '' : comprobarOrigen(solicitud, url, elegida);
  const cuerpo =
    tipo === 'application/json' ? await leerJson(solicitud, elegida.limite ?? LIMITE_JSON) : {};
  const p = elegida.patron.exec(direccion)!.slice(1);
  const respuesta = await elegida.accion({ ...c, usuario, p, cuerpo, tipo });
  if (direccion === '/admin' || direccion === '/api/admin/sesion') {
    respuesta.headers.append('Set-Cookie', COOKIE_SIN_MEDIR);
  }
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
