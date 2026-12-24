# Seguridad

Fecha de la revisión: 2026-12-23. Se vuelve a revisar antes de publicar.

## Dependencias con avisos

`npm audit` informaba 27 avisos (12 moderados, 14 altos, 1 crítico). Quedan 20 (13 moderados y 7
altos), sin críticos.

### Corregidos con `overrides`

Son dependencias de Newman, que solo se usa en las pruebas. Pasaron las pruebas del servicio.

| Paquete      | Versión forzada | Aviso más grave |
| ------------ | --------------- | --------------- |
| `handlebars` | 4.7.10          | Crítico         |
| `node-forge` | 1.4.5           | Alto            |
| `lodash`     | 4.18.1          | Alto            |
| `underscore` | 1.13.9          | Alto            |
| `flatted`    | 3.4.4, en `uvm` | Alto            |

### Altos que quedan

| Paquete                                                              | De dónde viene                  | Llega al sitio publicado | Explotable aquí                                                    | Por qué no se fuerza                                                               |
| -------------------------------------------------------------------- | ------------------------------- | ------------------------ | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `domutils`, `css-select`                                             | `astro` → `svgo`                | No                       | No. El optimizador de SVG de Astro no está activado                | La versión corregida cambia de mayor y ninguna prueba ejercitaría ese código       |
| `@faker-js/faker`                                                    | `newman` → `postman-collection` | No                       | No. Requiere una plantilla maliciosa y las colecciones son propias | `postman-collection` fija la versión 5, y la corregida es la 10, con otra interfaz |
| `newman`, `postman-collection`, `postman-runtime`, `postman-sandbox` | Herramienta de pruebas          | No                       | No. Solo corre contra `127.0.0.1`                                  | Aparecen por los anteriores. La única corrección ofrecida es volver a Newman 4     |

Los moderados vienen de las mismas dos cadenas, `svgo` y Newman. `astro` y sus integraciones
aparecen en la lista por `svgo`.

No se debe ejecutar `npm audit fix --force`. Se comprobó el 2026-12-23: baja `astro` a 5.15.9,
`@astrojs/cloudflare` a 13.1.1 (pide Astro 6) y `newman` a 4.6.1, y deja el árbol incoherente.
Con las dependencias restauradas, `astro` 7.5.3, `@astrojs/cloudflare` 15.0.0, `@astrojs/react` 7.1.11
y `newman` 6.2.3 son las últimas de su versión mayor, así que no hay actualización menor que cierre
los avisos restantes.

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

`npm run secretos` revisa los archivos versionados y el historial. No reemplaza a `gitleaks`, que
no estaba instalado.

## Controles comprobados

- Entradas hostiles al servicio de contacto y rutas con `../`: `tests/e2e/seguridad.test.mjs`.
- La compilación no lleva mapas de código, rutas locales, comentarios propios, contenido oculto ni
  metadatos en las imágenes: `tests/e2e/salida.test.mjs`.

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

El sitio no instala cookies. La única excepción es la clave `preferencias-accesibilidad` de
`localStorage`, que guarda las elecciones del panel de accesibilidad solo si la persona cambia algo,
sin datos personales, y se borra con Restablecer. Lo comprueban `paginas.test.mjs` y
`preferencias.test.mjs`. El script que la aplica es un archivo de `public/`, permitido por
`script-src 'self'`.

## Límites

- Las pruebas dinámicas se hacen contra la vista previa local. `OPTIONS` lo responde esa vista
  previa antes de llegar al código del sitio, con encabezados CORS que en Cloudflare no pone el
  Worker. Se debe repetir la revisión sobre la vista previa publicada.
- La integración continua está escrita y con sintaxis YAML válida, pero no se ha ejecutado.
- Falta el límite de solicitudes, que se configura en Cloudflare.
