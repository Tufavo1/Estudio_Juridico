# Trazabilidad de pruebas

Fecha: 2026-12-23. Casos del plan de pruebas. Ejecución local con `npm run verificar`; Lighthouse y
carga se corren aparte. La carpeta `reports/` no se versiona: se genera en cada equipo.

Resumen de 88 casos: aprobado 70, no aplica en la maqueta 7, parcial 6, pendiente de una persona 5.

## Unitarias

| Caso  | Qué pide                                                                                   | Estado   | Evidencia                                                                                                     |
| ----- | ------------------------------------------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------- |
| PU-01 | El esquema de contacto acepta una consulta válida                                          | Aprobado | `tests/unit/contacto-esquema.test.ts`                                                                         |
| PU-02 | Rechaza nombre vacío o de menos de 2 caracteres                                            | Aprobado | `tests/unit/contacto-esquema.test.ts`                                                                         |
| PU-03 | Exige correo o teléfono, al menos uno                                                      | Aprobado | `tests/unit/contacto-esquema.test.ts`                                                                         |
| PU-04 | Valida el formato del correo                                                               | Aprobado | `tests/unit/contacto-esquema.test.ts`                                                                         |
| PU-05 | Valida teléfono chileno con formato +56 9 y 8 dígitos                                      | Aprobado | `tests/unit/contacto-esquema.test.ts`, `tests/unit/whatsapp.test.ts`                                          |
| PU-06 | Rechaza mensajes de más de 1.000 caracteres                                                | Aprobado | `tests/unit/contacto-esquema.test.ts`                                                                         |
| PU-07 | Rechaza la consulta si el consentimiento no está marcado                                   | Aprobado | `tests/unit/contacto-esquema.test.ts`                                                                         |
| PU-08 | Descarta en silencio si el campo trampa para robots trae texto                             | Aprobado | `tests/unit/contacto-procesar.test.ts`                                                                        |
| PU-09 | Rechaza si Turnstile no valida el pase o no responde                                       | Aprobado | `tests/unit/contacto-procesar.test.ts`                                                                        |
| PU-10 | Responde 403 si el origen no es el mismo sitio                                             | Aprobado | `tests/unit/contacto-servicio.test.ts`, `tests/e2e/seguridad.test.mjs`                                        |
| PU-11 | Responde 415 si no es JSON y 413 si supera 10 KB                                           | Aprobado | `tests/unit/contacto-procesar.test.ts`, `tests/e2e/seguridad.test.mjs`                                        |
| PU-12 | Responde 502 con mensaje y WhatsApp si el correo falla                                     | Aprobado | `tests/unit/contacto-procesar.test.ts`, `tests/e2e/formulario.test.mjs`                                       |
| PU-13 | No escribe el contenido de la consulta en los registros                                    | Aprobado | `tests/unit/contacto-procesar.test.ts`, `tests/e2e/registros.test.mjs`                                        |
| PU-14 | Arma el enlace de WhatsApp con el número normalizado y el mensaje codificado               | Aprobado | `tests/unit/whatsapp.test.ts`                                                                                 |
| PU-15 | El código QR contiene el mismo enlace del botón                                            | Aprobado | `tests/unit/whatsapp.test.ts`                                                                                 |
| PU-16 | Genera el slug desde el título, sin tildes ni espacios                                     | Aprobado | `tests/unit/slug.test.ts`                                                                                     |
| PU-17 | Excluye áreas no publicadas, abogados ocultos, testimonios ocultos y borradores            | Aprobado | `tests/unit/contenido-filtros.test.ts`, `tests/e2e/salida.test.mjs`                                           |
| PU-18 | Ordena áreas y equipo por el campo orden                                                   | Aprobado | `tests/unit/contenido-filtros.test.ts`                                                                        |
| PU-19 | Genera título y descripción únicos por página                                              | Aprobado | `tests/unit/seo.test.ts`                                                                                      |
| PU-20 | Genera datos estructurados LegalService válidos                                            | Aprobado | `tests/unit/seo.test.ts`                                                                                      |
| PU-21 | Arma los encabezados de seguridad esperados                                                | Aprobado | `tests/unit/seguridad.test.ts`, `tests/e2e/seguridad.test.mjs`                                                |
| PU-22 | Acepta solo enlaces de YouTube o Vimeo y usa el modo sin cookies                           | Aprobado | `tests/unit/video.test.ts`                                                                                    |
| PU-23 | Detecta frases prohibidas como garantizado, 100% o ganamos tu juicio en el contenido       | Aprobado | `tests/unit/etica.test.ts`, `tests/unit/contenido-demo.test.ts`                                               |
| PU-24 | Los esquemas de contenido rechazan entradas incompletas                                    | Aprobado | `tests/unit/contenido-esquemas.test.ts`                                                                       |
| PU-25 | Acepta imágenes JPG, PNG y WebP de hasta 5 MB y rechaza otros tipos o archivos más grandes | Aprobado | `tests/unit/imagenes.test.ts`, `tests/unit/revisar-imagenes.test.ts`, `tests/e2e/contenido-invalido.test.mjs` |

