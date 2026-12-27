// Datos iniciales: el contenido actual del repositorio, cargado una sola vez en la base.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { parse } from 'yaml';
import {
  IMAGEN_INICIAL,
  COLECCIONES,
  conImagenes,
  PREFIJO_IMAGEN,
  type Coleccion,
  type Datos,
  type Entrada,
} from './colecciones.ts';
import type { Consultar } from './consulta.ts';

type Estado = 'borrador' | 'publicado' | 'oculto';
export type Iniciales = {
  entradas: (Entrada & { estado: Estado })[];
  imagenes: { ruta: string; contenido: Buffer }[];
};

/** El campo que publicaba cada archivo pasa a ser el estado de la entrada. */
function estadoDe(coleccion: Coleccion, datos: Datos): Estado {
  const { marca } = COLECCIONES[coleccion];
  if (!marca) return 'publicado';
  if (marca === 'estado') return datos['estado'] === 'publicado' ? 'publicado' : 'borrador';
  return datos[marca] === true ? 'publicado' : 'oculto';
}

/** Lee `content` y las imágenes que usa. Un archivo sin uso no se carga. */
export function leerIniciales(raiz: string): Iniciales {
  const entradas: Iniciales['entradas'] = [];
  const rutas = new Set<string>();
  for (const coleccion of Object.keys(COLECCIONES) as Coleccion[]) {
    const { extension, marca } = COLECCIONES[coleccion];
    const carpeta = join(raiz, 'content', coleccion);
    for (const archivo of readdirSync(carpeta).sort()) {
      if (!archivo.endsWith(`.${extension}`)) continue;
      const texto = readFileSync(join(carpeta, archivo), 'utf8').replace(/\r\n/g, '\n');
      const partes =
        extension === 'md' ? /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(texto) : [texto, texto, ''];
      if (!partes) throw new Error(`${coleccion}/${archivo} no tiene encabezado.`);
      const datos = parse(partes[1]!) as Datos;
      const estado = estadoDe(coleccion, datos);
      const orden = Number(datos['orden'] ?? 0);
      delete datos['orden'];
      if (marca) delete datos[marca];
      entradas.push({
        coleccion,
        slug: archivo.slice(0, -extension.length - 1),
        orden,
        estado,
        cuerpo: partes[2]!,
        datos: conImagenes(coleccion, datos, (valor) => {
          const ruta = valor.replace(PREFIJO_IMAGEN, '');
          rutas.add(ruta);
          return ruta;
        }),
      });
    }
  }
  const imagenes = [...rutas].sort().map((ruta) => ({
    ruta,
    contenido: readFileSync(join(raiz, 'assets/contenido', ruta)),
  }));
  return { entradas, imagenes };
}

export const huella = (contenido: Uint8Array) =>
  createHash('sha256').update(contenido).digest('hex');

// Lo ya cargado queda anotado, así repetir no pisa lo editado ni revive lo borrado.
const SI_FALTA = 'WHERE NOT EXISTS (SELECT 1 FROM siembra WHERE clave = ?1)';
const anotar = (consultar: Consultar, clave: string) =>
  consultar('INSERT OR IGNORE INTO siembra (clave) VALUES (?1)', [clave]);

/** La anotación va al final: si algo se corta, la siguiente vuelta lo completa. */
export async function sembrar(consultar: Consultar, { entradas, imagenes }: Iniciales) {
  const grande = imagenes.find((i) => i.contenido.length > IMAGEN_INICIAL.bytes);
  if (grande) {
    throw new Error(`La imagen ${grande.ruta} pesa más de 400 KB. Redúcela antes de cargar.`);
  }
  for (const { ruta, contenido } of imagenes) {
    const clave = `imagen:${ruta}`;
    const { width = 0, height = 0 } = await sharp(contenido).metadata();
    await consultar(`INSERT INTO imagenes (ruta) SELECT ?2 ${SI_FALTA} ON CONFLICT DO NOTHING`, [
      clave,
      ruta,
    ]);
    await consultar(
      `INSERT INTO imagen_archivos (ruta, ancho, alto, bytes, huella, datos)
       SELECT ?2, ?3, ?4, ?5, ?6, ?7 ${SI_FALTA} ON CONFLICT DO NOTHING`,
      [
        clave,
        ruta,
        width,
        height,
        contenido.length,
        huella(contenido),
        contenido.toString('base64'),
      ],
    );
    await anotar(consultar, clave);
  }
  for (const { coleccion, slug, estado, orden, datos, cuerpo } of entradas) {
    const clave = `${coleccion}/${slug}`;
    await consultar(
      `INSERT INTO contenido (coleccion, slug, estado, orden, datos, cuerpo)
       SELECT ?2, ?3, ?4, ?5, ?6, ?7 ${SI_FALTA} ON CONFLICT DO NOTHING`,
      [clave, coleccion, slug, estado, orden, JSON.stringify(datos), cuerpo],
    );
    await anotar(consultar, clave);
  }
}
