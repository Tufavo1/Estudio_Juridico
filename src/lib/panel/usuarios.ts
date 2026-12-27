// Quién entra, con qué rol, y la administración de usuarios. Siempre queda un administrador.

import { z } from 'zod';
import { normalizarCorreo } from './acceso';
import { diaChile } from '../metricas/dia';
import { anotar, filas, iso, sql, una, type Base } from './base';
import { Rechazo, responder, type Cuerpo } from './http';
import { ROLES, type Rol } from './permisos';
import { sincronizar, type EntornoPolitica } from './politica';

export type Usuario = { correo: string; nombre: string; rol: Rol };

const BUSCAR = `SELECT correo, nombre, rol, estado, ultimo_ingreso
  FROM usuarios WHERE correo = ?1`;
// Coincide solo mientras nadie más haya anotado el ingreso.
const SIN_ANOTAR = 'correo = ?1 AND ultimo_ingreso IS ?2';

/** La base guarda UTC sin marca. */
const ingresoHoy = (guardado: unknown) =>
  typeof guardado === 'string' &&
  diaChile(Date.parse(`${guardado.replace(' ', 'T')}Z`)) === diaChile();

/** Devuelve el usuario activo, o nulo. El rol se lee en cada solicitud. */
export async function ingresar(
  bd: Base,
  correo: string,
  inicial: string | undefined,
): Promise<Usuario | null> {
  let fila = await una(bd, BUSCAR, correo);
  if (!fila && normalizarCorreo(inicial) === correo) {
    // Una sola sentencia: solo entra si todavía no hay nadie.
    await filas(
      bd,
      `INSERT OR IGNORE INTO usuarios (correo, rol, estado)
       SELECT ?1, 'administrador', 'activo' WHERE NOT EXISTS (SELECT 1 FROM usuarios)`,
      correo,
    );
    fila = await una(bd, BUSCAR, correo);
  }
  if (fila?.['estado'] === 'pendiente') {
    // Quien administra ya lo autorizó y Access comprobó su correo. La condición va dentro de las
    // sentencias: se activa una vez y nunca alguien suspendido.
    await bd.batch([
      sql(
        bd,
        `INSERT INTO actividad (correo, accion) SELECT correo, 'activar' FROM usuarios
         WHERE correo = ?1 AND estado = 'pendiente'`,
        correo,
      ),
      sql(
        bd,
        "UPDATE usuarios SET estado = 'activo' WHERE correo = ?1 AND estado = 'pendiente'",
        correo,
      ),
    ]);
    fila = await una(bd, BUSCAR, correo);
  }
  if (fila?.['estado'] !== 'activo') return null;
  const anterior = fila['ultimo_ingreso'];
  if (!ingresoHoy(anterior)) {
    // Un ingreso por persona y día de Chile. De paso se borra la actividad de más de un año.
    await bd.batch([
      sql(
        bd,
        `INSERT INTO actividad (correo, accion) SELECT correo, 'ingreso' FROM usuarios
         WHERE ${SIN_ANOTAR}`,
        correo,
        anterior,
      ),
      sql(
        bd,
        `UPDATE usuarios SET ultimo_ingreso = datetime('now') WHERE ${SIN_ANOTAR}`,
        correo,
        anterior,
      ),
      sql(bd, `DELETE FROM actividad WHERE fecha < datetime('now', '-12 months')`),
    ]);
  }
  return { correo, nombre: String(fila['nombre']), rol: fila['rol'] as Rol };
}

// La misma regla del formulario de contacto. No deja pasar direcciones web ni rutas.
const CORREO = z.email();

function correoDe(cuerpo: Cuerpo) {
  const correo = normalizarCorreo(cuerpo['correo']);
  if (correo.length > 254 || !CORREO.safeParse(correo).success)
    throw new Rechazo(422, 'Escribe un correo válido.');
  return correo;
}

function opcion<T extends string>(valor: unknown, validas: readonly T[], mensaje: string) {
  if (valor === undefined) return null;
  if (!validas.includes(valor as T)) throw new Rechazo(422, mensaje);
  return valor as T;
}

const nombreDe = (valor: unknown) => {
  if (valor === undefined) return null;
  if (typeof valor !== 'string' || valor.length > 100) throw new Rechazo(422, 'El nombre no vale.');
  return valor.trim();
};

const rolDe = (valor: unknown) => opcion(valor, ROLES, 'Elige un rol válido.');

