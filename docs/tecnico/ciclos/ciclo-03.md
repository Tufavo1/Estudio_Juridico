# Ciclo 03: diseño y contenido

- Identificador: CICLO-03
- Fecha: 2026-12-23
- Rama: `feat/ciclo-03-diseno-contenido`, creada desde `develop`
- Estado: Aprobado
- Aprobación: líder técnico, 2026-12-23

## Objetivo

Conectar el contenido, definir el sistema de diseño y construir los componentes. Las páginas
definitivas quedan para el ciclo 04.

## Roles

- Líder técnico: define el alcance y audita.
- Desarrollo: implementa y prueba.

## Cambios

- Todo el texto visible trata de tú.
- Cuatro colecciones y dos registros únicos en Astro y en el panel, con reglas compartidas en
  `src/lib/contenido/limites.ts`.
- La compilación se detiene si algo publicado no tiene cuerpo. Se comprobó vaciando un área.
- Datos de demostración identificados como ejemplo, con imágenes abstractas propias.
- Sistema de diseño (ver `docs/tecnico/sistema-de-diseno.md`), componentes y portada con la plantilla.
- Muestra de componentes en `/muestra`, solo en desarrollo.
- Política de contenido activa en Astro, `public/_headers` y resaltado de código desactivado.

## Video de demostración

"Delitos contra la Propiedad: Robos y Hurtos - Ley Fácil", del canal BCNChile de la Biblioteca
del Congreso Nacional (`youtube.com/watch?v=w5wtpKbwqE8`). El 2026-12-23 la consulta oEmbed de
YouTube respondió con ese título y canal. No se revisó su contenido completo ni se reprodujo.

## Resultados desde una instalación limpia

| Comando                   | Resultado                                    |
| ------------------------- | -------------------------------------------- |
| `npm ci`                  | Correcto, 809 paquetes                       |
| `npm run check`           | 0 errores, 0 advertencias                    |
| `npm run lint`            | Sin observaciones                            |
| `npm run format:check`    | Correcto                                     |
| `npm test`                | 376 de 376                                   |
| `npm run test:coverage`   | Líneas 100 %, ramas 98,88 %, funciones 100 % |
| `npm run build`           | Correcto                                     |
| `npm run test:e2e`        | 42 de 42                                     |
| `npm run test:api`        | 5 solicitudes y 6 comprobaciones, sin fallos |
| `node tests/capturas.mjs` | 9 capturas en `reports/ciclo-03/`            |

## Qué cubren las pruebas de navegador

| Archivo en `tests/e2e` | Servidor     | Navegadores      | Contenido                                                          |
| ---------------------- | ------------ | ---------------- | ------------------------------------------------------------------ |
| `portada.test.mjs`     | Vista previa | Chrome y Firefox | Ancho, menú, sin JavaScript, foco, axe. La política solo en Chrome |
| `muestra.test.mjs`     | Desarrollo   | Chrome y Firefox | Ancho, axe, foco, video y mapa al clic, preguntas, avisos          |
| `panel.test.mjs`       | Desarrollo   | Chrome           | Crear, editar y borrar un artículo; guardar portada y ajustes      |

La prueba del panel escribe en `src/content` y al terminar restaura una copia.

## Decisiones

- El cuerpo de áreas, currículum y artículos se guarda como `.md` con el editor `markdoc` del
  panel, sin agregar dependencias. No permite imágenes, tablas ni bloques de código.
- Las imágenes van en `src/assets/contenido`, para que Astro las optimice.
- El panel repite las reglas de Zod. `contenido-panel.test.ts` falla si cambian los campos o si
  uno acepta lo que el otro rechaza.
- El menú se pliega solo si hay JavaScript.
- El botón flotante se oculta al escribir en un campo y con el menú abierto.
- El enlace escrito junto al QR es corto (`wa.me/número`). El botón y el QR llevan el mensaje.
- Video y mapa son enlaces que, con JavaScript, se convierten en un marco al hacer clic.
- `site` es `https://dominio.invalid` mientras no exista el [dominio].

## Seguridad

- Sin dependencias nuevas, claves ni datos personales. El WhatsApp es ficticio.
- `npm audit` sin cambios: 27 avisos, riesgo aceptado en el ciclo 01.
- La compilación no incluye el panel, la muestra ni React.

## Limitaciones y pendientes

- Los enlaces a áreas, equipo, artículos, contacto y páginas legales dan 404 hasta el ciclo 04.
- La política no se ha probado con video o mapa cargados en una compilación, porque ninguna
  página publicada los usa todavía. La muestra corre sin política.
- El lector del panel no revisa fechas imposibles. Su selector no permite escribirlas y el
  esquema las rechaza.
- La entrevista incompleta se puede guardar en el panel y detiene la compilación.
- El panel muestra sus botones en inglés y las relaciones con la dirección de cada entrada.
- El ícono de cada área se guarda pero no se muestra.
- El panel no limita el peso ni la firma de las imágenes al subirlas.
- Falta decidir si la vista previa debe pedir a los buscadores que no la indexen.
- El perfil de un abogado debe omitir las áreas no publicadas.

## Próximo ciclo (propuesto)

Páginas definitivas, 404 y servicio de contacto con envío simulado.
