# Seguridad

Fecha de la revisión: 2026-12-25. El diagnóstico del sitio es del 2026-12-24 y las pruebas del
panel del 2026-12-25. Se vuelve a revisar antes de publicar.

## Dependencias con avisos

`npm audit` informaba 27 avisos en la primera revisión, 20 al empezar el ciclo 09 y 6 hasta el
ciclo 11 (5 altos y 1 moderado). Desde el 2026-12-25 informa **0**, con y sin las dependencias de
desarrollo.

### Cómo se cerraron los seis últimos

Venían todos de Newman, que ejecutaba las colecciones de Postman: `@faker-js/faker` (ejecución de
código en `helpers.fake`), `csv-parse` (reemplazo de prototipo) y los paquetes que los incluyen. No
llegaban al sitio, pero sí se instalaban en los equipos de desarrollo y en la integración continua.
La única corrección que ofrecía npm era bajar a Newman 4.6.1. Se reemplazó por
`tests/api/ejecutor.mjs`, con las mismas colecciones sin cambios: 32 solicitudes y 122
comprobaciones, igual que antes. Salieron 124 paquetes y ocho `overrides` que solo existían por él.

### Corregidos con `overrides`

| Paquete                              | Versión forzada     | De dónde viene      |
| ------------------------------------ | ------------------- | ------------------- |
| `semver`                             | 7.8.6               | Varias herramientas |
| `css-select`, `css-what`, `domutils` | 7.0.0, 8.1.0, 4.1.2 | `astro` → `svgo`    |

`css-select` 7 está fuera del rango que declara `svgo`. Lo cubre `tests/unit/svgo.test.ts`, y el
optimizador de SVG de Astro no está activado. Los `overrides` se quitan cuando las dependencias
directas traigan versiones corregidas.

No se debe ejecutar `npm audit fix --force`. Se comprobó el 2026-12-23: bajaba `astro`,
`@astrojs/cloudflare` y `newman`, que entonces se usaba, a versiones mayores anteriores y dejaba el árbol incoherente.

## Indexación y rastreadores

- `robots.txt` lo genera `src/lib/robots.ts`. `User-agent: *` permite todo (Googlebot, Bingbot y
  Applebot siguen indexando) y apunta a `${SITIO.url}/sitemap-index.xml`. No nombra rutas internas.
- Se permite rastrear aun en la maqueta: un `Disallow` impediría leer el `noindex`. Mientras
  `SITIO.maqueta` sea `true`, todas las páginas llevan `<meta name="robots" content="noindex">` y
  todas las respuestas `X-Robots-Tag: noindex` (también el mapa, el JSON y los errores). El
  encabezado sale de `encabezadosSeguridad()` y debe coincidir con `public/_headers` (PU-21).
- Se bloquea con `Disallow: /` a los rastreadores de IA, por decisión del Estudio:
  - Entrenamiento: GPTBot, Google-Extended, CCBot, ClaudeBot, Applebot-Extended,
    Meta-ExternalAgent, Amazonbot, Coherebot, Diffbot.
  - Búsqueda y asistentes: OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User,
    PerplexityBot, Perplexity-User.
- Nombres comprobados en la documentación del proveedor el 2026-12-24: OpenAI
  (developers.openai.com/api/docs/bots), Anthropic (support.claude.com, artículo 8896518), Google
  (developers.google.com/search/docs/crawling-indexing/google-common-crawlers), Apple
  (support.apple.com/119829), Meta (developers.facebook.com/docs/sharing/webmasters/web-crawlers),
  Amazon (developer.amazon.com/amazonbot), Common Crawl (commoncrawl.org/ccbot), Perplexity
  (docs.perplexity.ai/guides/bots), Diffbot (diffbot.com/docs/crawl/faq/robots-txt), Cohere
  (docs.cohere.com/docs/cohere-web-crawlers, que nombra `Coherebot`).
