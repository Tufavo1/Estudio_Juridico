// Suma sucesos por día en la base, con topes para cuidar la cuota gratuita. Solo números.

import type { Base } from '../panel/base';
import { diaChile, restarMeses } from './dia';

export const TOPE_SUCESOS = 5000;
export const TOPE_CLAVES = 100;
const MESES = 13;

export type Suceso = [tipo: string, clave: string];

// Un valor nuevo solo entra si ese día todavía caben más de su tipo.
const SUMAR = `INSERT INTO metricas (dia, tipo, clave, cantidad) SELECT ?1, ?2, ?3, 1
  WHERE EXISTS (SELECT 1 FROM metricas WHERE dia = ?1 AND tipo = ?2 AND clave = ?3)
    OR (SELECT COUNT(*) FROM metricas WHERE dia = ?1 AND tipo = ?2) < ${TOPE_CLAVES}
  ON CONFLICT (dia, tipo, clave) DO UPDATE SET cantidad = cantidad + 1`;

/** Con `conTope` se cuenta contra el máximo diario de visitas y clics. */
export async function contar(bd: Base, sucesos: Suceso[], { conTope = true } = {}) {
  const dia = diaChile();
  let primero = !conTope;
  if (conTope) {
    // Lleno el día, la sentencia no escribe nada.
    const { results } = await bd
      .prepare(
        `INSERT INTO metricas (dia, tipo, clave, cantidad) VALUES (?1, 'suceso', '', 1)
         ON CONFLICT (dia, tipo, clave) DO UPDATE SET cantidad = cantidad + 1
         WHERE cantidad < ${TOPE_SUCESOS} RETURNING cantidad`,
      )
      .bind(dia)
      .all<{ cantidad: number }>();
    if (!results[0]) return;
    primero = results[0].cantidad === 1;
  }
  const lista = sucesos.map(([tipo, clave]) => bd.prepare(SUMAR).bind(dia, tipo, clave));
  // Lo de más de 13 meses se borra al empezar el día.
  if (primero) {
    lista.push(bd.prepare('DELETE FROM metricas WHERE dia < ?1').bind(restarMeses(dia, MESES)));
  }
  await bd.batch(lista);
}
