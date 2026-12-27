// Contenido del sitio: listar, editar, ordenar, papelera e historial. Cada cambio pide la revisión
// que la persona estaba viendo, así nadie pisa lo que otra guardó.

import { APROBADA, APROBADA_FIRME, cambioHasta } from '../d1/aprobada';
import {
  COLECCIONES,
  CON_ORDEN,
  type Coleccion,
  type Datos,
  type Entrada,
} from '../d1/colecciones';
import { slugDesdeTitulo } from '../slug';
import { anotar, filas, iso, sql, una, type Base, type Fila } from './base';
import { esObjeto, Rechazo, responder, type Cuerpo } from './http';
import { comprobarForma, NO_SE_PUEDE_PUBLICAR, problemasDe } from './validar';
import type { Usuario } from './usuarios';

export const ESTADOS_EDITABLES = ['borrador', 'publicado', 'oculto'] as const;
type Estado = (typeof ESTADOS_EDITABLES)[number] | 'papelera';

// Portada y ajustes son una sola entrada que siempre está publicada.
const UNICAS: Coleccion[] = ['portada', 'ajustes'];
export const VERSIONES = 30;

export const esColeccion = (valor: string): valor is Coleccion => Object.hasOwn(COLECCIONES, valor);

const TITULO = `COALESCE(json_extract(datos, '$.titulo'), json_extract(datos, '$.nombre'),
  json_extract(datos, '$.autor'), slug)`;

const COLUMNAS = `coleccion, slug, ${TITULO} AS titulo, estado, orden, revision,
  ${iso('actualizado')} AS actualizado, actualizado_por AS actualizadoPor`;

export type Guardada = {
  coleccion: Coleccion;
  slug: string;
  estado: Estado;
  orden: number;
  revision: number;
  datos: Datos;
  cuerpo: string;
};

export async function buscarEntrada(bd: Base, coleccion: Coleccion, slug: string) {
  const fila = await una(
    bd,
    `SELECT ${COLUMNAS}, datos, cuerpo FROM contenido WHERE coleccion = ?1 AND slug = ?2`,
    coleccion,
    slug,
  );
  if (!fila) throw new Rechazo(404, 'Esa entrada no existe.');
  return { ...fila, datos: JSON.parse(String(fila['datos'])) } as unknown as Guardada;
}

export async function listar(bd: Base, consulta: URLSearchParams) {
  const coleccion = consulta.get('coleccion');
  const estado = consulta.get('estado');
  const buscar = (consulta.get('buscar') ?? '').trim().toLowerCase();
  if (coleccion && !esColeccion(coleccion)) throw new Rechazo(422, 'Esa sección no existe.');
  if (estado && ![...ESTADOS_EDITABLES, 'papelera'].includes(estado)) {
    throw new Rechazo(422, 'Ese estado no existe.');
  }
  if (buscar.length > 100) throw new Rechazo(422, 'La búsqueda es demasiado larga.');
  const pagina = Math.max(0, Math.trunc(Number(consulta.get('pagina'))) || 0);
  // Sin estado pedido, la papelera no aparece. La búsqueda mira los textos, no los nombres de campo.
  const entradas = await filas(
    bd,
    `SELECT ${COLUMNAS} FROM contenido
     WHERE (?1 IS NULL OR coleccion = ?1)
       AND (CASE WHEN ?2 IS NULL THEN estado <> 'papelera' ELSE estado = ?2 END)
       AND (?3 = '' OR instr(lower(cuerpo), ?3) > 0 OR EXISTS (
         SELECT 1 FROM json_tree(datos) WHERE type = 'text' AND instr(lower(value), ?3) > 0))
     ORDER BY coleccion,
       CASE WHEN coleccion = 'articulos' THEN json_extract(datos, '$.fecha') END DESC,
       CASE WHEN coleccion <> 'articulos' THEN orden END, slug
     LIMIT 101 OFFSET ?4`,
    coleccion || null,
    estado || null,
    buscar,
    pagina * 100,
  );
  return responder(200, { entradas: entradas.slice(0, 100), hayMas: entradas.length > 100 });
}