## Navegador

| Caso  | Qué pide                                                                                                                                                | Estado                  | Evidencia                                                                                                                          |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| PE-01 | La portada carga con un solo título principal y los botones de WhatsApp y Contacto visibles sin desplazarse                                             | Aprobado                | `tests/e2e/portada.test.mjs`                                                                                                       |
| PE-02 | El menú de escritorio lleva a cada página                                                                                                               | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-03 | El menú móvil abre y cierra con su botón y con Esc, y actualiza aria-expanded                                                                           | Aprobado                | `tests/e2e/portada.test.mjs`                                                                                                       |
| PE-04 | La página de un área responde y muestra su llamado a la acción                                                                                          | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-05 | Un área inexistente responde 404 con enlaces de ayuda                                                                                                   | Aprobado                | `tests/e2e/paginas.test.mjs`, `tests/e2e/salida.test.mjs`                                                                          |
| PE-06 | El equipo muestra solo abogados visibles y el perfil abre                                                                                               | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-07 | El listado y el detalle de artículos funcionan                                                                                                          | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-08 | El video no crea su iframe hasta el clic                                                                                                                | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-09 | El mapa no crea su iframe hasta el clic                                                                                                                 | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-10 | La casilla de privacidad viene desmarcada y bloquea el envío                                                                                            | Aprobado                | `tests/e2e/formulario.test.mjs`                                                                                                    |
| PE-11 | Los errores del formulario aparecen junto a cada campo                                                                                                  | Aprobado                | `tests/e2e/formulario.test.mjs`                                                                                                    |
| PE-12 | Un envío válido muestra la confirmación                                                                                                                 | Aprobado                | `tests/e2e/formulario.test.mjs`. Envío simulado                                                                                    |
| PE-13 | El aviso de no relación de abogado y cliente es visible                                                                                                 | Aprobado                | `tests/e2e/formulario.test.mjs`                                                                                                    |
| PE-14 | El pie de página muestra razón social, RUT, domicilio, correo y crédito de Dinovance                                                                    | Aprobado                | `tests/e2e/salida.test.mjs`. Los datos legales están [Por definir]                                                                 |
| PE-15 | El botón flotante de WhatsApp está en todas las páginas                                                                                                 | Aprobado                | `tests/e2e/salida.test.mjs`, `tests/helpers/comunes.mjs`, en `paginas` y `portada`                                                 |
| PE-16 | No hay desplazamiento horizontal en 320, 375, 768, 1280 y 1920 píxeles                                                                                  | Aprobado                | `tests/helpers/comunes.mjs`, en `paginas` y `portada`; contenidos límite en `tests/e2e/limites.test.mjs`                           |
| PE-17 | axe-core no encuentra errores graves ni críticos en ninguna página                                                                                      | Aprobado                | `tests/helpers/comunes.mjs`, en `paginas` y `portada`; `tests/e2e/limites.test.mjs`                                                |
| PE-18 | El sitio se recorre solo con teclado, con enlace para saltar al contenido y foco visible                                                                | Aprobado                | `tests/helpers/comunes.mjs`, en `paginas` y `portada`; foco no tapado en `tests/e2e/accesibilidad.test.mjs`                        |
| PE-19 | No se crean cookies al navegar                                                                                                                          | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-20 | No hay solicitudes a dominios de terceros al cargar las páginas                                                                                         | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-21 | Con zoom al 200% no se pierde contenido                                                                                                                 | Aprobado                | `tests/e2e/paginas.test.mjs`; texto al 200 % en `tests/e2e/accesibilidad.test.mjs`                                                 |
| PE-22 | Las pruebas pasan en Chrome y Firefox                                                                                                                   | Aprobado                | Páginas públicas y formulario en Chrome y Firefox. Panel, accesibilidad ampliada, límites, paleta y seguridad no corren en Firefox |
| PE-23 | La portada muestra la sección Nosotros con la presentación y los valores cargados                                                                       | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-24 | Las tarjetas de áreas muestran solo las publicadas, con nombre y resumen, en el orden definido                                                          | Aprobado                | `tests/unit/contenido-filtros.test.ts`, `tests/e2e/paginas.test.mjs`, `tests/e2e/salida.test.mjs`                                  |
| PE-25 | La sección de la entrevista se ve cuando tiene contenido y no aparece cuando está vacía                                                                 | Aprobado                | `tests/e2e/paginas.test.mjs`, `tests/e2e/limites.test.mjs`                                                                         |
| PE-26 | Cada pregunta frecuente se abre y se cierra con mouse y con teclado                                                                                     | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                       |
| PE-27 | La política de privacidad y el aviso legal abren desde el pie de página, y la política también desde el formulario                                      | Aprobado                | `tests/e2e/formulario.test.mjs`, `tests/e2e/salida.test.mjs`                                                                       |
| PE-28 | Sin sesión, /keystatic lleva al inicio de sesión de GitHub y no permite guardar                                                                         | No aplica en la maqueta | El panel solo existe en desarrollo, sin inicio de sesión. Se prueba con el almacenamiento en GitHub                                |
| PE-29 | Prueba condicionada, se activa solo si el estudio ofrece primera consulta: el aviso de gratis o pagada y su valor se ve junto a los botones de contacto | No aplica en la maqueta | El Estudio no ha definido la primera consulta. El texto está probado en `tests/unit/presentacion.test.ts`                          |

