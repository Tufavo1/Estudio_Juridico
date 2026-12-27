// Publicar: qué cambió, volver a lo publicado, revisar todo por partes, aprobar la versión, pedir
// la compilación, saber cuándo quedó en línea y qué pasó con cada solicitud. La dirección que
// dispara la compilación nunca sale de aquí.

import { anotar, filas, iso, sql, una, type Base, type Fila } from './base';
import { APROBADA_FIRME, cambioHasta } from '../d1/aprobada';
import type { Coleccion, Entrada } from '../d1/colecciones';
import { enlacesRotos } from '../d1/revisar';
import { aplicar, buscarEntrada } from './contenido';
import { Rechazo, responder, type Cuerpo } from './http';
import { puede, RESERVADAS } from './permisos';
import { NO_SE_PUEDE_PUBLICAR, problemasDe, problemasDeImagenes } from './validar';
import type { Usuario } from './usuarios';

export type EntornoPublicacion = {
  ASSETS: { fetch: (url: URL) => Promise<Response> };
  DEPLOY_HOOK?: string;
};

// Entradas que se revisan en cada solicitud, para no pasar el límite de CPU.
const POR_VEZ = 5;
const DEMORA = '-10 minutes';
// Solicitudes que muestra el historial.
const RECIENTES = 20;
const IDENTIFICADOR = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

// La copia de cada entrada a un nivel dado y lo que la distingue de su estado actual.
const copiaHasta = (nivel: string) =>
  `LEFT JOIN copias p ON p.contenido_id = c.id AND p.cambio = ${cambioHasta(nivel)}`;
const cambiadaDesde = (nivel: string) => `c.cambio > ${nivel} AND (
  (c.estado = 'publicado' AND (p.estado IS NOT 'publicado' OR p.datos <> c.datos
    OR p.cuerpo <> c.cuerpo OR p.orden <> c.orden))
  OR (c.estado <> 'publicado' AND p.estado = 'publicado'))`;
// La copia que está en el sitio.
const COPIA = copiaHasta('s.publicada');

// Algo reservado cambió y todavía no lo aprobó quien administra.
const HAY_RESERVADOS = `SELECT 1 FROM contenido c ${copiaHasta(APROBADA_FIRME)}
  WHERE c.coleccion IN (${RESERVADAS.map((coleccion) => `'${coleccion}'`).join()})
  AND ${cambiadaDesde(APROBADA_FIRME)}`;
const hayReservados = async (bd: Base) => Boolean(await una(bd, HAY_RESERVADOS));
const RESERVADO =
  'Hay cambios en los datos del estudio que debe publicar quien administra. Pídeselo.';
const CAMBIO_EN_MEDIO = 'El contenido cambió mientras se revisaba. Vuelve a publicar.';

/** El número que muestra el sitio, o nulo si no se puede saber. Cero es una compilación sin base. */
async function versionEnLinea(env: EntornoPublicacion, origen: URL) {
  try {
    const respuesta = await env.ASSETS.fetch(new URL('/version.json', origen));
    const { version } = (await respuesta.json()) as { version?: unknown };
    return respuesta.ok && Number.isInteger(version) ? (version as number) : null;
  } catch {
    return null;
  }
}

