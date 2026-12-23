# Ciclo 02: lógica con pruebas primero

- Identificador: CICLO-02
- Fecha: 2026-12-23
- Rama: `feat/ciclo-02-logica`, creada desde `develop`
- Estado: Aprobado
- Aprobación: líder técnico, 2026-12-23

## Objetivo

Escribir la lógica del sitio como funciones sin interfaz, con los casos PU-01 a PU-25 de la
documentación del proyecto. No se conectó a páginas ni a rutas.

## Roles

- Líder técnico: define el alcance y audita.
- Desarrollo: implementa y prueba.

## Módulos

| Archivo en `src/lib`                            | Contenido                            |
| ----------------------------------------------- | ------------------------------------ |
| `contacto/esquema.ts`, `contacto/procesar.ts`   | Validación y servicio del formulario |
| `whatsapp.ts`                                   | Teléfono, enlace y QR                |
| `contenido/esquemas.ts`, `contenido/filtros.ts` | Esquemas y filtros de publicación    |
| `seo.ts`                                        | Metadatos y datos estructurados      |
| `seguridad.ts`                                  | Política de contenido y encabezados  |
| `video.ts`, `etica.ts`, `imagenes.ts`           | Videos, frases prohibidas e imágenes |
| `texto.ts`, `slug.ts`                           | Tildes, iniciales y slug             |

## Casos de prueba

| Caso  | Descripción                                                                                | Archivo en `tests/unit`                                 | Resultado |
| ----- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------- | --------- |
| PU-01 | El esquema de contacto acepta una consulta válida                                          | `contacto-esquema.test.ts`, `contacto-procesar.test.ts` | 18 de 18  |
| PU-02 | Rechaza nombre vacío o de menos de 2 caracteres                                            | `contacto-esquema.test.ts`, `contacto-procesar.test.ts` | 10 de 10  |
| PU-03 | Exige correo o teléfono, al menos uno                                                      | `contacto-esquema.test.ts`                              | 2 de 2    |
| PU-04 | Valida el formato del correo                                                               | `contacto-esquema.test.ts`                              | 6 de 6    |
| PU-05 | Valida teléfono chileno con formato +56 9 y 8 dígitos                                      | `contacto-esquema.test.ts`, `whatsapp.test.ts`          | 22 de 22  |
| PU-06 | Rechaza mensajes de más de 1.000 caracteres                                                | `contacto-esquema.test.ts`                              | 5 de 5    |
| PU-07 | Rechaza la consulta si el consentimiento no está marcado                                   | `contacto-esquema.test.ts`                              | 4 de 4    |
| PU-08 | Descarta en silencio si el campo trampa para robots trae texto                             | `contacto-procesar.test.ts`                             | 1 de 1    |
| PU-09 | Rechaza si Turnstile no valida el pase o no responde                                       | `contacto-esquema.test.ts`, `contacto-procesar.test.ts` | 10 de 10  |
| PU-10 | Responde 403 si el origen no es el mismo sitio                                             | `contacto-procesar.test.ts`                             | 9 de 9    |
| PU-11 | Responde 415 si no es JSON y 413 si supera 10 KB                                           | `contacto-procesar.test.ts`                             | 9 de 9    |
| PU-12 | Responde 502 con mensaje y WhatsApp si el correo falla                                     | `contacto-procesar.test.ts`                             | 3 de 3    |
| PU-13 | No escribe el contenido de la consulta en los registros                                    | `contacto-procesar.test.ts`                             | 2 de 2    |
| PU-14 | Arma el enlace de WhatsApp con el número normalizado y el mensaje codificado               | `whatsapp.test.ts`                                      | 2 de 2    |
| PU-15 | El código QR contiene el mismo enlace del botón                                            | `whatsapp.test.ts`                                      | 2 de 2    |
| PU-16 | Genera el slug desde el título, sin tildes ni espacios                                     | `slug.test.ts`, `texto.test.ts`                         | 2 de 2    |
| PU-17 | Excluye áreas no publicadas, abogados ocultos, testimonios ocultos y borradores            | `contenido-filtros.test.ts`                             | 6 de 6    |
| PU-18 | Ordena áreas y equipo por el campo orden                                                   | `contenido-filtros.test.ts`                             | 3 de 3    |
| PU-19 | Genera título y descripción únicos por página                                              | `seo.test.ts`                                           | 8 de 8    |
| PU-20 | Genera datos estructurados LegalService válidos                                            | `seo.test.ts`                                           | 3 de 3    |
| PU-21 | Arma los encabezados de seguridad esperados                                                | `contacto-procesar.test.ts`, `seguridad.test.ts`        | 7 de 7    |
| PU-22 | Acepta solo enlaces de YouTube o Vimeo y usa el modo sin cookies                           | `video.test.ts`                                         | 31 de 31  |
| PU-23 | Detecta frases prohibidas como garantizado, 100% o ganamos tu juicio en el contenido       | `etica.test.ts`                                         | 36 de 36  |
| PU-24 | Los esquemas de contenido rechazan entradas incompletas                                    | `contenido-esquemas.test.ts`                            | 32 de 32  |
| PU-25 | Acepta imágenes JPG, PNG y WebP de hasta 5 MB y rechaza otros tipos o archivos más grandes | `imagenes.test.ts`                                      | 14 de 14  |

