# SEO

Lo que el sitio entrega a buscadores y redes. Los textos salen de `src/lib/seo.ts`, de cada página y
del contenido del panel. No se declaran ubicaciones, credenciales ni resultados.

## Mientras es maqueta

`SITIO.maqueta` en `src/lib/sitio.ts` está en `true`: todas las páginas llevan `noindex`, las
respuestas envían `X-Robots-Tag: noindex` y los datos estructurados se limitan a la ficha mínima del
Estudio (nombre y dirección del sitio), sin datos ficticios.

## Por ruta

La columna «Indexable» y la de datos estructurados describen el sitio real, con la maqueta apagada.
Las páginas de error llevan `noindex` siempre, no tienen dirección canónica y no van en el mapa del
sitio.

| Ruta                               | Título                                                                  | Indexable | `og:type` | Datos estructurados además del Estudio |
| ---------------------------------- | ----------------------------------------------------------------------- | --------- | --------- | -------------------------------------- |
| `/`                                | Abogados Litigantes \| Penal, Penal económico, Familia                  | Sí        | website   | WebSite                                |
| `/areas`                           | Áreas de práctica \| Abogados Litigantes                                | Sí        | website   | WebSite y migas                        |
| `/areas/penal`                     | Penal \| Abogados Litigantes                                            | Sí        | website   | WebSite y migas                        |
| `/areas/penal-economico`           | Penal económico \| Abogados Litigantes                                  | Sí        | website   | WebSite y migas                        |
| `/areas/familia`                   | Familia \| Abogados Litigantes                                          | Sí        | website   | WebSite y migas                        |
| `/equipo`                          | Equipo \| Abogados Litigantes                                           | Sí        | website   | WebSite y migas                        |
| `/equipo/socio-a`                  | Tomás Ejemplo Rivas \| Abogados Litigantes                              | Sí        | website   | WebSite y migas                        |
| `/equipo/socia-b`                  | Elena Ejemplo Salas \| Abogados Litigantes                              | Sí        | website   | WebSite y migas                        |
| `/articulos`                       | Artículos \| Abogados Litigantes                                        | Sí        | website   | WebSite y migas                        |
| `/articulos/articulo-de-ejemplo-1` | Cómo prepararte para una audiencia de familia \| Abogados Litigantes    | Sí        | article   | WebSite, migas y artículo              |
| `/articulos/articulo-de-ejemplo-2` | Qué hacer si recibes una citación de la fiscalía \| Abogados Litigantes | Sí        | article   | WebSite, migas y artículo              |
| `/articulos/articulo-de-ejemplo-3` | Qué es la investigación en delitos económicos \| Abogados Litigantes    | Sí        | article   | WebSite, migas y artículo              |
| `/contacto`                        | Contacto \| Abogados Litigantes                                         | Sí        | website   | WebSite y migas                        |
| `/privacidad`                      | Política de privacidad \| Abogados Litigantes                           | Sí        | website   | WebSite y migas                        |
| `/aviso-legal`                     | Aviso legal \| Abogados Litigantes                                      | Sí        | website   | WebSite y migas                        |
| `/404`                             | Página no encontrada \| Abogados Litigantes                             | No        | website   | —                                      |
| `/500`                             | Error del servidor \| Abogados Litigantes                               | No        | website   | —                                      |

Las descripciones se generan así: la portada usa su texto de presentación; área, perfil y artículo,
su nombre y resumen; las listas y el contacto nombran las materias publicadas. Se recortan por
palabra a 160 caracteres.

## Tarjetas al compartir

Todas declaran `twitter:card` grande y una imagen con texto alternativo. Áreas, perfiles y artículos
comparten su propia foto; el resto, la de la portada recortada a 1200 × 630. Los artículos declaran
además fecha y autor. Sin foto de portada la tarjeta es la simple.

## Imágenes

Se publican en AVIF con respaldo WebP, sin metadatos. Límites que se aplican al compilar: 350 KB la
portada, 150 KB una foto de contenido y 200 KB un retrato. Lo que se pasa se vuelve a comprimir y,
si no basta, se reduce. Excepciones: ninguna; se anotan con su motivo en
`src/lib/peso-imagenes.ts`.

## Publicar el sitio real

1. Reemplazar todo dato de ejemplo, incluidos los textos legales pendientes.
2. Poner `maqueta: false` en `src/lib/sitio.ts`.
3. Quitar `X-Robots-Tag: noindex` de `public/_headers`.
4. Confirmar la licencia de las fotos (ver [fotografías](fotografias.md)).

Si queda una marca de ejemplo (ficticio, `example.com`, `[Por definir]`, RUT en ceros o «Ejemplo»),
o la cabecera no coincide con la marca, la compilación falla y enumera cada archivo.

## Pendiente

Alta en Search Console, medición sobre el sitio publicado y prueba de las tarjetas en cada red.
