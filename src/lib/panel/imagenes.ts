// Biblioteca de imágenes. El navegador envía el original reducido y una miniatura. Se comprueban
// por su contenido y no cambian nunca. Se apartan a una papelera y solo quien administra las borra,
// siempre que nadie las use.

import { Buffer } from 'node:buffer';
import { APROBADA, APROBADA_FIRME, cambioHasta } from '../d1/aprobada';
import { IMAGEN_INICIAL } from '../d1/colecciones';
import { validarImagen } from '../imagenes';
import { slugDesdeTitulo } from '../slug';
import { anotar, filas, sql, una, type Base, type Fila } from './base';
import { dimensiones, llevaDatosDeCamara } from './dimensiones';
import { cabeceras, DEMASIADO_GRANDE, leerBytes, Rechazo, responder, type Cuerpo } from './http';
import type { Usuario } from './usuarios';

export const TIPOS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};
export const esTipoImagen = (tipo: string) => Object.hasOwn(TIPOS, tipo);

export const ORIGINAL = { bytes: IMAGEN_INICIAL.bytes, lado: 2400 };
export const MINIATURA = { bytes: 100 * 1024, lado: 480 };

/** Revisa una imagen por dentro y deja lo que se guarda de ella. */
export async function preparar(
  contenido: Uint8Array,
  extension: string,
  limite: typeof ORIGINAL,
  sinDatosDeCamara = true,
) {
  if (contenido.length > limite.bytes) throw new Rechazo(413, DEMASIADO_GRANDE);
  const revision = validarImagen(`imagen.${extension}`, contenido);
  const medidas = revision.ok ? dimensiones(contenido) : null;
  if (!medidas) throw new Rechazo(422, 'El archivo no es una imagen JPG, PNG, WebP o AVIF válida.');
  if (Math.max(medidas.ancho, medidas.alto) > limite.lado) {
    throw new Rechazo(422, `La imagen no puede medir más de ${limite.lado} píxeles por lado.`);
  }
  if (sinDatosDeCamara && llevaDatosDeCamara(contenido)) {
    throw new Rechazo(422, 'La imagen trae datos de la cámara o de ubicación. Quítalos primero.');
  }
  const digesto = await crypto.subtle.digest('SHA-256', contenido as Uint8Array<ArrayBuffer>);
  return {
    ...medidas,
    extension,
    bytes: contenido.length,
    huella: Buffer.from(digesto).toString('hex'),
    datos: Buffer.from(contenido.buffer, contenido.byteOffset, contenido.length).toString('base64'),
  };
}

/** Lee el archivo que llega, con su límite, y lo prepara. */
const recibir = async (solicitud: Request, tipo: string, limite: typeof ORIGINAL) =>
  preparar(await leerBytes(solicitud, limite.bytes), TIPOS[tipo]!, limite);

const GUARDAR_ARCHIVO = `INSERT INTO imagen_archivos (ruta, ancho, alto, bytes, huella, datos)`;

/** Volver a subirla o restaurarla la saca de la papelera. */
export const sacarDeApartadas = (bd: Base, ruta: string) =>
  sql(bd, 'DELETE FROM imagenes_papelera WHERE ruta = ?1', ruta);

export async function subir(
  bd: Base,
  usuario: Usuario,
  solicitud: Request,
  tipo: string,
  consulta: URLSearchParams,
) {
  const alt = (consulta.get('alt') ?? '').slice(0, 300);
  const nombre = slugDesdeTitulo((consulta.get('nombre') ?? '').slice(0, 60)).slice(0, 40);
  const { ancho, alto, bytes, huella, datos, extension } = await recibir(solicitud, tipo, ORIGINAL);
  const ruta = `panel/${nombre || 'imagen'}-${huella.slice(0, 16)}.${extension}`;
  await bd.batch([
    sql(bd, 'INSERT INTO imagenes (ruta, alt) VALUES (?1, ?2) ON CONFLICT DO NOTHING', ruta, alt),
    sql(
      bd,
      `${GUARDAR_ARCHIVO} VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT DO NOTHING`,
      ruta,
      ancho,
      alto,
      bytes,
      huella,
      datos,
    ),
    sacarDeApartadas(bd, ruta),
  ]);
  await anotar(bd, usuario.correo, 'subir imagen', ruta);
  return responder(201, { imagen: { ruta, ancho, alto, bytes } });
}

