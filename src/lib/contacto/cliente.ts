// Envío del formulario desde el navegador y traducción de la respuesta a estados.

import type { Errores } from './esquema';

/** Resultado posible de un envío, como unión de tipos. */
export type Envio =
  | { estado: 'exito'; simulado?: true }
  | {
      estado:
        | 'sin_conexion'
        | 'tiempo'
        | 'inesperado'
        | 'demasiado_larga'
        | 'tipo_no_admitido'
        | 'no_disponible';
    }
  | { estado: 'validacion'; errores: Errores }
  | { estado: 'rechazado' | 'fallo'; mensaje: string | undefined }
  // El mensaje solo viene cuando el límite lo puso el propio servicio.
  | { estado: 'limite'; mensaje?: string };

// Forma esperada del JSON que devuelve el servicio.
type Cuerpo = { ok?: unknown; simulado?: unknown; errores?: Errores };

/** Envía la consulta y resume la respuesta en un estado que el formulario sabe mostrar. */
export async function enviarConsulta(
  datos: unknown,
  { pedir, limiteMs }: { pedir: typeof fetch; limiteMs: number },
): Promise<Envio> {
  const senal = AbortSignal.timeout(limiteMs);
  let respuesta: Response;
  let cuerpo: Cuerpo | null;
  try {
    respuesta = await pedir('/api/contacto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
      signal: senal,
    });
    // La infraestructura (proxy, CDN) puede responder con HTML: eso no es un error del formulario.
    cuerpo = await respuesta
      .json()
      .then((valor) => (valor ?? {}) as Cuerpo)
      .catch(() => null);
  } catch (error) {
    if (senal.aborted) return { estado: 'tiempo' };
    // Por nombre: el error puede venir de otro contexto de ejecución.
    return { estado: (error as Error).name === 'TypeError' ? 'sin_conexion' : 'inesperado' };
  }

  // Estos códigos los puede generar la infraestructura sin pasar por el servicio.
  const { status } = respuesta;
  if (status === 413) return { estado: 'demasiado_larga' };
  if (status === 415) return { estado: 'tipo_no_admitido' };
  if (status === 429) {
    const mensaje = cuerpo?.errores?.['general'];
    return { estado: 'limite', ...(mensaje && { mensaje }) };
  }
  if (cuerpo === null) return { estado: 'no_disponible' };

  if (status === 200 && cuerpo.ok === true) {
    return { estado: 'exito', ...(cuerpo.simulado === true && { simulado: true as const }) };
  }
  if (status === 400 && cuerpo.errores) return { estado: 'validacion', errores: cuerpo.errores };
  if (status === 403) return { estado: 'rechazado', mensaje: cuerpo.errores?.['general'] };
  if (status === 502 && cuerpo.errores?.['general']) {
    return { estado: 'fallo', mensaje: cuerpo.errores['general'] };
  }
  if ([500, 502, 503, 504].includes(status)) return { estado: 'no_disponible' };
  return { estado: 'inesperado' };
}
