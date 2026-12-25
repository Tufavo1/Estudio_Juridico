// Detector de promesas de resultados, que la ética profesional no permite publicar.

import { sinTildes } from './texto.ts';

// Expresiones regulares de las frases prohibidas, escritas sin tildes.
const OBJETO = '(?:juicio|caso|causa|demanda)s?';
const LOGRO = '(?:resultado|exito|triunfo|absolucion)s?';

const PATRONES = [
  // "garantiza" por sí solo es lenguaje jurídico válido, por eso se exige contexto.
  /\bgarantiz(?:amos|o|aremos|are)\b/g,
  /\bgarantizad[oa]s?\b(?! por (?:la |el )?(?:constitucion|ley|estado))/g,
  new RegExp(`\\bgarantiz\\w*(?: \\w+){0,3} ${LOGRO}\\b`, 'g'),
  new RegExp(`\\bgarantia de (?:un |el )?${LOGRO}\\b`, 'g'),
  new RegExp(`\\b${LOGRO} asegurad[oa]s?\\b`, 'g'),
  new RegExp(`\\basegur(?:amos|o|ar|aremos) (?:un |una |el |la |su |tu )?${LOGRO}\\b`, 'g'),
  new RegExp(`\\bgana(?:mos|remos) (?:(?:tu|su|el|la|tus|sus|los|las) )?${OBJETO}\\b`, 'g'),
  /(?<![\d.,])100 ?%/g,
  /\bcien(?:to)? por cien(?:to)?\b/g,
  /(?<![\d.,])\d+(?:[.,]\d+)? ?% de (?:exito|efectividad|casos ganados)\b/g,
  /\b(?:tasa|porcentaje)s? de exito\b/g,
];

// "Sin duda" y "no dude" refuerzan la promesa en vez de negarla.
const NEGACION =
  /\b(?:no(?! (?:lo )?dudes?\b)|ni|nunca|jamas|tampoco|ningun[oa]?|sin(?! dudas?\b))\b/;

/** Devuelve las frases que prometen resultados, salvo las que vienen negadas. */
export function detectarFrasesProhibidas(texto: string): string[] {
  // Los saltos de línea se tratan como espacios: en YAML una frase puede venir partida.
  const oraciones = sinTildes(texto)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .split(/[.;:!?,](?!\d)/);

  const encontradas = new Set<string>();
  for (const oracion of oraciones) {
    for (const patron of PATRONES) {
      for (const hallazgo of oracion.matchAll(patron)) {
        const anteriores = oracion.slice(0, hallazgo.index).trim().split(' ').slice(-4).join(' ');
        if (!NEGACION.test(`${anteriores} ${hallazgo[0]}`)) encontradas.add(hallazgo[0]);
      }
    }
  }
  return [...encontradas];
}
