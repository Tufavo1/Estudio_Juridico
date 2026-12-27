// Lo que el panel usa de la base D1. Se declara aquí para no depender de los tipos de todo Workers.

export type Sentencia = {
  bind(...valores: unknown[]): Sentencia;
  all<F = Record<string, unknown>>(): Promise<{ results: F[] }>;
};
export type Base = {
  prepare(sql: string): Sentencia;
  batch<F = Record<string, unknown>>(lista: Sentencia[]): Promise<{ results: F[] }[]>;
};
export type Fila = Record<string, unknown>;

export const sql = (bd: Base, texto: string, ...valores: unknown[]) =>
  bd.prepare(texto).bind(...valores);

export const filas = async (bd: Base, texto: string, ...valores: unknown[]) =>
  (await sql(bd, texto, ...valores).all()).results;

export const una = async (bd: Base, texto: string, ...valores: unknown[]) =>
  (await filas(bd, texto, ...valores))[0] as Fila | undefined;

/** La base guarda UTC sin marca. Hacia fuera siempre en ISO 8601. */
export const iso = (columna: string) => `strftime('%Y-%m-%dT%H:%M:%SZ', ${columna})`;

/** Anota quién hizo qué. Nunca lleva el contenido. */
export const anotar = (bd: Base, correo: string, accion: string, objeto = '') =>
  filas(
    bd,
    'INSERT INTO actividad (correo, accion, objeto) VALUES (?1, ?2, ?3)',
    correo,
    accion,
    objeto,
  );