export const leer = async (bd: Base, coleccion: Coleccion, slug: string) =>
  responder(200, { entrada: await buscarEntrada(bd, coleccion, slug) });

function revisionDe(cuerpo: Cuerpo) {
  const revision = cuerpo['revision'];
  if (!Number.isInteger(revision) || Number(revision) < 1) {
    throw new Rechazo(422, 'Falta la revisión que estabas editando.');
  }
  return Number(revision);
}

const CONFLICTO =
  'Otra persona guardó antes que tú. Copia lo que escribiste y vuelve a abrir la entrada.';

function estadoDe(valor: unknown) {
  if (!ESTADOS_EDITABLES.includes(valor as (typeof ESTADOS_EDITABLES)[number])) {
    throw new Rechazo(422, 'Ese estado no existe.');
  }
  return valor as (typeof ESTADOS_EDITABLES)[number];
}

export function exigirPublicable(entrada: Entrada) {
  const problemas = problemasDe(entrada);
  if (problemas.length > 0) throw new Rechazo(422, NO_SE_PUEDE_PUBLICAR, problemas);
}

const marcarRevisada = (bd: Base, coleccion: Coleccion, slug: string, revision: number) =>
  sql(
    bd,
    `INSERT OR REPLACE INTO revisiones (contenido_id, revision)
     SELECT id, revision FROM contenido WHERE coleccion = ?1 AND slug = ?2 AND revision = ?3`,
    coleccion,
    slug,
    revision,
  );

type Cambio = { estado?: Estado; datos?: string; cuerpo?: string; orden?: number };

/** Guarda la versión anterior y aplica el cambio, todo junto y solo si la revisión coincide. */
export async function aplicar(
  bd: Base,
  actual: Guardada,
  revision: number,
  cambio: Cambio,
  usuario: Usuario,
  accion: string,
) {
  const { coleccion, slug } = actual;
  if (actual.revision !== revision) throw new Rechazo(409, CONFLICTO);
  const lista = [
    sql(
      bd,
      `INSERT OR IGNORE INTO versiones (contenido_id, revision, estado, datos, cuerpo, creado_por)
       SELECT id, revision, estado, datos, cuerpo, actualizado_por FROM contenido
       WHERE coleccion = ?1 AND slug = ?2 AND revision = ?3`,
      coleccion,
      slug,
      revision,
    ),
    sql(
      bd,
      `UPDATE contenido SET estado = COALESCE(?4, estado), datos = COALESCE(?5, datos),
         cuerpo = COALESCE(?6, cuerpo), orden = COALESCE(?7, orden), revision = revision + 1,
         actualizado = datetime('now'), actualizado_por = ?8
       WHERE coleccion = ?1 AND slug = ?2 AND revision = ?3 RETURNING revision`,
      coleccion,
      slug,
      revision,
      cambio.estado ?? null,
      cambio.datos ?? null,
      cambio.cuerpo ?? null,
      cambio.orden ?? null,
      usuario.correo,
    ),
    sql(
      bd,
      `DELETE FROM versiones WHERE contenido_id =
         (SELECT id FROM contenido WHERE coleccion = ?1 AND slug = ?2)
       AND revision NOT IN (SELECT v.revision FROM versiones v
         WHERE v.contenido_id = versiones.contenido_id ORDER BY v.revision DESC LIMIT ?3)`,
      coleccion,
      slug,
      VERSIONES,
    ),
  ];
  // Lo que se guarda publicado ya pasó la revisión.
  if (cambio.datos !== undefined || cambio.estado === 'publicado') {
    if ((cambio.estado ?? actual.estado) === 'publicado') {
      lista.push(marcarRevisada(bd, coleccion, slug, revision + 1));
    }
  }
  const [, cambiada] = await bd.batch(lista);
  if (cambiada!.results.length === 0) throw new Rechazo(409, CONFLICTO);
  await anotar(bd, usuario.correo, accion, `${coleccion}/${slug}`);
  return responder(200, {
    entrada: { coleccion, slug, estado: cambio.estado ?? actual.estado, revision: revision + 1 },
  });
}