export async function subirMiniatura(
  bd: Base,
  solicitud: Request,
  tipo: string,
  consulta: URLSearchParams,
) {
  const ruta = consulta.get('ruta') ?? '';
  const { ancho, alto, bytes, huella, datos } = await recibir(solicitud, tipo, MINIATURA);
  // Solo una, y siempre más angosta que el original, que es la que se publica.
  const guardada = await una(
    bd,
    `${GUARDAR_ARCHIVO} SELECT ?1, ?2, ?3, ?4, ?5, ?6
     WHERE (SELECT COUNT(*) FROM imagen_archivos WHERE ruta = ?1) = 1
       AND (SELECT MAX(ancho) FROM imagen_archivos WHERE ruta = ?1) > ?2
     RETURNING ruta`,
    ruta,
    ancho,
    alto,
    bytes,
    huella,
    datos,
  );
  if (guardada) return responder(201, {});
  if (await una(bd, 'SELECT 1 FROM imagenes WHERE ruta = ?1', ruta)) {
    throw new Rechazo(409, 'Esa imagen ya tiene miniatura o no la necesita.');
  }
  throw new Rechazo(404, 'Esa imagen no existe.');
}

export async function servir(bd: Base, consulta: URLSearchParams) {
  const orden = consulta.has('miniatura') ? 'ASC' : 'DESC';
  const fila = await una(
    bd,
    `SELECT datos FROM imagen_archivos WHERE ruta = ?1 ORDER BY ancho ${orden} LIMIT 1`,
    consulta.get('ruta') ?? '',
  );
  if (!fila) throw new Rechazo(404, 'Esa imagen no existe.');
  const contenido = new Uint8Array(Buffer.from(String(fila['datos']), 'base64'));
  const tipo = Object.entries(TIPOS).find(
    ([, extension]) => validarImagen(`x.${extension}`, contenido).ok,
  );
  if (!tipo) throw new Rechazo(404, 'Esa imagen no existe.');
  return new Response(contenido, { headers: { ...cabeceras(), 'Content-Type': tipo[0] } });
}

// Entradas que muestran cada imagen: las actuales, las que están en el sitio y las de la versión
// aprobada que aún no llega. También las de la aprobada anterior, por si falla la solicitud en curso.
const EN_USO = `SELECT j.value AS ruta, c.coleccion || '/' || c.slug AS donde
    FROM contenido c, json_tree(c.datos) j WHERE j.type = 'text'
  UNION SELECT j.value, c.coleccion || '/' || c.slug
    FROM sitio s, copias p JOIN contenido c ON c.id = p.contenido_id, json_tree(p.datos) j
    WHERE j.type = 'text' AND p.estado = 'publicado'
      AND p.cambio IN (${cambioHasta('s.publicada')}, ${cambioHasta(APROBADA)},
         ${cambioHasta(APROBADA_FIRME)})`;

export async function listarImagenes(bd: Base) {
  const [imagenes, usos, entradas] = await bd.batch([
    // Con MAX, SQLite toma el alto y el peso de la misma fila.
    sql(
      bd,
      `SELECT i.ruta, i.alt, MAX(a.ancho) AS ancho, a.alto, a.bytes, COUNT(*) > 1 AS miniatura,
         i.ruta IN (SELECT ruta FROM imagenes_papelera) AS papelera
       FROM imagenes i JOIN imagen_archivos a ON a.ruta = i.ruta
       GROUP BY i.ruta ORDER BY i.creado DESC, i.ruta`,
    ),
    sql(bd, `SELECT ruta, donde FROM (${EN_USO}) WHERE ruta IN (SELECT ruta FROM imagenes)`),
    sql(
      bd,
      `SELECT coleccion || '/' || slug AS donde, COALESCE(json_extract(datos, '$.titulo'),
         json_extract(datos, '$.nombre'), json_extract(datos, '$.autor'), slug) AS titulo
       FROM contenido`,
    ),
  ]);
  const enUso = new Set(usos!.results.map((u) => u['donde']));
  return responder(200, {
    // Para nombrar cada lugar por su título y no por su dirección.
    titulos: Object.fromEntries(
      entradas!.results.filter((e) => enUso.has(e['donde']!)).map((e) => [e['donde'], e['titulo']]),
    ),
    imagenes: imagenes!.results.map((imagen: Fila) => ({
      ...imagen,
      miniatura: Boolean(imagen['miniatura']),
      papelera: Boolean(imagen['papelera']),
      usos: usos!.results.filter((u) => u['ruta'] === imagen['ruta']).map((u) => u['donde']),
    })),
  });
}

