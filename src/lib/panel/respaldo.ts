// Respaldo por partes, para no pasar el límite de CPU. El navegador arma un solo archivo. Al
// restaurar valen las mismas reglas que al guardar. No toca usuarios ni métricas, y no publica.

import { Buffer } from 'node:buffer';
import { IMAGEN_INICIAL, RUTA_IMAGEN, type Coleccion, type Datos } from '../d1/colecciones';
import { validarImagen } from '../imagenes';
import { anotar, filas, sql, una, type Base } from './base';
import { buscarEntrada, esColeccion, exigirPublicable, VERSIONES } from './contenido';
import { dimensiones } from './dimensiones';
import { esObjeto, Rechazo, responder, type Cuerpo } from './http';
import { MINIATURA, ORIGINAL, preparar, sacarDeApartadas, TIPOS } from './imagenes';
import type { Usuario } from './usuarios';
import { comprobarForma } from './validar';

export async function indice(bd: Base) {
  const [entradas, imagenes] = await bd.batch([
    bd.prepare('SELECT coleccion, slug FROM contenido ORDER BY coleccion, slug'),
    bd.prepare('SELECT ruta FROM imagenes ORDER BY ruta'),
  ]);
  return responder(200, {
    formato: 1,
    fecha: new Date().toISOString(),
    entradas: entradas!.results,
    imagenes: imagenes!.results.map((fila) => fila['ruta']),
  });
}

export async function copiarEntrada(bd: Base, coleccion: Coleccion, slug: string) {
  const { estado, orden, datos, cuerpo } = await buscarEntrada(bd, coleccion, slug);
  return responder(200, { coleccion, slug, estado, orden, datos, cuerpo });
}

export async function copiarImagen(bd: Base, consulta: URLSearchParams) {
  const ruta = consulta.get('ruta') ?? '';
  const imagen = await una(bd, 'SELECT alt FROM imagenes WHERE ruta = ?1', ruta);
  if (!imagen) throw new Rechazo(404, 'Esa imagen no existe.');
  const archivos = await filas(
    bd,
    'SELECT ancho, alto, datos FROM imagen_archivos WHERE ruta = ?1 ORDER BY ancho DESC',
    ruta,
  );
  return responder(200, { ruta, alt: imagen['alt'], archivos });
}

const ESTADOS = ['borrador', 'publicado', 'oculto', 'papelera'];

export async function restaurarEntrada(bd: Base, usuario: Usuario, copia: Cuerpo) {
  const { coleccion, slug, estado, orden, datos, cuerpo } = copia;
  if (
    typeof coleccion !== 'string' ||
    !esColeccion(coleccion) ||
    typeof slug !== 'string' ||
    !/^[\w-]{1,90}$/.test(slug) ||
    !ESTADOS.includes(estado as string) ||
    !Number.isInteger(orden) ||
    Number(orden) < 0
  ) {
    throw new Rechazo(422, 'La copia de la entrada no es válida.');
  }
  const entrada = {
    coleccion,
    slug,
    orden: Number(orden),
    datos: datos as Datos,
    cuerpo: cuerpo as string,
  };
  const unica = coleccion === 'portada' || coleccion === 'ajustes';
  if (unica && estado !== 'publicado') {
    throw new Rechazo(422, 'La portada y los datos del estudio siempre están en el sitio.');
  }
  await comprobarForma(bd, entrada);
  if (estado === 'publicado') exigirPublicable(entrada);
  const actual = await una(
    bd,
    `SELECT slug, estado, orden, datos, cuerpo FROM contenido
     WHERE coleccion = ?1 AND (slug = ?2 OR ?3)`,
    coleccion,
    slug,
    unica ? 1 : 0,
  );
  if (actual && actual['slug'] !== slug) {
    throw new Rechazo(409, 'Esta sección ya tiene una entrada con otra dirección.');
  }
  const texto = JSON.stringify(datos);
  const igual =
    actual?.['estado'] === estado &&
    actual?.['orden'] === orden &&
    actual?.['datos'] === texto &&
    actual?.['cuerpo'] === cuerpo;
  if (igual) return responder(200, { resultado: 'igual' });
  const de = (consulta: string, ...valores: unknown[]) =>
    sql(bd, consulta, coleccion, slug, ...valores);
  await bd.batch([
    // La versión que había queda en el historial.
    de(
      `INSERT OR IGNORE INTO versiones (contenido_id, revision, estado, datos, cuerpo, creado_por)
       SELECT id, revision, estado, datos, cuerpo, actualizado_por FROM contenido
       WHERE coleccion = ?1 AND slug = ?2`,
    ),
    de(
      `INSERT INTO contenido (coleccion, slug, estado, orden, datos, cuerpo, actualizado_por)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT (coleccion, slug) DO UPDATE SET estado = excluded.estado,
         orden = excluded.orden, datos = excluded.datos, cuerpo = excluded.cuerpo,
         revision = revision + 1, actualizado = datetime('now'),
         actualizado_por = excluded.actualizado_por`,
      estado,
      orden,
      texto,
      cuerpo,
      usuario.correo,
    ),
    de(
      `DELETE FROM versiones WHERE contenido_id =
         (SELECT id FROM contenido WHERE coleccion = ?1 AND slug = ?2)
       AND revision NOT IN (SELECT v.revision FROM versiones v
         WHERE v.contenido_id = versiones.contenido_id ORDER BY v.revision DESC LIMIT ?3)`,
      VERSIONES,
    ),
    ...(estado === 'publicado'
      ? [
          de(
            `INSERT OR REPLACE INTO revisiones (contenido_id, revision)
             SELECT id, revision FROM contenido WHERE coleccion = ?1 AND slug = ?2`,
          ),
        ]
      : []),
  ]);
  await anotar(bd, usuario.correo, 'restaurar copia', `${coleccion}/${slug}`);
  return responder(200, { resultado: actual ? 'reemplazada' : 'creada' });
}