/** Edita datos y texto. Restaurar una versión usa el mismo camino y las mismas reglas. */
async function guardar(
  bd: Base,
  actual: Guardada,
  revision: number,
  nuevo: { datos: Datos; cuerpo: string; estado: Estado },
  usuario: Usuario,
  accion: string,
) {
  if (actual.estado === 'papelera') {
    throw new Rechazo(409, 'Está en la papelera. Restáurala para editarla.');
  }
  if (actual.revision !== revision) throw new Rechazo(409, CONFLICTO);
  const entrada = { ...actual, datos: nuevo.datos, cuerpo: nuevo.cuerpo };
  await comprobarForma(bd, entrada);
  if (nuevo.estado === 'publicado') exigirPublicable(entrada);
  return aplicar(
    bd,
    actual,
    revision,
    { estado: nuevo.estado, datos: JSON.stringify(nuevo.datos), cuerpo: nuevo.cuerpo },
    usuario,
    accion,
  );
}

const sinCambiarUnicas = (coleccion: Coleccion) => {
  if (UNICAS.includes(coleccion)) {
    throw new Rechazo(409, 'La portada y los datos del estudio siempre están en el sitio.');
  }
};

export async function editar(
  bd: Base,
  usuario: Usuario,
  coleccion: Coleccion,
  slug: string,
  cuerpo: Cuerpo,
) {
  const revision = revisionDe(cuerpo);
  const actual = await buscarEntrada(bd, coleccion, slug);
  const estado = cuerpo['estado'] === undefined ? actual.estado : estadoDe(cuerpo['estado']);
  if (estado !== 'publicado') sinCambiarUnicas(coleccion);
  const nuevo = {
    datos: cuerpo['datos'] as Datos,
    cuerpo: (cuerpo['cuerpo'] ?? '') as string,
    estado,
  };
  return guardar(bd, actual, revision, nuevo, usuario, 'editar');
}

export async function cambiarEstado(
  bd: Base,
  usuario: Usuario,
  coleccion: Coleccion,
  slug: string,
  cuerpo: Cuerpo,
) {
  sinCambiarUnicas(coleccion);
  const revision = revisionDe(cuerpo);
  const estado = estadoDe(cuerpo['estado']);
  const actual = await buscarEntrada(bd, coleccion, slug);
  if (actual.estado === 'papelera') throw new Rechazo(409, 'Está en la papelera.');
  if (estado === 'publicado') {
    await comprobarForma(bd, actual);
    exigirPublicable(actual);
  }
  return aplicar(bd, actual, revision, { estado }, usuario, `estado ${estado}`);
}

/** Primera dirección libre a partir de la base: nombre, nombre-2, nombre-3. */
async function direccionLibre(bd: Base, coleccion: Coleccion, deseada: string) {
  const base = deseada.slice(0, 80).replace(/-$/, '') || 'entrada';
  const usadas = await filas(
    bd,
    'SELECT slug FROM contenido WHERE coleccion = ?1 AND instr(slug, ?2) = 1',
    coleccion,
    base,
  );
  const ocupadas = new Set(usadas.map((fila) => fila['slug']));
  let slug = base;
  for (let n = 2; ocupadas.has(slug); n += 1) slug = `${base}-${n}`;
  return slug;
}

async function insertar(bd: Base, usuario: Usuario, entrada: Entrada & { estado: Estado }) {
  const { coleccion, slug, estado, datos, cuerpo } = entrada;
  const creada = await una(
    bd,
    `INSERT INTO contenido (coleccion, slug, estado, orden, datos, cuerpo, actualizado_por)
     SELECT ?1, ?2, ?3, (SELECT COALESCE(MAX(orden), -1) + 1 FROM contenido WHERE coleccion = ?1),
       ?4, ?5, ?6 WHERE 1
     ON CONFLICT DO NOTHING RETURNING revision`,
    coleccion,
    slug,
    estado,
    JSON.stringify(datos),
    cuerpo,
    usuario.correo,
  );
  if (!creada) throw new Rechazo(409, 'Otra persona creó una entrada igual. Intenta de nuevo.');
  if (estado === 'publicado') await marcarRevisada(bd, coleccion, slug, 1).all();
  await anotar(bd, usuario.correo, 'crear', `${coleccion}/${slug}`);
  return responder(201, { entrada: { coleccion, slug, estado, revision: 1 } });
}