## Servicio

| Caso  | Qué pide                                                        | Estado   | Evidencia                                                                      |
| ----- | --------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------ |
| PA-01 | POST /api/contacto con datos válidos: 200 con ok verdadero      | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-02 | Sin nombre: 400 con error en nombre                             | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-03 | Sin correo ni teléfono: 400 con error de contacto               | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-04 | Consentimiento falso: 400 con error en consentimiento           | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-05 | Mensaje de 1.001 caracteres: 400 con error en mensaje           | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-06 | Campo trampa con texto: 200 sin envío de correo                 | Aprobado | `postman/contacto.postman_collection.json`. Que no se envía lo comprueba PU-08 |
| PA-07 | Pase de Turnstile inválido: 403                                 | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-08 | Origen de otro sitio: 403                                       | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-09 | Tipo de contenido text/plain: 415                               | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-10 | Cuerpo mayor a 10 KB: 413                                       | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-11 | GET /api/contacto: 405                                          | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-12 | Encabezados de seguridad en la respuesta: Presentes y correctos | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-13 | Tiempo de respuesta: Menor a 1.500 ms                           | Aprobado | `postman/contacto.postman_collection.json`. Medido en local con envío simulado |
| PA-14 | Respuesta de error: Sin detalles internos                       | Aprobado | `postman/contacto.postman_collection.json`                                     |
| PA-15 | GET /sitemap-index.xml y /robots.txt: 200 con contenido válido  | Aprobado | `tests/e2e/salida.test.mjs`                                                    |

## No funcionales

