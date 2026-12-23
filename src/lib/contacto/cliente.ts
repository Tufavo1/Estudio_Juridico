import type { Errores } from './esquema';

export type Envio =
  | { estado: 'exito' | 'sin_conexion' | 'tiempo' | 'inesperado' }
  | { estado: 'validacion'; errores: Errores }
  | { estado: 'rechazado' | 'fallo'; mensaje: string | undefined };

type Cuerpo = { ok?: unknown; errores?: Errores };

/** Envía la consulta y resume la respuesta en un estado que el formulario sabe mostrar. */
export async function enviarConsulta(
  datos: unknown,
  { pedir, limiteMs }: { pedir: typeof fetch; limiteMs: number },
): Promise<Envio> {
  const senal = AbortSignal.timeout(limiteMs);
  let respuesta: Response;
  let cuerpo: Cuerpo;
  try {
    respuesta = await pedir('/api/contacto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
      signal: senal,
    });
    cuerpo = ((await respuesta.json()) ?? {}) as Cuerpo;
  } catch (error) {
    if (senal.aborted) return { estado: 'tiempo' };
    // Por nombre: el error puede venir de otro contexto de ejecución.
    return { estado: (error as Error).name === 'TypeError' ? 'sin_conexion' : 'inesperado' };
  }

  if (respuesta.status === 200 && cuerpo.ok === true) return { estado: 'exito' };
  if (respuesta.status === 400 && cuerpo.errores) {
    return { estado: 'validacion', errores: cuerpo.errores };
  }
  if (respuesta.status === 403)
    return { estado: 'rechazado', mensaje: cuerpo.errores?.['general'] };
  if (respuesta.status === 502) return { estado: 'fallo', mensaje: cuerpo.errores?.['general'] };
  return { estado: 'inesperado' };
}