export async function crear(bd: Base, usuario: Usuario, coleccion: Coleccion, cuerpo: Cuerpo) {
  if (UNICAS.includes(coleccion)) throw new Rechazo(409, 'Esta sección ya existe. Solo se edita.');
  const estado = cuerpo['estado'] === undefined ? 'borrador' : estadoDe(cuerpo['estado']);
  const datos = cuerpo['datos'] as Datos;
  const texto = (cuerpo['cuerpo'] ?? '') as string;
  if (!esObjeto(datos)) throw new Rechazo(422, 'Los datos no son válidos.');
  const titulo = datos['titulo'] ?? datos['nombre'] ?? datos['autor'];
  const slug = await direccionLibre(
    bd,
    coleccion,
    slugDesdeTitulo(typeof titulo === 'string' ? titulo : ''),
  );
  const entrada = { coleccion, slug, orden: 0, datos, cuerpo: texto, estado };
  await comprobarForma(bd, entrada);
  if (estado === 'publicado') exigirPublicable(entrada);
  return insertar(bd, usuario, entrada);
}

export async function duplicar(bd: Base, usuario: Usuario, coleccion: Coleccion, slug: string) {
  sinCambiarUnicas(coleccion);
  const actual = await buscarEntrada(bd, coleccion, slug);
  const copia = await direccionLibre(bd, coleccion, `${slug.slice(0, 74)}-copia`);
  return insertar(bd, usuario, { ...actual, slug: copia, estado: 'borrador' });
}

export async function mandarAPapelera(
  bd: Base,
  usuario: Usuario,
  coleccion: Coleccion,
  slug: string,
  cuerpo: Cuerpo,
) {
  sinCambiarUnicas(coleccion);
  const actual = await buscarEntrada(bd, coleccion, slug);
  if (actual.estado === 'papelera') throw new Rechazo(409, 'Ya está en la papelera.');
  return aplicar(bd, actual, revisionDe(cuerpo), { estado: 'papelera' }, usuario, 'papelera');
}

/** Vuelve como borrador: publicar de nuevo es una decisión aparte. */
export async function sacarDePapelera(
  bd: Base,
  usuario: Usuario,
  coleccion: Coleccion,
  slug: string,
  cuerpo: Cuerpo,
) {
  const actual = await buscarEntrada(bd, coleccion, slug);
  if (actual.estado !== 'papelera') throw new Rechazo(409, 'No está en la papelera.');
  return aplicar(bd, actual, revisionDe(cuerpo), { estado: 'borrador' }, usuario, 'restaurar');
}

export async function borrar(
  bd: Base,
  usuario: Usuario,
  coleccion: Coleccion,
  slug: string,
  cuerpo: Cuerpo,
) {
  sinCambiarUnicas(coleccion);
  const revision = revisionDe(cuerpo);
  const actual = await buscarEntrada(bd, coleccion, slug);
  if (actual.estado !== 'papelera') throw new Rechazo(409, 'Primero envíala a la papelera.');
  if (actual.revision !== revision) throw new Rechazo(409, CONFLICTO);
  // Incluye la versión aprobada anterior: vuelve a ser la vigente si falla la solicitud en curso.
  const enElSitio = await una(
    bd,
    `SELECT 1 FROM contenido c, sitio s, copias p
     WHERE c.coleccion = ?1 AND c.slug = ?2 AND p.contenido_id = c.id AND p.estado = 'publicado'
       AND p.cambio IN (${cambioHasta('s.publicada')}, ${cambioHasta(APROBADA)},
         ${cambioHasta(APROBADA_FIRME)})`,
    coleccion,
    slug,
  );
  if (enElSitio) {
    throw new Rechazo(409, 'Todavía sigue en el sitio. Publica los cambios y después bórrala.');
  }
  const borrada = await una(
    bd,
    `DELETE FROM contenido WHERE coleccion = ?1 AND slug = ?2 AND revision = ?3
     AND estado = 'papelera' RETURNING slug`,
    coleccion,
    slug,
    revision,
  );
  if (!borrada) throw new Rechazo(409, CONFLICTO);
  await anotar(bd, usuario.correo, 'borrar', `${coleccion}/${slug}`);
  return responder(200, {});
}