// Las imágenes de los datos iniciales pueden medir más por lado, con el mismo peso máximo.
const ARCHIVOS = 3;

const extensionDe = (contenido: Uint8Array) =>
  Object.values(TIPOS).find((extension) => validarImagen(`x.${extension}`, contenido).ok);

export async function restaurarImagen(bd: Base, usuario: Usuario, copia: Cuerpo) {
  const { ruta, alt, archivos } = copia;
  const mal = (mensaje: string) => new Rechazo(422, mensaje);
  if (
    typeof ruta !== 'string' ||
    !RUTA_IMAGEN.test(ruta) ||
    typeof alt !== 'string' ||
    alt.length > 300 ||
    !Array.isArray(archivos) ||
    archivos.length < 1 ||
    archivos.length > ARCHIVOS
  ) {
    throw mal('La copia de la imagen no es válida.');
  }
  const delPanel = ruta.startsWith('panel/');
  const contenidos = archivos.map((archivo: unknown) => {
    const datos = esObjeto(archivo) ? archivo['datos'] : null;
    if (typeof datos !== 'string') throw mal('La copia de la imagen no es válida.');
    return new Uint8Array(Buffer.from(datos, 'base64'));
  });
  const ancho = (c: Uint8Array) => dimensiones(c)?.ancho ?? 0;
  contenidos.sort((a, b) => ancho(b) - ancho(a));
  const listos = [];
  for (const [i, contenido] of contenidos.entries()) {
    // El original lleva la extensión de su ruta. La miniatura puede ser de otro tipo.
    const extension = i === 0 ? ruta.split('.').pop()!.toLowerCase() : extensionDe(contenido);
    const limite = delPanel ? (i === 0 ? ORIGINAL : MINIATURA) : IMAGEN_INICIAL;
    listos.push(await preparar(contenido, extension ?? '', limite, delPanel));
  }
  if (new Set(listos.map((a) => a.ancho)).size !== listos.length) {
    throw mal('La copia trae dos archivos del mismo ancho.');
  }
  // Una imagen del panel lleva su huella en el nombre.
  if (delPanel && !ruta.includes(`-${listos[0]!.huella.slice(0, 16)}.`)) {
    throw mal('El contenido no corresponde al nombre de la imagen.');
  }
  const habia = await una(bd, 'SELECT 1 FROM imagenes WHERE ruta = ?1', ruta);
  await bd.batch([
    sql(
      bd,
      `INSERT INTO imagenes (ruta, alt) VALUES (?1, ?2)
       ON CONFLICT (ruta) DO UPDATE SET alt = excluded.alt`,
      ruta,
      alt,
    ),
    sql(bd, 'DELETE FROM imagen_archivos WHERE ruta = ?1', ruta),
    sacarDeApartadas(bd, ruta),
    ...listos.map((a) =>
      sql(
        bd,
        `INSERT INTO imagen_archivos (ruta, ancho, alto, bytes, huella, datos)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
        ruta,
        a.ancho,
        a.alto,
        a.bytes,
        a.huella,
        a.datos,
      ),
    ),
  ]);
  await anotar(bd, usuario.correo, 'restaurar copia', ruta);
  return responder(200, { resultado: habia ? 'reemplazada' : 'creada' });
}
