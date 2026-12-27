// Reglas que debe cumplir lo publicado. Son las mismas de la compilación y del panel.

import { detectarFrasesProhibidas } from '../etica.ts';
import { tieneTexto } from '../contenido/texto-escrito.ts';
import {
  esquemaAbogado,
  esquemaAjustes,
  esquemaArea,
  esquemaArticulo,
  esquemaPortada,
  esquemaTestimonio,
} from '../contenido/esquemas.ts';
import {
  COLECCIONES,
  conImagenes,
  RUTA_IMAGEN,
  type Coleccion,
  type Entrada,
} from './colecciones.ts';

const ESQUEMAS = {
  areas: esquemaArea,
  equipo: esquemaAbogado,
  articulos: esquemaArticulo,
  testimonios: esquemaTestimonio,
  portada: esquemaPortada,
  ajustes: esquemaAjustes,
} satisfies Record<Coleccion, unknown>;

/** Los campos como quedan en el archivo: con su orden y su marca de publicado. */
export function frontmatter({ coleccion, orden, datos }: Entrada) {
  const { marca } = COLECCIONES[coleccion];
  return {
    ...datos,
    ...(['areas', 'equipo', 'testimonios'].includes(coleccion) && { orden }),
    ...(marca && { [marca]: marca === 'estado' ? 'publicado' : true }),
  };
}

/** Todos los textos escritos dentro de un valor. */
const textos = (valor: unknown): string[] => {
  if (typeof valor === 'string') return [valor];
  return valor && typeof valor === 'object' ? Object.values(valor).flatMap(textos) : [];
};

/** Lo que le falta a una sola entrada para poder publicarse, campo por campo. */
export function revisarEntrada(entrada: Entrada) {
  const { coleccion, datos, cuerpo } = entrada;
  const completos = frontmatter(entrada);
  const fallas = ESQUEMAS[coleccion].safeParse(completos).error?.issues ?? [];
  const rutas: string[] = [];
  let rutaMala = false;
  conImagenes(coleccion, datos, (ruta) => {
    if (RUTA_IMAGEN.test(ruta)) rutas.push(ruta);
    else rutaMala = true;
    return ruta;
  });
  const sinTexto = COLECCIONES[coleccion].extension === 'md' && !tieneTexto(cuerpo);
  // Cada texto se revisa por separado, para no unir frases de campos distintos.
  const escritos = [
    ...Object.entries(datos).map(([campo, valor]) => ({ campo, lista: textos(valor) })),
    { campo: 'cuerpo', lista: [cuerpo] },
  ];
  const frases = escritos.flatMap(({ campo, lista }) =>
    lista.flatMap(detectarFrasesProhibidas).map((frase) => ({ campo, frase })),
  );
  return { completos, fallas, rutas, rutaMala, sinTexto, frases };
}

// Enlaces del texto a páginas de áreas, personas o artículos, escritos en Markdown o como HTML.
const ENLACE = /(?:\]\(\s*<?|\]:\s*<?|href=["'])(\/(?:areas|equipo|articulos)\/[\w-]+)/g;

/** Enlaces entre entradas que llevarían a una página que no existe. */
export function enlacesRotos(
  entradas: Pick<Entrada, 'coleccion' | 'slug' | 'datos' | 'cuerpo'>[],
  publicadas: Set<string>,
) {
  return entradas.flatMap(({ coleccion, slug, datos, cuerpo }) => {
    const entrevista = (datos['entrevista'] as { enlace?: unknown } | null | undefined)?.enlace;
    const enlaces = [
      ...[...cuerpo.matchAll(ENLACE)].map((hallazgo) => ['cuerpo', hallazgo[1]!]),
      ...(typeof entrevista === 'string'
        ? [['entrevista.enlace', entrevista.split(/[?#]/)[0]!]]
        : []),
    ];
    return enlaces
      .filter(([, a]) => /^\/(?:areas|equipo|articulos)\/./.test(a!) && !publicadas.has(a!))
      .map(([campo, destino]) => ({
        donde: `${coleccion}/${slug}`,
        campo: campo!,
        destino: destino!,
      }));
  });
}

/** Devuelve los problemas de lo publicado y las imágenes que usa. */
export function analizar(entradas: Entrada[]) {
  const problemas: string[] = [];
  const rutas = new Set<string>();
  for (const entrada of entradas) {
    const nombre = `${entrada.coleccion}/${entrada.slug}`;
    if (!/^[\w-]+$/.test(entrada.slug)) problemas.push(`${nombre}: la dirección no es válida.`);
    const revision = revisarEntrada(entrada);
    for (const falla of revision.fallas) {
      problemas.push(`${nombre}: ${falla.path.join('.')} ${falla.message}`);
    }
    revision.rutas.forEach((ruta) => rutas.add(ruta));
    if (revision.rutaMala) problemas.push(`${nombre}: la ruta de la imagen no es válida.`);
    if (revision.sinTexto) problemas.push(`${nombre}: está publicada y no tiene texto.`);
    for (const { frase } of revision.frases) {
      problemas.push(`${nombre}: promete resultados con la frase ${frase}.`);
    }
  }
  const publicadas = new Set(entradas.map((e) => `/${e.coleccion}/${e.slug}`));
  for (const { donde, destino } of enlacesRotos(entradas, publicadas)) {
    problemas.push(`${donde}: enlaza a ${destino}, que no está publicada.`);
  }
  const hay = (coleccion: Coleccion) => entradas.some((e) => e.coleccion === coleccion);
  const faltan = (['ajustes', 'portada'] as const).filter((coleccion) => !hay(coleccion));
  if (faltan.length > 0) problemas.push(`Falta publicar: ${faltan.join(' y ')}.`);
  if (!hay('areas')) problemas.push('No hay ninguna área publicada.');
  return { problemas, rutas: [...rutas].sort() };
}