| Caso   | Qué pide                                                                                            | Estado                   | Evidencia                                                                                                                                                                                                                                         |
| ------ | --------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PNF-01 | Lighthouse móvil con 90 puntos o más en las cuatro categorías                                       | Parcial                  | `reports/mediciones/lighthouse.json`, medido en el ciclo 6: 100 en rendimiento, accesibilidad y buenas prácticas. SEO 66 a 69 por el noindex de la maqueta; 100 en una compilación temporal sin maqueta. Falta medir en la vista previa publicada |
| PNF-02 | LCP menor a 2,5 segundos en 4G simulada                                                             | Aprobado                 | LCP de 0,9 a 1,4 s en la simulación móvil de Lighthouse, en local                                                                                                                                                                                 |
| PNF-03 | Un cambio guardado en el panel se ve en menos de 2 minutos                                          | No aplica en la maqueta  | Requiere el panel con GitHub y la publicación                                                                                                                                                                                                     |
| PNF-04 | Una publicación fallida no reemplaza la versión en línea                                            | No aplica en la maqueta  | Requiere Cloudflare. En local, el contenido inválido detiene la compilación                                                                                                                                                                       |
| PNF-05 | Vuelta a la versión anterior en Cloudflare en menos de 5 minutos                                    | No aplica en la maqueta  | Requiere Cloudflare                                                                                                                                                                                                                               |
| PNF-06 | Recuperación de un texto desde el historial de GitHub                                               | No aplica en la maqueta  | Requiere el repositorio en GitHub                                                                                                                                                                                                                 |
| PNF-07 | Prueba de uso del panel con un socio y el manual                                                    | Pendiente de una persona | Uso del panel con un socio y el manual                                                                                                                                                                                                            |
| PNF-08 | Prueba manual en Android y iPhone                                                                   | Pendiente de una persona | Android y iPhone reales                                                                                                                                                                                                                           |
| PNF-09 | Cambio de paleta en un solo archivo                                                                 | Aprobado                 | `tests/e2e/paleta.test.mjs` y `reports/pruebas/paleta-alternativa-*.png`. Las imágenes de ejemplo conservan sus colores porque son contenido                                                                                                      |
| PNF-10 | Búsqueda automática de claves en el repositorio                                                     | Aprobado                 | `npm run secretos` y `tests/unit/secretos.test.ts`                                                                                                                                                                                                |
| PNF-11 | Revisión manual: WhatsApp o contacto a un clic desde cada página, menú arriba y contacto al final   | Parcial                  | Automatizado: botón de WhatsApp en todas las páginas y menú arriba. Falta la revisión manual                                                                                                                                                      |
| PNF-12 | Revisión manual: informe de cobertura de 80% o más y pruebas de navegador y del servicio ejecutadas | Parcial                  | Cobertura de líneas 100 % y ramas 98,67 %; pruebas ejecutadas. Falta la revisión manual                                                                                                                                                           |
| PNF-13 | Revisión manual: TypeScript en modo estricto, código por capas y documentación al día               | Parcial                  | `npm run check` sin errores, TypeScript estricto y documentos al día. Falta la revisión manual                                                                                                                                                    |
| PNF-14 | Revisión manual: HTTP redirige a HTTPS y la respuesta incluye HSTS                                  | Parcial                  | HSTS presente en las respuestas locales. La redirección a HTTPS se revisa publicado                                                                                                                                                               |
| PNF-15 | Revisión manual: permisos de GitHub y verificación en dos pasos obligatoria en las cuentas          | Pendiente de una persona | Permisos y verificación en dos pasos en las cuentas                                                                                                                                                                                               |
| PNF-16 | Revisión manual: el sitio publicado se sirve desde la red de Cloudflare                             | No aplica en la maqueta  | El sitio no está publicado                                                                                                                                                                                                                        |
| PNF-17 | Revisión manual: repositorio, cuentas y dominio a nombre del estudio                                | Pendiente de una persona | Repositorio, cuentas y dominio a nombre del Estudio                                                                                                                                                                                               |
| PNF-18 | Revisión manual: planes sin costo de hosting y solo el dominio como gasto del estudio               | Pendiente de una persona | Revisión de planes y costos                                                                                                                                                                                                                       |
| PNF-19 | Revisión manual: la arquitectura permite agregar R2, D1 o un portal sin rehacer el sitio            | Parcial                  | Contenido y servicio separados en capas, ver `docs/tecnico/decisiones`. Falta la revisión manual                                                                                                                                                  |

## Accesibilidad

Automatizado (`tests/e2e/accesibilidad.test.mjs` y axe-core): texto al 200 %, espaciado de 1.4.12,
reflujo a 320 px, nombres accesibles, orden de tabulación sin índices positivos, foco no tapado,
tamaño de objetivos, movimiento reducido y bordes con colores forzados (emulados en Chrome).

Requiere una persona:

- Recorrido con lector de pantalla (NVDA en Windows, VoiceOver en iPhone, TalkBack en Android),
  incluido el anuncio de los errores y de la confirmación del formulario.
- Que el orden de lectura y de foco tenga sentido y que los textos alternativos describan bien.
- Colores forzados en un Windows real y ampliación con los gestos del teléfono.

## Ciclo 08

Pruebas añadidas con el rediseño. Todas aprobadas el 2026-12-23: 477 unitarias y 336 en navegador.
La prueba "corta los cuerpos grandes" de `seguridad.test.mjs` falla a veces por el servidor local;
repetida aislada, pasa.

