# 0007. Verificación del formulario con Turnstile

Fecha: 2026-12-25. Estado: Aceptada en el código, pendiente de activar en la cuenta.

> **Antes de desplegar esta versión hay que configurar Turnstile.** La maqueta publicada envía
> correo real. Sin la clave de sitio y el secreto, esta versión **deja de enviar**: responde 502 y
> ofrece WhatsApp. Los pasos están abajo.

## Contexto

Con las claves de Resend puestas se usaba el verificador simulado, cuyo pase viaja en el HTML
(SEC-001 en [seguridad](../seguridad.md)).

## Decisión

- `src/lib/contacto/turnstile.ts` pregunta a `siteverify` solo desde el servidor. Exige
  `success`, el dominio de `SITIO.url` y la acción `contacto`. No manda la IP, no registra nada y
  ante cualquier error rechaza.
- El secreto `TURNSTILE_SECRETO` es del Worker. La clave de sitio es pública y se fija al compilar
  con `PUBLIC_TURNSTILE_CLAVE_SITIO`, como el resto de la configuración de compilación. Sin ella
  las compilaciones locales y las pruebas siguen en modo simulado.
- Modos, siempre fallando cerrado:

  | Correo real (dos claves de Resend) | Turnstile (clave y secreto) | Resultado                     |
  | ---------------------------------- | --------------------------- | ----------------------------- |
  | Sí                                 | Completo                    | Verifica y envía              |
  | Sí                                 | Falta algo                  | 502, registro `sin_turnstile` |
  | No, en maqueta                     | Nada                        | Simulación marcada            |
  | No, en maqueta                     | Completo                    | Verifica y simula el envío    |
  | Cualquier otra combinación         |                             | 502                           |

- El código de Cloudflare se pide al usar el formulario, no al abrir la página, y no depende de la
  elección de cookies: es una medida de seguridad, no de análisis. Cada token se usa una vez.
- La clave de idempotencia de Resend es la huella SHA-256 del correo y de la hora en curso. Un
  reintento de la misma consulta no duplica el correo. Resend conserva las claves 24 horas
  ([documentación](https://resend.com/docs/dashboard/emails/idempotency-keys), consultada el
  2026-12-25).

## Activación, solo el propietario

1. En Cloudflare, **Turnstile**, **Add widget**: dominio `mockup-estudio-juridico.dinovance.cl`,
   modo **Managed**, sin pre-clearance. Guarda la clave de sitio y el secreto.
2. En el Worker `estudio-sitio-web`, **Settings**, **Variables and Secrets**, agrega
   `TURNSTILE_SECRETO` como **Secret**. La versión publicada hoy lo ignora.
3. Compila con la clave de sitio: en Workers Builds, variable de compilación
   `PUBLIC_TURNSTILE_CLAVE_SITIO`. A mano, la misma variable delante de `npm run build` o de
   `npm run publicar`. Olvidarla en una sola compilación corta el envío.
4. Despliega y envía una consulta inventada.

No definas esa variable al correr `npm run verificar`: las pruebas del formulario esperan el modo
simulado.

## Límites

- Turnstile puede aceptar repeticiones casi simultáneas de un token, y una persona puede resolverlo
  muchas veces. El tope de 20 por hora y 80 por día sigue siendo necesario y se puede agotar.
- La clave de idempotencia cambia al cambiar la hora: un reintento en ese borde duplica el correo.
  Dos envíos idénticos dentro de la misma hora llegan una sola vez.
- El widget real, su aspecto, sus cookies y la política de contenido con él solo se comprueban con
  la cuenta.

## Consecuencias

- Sustituye al verificador simulado de la [decisión 0002](0002-adaptadores-simulados.md) cuando hay
  claves y cierra el riesgo descrito en la [decisión 0004](0004-correo-con-resend.md).
- Al pasar al dominio del Estudio hay que agregarlo al widget.
