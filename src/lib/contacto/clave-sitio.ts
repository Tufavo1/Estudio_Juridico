// Clave pública del widget de Turnstile, fijada al compilar. No es un secreto. Vacía, el formulario
// no carga nada de Cloudflare y solo admite el envío simulado.

export const CLAVE_SITIO: string = import.meta.env.PUBLIC_TURNSTILE_CLAVE_SITIO ?? '';
