// Verificación de persona con Cloudflare Turnstile. Solo se ejecuta en el servidor.

// Acción que el formulario declara al pedir el token y que la verificación exige de vuelta.
export const ACCION = 'contacto';

const DIRECCION = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

// Secreto del widget, dominio del sitio y, en las pruebas, un fetch falso.
export type ConfiguracionTurnstile = { secreto: string; hostname: string; pedir?: typeof fetch };

type Respuesta = { success?: unknown; hostname?: unknown; action?: unknown } | null;

/**
 * Pregunta a Cloudflare si el token es válido para este sitio y este formulario. No manda la IP de
 * quien envía, no escribe nada en registros y ante cualquier duda responde que no.
 */
export function crearVerificadorTurnstile({ secreto, hostname, pedir }: ConfiguracionTurnstile) {
  return async (token: string, senal: AbortSignal): Promise<boolean> => {
    // Sin `this`: en Workers, `fetch` llamado como método de otro objeto lanza un error.
    const enviar = pedir ?? fetch;
    try {
      const respuesta = await enviar(DIRECCION, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: secreto, response: token }),
        signal: senal,
      });
      if (!respuesta.ok) return false;
      const dicho = (await respuesta.json()) as Respuesta;
      return dicho?.success === true && dicho.hostname === hostname && dicho.action === ACCION;
    } catch {
      return false;
    }
  };
}