/** La compilación deja su número en version.json. Si es mayor, ya está en línea. */
async function sincronizar(bd: Base, env: EntornoPublicacion, origen: URL) {
  const enLinea = await versionEnLinea(env, origen);
  // Una versión pedida de nuevo, tras volver atrás, se confirma al alcanzar la ya publicada.
  const sitio = (await una(
    bd,
    `SELECT version, publicada, EXISTS (SELECT 1 FROM publicaciones p
       WHERE p.estado = 'pedida' AND p.version <= sitio.publicada) AS repetida
     FROM sitio WHERE id = 1`,
  ))!;
  const version = Number(sitio['version']);
  let publicada = Number(sitio['publicada']);
  const avanza = enLinea !== null && enLinea > publicada;
  const repone = enLinea === publicada && Boolean(sitio['repetida']);
  if (enLinea !== null && enLinea <= version && (avanza || repone)) {
    await bd.batch([
      sql(bd, 'UPDATE sitio SET publicada = ?1 WHERE id = 1', enLinea),
      sql(
        bd,
        `UPDATE publicaciones SET estado = 'publicada', terminada = datetime('now')
         WHERE estado = 'pedida' AND version <= ?1`,
        enLinea,
      ),
      // Ya no sirven las copias anteriores a la que quedó publicada.
      sql(
        bd,
        `DELETE FROM copias WHERE cambio < (SELECT MAX(c.cambio) FROM copias c
           WHERE c.contenido_id = copias.contenido_id AND c.cambio <= ?1)`,
        enLinea,
      ),
    ]);
    publicada = enLinea;
  }
  // Pasa al volver a una versión anterior del sitio en Cloudflare.
  const revertida = enLinea !== null && enLinea < publicada;
  // Un número mayor que el de la base aparece si se restauró una copia antigua de ella.
  const sinVerificar = enLinea === null || enLinea > version;
  return { version, publicada, revertida, sinVerificar, sinLeer: enLinea === null };
}

export async function cambiosPendientes(bd: Base, env: EntornoPublicacion, origen: URL) {
  await sincronizar(bd, env, origen);
  return filas(
    bd,
    `SELECT c.coleccion, c.slug, c.revision,
       COALESCE(json_extract(c.datos, '$.titulo'), json_extract(c.datos, '$.nombre'),
         json_extract(c.datos, '$.autor'), c.slug) AS titulo,
       CASE WHEN c.estado <> 'publicado' THEN 'retirada'
            WHEN p.estado IS NOT 'publicado' THEN 'nueva' ELSE 'editada' END AS accion
     FROM contenido c JOIN sitio s ON s.id = 1 ${COPIA}
     WHERE ${cambiadaDesde('s.publicada')}
     ORDER BY c.coleccion, c.slug`,
  );
}

export const listarCambios = async (bd: Base, env: EntornoPublicacion, origen: URL) =>
  responder(200, { cambios: await cambiosPendientes(bd, env, origen) });

export async function descartar(
  bd: Base,
  usuario: Usuario,
  coleccion: Coleccion,
  slug: string,
  cuerpo: Cuerpo,
) {
  const actual = await buscarEntrada(bd, coleccion, slug);
  const fila = await una(
    bd,
    `SELECT s.publicada, p.estado, p.orden, p.datos, p.cuerpo
     FROM contenido c JOIN sitio s ON s.id = 1 ${COPIA}
     WHERE c.coleccion = ?1 AND c.slug = ?2`,
    coleccion,
    slug,
  );
  if (!Number(fila!['publicada'])) {
    throw new Rechazo(409, 'Todavía no hay una publicación a la que volver.');
  }
  // Sin copia, la entrada no existía al publicar: queda como borrador.
  const antes = fila!['estado']
    ? {
        estado: fila!['estado'] as 'publicado',
        orden: Number(fila!['orden']),
        datos: String(fila!['datos']),
        cuerpo: String(fila!['cuerpo']),
      }
    : { estado: 'borrador' as const };
  return aplicar(bd, actual, Number(cuerpo['revision']), antes, usuario, 'descartar cambios');
}