- Descartados por no tener documentación oficial que los confirme: `anthropic-ai` (el artículo de
  Anthropic solo nombra ClaudeBot, Claude-User y Claude-SearchBot), `Bytespider` y `cohere-ai`
  (Cohere documenta `Coherebot`). Documentados pero no pedidos, por si el Estudio quiere
  añadirlos: Meta-ExternalFetcher, Amzn-SearchBot, Amzn-User, Diffbot-User.
- Límites: `robots.txt` es una petición voluntaria; quien no la respeta no se frena así. OpenAI,
  Perplexity y Meta indican que los accesos pedidos por una persona (ChatGPT-User, Perplexity-User,
  Meta-ExternalFetcher) pueden no atender `robots.txt`. Bloquear los de búsqueda IA reduce la
  presencia del Estudio en respuestas de ChatGPT, Perplexity o Claude; se revierte quitando el
  nombre de la lista. Al conectar Cloudflare, el propietario puede activar además el bloqueo de
  bots de IA del panel; eso solo lo hace el propietario.
- Pruebas: `tests/unit/robots.test.ts`, `tests/e2e/indexacion.test.mjs`.

## Claves

`npm run secretos` revisa los archivos versionados y el historial, incluidas las claves de Resend.
La clave y el correo de destino son secretos del Worker y no están en el repositorio. No reemplaza
a Gitleaks, que se corre aparte.

## Controles comprobados

| Control                                                            | Prueba                                                                       |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Solo POST, y el origen debe ser el mismo sitio                     | `tests/e2e/seguridad.test.mjs`, `tests/unit/contacto-servicio.test.ts`       |
| Solo `application/json` y hasta 10 KB, leídos por partes           | `tests/unit/contacto-procesar.test.ts`, `tests/e2e/seguridad.test.mjs`       |
| Campo trampa: se descarta sin enviar                               | `tests/unit/contacto-procesar.test.ts`, `tests/unit/contacto-resend.test.ts` |
| Validación estricta, sin caracteres de control en nombre ni correo | `tests/unit/contacto-esquema.test.ts`, `tests/e2e/seguridad.test.mjs`        |
| Tiempo máximo de 5 s para verificar y enviar                       | `tests/unit/contacto-procesar.test.ts`, `tests/unit/contacto-resend.test.ts` |
| Los registros no llevan datos de la consulta                       | `tests/e2e/registros.test.mjs`                                               |
| Destinatario y remitente fijos; correo solo en texto plano         | `tests/unit/contacto-resend.test.ts`                                         |
| El mapa solo acepta direcciones de Google Maps                     | `tests/unit/contenido-esquemas.test.ts`                                      |
| Encabezados en páginas, recursos y 404                             | `tests/e2e/seguridad-sitio.test.mjs`                                         |
| Sin panel, muestra, configuración ni mapas de código               | `tests/e2e/seguridad-sitio.test.mjs`, `postman/humo.postman_collection.json` |
| Compilación sin rutas locales, comentarios ni contenido oculto     | `tests/e2e/salida.test.mjs`                                                  |

## Diagnóstico del ciclo 09

