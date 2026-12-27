// Lee de la base lo que se va a compilar: la versión aprobada, no lo que se guardó después. Solo
// consulta. Si algo falta o no es válido, se detiene y dice qué.

import { APROBADA, cambioHasta } from './aprobada.ts';
import { analizar } from './revisar.ts';
import type { Coleccion, Datos, Entrada } from './colecciones.ts';
import type { Consultar } from './consulta.ts';
import { validarImagen } from '../imagenes.ts';
import { huella } from './semilla.ts';

export type Copia = {
  version: number;
  entradas: Entrada[];
  imagenes: { ruta: string; contenido: Uint8Array }[];
};

const INTENTOS = 3;

/** Qué toca compilar. Sin ninguna aprobación es la instalación recién sembrada: el estado actual. */
async function momento(consultar: Consultar) {
  const [fila] = await consultar(`SELECT version, ${APROBADA} AS aprobada FROM sitio WHERE id = 1`);
  if (!fila) throw new Error('falta el número de versión');
  const aprobada = Number(fila['aprobada']);
  return { aprobada, version: aprobada || Number(fila['version']) };
}

const ACTUALES = `SELECT coleccion, slug, orden, datos, cuerpo FROM contenido
  WHERE estado = 'publicado' ORDER BY coleccion, orden, slug`;
const APROBADAS = `SELECT c.coleccion, c.slug, p.orden, p.datos, p.cuerpo FROM contenido c
  JOIN copias p ON p.contenido_id = c.id AND p.cambio = ${cambioHasta('CAST(?1 AS INTEGER)')}
  WHERE p.estado = 'publicado' ORDER BY c.coleccion, p.orden, c.slug`;

/** Solo lo publicado. Borradores, ocultos y papelera nunca salen de la base. */
async function leerEntradas(consultar: Consultar, aprobada: number): Promise<Entrada[]> {
  const filas = aprobada ? await consultar(APROBADAS, [aprobada]) : await consultar(ACTUALES);
  return filas.map((fila) => ({
    coleccion: fila['coleccion'] as Coleccion,
    slug: String(fila['slug']),
    orden: Number(fila['orden']),
    datos: JSON.parse(String(fila['datos'])) as Datos,
    cuerpo: String(fila['cuerpo']),
  }));
}

/** De cada imagen se toma la versión más ancha y se comprueba que llegó entera. */
async function leerImagen(consultar: Consultar, ruta: string, problemas: string[]) {
  const [fila] = await consultar(
    'SELECT bytes, huella, datos FROM imagen_archivos WHERE ruta = ?1 ORDER BY ancho DESC LIMIT 1',
    [ruta],
  );
  if (!fila) {
    problemas.push(`${ruta}: falta la imagen en la base.`);
    return null;
  }
  const contenido = Buffer.from(String(fila['datos']), 'base64');
  if (contenido.length !== Number(fila['bytes']) || huella(contenido) !== fila['huella']) {
    problemas.push(`${ruta}: la imagen está dañada o llegó a medias.`);
    return null;
  }
  const revision = validarImagen(ruta, contenido);
  if (!revision.ok) problemas.push(`${ruta}: ${revision.error}`);
  return revision.ok ? { ruta, contenido } : null;
}

async function leerUnaVez(consultar: Consultar): Promise<Copia | null> {
  const antes = await momento(consultar);
  const entradas = await leerEntradas(consultar, antes.aprobada);
  const { problemas, rutas } = analizar(entradas);
  const imagenes: Copia['imagenes'] = [];
  for (const ruta of rutas) {
    const imagen = await leerImagen(consultar, ruta, problemas);
    if (imagen) imagenes.push(imagen);
  }
  // Si la versión a compilar cambió mientras se leía, la copia podría mezclar dos momentos.
  const despues = await momento(consultar);
  if (despues.aprobada !== antes.aprobada || despues.version !== antes.version) return null;
  if (problemas.length > 0) {
    throw new Error(`El contenido no se puede publicar:\n- ${problemas.join('\n- ')}`);
  }
  return { version: antes.version, entradas, imagenes };
}

export async function leerPublicado(consultar: Consultar): Promise<Copia> {
  for (let intento = 0; intento < INTENTOS; intento += 1) {
    const copia = await leerUnaVez(consultar).catch((error: Error) => {
      if (error.message.startsWith('El contenido')) throw error;
      throw new Error(`No se pudo leer la base de contenido: ${error.message}`, { cause: error });
    });
    if (copia) return copia;
  }
  throw new Error('El contenido cambió mientras se leía. Publica de nuevo.');
}
