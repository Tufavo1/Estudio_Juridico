# Trazabilidad de pruebas

Actualizado el 27 de diciembre de 2026. Casos del plan de pruebas. Ejecución local con `npm run verificar`; Lighthouse y
carga se corren aparte. La carpeta `reports/` no se versiona: se genera en cada equipo.

Resumen histórico del 25 de diciembre de 2026, sobre 88 casos: aprobado 70, no aplica en la maqueta 7, parcial 6, pendiente de una persona 5.

**Cómo se verifica.** `npm run verificar` corre todo. La integración continua hace lo mismo en
trabajos paralelos: `npm run verificar -- codigo` (formato, estilo, tipos, cobertura, claves y
auditoría) y `npm run verificar -- navegador i/3` (compila y corre una de las tres partes de las
pruebas en navegador; la última incluye las del servicio). El trabajo `verificar` falla si
cualquiera de ellos no termina bien. Las partes se equilibran con las duraciones anotadas en
`scripts/verificar.mjs`.

## Cantidades actuales

| Conjunto                 | Archivos | Pruebas                             |
| ------------------------ | -------- | ----------------------------------- |
| Unitarias (`tests/unit`) | 66       | 1.324                               |
| Navegador (`tests/e2e`)  | 50       | 862                                 |
| Servicio (colecciones)   | 2        | 32 solicitudes y 122 comprobaciones |

Total de `npm run verificar` sobre `main` el 2026-12-27: 440 segundos, sin fallos ni avisos de npm. La regresión
visual del sitio, aparte, dio 8 vistas sin diferencias.

Las colecciones de `postman/` las corre `tests/api/ejecutor.mjs` (`npm run test:api`). Reemplazó a
Newman en el subciclo 12.11, sin cambiar las colecciones. Las cifras de secciones por ciclo, más
abajo, son históricas.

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
| PU-23 | Detecta frases prohibidas como garantizado, 100% o ganamos tu juicio en el contenido       | Aprobado | `tests/unit/etica.test.ts`, `tests/e2e/salida.test.mjs`                                                       |
| PU-24 | Los esquemas de contenido rechazan entradas incompletas                                    | Aprobado | `tests/unit/contenido-esquemas.test.ts`                                                                       |
| PU-25 | Acepta imágenes JPG, PNG y WebP de hasta 5 MB y rechaza otros tipos o archivos más grandes | Aprobado | `tests/unit/imagenes.test.ts`, `tests/unit/revisar-imagenes.test.ts`, `tests/e2e/contenido-invalido.test.mjs` |

## Navegador