/** Revisa unas pocas entradas publicadas que aún no pasaron la revisión y devuelve las que faltan. */
async function revisarAlgunas(bd: Base) {
  const pendientes = `FROM contenido c WHERE c.estado = 'publicado' AND NOT EXISTS
    (SELECT 1 FROM revisiones r WHERE r.contenido_id = c.id AND r.revision = c.revision)`;
  const lote = await filas(
    bd,
    `SELECT c.id, c.coleccion, c.slug, c.orden, c.revision, c.datos, c.cuerpo,
       (SELECT COUNT(*) ${pendientes}) AS total ${pendientes} ORDER BY c.id LIMIT ?1`,
    POR_VEZ,
  );
  const entradas = lote.map((fila: Fila) => ({
    ...fila,
    datos: JSON.parse(String(fila['datos'])),
  })) as unknown as (Entrada & { id: number; revision: number })[];
  const problemas = [
    ...entradas.flatMap(problemasDe),
    ...(await problemasDeImagenes(bd, entradas)),
  ];
  const malas = new Set(problemas.map((problema) => problema.donde));
  const buenas = entradas.filter((e) => !malas.has(`${e.coleccion}/${e.slug}`));
  if (buenas.length > 0) {
    await bd.batch(
      buenas.map((e) =>
        sql(
          bd,
          'INSERT OR REPLACE INTO revisiones (contenido_id, revision) VALUES (?1, ?2)',
          e.id,
          e.revision,
        ),
      ),
    );
  }
  return { problemas, faltan: Math.max(0, Number(lote[0]?.['total'] ?? 0) - lote.length) };
}

/** Lo que depende de varias entradas a la vez: lo mínimo para compilar y los enlaces internos. */
async function comprobarConjunto(bd: Base) {
  const hay = await filas(
    bd,
    "SELECT coleccion, slug FROM contenido WHERE estado = 'publicado' ORDER BY coleccion, slug",
  );
  const publicadas = new Set(hay.map((fila) => fila['coleccion']));
  const falta = (coleccion: string, campo: string, mensaje: string) =>
    publicadas.has(coleccion) ? [] : [{ donde: coleccion, campo, mensaje }];
  // Solo se leen las entradas que podrían tener un enlace.
  const conEnlaces = await filas(
    bd,
    `SELECT coleccion, slug, cuerpo, json_extract(datos, '$.entrevista.enlace') AS enlace
     FROM contenido WHERE estado = 'publicado' AND (coleccion = 'portada'
       OR instr(cuerpo, '/areas/') > 0 OR instr(cuerpo, '/equipo/') > 0
       OR instr(cuerpo, '/articulos/') > 0)`,
  );
  const rotos = enlacesRotos(
    conEnlaces.map((fila) => ({
      coleccion: fila['coleccion'] as Coleccion,
      slug: String(fila['slug']),
      datos: { entrevista: { enlace: fila['enlace'] } },
      cuerpo: String(fila['cuerpo']),
    })),
    new Set(hay.map((fila) => `/${fila['coleccion']}/${fila['slug']}`)),
  );
  // Una imagen pudo apartarse a la vez que se guardaba una entrada ya revisada.
  const apartadas = await filas(
    bd,
    `SELECT DISTINCT c.coleccion || '/' || c.slug AS donde FROM contenido c, json_tree(c.datos) j
     WHERE c.estado = 'publicado' AND j.type = 'text'
     AND j.value IN (SELECT ruta FROM imagenes_papelera)`,
  );
  const problemas = [
    ...apartadas.map((fila) => ({
      donde: String(fila['donde']),
      campo: 'imagen',
      mensaje: 'La imagen está en la papelera. Restáurala o elige otra.',
    })),
    ...falta('areas', 'estado', 'Publica al menos un área de práctica.'),
    ...falta('portada', 'estado', 'Falta la portada.'),
    ...falta('ajustes', 'estado', 'Faltan los datos del estudio.'),
    ...rotos.map(({ donde, campo, destino }) => ({
      donde,
      campo,
      mensaje: `Enlaza a ${destino}, que no está publicada. Cambia o quita el enlace.`,
    })),
  ];
  if (problemas.length > 0) throw new Rechazo(422, NO_SE_PUEDE_PUBLICAR, problemas);
}