Registro histórico, anterior al panel. Las pruebas del panel están
[más abajo](#panel-pruebas-de-seguridad-subciclo-1210).

Fecha: 2026-12-24. Autorizado por el propietario. Las superficies y los controles están en el
[diagrama A3](diagramas/a3-datos-y-confianza.svg).

**Alcance.** Solo instancias propias en `127.0.0.1`, en modo simulado: la compilación de
producción en vista previa (puerto 4471) y un `astro dev` (4472). El servidor de desarrollo del
propietario solo se identificó por su puerto. No se probó nada publicado, ni denegación de
servicio ni fuerza bruta. No aplican hoy: autenticación, sesiones, SQL, carga de archivos, IDOR,
Bootstrap ni cookies, porque el sitio no los tiene.

### Herramientas

| Herramienta | Versión y resumen de la imagen (sha256) | Qué se hizo                                                                                                              | Resultado                                       |
| ----------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| Nmap        | 7.92                                    | `-sT -sV` en 4471 y 4472; `-sT` en 4321; `ss`                                                                            | Escuchan solo en 127.0.0.1                      |
| `npm audit` | npm del proyecto                        | Completo y `--omit=dev`                                                                                                  | 20 al empezar el ciclo, 6 hoy; 0 sin desarrollo |
| Gitleaks    | 8.30.1, `c00b6bd0aeb3`                  | 120 commits y 540 archivos (sin `Documentacion/`)                                                                        | Sin hallazgos, igual que `npm run secretos`     |
| Semgrep     | 1.189.0, `2408c330d17e`                 | `p/javascript`, `p/typescript`, `p/owasp-top-ten`; 107 reglas, 153 archivos; la carpeta `tests/` queda fuera por omisión | 0 hallazgos                                     |
| ZAP         | 2.17.1, `d0fa70b1d435`                  | Pasivo en las dos instancias; activo en la vista previa, máximo 10 minutos, 2 hilos, con `/api/contacto`                 | Ver alertas                                     |

Los informes en bruto quedan en `reports/seguridad/`, que no se versiona.

### Alertas de ZAP

| Alerta                                                    | Dónde                                 | Clasificación                         | Motivo                                                                        |
| --------------------------------------------------------- | ------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------- |
| Sin fichas anti-CSRF (CWE-352)                            | `/contacto`                           | Falso positivo                        | No hay sesión ni cookies; el servicio exige el mismo origen y JSON            |
| Sin CSP, `X-Frame-Options` y `nosniff` (CWE-693, 1021)    | Solo `astro dev`                      | Falso positivo                        | La vista previa de producción los envía; desarrollo escucha solo en 127.0.0.1 |
| Correo en la URL (CWE-598), informativa                   | `/muestra`, solo desarrollo           | Confirmado, informativo, sin corregir | El formulario de ejemplo del catálogo no declara `method`; no se publica      |
| Atributo controlable por el usuario (CWE-20), informativa | `/muestra`, `/contacto` en desarrollo | Falso positivo                        | Las páginas publicadas son estáticas y no reflejan parámetros                 |
| Comentarios y aplicación moderna, informativas            | Solo desarrollo                       | Falso positivo                        | Código de Vite y del panel                                                    |

El escaneo activo no informó fallos de inyección.

### SEC-001: con el correo real no se verifica a la persona

**Estado (2026-12-27): corregido y desplegado.** La maqueta publicada lleva Turnstile. Falta comprobarlo
en línea con una consulta inventada y un intento sin token.

Severidad **media** si se publica con claves y sin Access. Confirmado en el código (CWE-799 y
CWE-804): con las dos claves de Resend y `maqueta: true` se usaba el verificador simulado, cuyo pase
viaja en el HTML, y el origen lo puede escribir cualquier programa. Demostrado contra un Resend
falso: 120 solicitudes seguidas produjeron 120 envíos, más que la cuota diaria. No había exposición
de datos, y el destinatario y el remitente son fijos.

Corrección: el correo real exige Turnstile verificado en el servidor
([decisión 0007](decisiones/0007-verificacion-con-turnstile.md)). Pruebas:
`tests/unit/contacto-turnstile.test.ts`, `tests/unit/contacto-servicio.test.ts` y
`tests/e2e/turnstile.test.mjs`, todas con servicios falsos.

**Atención al desplegar:** sin `PUBLIC_TURNSTILE_CLAVE_SITIO` al compilar y `TURNSTILE_SECRETO` en
el Worker, el formulario deja de enviar y ofrece WhatsApp. El registro lo anota como
`sin_turnstile`.

### Límite de solicitudes

El formulario tiene un tope general de 20 envíos por hora y 80 por día, contado en D1 de forma
atómica, solo para solicitudes válidas y antes de llamar a Resend. No guarda IP. Al pasarlo
responde 429 y ofrece WhatsApp. Funciona solo con la base configurada, y si la base falla el envío
sigue. **La maqueta publicada no tiene base, así que hoy este tope no se aplica en línea.**

Protege la cuota diaria de correo, **no impide que alguien agote el tope** y deje sin formulario al
resto durante esa hora o ese día. Turnstile lo encarece, pero no lo elimina.

El plan gratuito de Cloudflare ofrece además **una sola regla** de límite por zona, contando por IP,
con ventana de 10 s y bloqueo de 10 s
([documentación](https://developers.cloudflare.com/waf/rate-limiting-rules/), consultada el
2026-12-25). Frena ráfagas y se comparte con el resto de `dinovance.cl`. Los pasos están en
[publicación](publicacion.md).

### STRIDE

| Amenaza                  | En este sitio                          | Control o estado                                            |
| ------------------------ | -------------------------------------- | ----------------------------------------------------------- |
| Suplantación             | Un programa imita al formulario        | Origen, campo trampa y Turnstile (SEC-001)                  |
| Manipulación             | Entradas hostiles, contenido del panel | Validación estricta; el panel está cerrado en línea         |
| Repudio                  | No se puede probar quién escribió      | Registro sin datos personales, por decisión                 |
| Divulgación              | Datos de la consulta, claves           | No se guarda ni se registra; secretos fuera del repositorio |
| Denegación de servicio   | Agotar cuota y bandeja                 | Turnstile y Access; en línea faltan el tope y la regla      |
| Elevación de privilegios | Panel de edición                       | Ver el modelo de amenazas del panel                         |

### Riesgos pendientes del propietario

- SEC-001: comprobar Turnstile en línea y mantener Access mientras sea maqueta.
- Turnstile puede aceptar repeticiones casi simultáneas de un token, y quien lo resuelva puede
  agotar el tope de envíos. Si la base falla, el tope no se aplica.
- Regla de límite de la zona, pendiente.
- Informativo: el nombre admite los separadores Unicode U+2028 y U+2029, que no son saltos de línea
  en el correo. No se probó contra Resend real.

### Solo se puede evaluar publicado

TLS y redirección a HTTPS, encabezados que agregue Cloudflare, Access, límite de solicitudes, envío
real por Resend, registros de la plataforma y un nuevo escaneo pasivo sobre el subdominio.

## Panel: modelo de amenazas (ciclo 11)

Servidor del panel en `src/lib/panel`. Contrato en [api-panel](api-panel.md). Diagramas:
[arquitectura](diagramas/a5-arquitectura-panel.svg),
[ingreso y permisos](diagramas/a6-ingreso-y-permisos.svg) y
[guardar y publicar](diagramas/a7-guardar-y-publicar.svg).

Al retirar Keystatic no hubo excepciones de la política de contenido que quitar: nunca se publicó.

Se protege el contenido del sitio, la lista de usuarios, la dirección de publicación, el token de
Access y la base. Entra por el mismo dominio, detrás de Cloudflare Access, y el Worker vuelve a
comprobarlo todo por su cuenta.

| Amenaza                    | Control                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Suplantación               | Token de Access con RS256, emisor, aplicación, vigencia y clave del equipo. Sin configuración, 404                  |
| Claves falsas              | Se releen como máximo una vez por minuto                                                                            |
| Pedidos desde otro sitio   | Cambios con Origin exacto, Sec-Fetch-Site, cabecera propia y tipo de contenido                                      |
| Inyección SQL              | Solo consultas con parámetros. La búsqueda no usa comodines                                                         |
| Código guardado            | La API responde JSON con nosniff. La pantalla usa texto y una política sin excepciones. El sitio limpia al compilar |
| Archivo disfrazado         | Se revisa el contenido y las medidas, SVG no entra y se sirve con su tipo real                                      |
| Datos en las fotos         | Se rechazan datos de cámara en JPEG, PNG y WebP                                                                     |
| Cuerpos gigantes           | Límite por ruta contando los bytes recibidos                                                                        |
| Pisar cambios              | Revisión esperada en cada edición                                                                                   |
| Escalar permisos           | Una sola tabla de permisos, rol leído en cada solicitud, lo no declarado no existe                                  |
| Quedar sin administrador   | La condición va dentro de la misma sentencia                                                                        |
| Publicar lo reservado      | Los datos del estudio los aprueba solo quien administra, con la condición en la sentencia que registra              |
| Publicar sin aprobación    | La compilación lee la versión aprobada, no el estado actual de la base                                              |
| Borrado irreversible       | Las imágenes pasan por una papelera y el borrado definitivo es solo de quien administra                             |
| Fuga de la publicación     | La dirección es un secreto y no sale en respuestas, registros ni errores                                            |
| Repudio                    | Registro de ingresos y cambios, sin contenido, 12 meses                                                             |
| Ingreso de desarrollo      | Entrada aparte, solo responde en el propio equipo, y una prueba revisa que no esté en lo publicado                  |
| Otra aplicación de Access  | El Worker exige la AUD de la aplicación del panel: un token de la del dominio no sirve                              |
| Sesión olvidada abierta    | Cerrar sesión está en el menú de cuenta. La pantalla y la API responden con `no-store` y el botón atrás recarga     |
| Sesión vencida al escribir | Ante 401, redirección o una página en vez de datos se avisa sin borrar lo escrito                                   |
| Redirección abierta        | La salida local solo acepta direcciones del mismo origen                                                            |

Riesgos que quedan:

- Antes de la primera aprobación la compilación lee el estado actual. Es el caso de instalación, que
  compila el propietario.
- El historial guarda 30 versiones por entrada: quien edita puede desplazar las antiguas guardando
  muchas veces. La descripción de una imagen y el orden no tienen historial.
- Restaurar una imagen desde un respaldo, que es de quien administra, cambia sus archivos sin pasar
  por una aprobación.
- El token para sincronizar Access usa el permiso de cuenta **Access: Policies Write**, el menor que
  admite la [documentación](https://developers.cloudflare.com/api/resources/zero_trust/subresources/access/subresources/policies/methods/update/)
  (consultada el 2026-12-25). Alcanza a todas las políticas de la cuenta: quien lo robe puede abrir
  o cerrar otras aplicaciones. Es opcional. Sin él los correos se agregan a mano.
- Dos cambios de usuarios a la vez pueden dejar la política de Access con uno solo aplicado. La tabla
  de usuarios manda igual.
- `/api/admin` no tiene límite propio y queda detrás de Access. El binding de límite de Workers no
  dice en su documentación que esté en el plan gratuito
  ([binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/),
  [precios](https://developers.cloudflare.com/workers/platform/pricing/), consultadas el 2026-12-25),
  así que no se usa.
- Una sesión de Access robada vale hasta que vence. Suspender al usuario la corta de inmediato.
- Cerrar sesión revoca la sesión de Access en todas sus aplicaciones y borra la cookie de esta. La
  [documentación](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/)
  indica que los tokens ya emitidos tardan de 20 a 30 segundos en dejar de aceptarse, así que la
  revocación no es instantánea.
- El ingreso, el retorno de la salida, el 401 y la revocación solo se pueden comprobar en Cloudflare
  real. Siguen pendientes.
- Los datos de cámara dentro de un AVIF no se revisan.
- Un correo autorizado que queda `pendiente` se activa solo al entrar con un token válido. Por eso
  quitarlo de la lista o suspenderlo es la forma de retirar el acceso.

### Visitas y respaldo

| Amenaza                       | Control                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| Cifras infladas por programas | Origen propio, solo páginas existentes, robots evidentes fuera y 5.000 sucesos por día |
| Agotar la cuota de D1         | 100 valores distintos por tipo y día, cuerpo de 1 KB, borrado a los 13 meses           |
| Identificar a quien visita    | No se guarda ni registra IP, agente ni identificador. Solo sumas por día               |
| Fórmulas en el CSV            | Las celdas que empiezan como fórmula llevan una comilla delante                        |
| Copia de respaldo manipulada  | Solo quien administra, con las mismas reglas de contenido e imagen que al guardar      |

Las cifras son aproximadas: cualquiera puede escribir un origen y sumar visitas hasta el tope, y un
robot que se presente como navegador se cuenta. El tope de sucesos no evita las 100.000 solicitudes
diarias del plan gratuito.

## Panel: publicación efectiva (subciclo 12.14)

- Del deploy hook solo se guarda el identificador de la compilación (`build_uuid`), si tiene forma
  de UUID, o un motivo de una lista cerrada (`sin_respuesta` o `rechazada`). No se guarda la
  respuesta ni el error, que podrían llevar la dirección secreta.
- Quién pidió cada publicación solo lo ve administración.
- Lo reservado cuenta como aprobado solo cuando el deploy hook contestó.
- Volver a publicar tras un Rollback es solo de administración, con confirmación.
- Si el sitio muestra un número mayor que el de la base, el estado es `sin_verificar`.

## Panel: pruebas de seguridad (subciclo 12.10)

Fecha: 2026-12-25. Sobre una instancia local aislada (`127.0.0.1:8799`), con base propia y sin claves
de correo ni deploy hook. No se probó nada publicado. El ingreso es el simulado, así que no evalúa
Access.

| Herramienta | Qué se hizo                                                                            | Resultado                                              |
| ----------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Nmap 7.92   | Puerto del panel                                                                       | Solo ese puerto. Cerrado desde la IP de red del equipo |
| OWASP ZAP   | Imagen oficial, 34 peticiones: páginas, API de lectura y de cambios, con origen válido | Ver abajo                                              |
| Semgrep     | Versión final del ciclo: 164 reglas, 287 archivos. Antes, en el 12.4: 263 archivos     | 0 hallazgos                                            |
| Gitleaks    | Versión final del ciclo y la del 12.4                                                  | Un falso positivo en el manifiesto que genera Astro    |

Cobertura de ZAP:

- Pasada 1, con administrador, editor y anónimo: el escaneo activo se cortó a los 8 minutos. Es
  **parcial**.
- Pasada 2, con administrador: completa en 2 min 38 s.
- Pasada 3, con editor y anónimo a la vez, sobre la versión con Turnstile y publicación efectiva y
  una base nueva: completas en 9 min 45 s y 11 min 53 s. Sin avisos distintos. Después, la base pasó
  `integrity_check`, no había usuarios nuevos y los datos del estudio seguían en su revisión inicial.

| Hallazgo                                                 | Clasificación  | Evidencia                                                                                                                                                                             | Acción                                     |
| -------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Path Traversal (alto, confianza baja) en la salida local | Falso positivo | `/cdn-cgi/access/logout` es la salida simulada de `src/dev/panel-local.ts`. Responde 303 siempre al mismo origen con `//example.com`, `/\example.com`, `javascript:` y salto de línea | Ninguna. No existe en lo publicado         |
| Format String (medio) en la misma ruta                   | Falso positivo | El mismo                                                                                                                                                                              | Ninguna                                    |
| Sin anti-clickjacking, `nosniff` y CSP sin directiva     | Falso positivo | El panel local no aplica `public/_headers` a las páginas estáticas. Sobre la compilación lo cubren `tests/e2e/seguridad*`                                                             | Ninguna                                    |
| Anti-CSRF                                                | Falso positivo | El formulario comprueba origen y tipo de contenido y no usa sesión                                                                                                                    | Ninguna                                    |
| Cookie Poisoning                                         | Falso positivo | Solo `/entrar`, que es local                                                                                                                                                          | Ninguna                                    |
| Resto                                                    | Informativo    |                                                                                                                                                                                       | Ninguna                                    |
| Alta de usuarios con correo no válido (CWE-20, bajo)     | **Defecto**    | Aceptaba `https://sitio.example/?nueva@estudio.example`. ZAP no lo marcó: se vio en los datos que dejó                                                                                | Corregido con `z.email()` en `usuarios.ts` |

La prueba de la corrección está en `tests/unit/panel-usuarios.test.ts` y se vio fallar (201 en vez de
422). Después del ataque la base pasó `integrity_check` y `foreign_key_check`.

**Riesgo observado, bajo.** Un editor puede crear entradas sin tope: el escaneo dejó cerca de 2.000
borradores. Requiere una cuenta autorizada y queda en Actividad.

## Respuestas que genera la infraestructura

El sitio solo define las páginas 404 y 500. Los códigos 403 (bloqueo de una regla de seguridad), 429
(límite de solicitudes), 502, 503 y 504 los entrega Cloudflare o el propio servicio de contacto, a
veces con HTML que no es del sitio. No se crearon páginas para ellos. El formulario no depende de
que la respuesta sea JSON (`src/lib/contacto/cliente.ts`):

| Respuesta                                   | Lo que ve la persona                             |
| ------------------------------------------- | ------------------------------------------------ |
| 413                                         | El mensaje es demasiado largo                    |
| 415                                         | Recargar la página e intentar de nuevo           |
| 429                                         | Demasiadas solicitudes, intentar en unos minutos |
| 403 con JSON del servicio                   | No se pudo verificar el envío, intentar de nuevo |
| 502 con JSON del servicio                   | El mensaje del servicio y el enlace a WhatsApp   |
| 500, 502, 503, 504 u otra respuesta no JSON | Servicio no disponible, con el enlace a WhatsApp |
| Sin conexión o tiempo agotado               | Avisos propios; los datos escritos se conservan  |

Nunca se muestra un mensaje de éxito si el envío falló.

## Almacenamiento del navegador

El sitio no instala cookies a las visitas. Quien usa el panel recibe `sin_medir`, `HttpOnly`,
`Secure`, `SameSite=Strict` y solo para `/api/visita`. En `localStorage` guarda lo siguiente:

- `consentimiento-cookies`: versión, categorías permitidas y fecha. Se escribe al elegir en el aviso
  y caduca a los seis meses. Un valor dañado, de otra versión o un almacenamiento bloqueado cuentan
  como sin permiso.
- `preferencias-accesibilidad`: las elecciones del menú de accesibilidad.
- `panel-menu`: si el menú del panel está plegado.
- `visita-dia`: la fecha de la última visita, solo con permiso de análisis. Se borra al retirarlo.

El mapa y los videos se cargan al pulsar su botón, o solos con «Aceptar todas». La medición propia
pregunta `permiteAnalisis()` antes de enviar nada. La versión del consentimiento subió a 2 porque
la opción de análisis ahora mide, así que se vuelve a preguntar. El recuadro no lleva aviso de
conexión, por decisión del propietario; la explicación está en `/privacidad`.

## Script insertado por Cloudflare

En línea (2026-12-25) cada página pedía `static.cloudflareinsights.com/beacon.min.js`, que no está en
el código: lo inserta la configuración automática de Web Analytics de la zona del dominio. La CSP lo
bloqueaba, así que no se enviaban mediciones, pero era un intento de carga sin permiso y bajaba
«buenas prácticas» de Lighthouse de 100 a 92.

Las páginas piden ahora `Cache-Control: public, max-age=0, must-revalidate, no-transform`. La
documentación de Cloudflare dice que con `no-transform` el proxy no puede modificar la página. No se
apaga en la zona porque afectaría a los demás sitios del dominio. **Falta comprobarlo publicado.**

La misma directiva impide que Cloudflare cambie la compresión de la respuesta. **No se sabe si los
archivos estáticos seguirán llegando comprimidos**: se mide publicado.

Fuentes: <https://developers.cloudflare.com/web-analytics/faq/>,
<https://developers.cloudflare.com/speed/optimization/content/compression/> y
<https://developers.cloudflare.com/workers/static-assets/headers/>.

## Revisión en línea del 2026-12-25

Sobre <https://mockup-estudio-juridico.dinovance.cl>, unas 60 solicitudes y sin enviar correos.

| Comprobación                                                          | Resultado                          |
| --------------------------------------------------------------------- | ---------------------------------- |
| Sin sesión: rutas, archivos y POST                                    | Todo redirige a Access             |
| Cookie y cabecera falsas                                              | No entran                          |
| Con sesión: panel, archivos internos, borrador, área y perfil ocultos | 404                                |
| Servicio de contacto                                                  | 405, 403 por origen, 415, 400, 413 |
| TLS 1.0 y 1.1                                                         | Rechazados                         |
| Encabezados y CSP                                                     | Presentes                          |

Hallazgos:

- **Cookie `CF_Authorization` sin `HttpOnly`** (bajo): **corregido**; el propietario activó el ajuste
  en Access y se comprobó que la cookie ya sale con `HttpOnly`. No se pudo comprobar `SameSite`.
- **Script de medición insertado por Cloudflare:** corregido en el proyecto, pendiente de comprobar
  publicado.
- **SEC-001:** lo publicado ese día estaba expuesto. Desde el 2026-12-27 lo publicado lleva Turnstile. Su
  comprobación en línea sigue pendiente y bloquea la apertura al público.
- `npm audit`: 0 avisos en producción y 6 en herramientas de prueba. Los 6 se cerraron después
  (ver [dependencias](#dependencias-con-avisos)).

## Contenido en D1 y panel cerrado (ciclo 11)

Registro histórico de la etapa 1, cuando el panel todavía no tenía servidor. Hoy, sin la
configuración de Access, `/admin` y `/api/admin` siguen respondiendo 404, y la regla de no dejar
archivos del panel entre los públicos sigue vigente.

- **Panel.** `/admin` y `/api/admin` responden 404 a cualquiera, con `no-store`. No hay acceso que
  validar todavía ni archivos del panel publicados.
- **Regla para la etapa 2.** La lista de rutas que pasan primero por el Worker distingue
  mayúsculas: `/ADMIN` llega al servidor de archivos. Ningún archivo del panel puede quedar entre
  los públicos, con ninguna dirección.
- **Base.** La compilación la lee con un token `D1 Read`, que alcanza a todas las bases de la
  cuenta. Viaja en la cabecera, vive en Workers Builds y no aparece en mensajes de error.
- **Contenido.** Solo sale lo publicado. Cada imagen se comprueba por firma, tamaño y huella, y su
  ruta no puede salir de su carpeta.
- **Texto enriquecido.** Lista cerrada sobre el resultado de Markdown: se quitan el HTML escrito,
  las imágenes y los enlaces que no sean web, correo, teléfono o del propio sitio.
- **Deploy hook.** Es una clave. Irá como secreto del Worker.

## Límites

- Las pruebas dinámicas se hacen contra la vista previa local. `OPTIONS` lo responde esa vista
  previa antes de llegar al código del sitio, con encabezados CORS que en Cloudflare no pone el
  Worker. Se debe repetir la revisión sobre la vista previa publicada.
- La integración continua (flujo `Calidad`) corrió con éxito en un push a `main` (2026-12-23) y en
  la solicitud del ciclo 08 (2026-12-24). No ha corrido sobre el panel ni sobre el ciclo 12, que
  siguen sin commit.
- Falta la regla de límite de Cloudflare. Hasta desplegar Turnstile, lo publicado sigue expuesto y
  se mitiga con Cloudflare Access ([decisión 0004](decisiones/0004-correo-con-resend.md)).