| Caso  | Qué pide                                                                                                                                                | Estado                  | Evidencia                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PE-01 | La portada carga con un solo título principal y los botones de WhatsApp y Contacto visibles sin desplazarse                                             | Aprobado                | `tests/e2e/portada.test.mjs`                                                                                                                                               |
| PE-02 | El menú de escritorio lleva a cada página                                                                                                               | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-03 | El menú móvil abre y cierra con su botón y con Esc, y actualiza aria-expanded                                                                           | Aprobado                | `tests/e2e/portada.test.mjs`                                                                                                                                               |
| PE-04 | La página de un área responde y muestra su llamado a la acción                                                                                          | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-05 | Un área inexistente responde 404 con enlaces de ayuda                                                                                                   | Aprobado                | `tests/e2e/paginas.test.mjs`, `tests/e2e/salida.test.mjs`                                                                                                                  |
| PE-06 | El equipo muestra solo abogados visibles y el perfil abre                                                                                               | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-07 | El listado y el detalle de artículos funcionan                                                                                                          | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-08 | El video no crea su iframe hasta el clic                                                                                                                | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-09 | El mapa no crea su iframe hasta el clic                                                                                                                 | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-10 | La casilla de privacidad viene desmarcada y bloquea el envío                                                                                            | Aprobado                | `tests/e2e/formulario.test.mjs`                                                                                                                                            |
| PE-11 | Los errores del formulario aparecen junto a cada campo                                                                                                  | Aprobado                | `tests/e2e/formulario.test.mjs`                                                                                                                                            |
| PE-12 | Un envío válido muestra la confirmación                                                                                                                 | Aprobado                | `tests/e2e/formulario.test.mjs`. Envío simulado; el mensaje de envío real, con respuesta falsa                                                                             |
| PE-13 | El aviso de no relación de abogado y cliente es visible                                                                                                 | Aprobado                | `tests/e2e/formulario.test.mjs`                                                                                                                                            |
| PE-14 | El pie de página muestra razón social, RUT, domicilio, correo y crédito de Dinovance                                                                    | Aprobado                | `tests/e2e/salida.test.mjs`. Datos legales ficticios; derechos a nombre de Dinovance por decisión del propietario (RF-27)                                                  |
| PE-15 | Las acciones con WhatsApp están en todas las páginas. En Contacto se ocultan mientras se ve el formulario y se usa el enlace directo                    | Aprobado                | `tests/e2e/salida.test.mjs`, `tests/helpers/comunes.mjs`, en `paginas` y `portada`                                                                                         |
| PE-16 | No hay desplazamiento horizontal en 320, 375, 768, 1280 y 1920 píxeles                                                                                  | Aprobado                | `tests/helpers/comunes.mjs`, en `paginas` y `portada`; contenidos límite en `tests/e2e/limites.test.mjs`                                                                   |
| PE-17 | axe-core no encuentra errores graves ni críticos en ninguna página                                                                                      | Aprobado                | `tests/helpers/comunes.mjs`, en `paginas` y `portada`; `tests/e2e/limites.test.mjs`                                                                                        |
| PE-18 | El sitio se recorre solo con teclado, con enlace para saltar al contenido y foco visible                                                                | Aprobado                | `tests/helpers/comunes.mjs`, en `paginas` y `portada`; foco no tapado en `tests/e2e/accesibilidad.test.mjs`                                                                |
| PE-19 | No se crean cookies al navegar                                                                                                                          | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-20 | No hay solicitudes a dominios de terceros al cargar las páginas                                                                                         | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-21 | Con zoom al 200% no se pierde contenido                                                                                                                 | Aprobado                | `tests/e2e/paginas.test.mjs`; texto al 200 % en `tests/e2e/accesibilidad.test.mjs`                                                                                         |
| PE-22 | Las pruebas pasan en Chrome y Firefox                                                                                                                   | Aprobado                | Páginas, formulario, menú de accesibilidad, horizontal y pantallas del panel en Chrome y Firefox. Accesibilidad ampliada, límites, paleta y seguridad no corren en Firefox |
| PE-23 | La portada muestra la sección Nosotros con la presentación y los valores cargados                                                                       | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-24 | Las tarjetas de áreas muestran solo las publicadas, con nombre y resumen, en el orden definido                                                          | Aprobado                | `tests/unit/contenido-filtros.test.ts`, `tests/e2e/paginas.test.mjs`, `tests/e2e/salida.test.mjs`                                                                          |
| PE-25 | La sección de la entrevista se ve cuando tiene contenido y no aparece cuando está vacía                                                                 | Aprobado                | `tests/e2e/paginas.test.mjs`, `tests/e2e/limites.test.mjs`                                                                                                                 |
| PE-26 | Cada pregunta frecuente se abre y se cierra con mouse y con teclado                                                                                     | Aprobado                | `tests/e2e/paginas.test.mjs`                                                                                                                                               |
| PE-27 | La política de privacidad y el aviso legal abren desde el pie de página, y la política también desde el formulario                                      | Aprobado                | `tests/e2e/formulario.test.mjs`, `tests/e2e/salida.test.mjs`                                                                                                               |
| PE-28 | Sin sesión, /admin no entrega nada y no permite guardar                                                                                                 | Aprobado en local       | Sin sesión `/admin` responde 404 (`e2e/panel-compilado`). El ingreso de Access se comprueba publicado                                                                      |
| PE-29 | Prueba condicionada, se activa solo si el estudio ofrece primera consulta: el aviso de gratis o pagada y su valor se ve junto a los botones de contacto | No aplica en la maqueta | El Estudio no ha definido la primera consulta. El texto está probado en `tests/unit/presentacion.test.ts`                                                                  |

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