Las iniciales (RF-05) no tienen caso PU propio y se prueban en `texto.test.ts`.

## Resultados desde una instalación limpia

| Comando                 | Resultado                                    |
| ----------------------- | -------------------------------------------- |
| `npm ci`                | Correcto, 809 paquetes                       |
| `npm run check`         | 0 errores, 0 advertencias                    |
| `npm run lint`          | Sin observaciones                            |
| `npm run format:check`  | Correcto                                     |
| `npm test`              | 251 de 251                                   |
| `npm run test:coverage` | Líneas 100 %, ramas 98,81 %, funciones 100 % |
| `npm run build`         | Correcto                                     |
| `npm run test:e2e`      | 2 de 2                                       |
| `npm run test:api`      | 4 de 4 comprobaciones                        |

El umbral de 80 % está en `vitest.config.ts`. Se comprobó con un archivo temporal sin pruebas
que la cobertura lo incluye con 0 %.

## Prueba primero

Cada módulo tiene un commit con la prueba en rojo y otro con la implementación. En `seo.test.ts`
el rojo fue un fallo al cargar el archivo, sin casos ejecutados, porque las funciones pendientes
se llaman fuera de las pruebas. El ajuste de tipos de la política se detectó con `astro check`.

## Decisiones

Contacto:

- El origen permitido es el de la propia dirección solicitada. Sin cabecera `Origin` responde 403.
- El orden es: método, origen, tipo de contenido, tamaño, JSON, campo trampa, campos, Turnstile
  y envío.
- El verificador y el envío tienen un límite de 5 segundos. Un envío que vence responde 502,
  aunque el correo podría salir después.
- El registro recibe solo el código de estado y el resultado.
- Los errores de correo o teléfono faltante van en el campo `contacto`.
- Se aceptan solo celulares chilenos.

Contenido:

- No hay campo `slug`: es el nombre del archivo, que Astro entrega como identificador.
- No hay campos `contenido` ni `curriculum` en los datos: son el cuerpo de la entrada.
- Los campos usan nombres como `razonSocial` o `fechaAutorizacion`.
- El filtro de artículos entrega autor y área solo si son públicos, y quita sus identificadores.

Seguridad:

- Astro pone una etiqueta `meta` con la política y los hashes. Los encabezados HTTP llevan el
  resto. Los navegadores aplican ambas políticas, por eso el encabezado solo repite
  `frame-ancestors`, que en `meta` no funciona.
- El adaptador de Cloudflare no genera encabezados desde Astro. Las páginas estáticas necesitan
  un archivo `public/_headers`, que no se aplica a las respuestas del Worker. Por eso el
  servicio de contacto agrega sus propios encabezados.
- HSTS sin `includeSubDomains` mientras el dominio esté [Por definir].
- Se probó la política en una compilación temporal y Astro generó la etiqueta esperada.

Ética:

- Se ignora una frase negada en las cuatro palabras anteriores. "Sin duda" y "no dude" no
  cuentan como negación.
- "garantiza" solo se marca con contexto, porque es lenguaje jurídico habitual.
- Todo "100 %" se marca, aunque no hable de resultados.

QR:

- No se decodifica, porque exige otra dependencia. PU-15 reconstruye los módulos del SVG y los
  compara con la matriz generada para el mismo enlace.

## Seguridad y dependencias

- Sin dependencias nuevas. Sin claves ni datos personales. Los números de las pruebas son
  ficticios.
- `npm audit` sin cambios: 27 avisos en total. Riesgo aceptado en el ciclo 01.

## Pendientes

- Conectar el servicio a `/api/contacto` con Turnstile y envío simulado, y probar PA-01 a PA-15.
- Conectar `security.csp`, crear `public/_headers` y revisar el resaltado de código de
  Markdown, porque Astro advierte que no es compatible con la política.
- Conectar los esquemas a las colecciones de Astro y completar Keystatic. La entrada de ejemplo
  de áreas solo tiene título y resumen, así que todavía no cumple el esquema.
- Validar las imágenes al subirlas desde el panel. Hoy la función no está conectada.
- Las páginas deben usar los filtros. El perfil de un abogado aún debe omitir las áreas no
  publicadas.
- El detector de frases no reemplaza la revisión de un abogado. Puede fallar con giros como
  "no solo garantizamos".
- Cloudflare Web Analytics no está en la política, porque no se pidió.

## Próximo ciclo (propuesto)

Plantilla común, colecciones de contenido y páginas, con sus pruebas de navegador.
