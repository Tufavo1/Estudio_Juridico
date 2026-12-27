# 0003. Administración en producción

Fecha: 2026-12-24. Estado: Reemplazada por la
[decisión 0005](0005-contenido-en-d1-y-compilacion-al-publicar.md).

## Contexto

El panel de contenido (Keystatic) solo existe en desarrollo local: la compilación pública no
incluye `/keystatic` ni `/api/keystatic`, y ambas responden 404 (lo verifica
`tests/e2e/seguridad-sitio.test.mjs`). Hoy no hay administración en producción y el sitio no
tiene cuentas, sesiones ni cookies propias.

## Decisión

1. Mientras no haya Cloudflare conectado, no se publica ningún panel. El contenido se edita en
   local y se publica con un commit.
2. Para administrar en producción, la opción recomendada es Cloudflare Access delante de
   `/keystatic` y `/api/keystatic`, con Keystatic en modo GitHub. Access es un proxy de
   autenticación: tras iniciar sesión emite un JWT que viaja en la cookie `CF_Authorization` y en
   el encabezado `Cf-Access-Jwt-Assertion`.
3. Como defensa en profundidad, el Worker valida ese encabezado antes de atender esas rutas:
   firma RS256 con las claves públicas del equipo, `iss` igual al dominio del equipo, `aud` que
   contenga la etiqueta AUD de la aplicación, `exp` vigente y `nbf` no futuro. Las claves se piden
   en tiempo de ejecución a `https://<equipo>.cloudflareaccess.com/cdn-cgi/access/certs`, usando
   `kid` contra `public_certs`; no se copian al código, porque Access rota la clave cada unas seis
   semanas.
4. Sin acceso válido, esas rutas siguen respondiendo 404, no 401, para no anunciar que existen.
5. No se construye un inicio de sesión propio, ni JWT propios, ni contraseñas.

## Por qué no un inicio de sesión propio

- Es superficie de ataque nueva (contraseñas, recuperación, fuerza bruta, sesiones) para un sitio
  que hoy no guarda nada de nadie.
- Cloudflare Access ya ofrece proveedor de identidad, segundo factor, políticas por persona y
  registro de accesos, sin código que mantener.
- La validación en el Worker evita depender solo de la configuración del panel de Cloudflare: si
  alguien desactiva la política por error, el Worker sigue cerrando la puerta.

## Notas

- La cookie `CF_Authorization` la pone Cloudflare, no el sitio. Su documentación indica que con
  `SameSite=Strict` pueden darse bucles de redirección y recomienda `None` o `Lax`; por eso la
  regla "Secure, HttpOnly y SameSite=Strict" de las pruebas rige para cookies que ponga el sitio,
  no para la de Access. Cuando se conecte, esa cookie se activa con `HttpOnly` y `Lax`.
- Qué falta: dominio y cuenta de Cloudflare, aplicación Access, etiqueta AUD, variables del
  Worker (dominio del equipo y AUD), Keystatic en modo GitHub (con su aplicación de GitHub), y
  una prueba que fije el 404 sin JWT y el acceso con un JWT de prueba firmado localmente.

## Fuentes (vigentes al 2026-12-24)

- Cloudflare, "Validate JWTs":
  https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- Cloudflare, "Application token" (CF_Authorization):
  https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/