| Caso   | Qué pide                                                                                            | Estado                   | Evidencia                                                                                                                                                                                                                                                                                                 |
| ------ | --------------------------------------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PNF-01 | Lighthouse móvil con 90 puntos o más en las cuatro categorías                                       | Parcial                  | `node tests/lighthouse.mjs` (deja `reports/mediciones/lighthouse.json`, sin versionar), medido en los ciclos 6 y 9: 100 en rendimiento, accesibilidad y buenas prácticas. SEO 66 a 69 por el noindex de la maqueta; 100 en una compilación temporal sin maqueta. Falta medir en la vista previa publicada |
| PNF-02 | LCP menor a 2,5 segundos en 4G simulada                                                             | Aprobado                 | LCP de 0,9 a 1,4 s en la simulación móvil de Lighthouse, en local                                                                                                                                                                                                                                         |
| PNF-03 | Un cambio guardado en el panel se ve en menos de 2 minutos                                          | Pendiente de Cloudflare  | Requiere el panel publicado y Workers Builds                                                                                                                                                                                                                                                              |
| PNF-04 | Una publicación fallida no reemplaza la versión en línea                                            | No aplica en la maqueta  | Requiere Cloudflare. En local, el contenido inválido detiene la compilación                                                                                                                                                                                                                               |
| PNF-05 | Vuelta a la versión anterior en Cloudflare en menos de 5 minutos                                    | No aplica en la maqueta  | Requiere Cloudflare                                                                                                                                                                                                                                                                                       |
| PNF-06 | Recuperación de un texto desde el historial de GitHub                                               | No aplica en la maqueta  | Requiere el repositorio en GitHub                                                                                                                                                                                                                                                                         |
| PNF-07 | Prueba de uso del panel con un socio y el manual                                                    | Pendiente de una persona | Uso del panel con un socio y el manual                                                                                                                                                                                                                                                                    |
| PNF-08 | Prueba manual en Android y iPhone                                                                   | Pendiente de una persona | Android y iPhone reales                                                                                                                                                                                                                                                                                   |
| PNF-09 | Cambio de paleta en un solo archivo                                                                 | Aprobado                 | `tests/e2e/paleta.test.mjs` y `reports/pruebas/paleta-alternativa-*.png`. Las imágenes de ejemplo conservan sus colores porque son contenido                                                                                                                                                              |
| PNF-10 | Búsqueda automática de claves en el repositorio                                                     | Aprobado                 | `npm run secretos` y `tests/unit/secretos.test.ts`                                                                                                                                                                                                                                                        |
| PNF-11 | Revisión manual: WhatsApp o contacto a un clic desde cada página, menú arriba y contacto al final   | Parcial                  | Automatizado: botón de WhatsApp en todas las páginas y menú arriba. Falta la revisión manual                                                                                                                                                                                                              |
| PNF-12 | Revisión manual: informe de cobertura de 80% o más y pruebas de navegador y del servicio ejecutadas | Parcial                  | Cobertura de líneas 100 % y ramas 98,67 %, cifra anterior al panel; pruebas ejecutadas. Falta la revisión manual                                                                                                                                                                                          |
| PNF-13 | Revisión manual: TypeScript en modo estricto, código por capas y documentación al día               | Parcial                  | `npm run check` sin errores, TypeScript estricto y documentos al día. Falta la revisión manual                                                                                                                                                                                                            |
| PNF-14 | Revisión manual: HTTP redirige a HTTPS y la respuesta incluye HSTS                                  | Parcial                  | HSTS presente en las respuestas locales. La redirección a HTTPS se revisa publicado                                                                                                                                                                                                                       |
| PNF-15 | Revisión manual: permisos de GitHub y verificación en dos pasos obligatoria en las cuentas          | Pendiente de una persona | Permisos y verificación en dos pasos en las cuentas                                                                                                                                                                                                                                                       |
| PNF-16 | Revisión manual: el sitio publicado se sirve desde la red de Cloudflare                             | Pendiente de una persona | Publicado. Falta la revisión                                                                                                                                                                                                                                                                              |
| PNF-17 | Revisión manual: repositorio, cuentas y dominio a nombre del estudio                                | Pendiente de una persona | Repositorio, cuentas y dominio a nombre del Estudio                                                                                                                                                                                                                                                       |
| PNF-18 | Revisión manual: planes sin costo de hosting y solo el dominio como gasto del estudio               | Pendiente de una persona | Revisión de planes y costos                                                                                                                                                                                                                                                                               |
| PNF-19 | Revisión manual: la arquitectura permite agregar R2, D1 o un portal sin rehacer el sitio            | Parcial                  | Contenido y servicio separados en capas, ver `docs/tecnico/decisiones`. Falta la revisión manual                                                                                                                                                                                                          |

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
"Corta los cuerpos grandes" (`seguridad.test.mjs`) daba a veces 500: se respondía 413 sin leer el
cuerpo y el servidor local fallaba al escribirlo (EPIPE). Ahora el resto se lee y descarta, con tope.

