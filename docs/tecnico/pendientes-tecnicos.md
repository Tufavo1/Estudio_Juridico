# Pendientes técnicos

## Debe entregar el Estudio

Está en [lo que necesitamos del Estudio](../estudio/que-necesitamos-del-estudio.md).

## Falta para producción

- Verificación con Turnstile: claves, adaptador y componente en la página.
- Correo al Estudio: hoy el envío real llega a Dinovance por Resend
  ([decisión 0004](decisiones/0004-correo-con-resend.md)). Falta el dominio verificado y la
  dirección del Estudio.
- Límite de solicitudes en Cloudflare.
- Panel con GitHub e inicio de sesión, incluido en la publicación.
- Decidir los registros de la plataforma, que pueden guardar la dirección IP.
- Antes de pasar a producción, obligatorio y en este orden: (1) reemplazar **todos** los datos
  ficticios (datos legales, correo, domicilio, horario, personas, textos, artículos, testimonios e
  imágenes) por datos reales autorizados; (2) cambiar `SITIO.url` y el dominio de
  `cloudflare.config.ts` del subdominio de la maqueta al dominio del Estudio; (3) poner `maqueta`
  en `false` en `src/lib/sitio.ts`, que quita el `noindex` y el aviso de ejemplo; (4) borrar la
  línea `X-Robots-Tag: noindex` de `public/_headers` (la prueba PU-21 falla hasta que coincida);
  (5) comprobar `/robots.txt` y `/sitemap-0.xml` en la dirección publicada.
- Decisión del Estudio ya tomada: se bloquean los rastreadores de IA (lista en `src/lib/robots.ts`).
  Pendiente solo si quiere revisar la lista (por ejemplo, volver a permitir los de búsqueda IA).
- Las redirecciones de barra final (`/ruta/` a `/ruta`) las genera el servidor y no llevan los
  encabezados de `_headers`. Sin cuerpo útil ni riesgo conocido; comprobar en Cloudflare si esos
  encabezados se aplican allí.
- Revisión jurídica, fotografías y logo: los entrega el Estudio (ver arriba).
- Actualizar las pruebas que esperan el contenido de ejemplo.
- Repetir Lighthouse y las pruebas de seguridad sobre la dirección publicada.
- Quitar los `overrides` de `package.json` cuando las dependencias directas traigan las versiones
  corregidas ([seguridad](seguridad.md)).

## Qué funciona de punta a punta en local y qué solo se prueba en producción

Comprobado en local (vista previa, Chrome y Firefox, con y sin JavaScript): navegación, formulario
con envío simulado (y el real con un servicio falso) y sus errores, menú de accesibilidad, aviso de cookies, encabezados de seguridad, ausencia de
cookies propias, robots.txt, mapa del sitio y `noindex`, recorridos completos (`recorridos.test.mjs`).

Solo se puede comprobar publicado: entrega real del correo, verificación real de Turnstile,
límite de solicitudes de Cloudflare y bloqueo de bots de IA del panel, cookies y encabezados que
añada Cloudflare, Cloudflare Access para el panel (decisión 0003), el comportamiento de
`_headers` en redirecciones, Lighthouse sobre el dominio real y el SEO sin `noindex`.

## Solo las ejecuta el propietario

- Administrador en producción: Cloudflare Access delante de `/keystatic` y Keystatic en modo
  GitHub. Ver [`decisiones/0003-administracion-en-produccion.md`](decisiones/0003-administracion-en-produccion.md)
  y la [guía del panel](../estudio/guia-panel.md). No está implementado.
- Comprobar publicado, después de desplegar el ciclo 10: que Cloudflare ya no inserte su script y
  que las páginas sigan llegando comprimidas ([seguridad](seguridad.md)).
- Antes de abrir la maqueta al público: resolver SEC-001.

## Requiere una persona

- Recorrido con lector de pantalla: NVDA, VoiceOver y TalkBack, incluido el menú de accesibilidad.
- Probar el menú de accesibilidad y el menú móvil en teléfonos reales.
- Prueba en un teléfono Android y en un iPhone.
- Uso del panel por un socio.
- Permisos de las cuentas y verificación en dos pasos.
