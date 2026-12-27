// Habla con el servidor. Los errores llegan con un mensaje listo para mostrar.

export type Problema = { donde: string; campo: string; mensaje: string };

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
    readonly problemas: Problema[] = [],
  ) {
    super(mensaje);
  }
}

type Opciones = { metodo?: string; json?: unknown; archivo?: Blob };

export type Perdida = 'sesion' | 'acceso';
let avisarPerdida: (tipo: Perdida) => void = () => {};
/** Quién se entera cuando la sesión termina o la cuenta queda sin acceso. */
export const alPerderAcceso = (avisar: (tipo: Perdida) => void) => {
  avisarPerdida = avisar;
};

const SESION_TERMINADA = 'Tu sesión terminó. Lo que escribiste sigue aquí.';

const SIN_CONEXION =
  'No hay conexión. Lo que escribiste sigue aquí. Revisa internet e intenta de nuevo.';
const SIN_COMPLETAR = 'No pudimos completar la acción. Recarga la página e intenta de nuevo.';

function sesionTerminada(): never {
  avisarPerdida('sesion');
  throw new ErrorApi(401, SESION_TERMINADA);
}

/** Baja un archivo con la misma revisión de sesión, para no guardar un error en su lugar. */
export async function descargar(ruta: string) {
  const respuesta = await fetch(ruta, {
    redirect: 'manual',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  }).catch(() => {
    throw new ErrorApi(0, SIN_CONEXION);
  });
  if (respuesta.type === 'opaqueredirect' || respuesta.redirected || respuesta.status === 401) {
    sesionTerminada();
  }
  if (!respuesta.ok) {
    const datos = (await respuesta.json().catch(() => null)) as {
      mensaje?: string;
      sinAcceso?: boolean;
    } | null;
    if (respuesta.status === 403 && datos?.sinAcceso) avisarPerdida('acceso');
    throw new ErrorApi(respuesta.status, datos?.mensaje ?? SIN_COMPLETAR);
  }
  return {
    archivo: await respuesta.blob(),
    nombre: /filename="([^"]+)"/.exec(respuesta.headers.get('content-disposition') ?? '')?.[1],
  };
}

export async function pedir<T>(
  ruta: string,
  { metodo = 'GET', json, archivo }: Opciones = {},
): Promise<T & { codigo: number }> {
  const cambia = metodo !== 'GET';
  let respuesta: Response;
  try {
    respuesta = await fetch(ruta, {
      method: metodo,
      // Una redirección es el ingreso de Access: se detecta en vez de seguirla.
      redirect: 'manual',
      headers: {
        // Con esta cabecera Access responde 401 en vez de redirigir.
        'X-Requested-With': 'XMLHttpRequest',
        ...(cambia && { 'X-Panel': '1', 'Content-Type': archivo?.type ?? 'application/json' }),
      },
      ...(cambia && { body: archivo ?? JSON.stringify(json ?? {}) }),
    });
  } catch {
    throw new ErrorApi(0, SIN_CONEXION);
  }
  const redirigida = respuesta.type === 'opaqueredirect' || respuesta.redirected;
  const datos = (await respuesta.json().catch(() => null)) as
    (T & { mensaje?: string; problemas?: Problema[]; sinAcceso?: boolean }) | null;
  // Una falla del servidor sin JSON no significa que la sesión haya terminado.
  if (redirigida || respuesta.status === 401 || (!datos && respuesta.status < 500)) {
    sesionTerminada();
  }
  if (respuesta.status === 403 && datos?.sinAcceso) avisarPerdida('acceso');
  if (!respuesta.ok || !datos) {
    throw new ErrorApi(respuesta.status, datos?.mensaje ?? SIN_COMPLETAR, datos?.problemas);
  }
  return { ...datos, codigo: respuesta.status };
}
