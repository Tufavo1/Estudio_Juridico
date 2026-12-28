# Pendientes técnicos

## Debe entregar el Estudio

Está en [lo que necesitamos del Estudio](../estudio/que-necesitamos-del-estudio.md).

## Falta para producción

- Turnstile está configurado en la maqueta desde el 2026-12-27
  ([decisión 0007](decisiones/0007-verificacion-con-turnstile.md)). Falta confirmar con una consulta
  inventada que el correo llegue, y revisar el widget, sus cookies y la política de contenido para
  completar ese punto en la privacidad.
- Correo al Estudio: hoy el envío real llega a Dinovance por Resend
  ([decisión 0004](decisiones/0004-correo-con-resend.md)). Falta el dominio verificado y la
  dirección del Estudio.
- Regla de límite de la zona en Cloudflare
  ([publicación](publicacion.md#regla-de-límite-de-la-zona-opcional)).
- Publicación del panel propio ([publicación](publicacion.md)).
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
con envío simulado (y el real y Turnstile con servicios falsos) y sus errores, menú de accesibilidad, aviso de cookies, encabezados de seguridad, ausencia de
cookies propias, robots.txt, mapa del sitio y `noindex`, recorridos completos (`recorridos.test.mjs`).

Solo se puede comprobar publicado: entrega real del correo, verificación real de Turnstile,
límite de solicitudes de Cloudflare y bloqueo de bots de IA del panel, cookies y encabezados que
añada Cloudflare, Cloudflare Access para el panel, el comportamiento de
`_headers` en redirecciones, Lighthouse sobre el dominio real y el SEO sin `noindex`.

## Panel, pendiente

- Probar el ingreso real con Access, la salida, el 401 y la revocación. Nada de esto está probado.
- **DT-03, abierto, para el ciclo 14.** Tras restaurar la base, el panel puede decir que el sitio está al
  día sin estarlo, porque compara números de versión y no contenido. Requiere una migración
  ([detalle](ciclos/ciclo-ux-adaptativa.md)).
- La biblioteca recibe todos los metadatos y la paginación es solo visual.
- Medir la CPU en Cloudflare. El margen al restaurar y al publicar en frío es estrecho
  ([12.15](ciclos/ciclo-12.md)).
- El panel no sabe si una compilación falló. Requiere autorizar más permisos
  ([publicación](publicacion.md#saber-si-la-compilación-falló)).
- Un editor puede crear entradas sin tope ([seguridad](seguridad.md)). Riesgo bajo.

## Solo las ejecuta el propietario

- Publicar el panel siguiendo [publicación](publicacion.md): base, Access para `/admin`, secretos y
  Workers Builds.
- Comprobar en la versión publicada: que Cloudflare ya no inserte su script y
  que las páginas sigan llegando comprimidas ([seguridad](seguridad.md)).
- Antes de abrir la maqueta al público: comprobar SEC-001 publicado y tener la base, sin la que no hay
  tope de envíos.
- GitHub Actions agotó los minutos de diciembre y los recupera el 2027-01-01. Hasta entonces se revisa
  con `npm run verificar`. Decidir si se omiten las pruebas en navegador cuando solo cambian
  documentos.
- Decidir si el formulario admite teléfonos fijos o extranjeros. Hoy solo celulares chilenos.

## Requiere una persona

- Recorrido con lector de pantalla: NVDA, VoiceOver y TalkBack, incluido el menú de accesibilidad.
- Probar el menú de accesibilidad y el menú móvil en teléfonos reales.
- Prueba en un teléfono Android y en un iPhone, y en Safari.
- Uso del panel por un socio.
- Permisos de las cuentas y verificación en dos pasos.