| Tema                                                                                      | Evidencia                                                                                           |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Contraste de los pares nuevos y de alto contraste (7:1)                                   | `tests/unit/diseno.test.ts`                                                                         |
| Encabezado fijo, compacto y sin desborde a 320, 768 y 1440                                | `tests/e2e/portada.test.mjs`                                                                        |
| Anclas que no quedan bajo el encabezado                                                   | `tests/e2e/portada.test.mjs`                                                                        |
| Menú móvil: foco, Tab atrapado, Escape y fondo                                            | `tests/e2e/portada.test.mjs`                                                                        |
| Hero, lista de áreas, monogramas, imagen de portada opcional                              | `tests/e2e/paginas.test.mjs`, `tests/e2e/limites.test.mjs`, `tests/unit/contenido-esquemas.test.ts` |
| Pie con enlaces legales, `#cookies` y sin almacenamiento (ampliación de PE-19)            | `tests/e2e/paginas.test.mjs`                                                                        |
| Sin contenido fuera de landmarks (regla `region`)                                         | `tests/e2e/paginas.test.mjs`                                                                        |
| Marcado del QR solo en Contacto (PE-15)                                                   | `tests/e2e/salida.test.mjs`                                                                         |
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
| API, colección de contacto: 27 solicitudes y 116 aserciones (campos, 405, 413, 415, 403, trampa, encabezados y cookies en cada respuesta)                     | `postman/contacto.postman_collection.json`, `npm run test:api` |
| Carga con JMeter (ejecutada en el ciclo 9)                                                                                                                    | `tests/carga/plan.jmx`                                         |

## Carga con JMeter

`npm run build && JMETER_HOME=/ruta/apache-jmeter node tests/carga/jmeter.mjs` levanta la vista
previa en un puerto propio, corre `tests/carga/plan.jmx` sin interfaz y resume el resultado. Cada
usuario visita la portada, áreas, un artículo y contacto, y envía una consulta simulada, con 300 ms
entre pasos. Por defecto: 600 usuarios, 20 s de subida y 60 s.

Ambas corridas son del ciclo 9, en un AMD Ryzen 7 5800X con JMeter 5.6.3 y Java 21, 600 usuarios
durante 60 s y sin errores ([registro](ciclos/ciclo-09.md)). No se repitió después.

| Corrida                             | Solicitudes | p95    | Estado      |
| ----------------------------------- | ----------- | ------ | ----------- |
| Primera, antes del rediseño         | 49.121      | 502 ms | Histórica   |
| Después del rediseño del 2026-12-24 | 49.400      | 511 ms | **Vigente** |

