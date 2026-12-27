// Tope general de envíos, para que nadie agote la cuota diaria de correo. No mira quién envía.

import type { Base } from '../panel/base';

export const POR_HORA = 20;
export const POR_DIA = 80;

/** Anota un envío si queda cupo. Contar y anotar ocurren en la misma sentencia. */
export async function tomarCupo(bd: Base, ahora = Date.now()): Promise<boolean> {
  const momento = Math.floor(ahora / 1000);
  const [, anotado] = await bd.batch([
    bd.prepare('DELETE FROM envios WHERE momento <= ?1').bind(momento - 86_400),
    bd
      .prepare(
        `INSERT INTO envios (momento) SELECT ?1
         WHERE (SELECT COUNT(*) FROM envios WHERE momento > ?1 - 3600) < ?2
           AND (SELECT COUNT(*) FROM envios) < ?3
         RETURNING momento`,
      )
      .bind(momento, POR_HORA, POR_DIA),
  ]);
  return anotado!.results.length > 0;
}
