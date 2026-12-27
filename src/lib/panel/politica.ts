// Mantiene el correo en la política de Cloudflare Access, si hay un token para hacerlo. La tabla de
// usuarios manda igual: esto solo abre o cierra la puerta de entrada.

export type EntornoPolitica = {
  ACCESS_API_TOKEN?: string;
  ACCESS_CUENTA_ID?: string;
  ACCESS_POLITICA_ID?: string;
};

export type Acceso = { sincronizado: boolean; mensaje: string };

type Regla = { email?: { email: string } };
type Politica = Record<string, unknown> & { decision: string; include: Regla[] };

// Campos que la API informa pero no acepta de vuelta.
const SOLO_LECTURA = ['id', 'uid', 'created_at', 'updated_at', 'reusable', 'app_count'];

export async function sincronizar(
  env: EntornoPolitica,
  pedir: typeof fetch,
  correo: string,
  accion: 'agregar' | 'quitar',
): Promise<Acceso> {
  const { ACCESS_API_TOKEN: token, ACCESS_CUENTA_ID: cuenta, ACCESS_POLITICA_ID: id } = env;
  const aMano =
    accion === 'agregar'
      ? 'Agrega el correo en la política del panel en Cloudflare Access. La cuenta se activa sola en su primer ingreso.'
      : 'Quita el correo de la política del panel en Cloudflare Access.';
  const pendiente = { sincronizado: false, mensaje: aMano };
  if (!token || !cuenta || !id) return pendiente;

  const direccion = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cuenta)}/access/policies/${encodeURIComponent(id)}`;
  async function api(opciones: RequestInit = {}) {
    const respuesta = await pedir(direccion, {
      ...opciones,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    const cuerpo = (await respuesta.json()) as { success?: boolean; result?: Politica };
    if (!respuesta.ok || !cuerpo.success || !cuerpo.result) throw new Error('Sin respuesta');
    return cuerpo.result;
  }

  try {
    const actual = await api();
    // Nunca se edita una política que no sea de permitir.
    if (actual.decision !== 'allow') return pendiente;
    const esEste = (regla: Regla) => regla.email?.email.toLowerCase() === correo;
    const esta = actual.include.some(esEste);
    if (esta !== (accion === 'agregar')) {
      const include = esta
        ? actual.include.filter((regla) => !esEste(regla))
        : [...actual.include, { email: { email: correo } }];
      if (include.length === 0) return pendiente;
      const nueva = Object.fromEntries(
        Object.entries(actual).filter(([campo]) => !SOLO_LECTURA.includes(campo)),
      );
      await api({ method: 'PUT', body: JSON.stringify({ ...nueva, include }) });
    }
    return { sincronizado: true, mensaje: 'Cloudflare Access quedó actualizado.' };
  } catch {
    return pendiente;
  }
}