La primera dio además 820 solicitudes por segundo, p50 339 ms y p99 583 ms.

Mide este computador con el servidor local y el generador a la vez: no dice cuánto aguanta el
sitio en Cloudflare. Contra una dirección publicada hay que usar `-Jformulario=false`, porque cada
envío sería un correo real.

## Carga local anterior

`node tests/carga.mjs` mide solo el servicio de contacto: 50 conexiones, 20 s. Ciclo 8 (i5-12500H):
8.505 solicitudes, p95 156 ms, 0 errores. Ciclo 6 (Ryzen 7 5800X): 11.405 solicitudes, p95 113 ms.

## Ciclo 09

Totales en el [registro del ciclo](ciclos/ciclo-09.md). Pruebas nuevas:

| Tema                                                       | Evidencia                                                             |
| ---------------------------------------------------------- | --------------------------------------------------------------------- |
| Envío con Resend, elección real o simulada y errores       | `tests/unit/contacto-resend.test.ts`, `tests/e2e/formulario.test.mjs` |
| Indicaciones del formulario y retiro del error al corregir | `tests/e2e/formulario.test.mjs`                                       |
| Menú de accesibilidad de tres botones                      | `tests/e2e/preferencias.test.mjs`                                     |
| Acción de contacto en la portada y menú con texto ampliado | `tests/e2e/portada.test.mjs`                                          |
| Pie, año, subdominio y compilación sin claves ni correos   | `tests/e2e/salida.test.mjs`, `tests/unit/configuracion.test.ts`       |
| Datos ficticios fuera de los buscadores                    | `tests/unit/seo.test.ts`                                              |
| `svgo` con `css-select` 7                                  | `tests/unit/svgo.test.ts`                                             |
| Panel anterior (retirado en el ciclo 11)                   | ver [paridad](ciclos/ciclo-11.md)                                     |
| Catálogo de piezas                                         | `tests/e2e/muestra.test.mjs`                                          |

Segunda tanda del ciclo:

| Requisito | Tema                                                            | Evidencia                                                      |
| --------- | --------------------------------------------------------------- | -------------------------------------------------------------- |
| RNF-01    | 430 px entre los anchos y teléfono en horizontal                | `tests/helpers/navegador.mjs`, `tests/e2e/horizontal.test.mjs` |
| RF-17     | Respuesta 503: mensaje, datos conservados y reintento           | `tests/e2e/formulario.test.mjs`                                |
| RF-21     | Destinatario y remitente fijos; correo solo en texto            | `tests/unit/contacto-resend.test.ts`                           |
| —         | Caracteres de control rechazados                                | `tests/e2e/seguridad.test.mjs`                                 |
| —         | El mapa rechaza código, otros dominios y direcciones sin cifrar | `tests/unit/contenido-esquemas.test.ts`                        |
| PU-13     | El teléfono tampoco queda en los registros                      | `tests/e2e/registros.test.mjs`                                 |
| —         | Fuentes pedidas por adelantado                                  | `tests/e2e/salida.test.mjs`                                    |
| PNF-09    | Comparación de imágenes para la regresión visual                | `tests/unit/comparar-imagenes.test.ts`, `tests/visual.mjs`     |

**Capturas al fallar.** Si una prueba de navegador falla, `tests/helpers/capturas-fallos.mjs` guarda
la pantalla en `reports/fallos/`. La integración continua las sube solo en ese caso, por 7 días.

**Regresión visual.** `npm run build && npm run test:visual` compara portada, contacto, un área y
el menú de accesibilidad a 375 y 1440 px en Chrome. Queda fuera de `verificar` porque las fuentes
cambian entre equipos. Las referencias (`tests/visual/referencias/`, 8 imágenes, 240 KB) se
crearon con el aspecto aprobado; se renuevan con `npm run test:visual -- --actualizar` solo cuando
un cambio de aspecto se apruebe.