export async function describirImagen(bd: Base, usuario: Usuario, cuerpo: Cuerpo) {
  const { ruta, alt } = cuerpo;
  if (typeof ruta !== 'string' || typeof alt !== 'string' || alt.length > 300) {
    throw new Rechazo(422, 'El texto alternativo debe tener hasta 300 letras.');
  }
  const fila = await una(
    bd,
    'UPDATE imagenes SET alt = ?2 WHERE ruta = ?1 RETURNING ruta',
    ruta,
    alt.trim(),
  );
  if (!fila) throw new Rechazo(404, 'Esa imagen no existe.');
  await anotar(bd, usuario.correo, 'describir imagen', ruta);
  return responder(200, {});
}

const rutaDe = (cuerpo: Cuerpo) => (typeof cuerpo['ruta'] === 'string' ? cuerpo['ruta'] : '');
const SIN_USO = `NOT EXISTS (SELECT 1 FROM (${EN_USO}) WHERE ruta = ?1)`;

/** Por qué no se pudo: no existe, está en uso o, si no es eso, lo que se indique. */
async function sinCambio(bd: Base, ruta: string, otro: string): Promise<never> {
  if (!(await una(bd, 'SELECT 1 FROM imagenes WHERE ruta = ?1', ruta))) {
    throw new Rechazo(404, 'Esa imagen no existe.');
  }
  const usos = await filas(bd, `SELECT donde FROM (${EN_USO}) WHERE ruta = ?1`, ruta);
  if (usos.length === 0) throw new Rechazo(409, otro);
  const lugares = usos.map((u) => u['donde']).join(', ');
  throw new Rechazo(409, `La imagen está en uso en ${lugares}. Cámbiala ahí primero.`);
}

// En las tres la condición va dentro de la sentencia: nada puede cambiar en medio.
export async function mandarAPapelera(bd: Base, usuario: Usuario, cuerpo: Cuerpo) {
  const ruta = rutaDe(cuerpo);
  const apartada = await una(
    bd,
    `INSERT INTO imagenes_papelera (ruta, enviada_por)
     SELECT ruta, ?2 FROM imagenes WHERE ruta = ?1 AND ${SIN_USO}
     ON CONFLICT DO NOTHING RETURNING ruta`,
    ruta,
    usuario.correo,
  );
  if (!apartada) await sinCambio(bd, ruta, 'Ya está en la papelera.');
  await anotar(bd, usuario.correo, 'imagen a la papelera', ruta);
  return responder(200, {});
}

export async function sacarDePapelera(bd: Base, usuario: Usuario, cuerpo: Cuerpo) {
  const ruta = rutaDe(cuerpo);
  const vuelta = await una(
    bd,
    'DELETE FROM imagenes_papelera WHERE ruta = ?1 RETURNING ruta',
    ruta,
  );
  if (!vuelta) {
    const existe = await una(bd, 'SELECT 1 FROM imagenes WHERE ruta = ?1', ruta);
    throw new Rechazo(
      existe ? 409 : 404,
      existe ? 'No está en la papelera.' : 'Esa imagen no existe.',
    );
  }
  await anotar(bd, usuario.correo, 'restaurar imagen', ruta);
  return responder(200, {});
}

export async function borrarImagen(bd: Base, usuario: Usuario, cuerpo: Cuerpo) {
  const ruta = rutaDe(cuerpo);
  const borrada = await una(
    bd,
    `DELETE FROM imagenes WHERE ruta = ?1
     AND ruta IN (SELECT ruta FROM imagenes_papelera) AND ${SIN_USO} RETURNING ruta`,
    ruta,
  );
  if (!borrada) await sinCambio(bd, ruta, 'Primero envíala a la papelera.');
  await anotar(bd, usuario.correo, 'borrar imagen', ruta);
  return responder(200, {});
}