const GUARDADOS = 'Tus cambios están guardados.';
const MENSAJES = {
  publicado: 'El sitio está al día.',
  pendiente: 'Hay cambios sin publicar.',
  publicando: 'Publicando. Suele tardar unos minutos.',
  demorada:
    'La publicación está tardando más de lo normal. Pide a quien administra el sitio que revise la compilación en Cloudflare.',
  sin_activar: `${GUARDADOS} La publicación todavía no está activada.`,
  revertida: 'El sitio muestra una versión anterior a la última publicada.',
  sin_verificar: 'No pudimos comprobar qué versión muestra el sitio.',
};
const situacion = (codigo: number, estado: keyof typeof MENSAJES, extra: object = {}) =>
  responder(codigo, { estado, mensaje: MENSAJES[estado], ...extra });

/** La última solicitud pendiente que ya incluye la versión actual. */
const solicitud = (bd: Base, version: number) =>
  una(
    bd,
    `SELECT pedida < datetime('now', ?2) AS vieja FROM publicaciones
     WHERE estado = 'pedida' AND version >= ?1 ORDER BY id DESC LIMIT 1`,
    version,
    DEMORA,
  );

export async function estadoPublicacion(bd: Base, env: EntornoPublicacion, origen: URL) {
  const { version, publicada, revertida, sinVerificar } = await sincronizar(bd, env, origen);
  const reservados = version > publicada && (await hayReservados(bd));
  const numeros = { version, publicada, reservados, revertida };
  const alDia = version <= publicada && !revertida;
  if (alDia) return situacion(200, sinVerificar ? 'sin_verificar' : 'publicado', numeros);
  if (!env.DEPLOY_HOOK) return situacion(200, revertida ? 'revertida' : 'sin_activar', numeros);
  const pedida = await solicitud(bd, version);
  if (!pedida) return situacion(200, revertida ? 'revertida' : 'pendiente', numeros);
  return situacion(200, pedida['vieja'] ? 'demorada' : 'publicando', numeros);
}

/**
 * Registra la aprobación de la versión revisada en una sola sentencia. No entra si el contenido
 * cambió, si ya se pidió hace poco o si hay algo reservado y quien pide no administra.
 */
const aprobar = (bd: Base, version: number, usuario: Usuario, administra: boolean) =>
  una(
    bd,
    `INSERT INTO publicaciones (version, pedida_por)
     SELECT ?1, ?2 FROM sitio WHERE id = 1 AND version = ?1
       AND NOT EXISTS (SELECT 1 FROM publicaciones
         WHERE estado = 'pedida' AND version >= ?1 AND pedida >= datetime('now', ?3))
       AND (?4 = 1 OR NOT EXISTS (${HAY_RESERVADOS}))
     RETURNING id`,
    version,
    usuario.correo,
    DEMORA,
    administra ? 1 : 0,
  );