export const listarUsuarios = async (bd: Base) =>
  responder(200, {
    usuarios: await filas(
      bd,
      `SELECT correo, nombre, rol, estado, ${iso('creado')} AS creado,
         ${iso('ultimo_ingreso')} AS ultimoIngreso
       FROM usuarios ORDER BY correo LIMIT 200`,
    ),
  });

export async function crearUsuario(
  bd: Base,
  env: EntornoPolitica,
  pedir: typeof fetch,
  actor: Usuario,
  cuerpo: Cuerpo,
) {
  const correo = correoDe(cuerpo);
  const rol = rolDe(cuerpo['rol']);
  if (!rol) throw new Rechazo(422, 'Elige un rol válido.');
  const creada = await una(
    bd,
    `INSERT INTO usuarios (correo, nombre, rol) VALUES (?1, ?2, ?3)
     ON CONFLICT DO NOTHING RETURNING correo`,
    correo,
    nombreDe(cuerpo['nombre']) ?? '',
    rol,
  );
  if (!creada) throw new Rechazo(409, 'Ese correo ya está en la lista.');
  const acceso = await sincronizar(env, pedir, correo, 'agregar');
  if (acceso.sincronizado) {
    await filas(bd, "UPDATE usuarios SET estado = 'activo' WHERE correo = ?1", correo);
  }
  await anotar(bd, actor.correo, 'crear usuario', correo);
  const estado = acceso.sincronizado ? 'activo' : 'pendiente';
  return responder(201, { usuario: { correo, rol, estado }, acceso });
}

// La condición va dentro de la sentencia: dos cambios a la vez no dejan el panel sin administrador.
const QUEDA_OTRO = `EXISTS (SELECT 1 FROM usuarios
  WHERE rol = 'administrador' AND estado = 'activo' AND correo <> ?1)`;

async function sinCambio(bd: Base, correo: string): Promise<never> {
  if (await una(bd, 'SELECT 1 FROM usuarios WHERE correo = ?1', correo)) {
    throw new Rechazo(409, 'Debe quedar al menos una persona administradora activa.');
  }
  throw new Rechazo(404, 'Ese usuario no existe.');
}

export async function cambiarUsuario(
  bd: Base,
  env: EntornoPolitica,
  pedir: typeof fetch,
  actor: Usuario,
  cuerpo: Cuerpo,
) {
  const correo = correoDe(cuerpo);
  const estado = opcion(cuerpo['estado'], ['activo', 'suspendido'], 'El estado no vale.');
  const usuario = await una(
    bd,
    `UPDATE usuarios SET rol = COALESCE(?2, rol), estado = COALESCE(?3, estado),
       nombre = COALESCE(?4, nombre)
     WHERE correo = ?1 AND (NOT (rol = 'administrador' AND estado = 'activo')
       OR (COALESCE(?2, rol) = 'administrador' AND COALESCE(?3, estado) = 'activo')
       OR ${QUEDA_OTRO})
     RETURNING correo, nombre, rol, estado`,
    correo,
    rolDe(cuerpo['rol']),
    estado,
    nombreDe(cuerpo['nombre']),
  );
  if (!usuario) await sinCambio(bd, correo);
  const acceso = estado
    ? await sincronizar(env, pedir, correo, estado === 'activo' ? 'agregar' : 'quitar')
    : undefined;
  await anotar(bd, actor.correo, 'cambiar usuario', correo);
  return responder(200, { usuario, acceso });
}

export async function quitarUsuario(
  bd: Base,
  env: EntornoPolitica,
  pedir: typeof fetch,
  actor: Usuario,
  cuerpo: Cuerpo,
) {
  const correo = correoDe(cuerpo);
  const quitada = await una(
    bd,
    `DELETE FROM usuarios
     WHERE correo = ?1 AND (NOT (rol = 'administrador' AND estado = 'activo') OR ${QUEDA_OTRO})
     RETURNING correo`,
    correo,
  );
  if (!quitada) await sinCambio(bd, correo);
  const acceso = await sincronizar(env, pedir, correo, 'quitar');
  await anotar(bd, actor.correo, 'quitar usuario', correo);
  return responder(200, { acceso });
}

export async function listarActividad(bd: Base, antes: string | null) {
  const desde = Number(antes) > 0 ? Number(antes) : Number.MAX_SAFE_INTEGER;
  return responder(200, {
    actividad: await filas(
      bd,
      `SELECT id, correo, accion, objeto, ${iso('fecha')} AS fecha FROM actividad
       WHERE id < ?1 ORDER BY id DESC LIMIT 50`,
      desde,
    ),
  });
}