Las pruebas de indexación pasan a identificarse como RNF-04 (antes PU-22, que es el caso de videos).

### Menú, terceros y privacidad

| Qué se comprueba                                                              | Prueba                                 |
| ----------------------------------------------------------------------------- | -------------------------------------- |
| Un solo acceso a contacto en el menú (RF-13), enlace en el pie, página actual | `tests/e2e/contacto-terceros.test.mjs` |
| Sin aviso de conexión ni solicitudes a terceros antes del clic (RF-12, RF-22) | `tests/e2e/contacto-terceros.test.mjs` |
| Separación y nombres vigentes en la política de privacidad                    | `tests/e2e/contacto-terceros.test.mjs` |

## Ciclo 11

| Tema                                          | Evidencia                                                       |
| --------------------------------------------- | --------------------------------------------------------------- |
| Ingreso, roles y usuarios                     | `tests/unit/panel-{acceso,permisos,usuarios}.test.ts`           |
| Contenido, publicación e imágenes             | `tests/unit/panel-{contenido,publicacion,imagenes}.test.ts`     |
| Lo que se hace en el panel llega al sitio     | `tests/e2e/panel-a-sitio.test.mjs`                              |
| Pantalla: edición, listas, imágenes, usuarios | `tests/e2e/pantalla-{editor,listas,imagenes,usuarios}.test.mjs` |
| Pantalla: reportes, diseño y accesibilidad    | `tests/e2e/pantalla-{reportes,diseno,accesibilidad}.test.mjs`   |
| Arranque del panel local                      | `tests/e2e/panel-espera.test.mjs`                               |
| El panel y la compilación aceptan lo mismo    | `tests/unit/contenido-panel.test.ts`                            |
| Worker compilado y panel local                | `tests/e2e/panel-{compilado,local}.test.mjs`                    |
| Métricas, reportes y respaldo                 | `tests/unit/{metricas,panel-reportes,panel-respaldo}.test.ts`   |
| Restaurar en una base vacía da el mismo sitio | `tests/e2e/respaldo-d1.test.mjs`                                |
| No queda Keystatic y sus rutas no responden   | `tests/unit/sin-keystatic.test.ts`, `e2e/seguridad-sitio`       |

## Protección del formulario (subciclo 12.12)

Todo con servicios falsos, sin red. `tests/e2e/turnstile.test.mjs` compila una copia con una clave
de sitio de mentira, ejecuta el Worker compilado en Miniflare, que intercepta la verificación y el
correo, y reemplaza en el navegador el script de Cloudflare. El widget real no se prueba.

| Tema                                                          | Evidencia                               |
| ------------------------------------------------------------- | --------------------------------------- |
| Adaptador: token válido, rechazado, otro sitio, fallos de red | `tests/unit/contacto-turnstile.test.ts` |
| Modos del servicio y correo real sin Turnstile                | `tests/unit/contacto-servicio.test.ts`  |
| Reintento sin duplicar el correo                              | `tests/unit/contacto-resend.test.ts`    |
| Carga diferida, token por envío, vencido y script bloqueado   | `tests/e2e/turnstile.test.mjs`          |

## Ciclo 12

Suites nuevas. Las pruebas vistas fallar y sus resultados están en el
[registro del ciclo](ciclos/ciclo-12.md).

| Tema                               | Evidencia                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------ |
| Aprobación al publicar y papelera  | `tests/unit/panel-{aprobacion,papelera}.test.ts`                                           |
| Sesión, salida y cuenta sin acceso | `tests/unit/panel-sesion.test.ts`, `tests/e2e/pantalla-sesion.test.mjs`                    |
| Ancho y marco del panel            | `tests/e2e/pantalla-{layout,navegacion}.test.mjs`                                          |
| Publicación efectiva e historial   | `tests/unit/panel-publicacion-efectiva.test.ts`, `tests/e2e/pantalla-publicacion.test.mjs` |
| Turnstile                          | `tests/unit/contacto-turnstile.test.ts`, `tests/e2e/turnstile.test.mjs`                    |
| Ejecutor de las colecciones        | `tests/unit/ejecutor-api.test.ts`                                                          |