export async function ordenar(bd: Base, usuario: Usuario, coleccion: Coleccion, cuerpo: Cuerpo) {
  if (!CON_ORDEN.includes(coleccion)) throw new Rechazo(404, 'Esta sección no se ordena a mano.');
  const slugs = cuerpo['slugs'];
  if (!Array.isArray(slugs) || slugs.length > 500 || slugs.some((s) => typeof s !== 'string')) {
    throw new Rechazo(422, 'La lista de orden no es válida.');
  }
  const actuales = await filas(
    bd,
    `SELECT slug FROM contenido WHERE coleccion = ?1 AND estado <> 'papelera'`,
    coleccion,
  );
  const pedidas = new Set(slugs);
  if (
    pedidas.size !== slugs.length ||
    actuales.length !== slugs.length ||
    !actuales.every((fila: Fila) => pedidas.has(fila['slug']))
  ) {
    throw new Rechazo(409, 'La lista cambió. Vuelve a cargarla antes de ordenar.');
  }
  await filas(
    bd,
    `UPDATE contenido SET orden = nuevo.key FROM json_each(?2) AS nuevo
     WHERE contenido.coleccion = ?1 AND contenido.slug = nuevo.value
       AND contenido.orden <> nuevo.key`,
    coleccion,
    JSON.stringify(slugs),
  );
  await anotar(bd, usuario.correo, 'ordenar', coleccion);
  return responder(200, {});
}

export async function historial(bd: Base, coleccion: Coleccion, slug: string) {
  await buscarEntrada(bd, coleccion, slug);
  const versiones = await filas(
    bd,
    `SELECT v.revision, v.estado, ${iso('v.creado')} AS creado, v.creado_por AS creadoPor
     FROM versiones v JOIN contenido c ON c.id = v.contenido_id
     WHERE c.coleccion = ?1 AND c.slug = ?2 ORDER BY v.revision DESC`,
    coleccion,
    slug,
  );
  return responder(200, { versiones });
}

async function buscarVersion(bd: Base, coleccion: Coleccion, slug: string, revision: string) {
  const fila = await una(
    bd,
    `SELECT v.revision, v.estado, v.datos, v.cuerpo FROM versiones v
     JOIN contenido c ON c.id = v.contenido_id
     WHERE c.coleccion = ?1 AND c.slug = ?2 AND v.revision = ?3`,
    coleccion,
    slug,
    Number(revision),
  );
  if (!fila) throw new Rechazo(404, 'Esa versión no existe.');
  return {
    revision: Number(fila['revision']),
    estado: String(fila['estado']),
    datos: JSON.parse(String(fila['datos'])) as Datos,
    cuerpo: String(fila['cuerpo']),
  };
}

export const leerVersion = async (bd: Base, coleccion: Coleccion, slug: string, revision: string) =>
  responder(200, { version: await buscarVersion(bd, coleccion, slug, revision) });

/** Recupera datos y texto de una versión. El estado actual se mantiene. */
export async function restaurarVersion(
  bd: Base,
  usuario: Usuario,
  coleccion: Coleccion,
  slug: string,
  version: string,
  cuerpo: Cuerpo,
) {
  const revision = revisionDe(cuerpo);
  const actual = await buscarEntrada(bd, coleccion, slug);
  const { datos, cuerpo: texto } = await buscarVersion(bd, coleccion, slug, version);
  const nuevo = { datos, cuerpo: texto, estado: actual.estado };
  return guardar(bd, actual, revision, nuevo, usuario, 'restaurar versión');
}
