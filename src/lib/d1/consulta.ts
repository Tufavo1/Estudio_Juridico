// Consultas a D1 desde la compilación, por su API, con una clave que solo puede leer.

export type Fila = Record<string, unknown>;
export type Consultar = (sql: string, parametros?: unknown[]) => Promise<Fila[]>;

type Entorno = Record<string, string | undefined>;
type Respuesta = {
  success?: boolean;
  errors?: { message?: string }[];
  result?: { success?: boolean; results?: Fila[] }[];
};

const VARIABLES = ['CLOUDFLARE_ACCOUNT_ID', 'D1_BASE_ID', 'D1_TOKEN'] as const;
const LIMITE_MS = 30_000;

/** La clave viaja solo en la cabecera y nunca aparece en los mensajes de error. */
export function consultaRest(env: Entorno, pedir: typeof fetch = fetch): Consultar {
  const faltan = VARIABLES.filter((nombre) => !env[nombre]);
  if (faltan.length > 0) {
    throw new Error(`Faltan variables para leer la base: ${faltan.join(', ')}.`);
  }
  const [cuenta, base, clave] = VARIABLES.map((nombre) => env[nombre]!);
  const url = `https://api.cloudflare.com/client/v4/accounts/${cuenta}/d1/database/${base}/query`;

  return async (sql, parametros = []) => {
    const respuesta = await pedir(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json' },
      body: JSON.stringify({ sql, params: parametros.map(String) }),
      signal: AbortSignal.timeout(LIMITE_MS),
    });
    const cuerpo = (await respuesta.json().catch(() => null)) as Respuesta | null;
    const detalle = cuerpo?.errors?.map((e) => e.message).join(', ') ?? '';
    if (!respuesta.ok || cuerpo?.success === false) {
      throw new Error(`La API de D1 respondió ${respuesta.status}. ${detalle}`);
    }
    const filas = cuerpo?.result?.[0]?.results;
    if (!Array.isArray(filas)) throw new Error('La API de D1 dio una respuesta inesperada.');
    return filas;
  };
}