| Tema                                                                                      | Evidencia                                                                                           |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Contraste de los pares nuevos y de alto contraste (7:1)                                   | `tests/unit/diseno.test.ts`                                                                         |
| Encabezado fijo, compacto y sin desborde a 320, 768 y 1440                                | `tests/e2e/portada.test.mjs`                                                                        |
| Anclas que no quedan bajo el encabezado                                                   | `tests/e2e/portada.test.mjs`                                                                        |
| Menú móvil: foco, Tab atrapado, Escape y fondo                                            | `tests/e2e/portada.test.mjs`                                                                        |
| Hero, lista de áreas, monogramas, imagen de portada opcional                              | `tests/e2e/paginas.test.mjs`, `tests/e2e/limites.test.mjs`, `tests/unit/contenido-esquemas.test.ts` |
| Pie con enlaces legales, `#cookies` y sin almacenamiento (ampliación de PE-19)            | `tests/e2e/paginas.test.mjs`                                                                        |
| Sin contenido fuera de landmarks (regla `region`)                                         | `tests/e2e/paginas.test.mjs`                                                                        |
| QR de WhatsApp solo en contacto (PE-15)                                                   | `tests/e2e/salida.test.mjs`                                                                         |
| Mensajes del formulario por código de respuesta                                           | `tests/unit/contacto-cliente.test.ts`, `tests/e2e/formulario.test.mjs`                              |
| Página 500 con el enlace real a WhatsApp                                                  | `tests/e2e/error-servidor.test.mjs`                                                                 |
| Panel de accesibilidad: teclado, opciones, persistencia, restablecer, 175 % a 320 px, axe | `tests/e2e/preferencias.test.mjs`, `tests/unit/accesibilidad.test.ts`                               |
| Nada depende solo del color (WCAG 1.4.1)                                                  | `tests/e2e/accesibilidad.test.mjs`                                                                  |
| Aparición de secciones con y sin movimiento reducido                                      | `tests/e2e/movimiento.test.mjs`                                                                     |

PE-19 ahora comprueba también que no hay `localStorage` ni `sessionStorage` sin interacción, y
`preferencias.test.mjs` que, tras cambiar una preferencia, solo existe la clave
`preferencias-accesibilidad`. Con axe y las mediciones de capturas, la aparición de secciones se
detiene para medir el contenido ya visible.

### F8: verificación del producto

| Qué                                                                                                                                                           | Evidencia                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Legibilidad con texto al 175 % a 320 px, 150 % a 390 px y 175 % a 768 px, 11 páginas                                                                          | `tests/e2e/preferencias.test.mjs`                              |
| Encabezados y CSP en todas las rutas, panel de administración inexistente (16 variantes), sin cookies y regla de cookies seguras, páginas de error sin trazas | `tests/e2e/seguridad-sitio.test.mjs`                           |
| Almacenamiento manipulado en el panel de accesibilidad                                                                                                        | `tests/e2e/preferencias.test.mjs`                              |
| `robots.txt` (agentes de IA bloqueados, buscadores permitidos, formato)                                                                                       | `tests/unit/robots.test.ts`                                    |
| `robots.txt` servido, mapa del sitio, `noindex` y `X-Robots-Tag` con maqueta y sin ella                                                                       | `tests/e2e/indexacion.test.mjs`                                |
| Recorridos completos con y sin JavaScript en Chrome y Firefox                                                                                                 | `tests/e2e/recorridos.test.mjs`                                |
| API: 27 solicitudes y 116 aserciones (campos, 405, 413, 415, 403, trampa, encabezados y cookies en cada respuesta)                                            | `postman/contacto.postman_collection.json`, `npm run test:api` |
| Carga con JMeter (no ejecutada: sin Java ni JMeter)                                                                                                           | `tests/carga/plan.jmx`                                         |

Plan de JMeter: con Java 17 o más y JMeter 5.6 instalados, tras `npm run build` y con la vista
previa en marcha (`npx astro preview --port 4329`), correr
`jmeter -n -t tests/carga/plan.jmx -l reports/jmeter.jtl -e -o reports/jmeter -Jpuerto=4329 -Jhilos=20 -Jsubida=10 -Jduracion=30`.
Visita la portada, áreas y contacto y envía una consulta simulada, con una pausa de 300 ms entre
pasos. Solo contra la vista previa local, nunca contra un dominio publicado. Mientras tanto,
`node tests/carga.mjs` (ciclo 08): 50 conexiones, 20 s, 8.505 solicitudes, 425 por segundo, p50
120 ms, p95 156 ms, p99 202 ms, 0 errores (Intel i5-12500H, servidor y generador en la misma
máquina).

## Carga local

`node tests/carga.mjs` (medido en el ciclo 6): 50 conexiones durante 20 s contra la vista previa local, 11.405 solicitudes,
sin errores, p50 84 ms, p95 113 ms y p99 127 ms (AMD Ryzen 7 5800X). Mide este computador con el
servidor y el generador a la vez, no la capacidad del sitio publicado.