export async function publicar(
  bd: Base,
  env: EntornoPublicacion,
  pedir: typeof fetch,
  origen: URL,
  usuario: Usuario,
) {
  const { version, publicada, revertida, sinVerificar, sinLeer } = await sincronizar(
    bd,
    env,
    origen,
  );
  if (version <= publicada && !revertida) {
    return situacion(200, sinVerificar ? 'sin_verificar' : 'publicado');
  }
  const administra = puede(usuario.rol, 'administrar');
  // Volver atrás pudo ser a propósito: deshacerlo queda para quien administra.
  if (revertida && !administra) {
    throw new Rechazo(403, `${MENSAJES.revertida} Solo quien administra puede volver a publicar.`);
  }
  // Sin saber qué muestra el sitio, podría deshacer esa vuelta atrás sin darse cuenta.
  if (sinLeer && !administra) {
    throw new Rechazo(503, `${MENSAJES.sin_verificar} Intenta de nuevo en unos minutos.`);
  }
  if (!administra && (await hayReservados(bd))) throw new Rechazo(403, RESERVADO);
  const { problemas, faltan } = await revisarAlgunas(bd);
  if (problemas.length > 0) throw new Rechazo(422, NO_SE_PUEDE_PUBLICAR, problemas);
  if (faltan > 0) {
    return responder(202, { estado: 'revisando', faltan, mensaje: 'Revisando el contenido.' });
  }
  await comprobarConjunto(bd);
  if (!env.DEPLOY_HOOK) return situacion(200, 'sin_activar');
  // La aprobación va antes de llamar: la compilación lee lo aprobado y solo una solicitud llama.
  const aprobada = await aprobar(bd, version, usuario, administra);
  if (!aprobada) {
    const pedida = await solicitud(bd, version);
    if (pedida && !pedida['vieja']) return situacion(200, 'publicando');
    if (!administra && (await hayReservados(bd))) throw new Rechazo(403, RESERVADO);
    throw new Rechazo(409, CAMBIO_EN_MEDIO);
  }
  const { aceptada, detalle } = await pedirCompilacion(pedir, env.DEPLOY_HOOK);
  await filas(
    bd,
    `UPDATE publicaciones SET detalle = ?2,
       estado = CASE WHEN ?3 = 1 THEN estado ELSE 'fallida' END,
       terminada = CASE WHEN ?3 = 1 THEN terminada ELSE datetime('now') END
     WHERE id = ?1`,
    aprobada['id'],
    JSON.stringify(detalle),
    aceptada ? 1 : 0,
  );
  if (!aceptada) {
    throw new Rechazo(
      502,
      `No se pudo pedir la publicación. ${GUARDADOS} Intenta de nuevo en unos minutos.`,
    );
  }
  await anotar(bd, usuario.correo, 'publicar', `versión ${version}`);
  return situacion(200, 'publicando');
}

type Detalle = { build?: string; reutilizada?: boolean; motivo?: 'sin_respuesta' | 'rechazada' };
type Respuesta = {
  success?: unknown;
  result?: { build_uuid?: unknown; already_exists?: unknown };
} | null;

/**
 * Llama al deploy hook. De la respuesta solo se conserva el identificador ya validado. Ni ella ni el
 * error se guardan o se devuelven, porque podrían llevar la dirección secreta.
 */
async function pedirCompilacion(
  pedir: typeof fetch,
  direccion: string,
): Promise<{ aceptada: boolean; detalle: Detalle }> {
  const respuesta = await pedir(direccion, {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!respuesta) return { aceptada: false, detalle: { motivo: 'sin_respuesta' } };
  const cuerpo = (await respuesta.json().catch(() => null)) as Respuesta;
  if (!respuesta.ok || cuerpo?.success === false) {
    return { aceptada: false, detalle: { motivo: 'rechazada' } };
  }
  const build = cuerpo?.result?.build_uuid;
  if (typeof build !== 'string' || !IDENTIFICADOR.test(build)) {
    return { aceptada: true, detalle: {} };
  }
  const reutilizada = cuerpo?.result?.already_exists === true;
  return { aceptada: true, detalle: { build, ...(reutilizada && { reutilizada }) } };
}

/** Las últimas solicitudes. Quién las pidió solo lo ve quien puede ver la actividad. */
export async function historialPublicaciones(
  bd: Base,
  env: EntornoPublicacion,
  origen: URL,
  usuario: Usuario,
) {
  await sincronizar(bd, env, origen);
  const conQuien = puede(usuario.rol, 'administrar');
  const lista = await filas(
    bd,
    `SELECT version, pedida_por, detalle, ${iso('pedida')} AS pedida,
       ${iso('terminada')} AS terminada,
       CASE WHEN estado = 'pedida' AND pedida < datetime('now', ?1) THEN 'sin_confirmar'
            ELSE estado END AS estado
     FROM publicaciones ORDER BY id DESC LIMIT ?2`,
    DEMORA,
    RECIENTES,
  );
  return responder(200, {
    publicaciones: lista.map((fila) => ({
      version: fila['version'],
      estado: fila['estado'],
      pedida: fila['pedida'],
      terminada: fila['terminada'],
      ...(JSON.parse(String(fila['detalle'] || '{}')) as Detalle),
      ...(conQuien && { pedidaPor: fila['pedida_por'] }),
    })),
  });
}
