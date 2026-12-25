# Seguridad

Fecha de la revisión: 2026-12-24. Se vuelve a revisar antes de publicar.

## Dependencias con avisos

`npm audit` informaba 27 avisos en la primera revisión y 20 al empezar el ciclo 09. Hoy informa
**6** (5 altos y 1 moderado) y `npm audit --omit=dev`, que mira lo que usa el sitio, informa **0**.

### Corregidos con `overrides`

| Paquete                              | Versión forzada        | De dónde viene   |
| ------------------------------------ | ---------------------- | ---------------- |
| `handlebars`                         | 4.7.10                 | Newman           |
| `node-forge`                         | 1.4.5                  | Newman           |
| `lodash`                             | 4.18.1                 | Newman           |
| `underscore`                         | 1.13.9                 | Newman           |
| `flatted`                            | 3.4.4, en `uvm`        | Newman           |
| `qs`, `uuid`, `jose`                 | 6.17.2, 11.1.1, 4.15.9 | Newman           |
| `semver`                             | 7.8.6                  | Newman y otros   |
| `css-select`, `css-what`, `domutils` | 7.0.0, 8.1.0, 4.1.2    | `astro` → `svgo` |

`css-select` 7 está fuera del rango que declara `svgo`. Lo cubre `tests/unit/svgo.test.ts`, y el
optimizador de SVG de Astro no está activado. Los `overrides` se quitan cuando las dependencias
directas traigan versiones corregidas.

### Los que quedan

`@faker-js/faker` (alto) y `csv-parse` (moderado) y los paquetes de Newman que los incluyen. Solo
se usan en las pruebas, contra `127.0.0.1` y con colecciones propias. No se fuerzan porque las
versiones corregidas cambian la interfaz que Newman usa.

No se debe ejecutar `npm audit fix --force`. Se comprobó el 2026-12-23: bajaba `astro`,
`@astrojs/cloudflare` y `newman` a versiones mayores anteriores y dejaba el árbol incoherente.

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
La clave y el correo de destino son secretos del Worker y no están en el repositorio. No reemplaza a `gitleaks`, que
no estaba instalado.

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

Severidad **media** una vez publicado con claves y sin Access; hoy no es explotable porque no hay
nada publicado. Confirmado en el código (CWE-799, control insuficiente de la frecuencia de
interacción, y CWE-804, verificación humana adivinable): con las dos claves y `maqueta: true` se usa
el verificador simulado, cuyo pase viaja en el HTML, y el origen lo puede escribir cualquier
programa. Demostrado contra un Resend falso: 120 solicitudes seguidas produjeron 120 envíos, más
que la cuota diaria. No hay exposición de datos, y el destinatario y el remitente son fijos.
Causa: la maqueta todavía no tiene Turnstile (requiere la cuenta del propietario). Ver
[decisión 0004](decisiones/0004-correo-con-resend.md).

### Límite de solicitudes

No está implementado. Severidad **media** con el correo real activo (mismo abuso que SEC-001) y
baja sin él. El plan gratuito de Cloudflare ofrece **una sola regla** de límite por zona, contando
por IP, con ventana de 10 s y bloqueo de 10 s
([documentación](https://developers.cloudflare.com/waf/rate-limiting-rules/), consultada el
2026-12-24). Frena ráfagas, pero no protege la cuota diaria de 100 correos, y se comparte con el
resto de `dinovance.cl`.

### STRIDE

| Amenaza                  | En este sitio                          | Control o estado                                                |
| ------------------------ | -------------------------------------- | --------------------------------------------------------------- |
| Suplantación             | Un programa imita al formulario        | Origen y campo trampa; verificación simulada (SEC-001)          |
| Manipulación             | Entradas hostiles, contenido del panel | Validación estricta; el panel no se publica                     |
| Repudio                  | No se puede probar quién escribió      | Registro sin datos personales, por decisión                     |
| Divulgación              | Datos de la consulta, claves           | No se guarda ni se registra; secretos fuera del repositorio     |
| Denegación de servicio   | Agotar cuota y bandeja                 | Pendiente: Access, Turnstile y límite. No se probó carga hostil |
| Elevación de privilegios | Panel de edición                       | Solo existe en desarrollo                                       |

### Riesgos pendientes del propietario

- SEC-001 y el límite de solicitudes: activar Access antes de poner las claves.
- Dependencias de Newman con avisos, solo en pruebas.
- Informativo: el nombre admite los separadores Unicode U+2028 y U+2029, que no son saltos de línea
  en el correo. No se probó contra Resend real.

### Solo se puede evaluar publicado

TLS y redirección a HTTPS, encabezados que agregue Cloudflare, Access, límite de solicitudes, envío
real por Resend, registros de la plataforma y un nuevo escaneo pasivo sobre el subdominio.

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

El sitio no instala cookies propias. En `localStorage` guarda solo lo que la persona pide:

- `consentimiento-cookies`: versión, categorías permitidas y fecha. Se escribe al elegir en el aviso
  y caduca a los seis meses. Un valor dañado, de otra versión o un almacenamiento bloqueado cuentan
  como sin permiso.
- `preferencias-accesibilidad`: las elecciones del menú de accesibilidad.

El mapa y los videos se cargan al pulsar su botón, o solos con «Aceptar todas». No hay medición
activa: `permiteAnalisis()` en `src/lib/consentimiento.ts` es la puerta que deberá consultar quien
la agregue. El recuadro no lleva aviso de conexión, por decisión del propietario; la explicación
está en `/privacidad`.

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
- **SEC-001** sigue abierto y bloquea la apertura al público.
- `npm audit`: 0 avisos en producción y 6 en herramientas de prueba.

## Límites

- Las pruebas dinámicas se hacen contra la vista previa local. `OPTIONS` lo responde esa vista
  previa antes de llegar al código del sitio, con encabezados CORS que en Cloudflare no pone el
  Worker. Se debe repetir la revisión sobre la vista previa publicada.
- La integración continua (flujo `Calidad`) corrió con éxito en un push a `main` (2026-12-23) y en
  la solicitud del ciclo 08 (2026-12-24). No ha corrido sobre los cambios del ciclo 09.
- Falta el límite de solicitudes, que se configura en Cloudflare. Con envío real, un robot puede
  agotar la cuota diaria de correo; se mitiga con Cloudflare Access
  ([decisión 0004](decisiones/0004-correo-con-resend.md)).
