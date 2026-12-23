# Ciclo 04: páginas

- Identificador: CICLO-04
- Fecha: 2026-12-23
- Rama: `feat/ciclo-04-paginas`, creada desde `develop`
- Estado: Aprobado
- Aprobación: líder técnico, 2026-12-23

## Objetivo

Construir las páginas del sitio. El formulario de contacto queda para el ciclo 05.

## Roles

- Líder técnico: define el alcance y audita.
- Desarrollo: implementa y prueba.

## Cambios

- Portada completa, con composición propia en SVG junto al titular desde 48 rem y ritmo distinto
  entre secciones.
- Áreas, equipo y artículos con su listado y detalle. Contacto, privacidad, aviso legal y 404.
- Título, descripción, canónica, Open Graph y JSON-LD `LegalService` en cada página.
- `sitemap-index.xml` con `@astrojs/sitemap` (dependencia autorizada) y `robots.txt`.
- Direcciones sin barra final (`trailingSlash: 'never'`, `build.format: 'file'`). Con barra, el
  runtime redirige con 307.
- Imágenes propias para artículos y entrevista. Un área de ejemplo tiene video.

## Control de la maqueta

`src/lib/sitio.ts` reúne `url` y `maqueta`. Con `maqueta: true` cada página lleva
`<meta name="robots" content="noindex">` y el aviso "Maqueta con contenido de ejemplo".

- `robots.txt` permite el rastreo, para que el buscador alcance a leer el `noindex`.
- El mapa del sitio se publica igual. Solo enumera direcciones y no anula el `noindex`.
- Lighthouse marcará en SEO que la página bloquea la indexación, así que esa categoría quedará
  bajo lo que daría sin `noindex`. No se ejecutó Lighthouse en este ciclo.

## Páginas de error

- `404.html` se entrega con código 404 por `assets.notFoundHandling: '404-page'`.
- No se creó una página 500. La salida publicada solo tiene archivos, sin código de servidor
  (`config.json` del Worker sin `mainModule`), así que ninguna página 500 propia se usaría. Se
  debe revisar cuando exista `/api/contacto`.

## Resultados desde una instalación limpia

| Comando                   | Resultado                                    |
| ------------------------- | -------------------------------------------- |
| `npm ci`                  | Correcto, 812 paquetes                       |
| `npm run check`           | 0 errores, 0 advertencias                    |
| `npm run lint`            | Sin observaciones                            |
| `npm run format:check`    | Correcto                                     |
| `npm test`                | 383 de 383                                   |
| `npm run test:coverage`   | Líneas 100 %, ramas 98,93 %, funciones 100 % |
| `npm run build`           | Correcto                                     |
| `npm run test:e2e`        | 228 de 228, en 73 s                          |
| `npm run test:api`        | 5 solicitudes y 6 comprobaciones, sin fallos |
| `node tests/capturas.mjs` | 26 capturas en `reports/ciclo-04/`           |

La prueba `vacios.test.mjs` modifica `src/content`, compila, lo restaura y vuelve a compilar.

## Casos del plan de pruebas

"Rutas" son las 15 del mapa del sitio más una inexistente, en Chrome y Firefox.

| Caso          | Qué se comprobó                                                  | Resultado      |
| ------------- | ---------------------------------------------------------------- | -------------- |
| PE-01         | Un h1 y los dos botones visibles en 375x667 y 1280x720           | Aprobado       |
| PE-02         | El menú de escritorio lleva a cada página y la marca como actual | Aprobado       |
| PE-03         | Menú móvil abre, cierra con Esc y actualiza `aria-expanded`      | Aprobado       |
| PE-04         | Área con abogados, artículos relacionados y llamado a la acción  | Aprobado       |
| PE-05         | Inexistentes y ocultas responden 404 con enlaces                 | Aprobado       |
| PE-06         | Solo perfiles visibles, el perfil abre                           | Aprobado       |
| PE-07         | Listado y detalle de artículos, con aviso                        | Aprobado       |
| PE-08         | Video sin marco hasta el clic, carga sin violar la política      | Aprobado (1)   |
| PE-09         | Mapa sin marco hasta el clic, carga sin violar la política       | Aprobado (1)   |
| PE-10 a PE-13 | Formulario                                                       | Ciclo 05       |
| PE-14         | Pie con datos legales, crédito y enlaces                         | Aprobado       |
| PE-15         | Botón flotante en todas las páginas                              | Aprobado       |
| PE-16         | Sin desplazamiento horizontal en 8 anchos, en las rutas          | Aprobado       |
| PE-17         | axe-core sin graves ni críticos, en las rutas                    | Aprobado       |
| PE-18         | Teclado, foco visible y saltar al contenido, en las rutas        | Aprobado       |
| PE-19         | Sin cookies al cargar, en las rutas                              | Aprobado       |
| PE-20         | Sin solicitudes a terceros al cargar, en las rutas               | Aprobado       |
| PE-21         | 640 px de ancho, equivalente a 200 % sobre 1280                  | Aprobado (2)   |
| PE-22         | Chrome y Firefox                                                 | Aprobado       |
| PE-23         | Nosotros con presentación y valores                              | Aprobado       |
| PE-24         | Tarjetas solo de áreas publicadas y en orden                     | Aprobado       |
| PE-25         | Entrevista presente, y ausente al vaciarla                       | Aprobado       |
| PE-26         | Preguntas abren y cierran con mouse y teclado                    | Aprobado       |
| PE-27         | Privacidad y aviso legal desde el pie                            | Parcial (3)    |
| PE-28         | Ingreso al panel publicado                                       | Fuera de ciclo |
| PE-29         | Aviso de primera consulta                                        | Preparado (4)  |
| PA-15         | Mapa del sitio y `robots.txt`                                    | Aprobado       |

1. Solo en Chrome, que es donde se leen los errores de consola.
2. Es una emulación del ancho. Falta una revisión manual con el zoom del navegador.
3. El enlace desde el formulario llega con el formulario.
4. El texto tiene prueba unitaria. No se muestra mientras la modalidad no esté confirmada.

## Contenido oculto

Se revisan todos los archivos compilados: no aparecen el Socio C, el área no publicada, el
borrador ni el testimonio oculto, ni sus imágenes originales. La prueba busca los datos de
demostración actuales por su nombre.

## Decisiones

- Portada y contacto muestran el QR en su contenido y el pie no lo repite.
- En los artículos, autor y área aparecen solo si son públicos.
- Los textos legales están en las páginas, no en el panel.
- El detalle de un área, persona o artículo arma su descripción con el nombre, para que no se
  repita entre páginas.

## Seguridad

- Dependencia nueva: `@astrojs/sitemap`. Sin claves ni datos personales.
- Privacidad y aviso legal son textos de ejemplo. Los revisa el Estudio.

## Limitaciones y pendientes

- El formulario no existe todavía y la política de privacidad lo dice. Debe cambiar en el ciclo 05.
- Faltan datos `[Por definir]`, dominio y fotografías.
- Lighthouse y la revisión manual de accesibilidad están pendientes.
- El commit `6860a04` quedó con una prueba en rojo, corregida en `7ccabec`.
- Siguen los pendientes del panel anotados en el ciclo 03.

## Próximo ciclo (propuesto)

Formulario de contacto con envío simulado y encabezados de `/api/contacto`.