**Deploy hook en pruebas.** `PANEL_GANCHO` activa **Publicar** en el panel local contra un deploy
hook falso. Solo admite direcciones de `127.0.0.1`.

**CPU del panel.** `npm run build && node tests/cpu-panel.mjs [repeticiones]` mide las rutas más
pesadas con el Worker compilado. Sirve para comparar en un mismo equipo y no reemplaza las métricas
de Cloudflare. Queda fuera de `verificar`. Cifras en [12.15](ciclos/ciclo-12.md).

## Regresiones de la experiencia adaptativa

Estos casos amplían el plan histórico. Los resultados por etapa y las limitaciones están en el
[registro de la revisión](ciclos/ciclo-ux-adaptativa.md). Las pruebas están en `tests/e2e/`.

| Recorrido         | Comprobación                                                                                                                                             | Archivo                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Portada           | Mismo borde izquierdo en portada, listados, marca y pie. Topes de alto a 320, 390 y 768 px. Sin desborde                                                 | `ancho-portada.test.mjs`                     |
| Consulta          | Alternancia de medio, valores conservados, error contextual, orden de los avisos y foco                                                                  | `formulario.test.mjs`, `recorridos.test.mjs` |
| Inicio y Contacto | En Contacto y en una ficha de área, posición de radios, área y nombre. Enlace de WhatsApp accesible a 390 y 1440 px y QR visible solo en la vista amplia | `contacto-adaptable.test.mjs`                |
| Primera visita    | Espacio del aviso, desplazamiento en Contacto, acceso directo sin duplicar, elecciones y reapertura                                                      | `consentimiento.test.mjs`                    |
| Biblioteca        | Datos ficticios, cambio de 12 a 4 fichas, navegación desde el pie, foco en el estado, búsqueda, borrador y axe                                           | `biblioteca.test.mjs`                        |
| Pantalla baja     | Encabezado que se desplaza, anclas a la vista, título y botones en la primera pantalla y foto sin cortes                                                 | `horizontal.test.mjs`                        |
| Editor amplio     | Formulario y vista previa a la vez, foco y cursor intactos, HTML como texto y cambio de ancho sin perder lo escrito                                      | `editor-amplio.test.mjs`                     |

## La ruta del caso

Resultados por bloque en el [registro](ciclos/ciclo-ruta-del-caso.md). Las pruebas de navegador están en
`tests/e2e/` y corren en Chrome y Firefox.

| Recorrido          | Comprobación                                                             | Archivo                                      |
| ------------------ | ------------------------------------------------------------------------ | -------------------------------------------- |
| Portada            | Pregunta, áreas y acción en la primera pantalla, alto y línea            | `ruta-portada.test.mjs`                      |
| Escritorio         | Paradas en orden, línea sin cruzar texto y situaciones con enlace        | `ruta-escritorio.test.mjs`                   |
| Contexto           | Área y situación en el formulario y en WhatsApp, y fragmentos inventados | `contexto.test.mjs`, `unit/contexto.test.ts` |
| Barra de acción    | Una acción siempre a la vista y nada tapado                              | `barra-accion.test.mjs`                      |
| Menú               | Pantalla completa, foco según el modo de abrir y alcance de cada enlace  | `menu.test.mjs`                              |
| Páginas interiores | Orden del área, resumen en Contacto y correos                            | `interiores.test.mjs`                        |
| Títulos            | Un H1 por ruta, sin saltos ni vacíos, y jerarquía del perfil             | `titulos.test.mjs`, `unit/titulos.test.ts`   |

PE-15 comprueba la presencia en el HTML. La visibilidad se comprueba en navegador. Para medir
la biblioteca se usa la base temporal de la prueba del panel. El cambio de página ocurre en el
navegador y no acredita una reducción del volumen de metadatos devuelto por la API.
