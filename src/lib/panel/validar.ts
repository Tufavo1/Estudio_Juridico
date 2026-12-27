// Comprueba lo que llega al panel. Un borrador puede estar incompleto. Lo publicado cumple las
// mismas reglas que la compilación, y el mensaje dice qué corregir y dónde.

import { COLECCIONES, conImagenes, RUTA_IMAGEN, type Entrada } from '../d1/colecciones';
import { revisarEntrada } from '../d1/revisar';
import {
  esquemaAbogado,
  esquemaAjustes,
  esquemaArea,
  esquemaArticulo,
  esquemaPortada,
  esquemaTestimonio,
} from '../contenido/esquemas';
import { filas, type Base } from './base';
import { esObjeto, Rechazo, type Problema } from './http';

const ESQUEMAS = {
  areas: esquemaArea,
  equipo: esquemaAbogado,
  articulos: esquemaArticulo,
  testimonios: esquemaTestimonio,
  portada: esquemaPortada,
  ajustes: esquemaAjustes,
};

const LARGO_DATOS = 60_000;
const LARGO_CUERPO = 100_000;

type Contenido = Pick<Entrada, 'coleccion' | 'slug' | 'datos' | 'cuerpo'>;

const rutasDe = ({ coleccion, datos }: Pick<Entrada, 'coleccion' | 'datos'>) => {
  const rutas: string[] = [];
  conImagenes(coleccion, datos, (ruta) => {
    rutas.push(ruta);
    return ruta;
  });
  return rutas;
};

/** Las rutas que no se pueden usar, porque no están en la biblioteca o están en la papelera. */
async function imagenesNoDisponibles(bd: Base, rutas: string[]) {
  const malas = new Map<string, 'falta' | 'papelera'>();
  if (rutas.length === 0) return malas;
  const hay = await filas(
    bd,
    `SELECT ruta, ruta IN (SELECT ruta FROM imagenes_papelera) AS apartada FROM imagenes
     WHERE ruta IN (SELECT value FROM json_each(?1))`,
    JSON.stringify(rutas),
  );
  const conocidas = new Map(hay.map((fila) => [fila['ruta'], Boolean(fila['apartada'])]));
  for (const ruta of rutas) {
    if (!conocidas.has(ruta)) malas.set(ruta, 'falta');
    else if (conocidas.get(ruta)) malas.set(ruta, 'papelera');
  }
  return malas;
}

/** Forma de lo que se guarda, sea cual sea el estado. */
export async function comprobarForma(bd: Base, entrada: Contenido) {
  const { coleccion, datos, cuerpo } = entrada;
  const mal = (mensaje: string) => new Rechazo(422, mensaje);
  if (!esObjeto(datos) || JSON.stringify(datos).length > LARGO_DATOS) {
    throw mal('Los datos no son válidos o son demasiado largos.');
  }
  if (typeof cuerpo !== 'string' || cuerpo.length > LARGO_CUERPO) {
    throw mal('El texto no es válido o es demasiado largo.');
  }
  const { extension, marca } = COLECCIONES[coleccion];
  if (extension === 'yaml' && cuerpo !== '') throw mal('Esta sección no lleva texto largo.');
  const campos = Object.keys(ESQUEMAS[coleccion].shape).filter((c) => c !== marca && c !== 'orden');
  const sobra = Object.keys(datos).find((campo) => !campos.includes(campo));
  if (sobra !== undefined) throw mal(`El campo ${sobra.slice(0, 40)} no existe en esta sección.`);
  const rutas = rutasDe(entrada);
  if (rutas.some((ruta) => !RUTA_IMAGEN.test(ruta))) throw mal('La imagen elegida no es válida.');
  const malas = [...(await imagenesNoDisponibles(bd, rutas)).values()];
  if (malas.includes('falta')) throw mal('La imagen elegida no existe en la biblioteca.');
  if (malas.length > 0)
    throw mal('La imagen elegida está en la papelera. Restáurala o elige otra.');
}

const vacio = (valor: unknown) => valor === undefined || valor === null || valor === '';

/** Traduce los avisos genéricos del validador. Los propios ya vienen en español. */
function describir(completos: unknown, ruta: PropertyKey[], mensaje: string) {
  const valor = ruta.reduce<unknown>(
    (padre, clave) => (padre as Record<PropertyKey, unknown> | undefined)?.[clave],
    completos,
  );
  if (vacio(valor) || (Array.isArray(valor) && valor.length === 0)) {
    return 'Falta completar este campo.';
  }
  if (!/^(?:Invalid|Too|Unrecognized)/.test(mensaje)) return mensaje;
  return mensaje.startsWith('Too big') ? 'Es demasiado largo.' : 'El formato no es válido.';
}

/** Lo que impide publicar una entrada. */
export function problemasDe(entrada: Entrada): Problema[] {
  const donde = `${entrada.coleccion}/${entrada.slug}`;
  const { completos, fallas, sinTexto, frases } = revisarEntrada(entrada);
  const problema = (campo: string, mensaje: string) => ({ donde, campo, mensaje });
  return [
    ...fallas.map((f) => problema(f.path.join('.'), describir(completos, f.path, f.message))),
    ...(sinTexto ? [problema('cuerpo', 'Falta escribir el texto.')] : []),
    ...frases.map(({ campo, frase }) =>
      problema(campo, `No se pueden prometer resultados. Cambia la frase ${frase}.`),
    ),
  ];
}

export async function problemasDeImagenes(bd: Base, entradas: Entrada[]): Promise<Problema[]> {
  const malas = await imagenesNoDisponibles(bd, entradas.flatMap(rutasDe));
  const MENSAJES = {
    falta: 'La imagen ya no existe. Elige otra.',
    papelera: 'La imagen está en la papelera. Restáurala o elige otra.',
  };
  return entradas.flatMap((entrada) =>
    rutasDe(entrada).flatMap((ruta) => {
      const motivo = malas.get(ruta);
      const donde = `${entrada.coleccion}/${entrada.slug}`;
      return motivo ? [{ donde, campo: 'imagen', mensaje: MENSAJES[motivo] }] : [];
    }),
  );
}

export const NO_SE_PUEDE_PUBLICAR = 'Falta corregir algo antes de publicar.';
