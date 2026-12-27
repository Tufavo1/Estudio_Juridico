# UX/UI

Actualizado: 2026-12-25. Se complementa con el [sistema de diseño](sistema-de-diseno.md), la
[accesibilidad](../estudio/accesibilidad.md) y las [pruebas](pruebas.md).

## Reglas permanentes

- Cada elemento tiene un propósito que se puede comprobar. No se agrega un componente solo porque
  figura en un catálogo.
- Nada de patrones engañosos.
- No se inventan resultados con usuarios.
- El panel tiene su propia matriz en [auditoría UX del panel](auditoria-ux-panel.md).
- Se distingue la hipótesis, la observación experta y la evidencia de usuarios. Hoy no hay
  evidencia de usuarios.

## Matriz

Estados: **Cumple**, **Cumple parcialmente**, **No cumple**, **No aplica**, **No verificado** y
**Decisión del propietario**. Las pruebas están en `tests/`; "—" indica que no hay prueba
automática.

### Leyes de UX

| ID    | Principio o patrón                                                | Página o componente             | Estado              | Evidencia                                                                                                                | Prueba                                                       |
| ----- | ----------------------------------------------------------------- | ------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| UX-01 | Fitts                                                             | Botones, menú y flotantes       | Cumple              | Objetivos de 44 px                                                                                                       | `e2e/accesibilidad.test.mjs`                                 |
| UX-02 | Hick y sobrecarga de opciones                                     | Menú, accesibilidad, formulario | Cumple parcialmente | Observación experta: desplegable de Áreas, 2 enlaces y una acción; 3 controles de accesibilidad. Sin prueba con personas | `e2e/preferencias.test.mjs`, `e2e/rediseno.test.mjs`         |
| UX-03 | Jakob y modelo mental                                             | Todo el sitio                   | Cumple parcialmente | Patrones habituales (marca que lleva a inicio, menú, pie legal). Observación experta                                     | `e2e/portada.test.mjs`, `e2e/paginas.test.mjs`               |
| UX-04 | Miller, memoria de trabajo y fragmentación                        | Listas y secciones              | Cumple parcialmente | 3 áreas, 3 valores, 3 artículos, 5 preguntas plegadas. Observación experta                                               | `e2e/paginas.test.mjs`                                       |
| UX-05 | Carga cognitiva y navaja de Occam                                 | Formulario y accesibilidad      | Cumple parcialmente | Solo los campos necesarios y tres controles. Observación experta                                                         | `e2e/formulario.test.mjs`, `e2e/preferencias.test.mjs`       |
| UX-06 | Región común, proximidad, semejanza, conexión uniforme y Prägnanz | Tarjetas, secciones, formulario | Cumple parcialmente | Una rejilla y un patrón de tarjeta; `fieldset` para el contacto. Observación experta                                     | —                                                            |
| UX-07 | Von Restorff y atención selectiva                                 | Botón principal                 | Cumple              | Un solo nombre para la acción, «Agenda tu consulta»; las páginas de error tienen un botón principal y enlaces            | —                                                            |
| UX-08 | Posición serial                                                   | Menú y portada                  | Cumple parcialmente | Abre con Áreas y cierra con la acción; las páginas terminan en la consulta o el llamado. Observación experta             | `e2e/portada.test.mjs`                                       |
| UX-09 | Estética y usabilidad                                             | Todo el sitio                   | No verificado       | Exige personas                                                                                                           | —                                                            |
| UX-10 | Doherty                                                           | Formulario y carga              | Cumple parcialmente | Indicador de envío y respuesta local rápida. Sin métricas de campo                                                       | `e2e/formulario.test.mjs`                                    |
| UX-11 | Tesler                                                            | Formulario y accesibilidad      | Cumple              | El sistema normaliza el teléfono, recuerda la preferencia y explica cada error                                           | `unit/contacto-esquema.test.ts`, `e2e/preferencias.test.mjs` |
| UX-12 | Postel                                                            | Servicio de contacto            | Cumple              | Normaliza la entrada y valida con rigor                                                                                  | `unit/contacto-esquema.test.ts`, `e2e/seguridad.test.mjs`    |
| UX-13 | Pareto                                                            | Recorridos principales          | Cumple parcialmente | Áreas, equipo y el botón de consulta en el menú. Hipótesis: son lo que más se busca                                      | `e2e/recorridos.test.mjs`                                    |
| UX-14 | Usuario activo (paradoja)                                         | Todo el sitio                   | Cumple parcialmente | Se usa sin instrucciones previas; ayuda junto a cada campo. Observación experta                                          | —                                                            |
| UX-15 | Fluir (flow)                                                      | Contacto                        | No verificado       | Exige personas                                                                                                           | —                                                            |
| UX-16 | Gradiente de meta, Zeigarnik                                      | Formulario                      | No aplica           | Formulario de una pantalla, sin pasos ni progreso; guardar datos jurídicos sería un riesgo                               | —                                                            |
| UX-17 | Pico y final                                                      | Confirmación del envío          | No verificado       | Hay confirmación clara, pero el efecto exige personas                                                                    | `e2e/formulario.test.mjs`                                    |
| UX-18 | Parkinson                                                         | Formulario                      | No aplica           | No hay tareas con plazo ni asistentes que acortar                                                                        | —                                                            |
| UX-19 | Sesgos cognitivos                                                 | Textos y testimonios            | Cumple parcialmente | Sin urgencia, escasez ni cifras de éxito; testimonios ficticios marcados                                                 | `unit/etica.test.ts`                                         |

### Gestalt

| ID    | Principio o patrón                   | Página o componente        | Estado              | Evidencia                                         | Prueba                                        |
| ----- | ------------------------------------ | -------------------------- | ------------------- | ------------------------------------------------- | --------------------------------------------- |
| UX-20 | Proximidad, semejanza y región común | Secciones y tarjetas       | Cumple parcialmente | Ver la fila de leyes. Observación experta         | —                                             |
| UX-21 | Continuidad y cierre                 | Listas numeradas y filetes | Cumple parcialmente | Observación experta                               | —                                             |
| UX-22 | Figura y fondo                       | Color y menús              | Cumple              | Contraste medido; el menú móvil oscurece el fondo | `unit/diseno.test.ts`, `e2e/portada.test.mjs` |
| UX-23 | Destino común                        | Movimiento                 | No aplica           | No hay grupos que se muevan juntos                | —                                             |

### Heurísticas de Nielsen

| ID    | Principio o patrón              | Página o componente             | Estado              | Evidencia                                                                                | Prueba                                                                         |
| ----- | ------------------------------- | ------------------------------- | ------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| UX-24 | 1. Estado visible               | Menú, formulario, accesibilidad | Cumple              | Sección activa, envío en curso, "Activado"                                               | `e2e/paginas.test.mjs`, `e2e/formulario.test.mjs`, `e2e/preferencias.test.mjs` |
| UX-25 | 2. Lenguaje del mundo real      | Sitio y panel                   | Cumple parcialmente | Español llano y sin términos técnicos. Observación experta, sin prueba con personas      | `e2e/pantalla-diseno.test.mjs`                                                 |
| UX-26 | 3. Control y libertad           | Menús                           | Cumple              | Escape, clic fuera y "Volver a lo normal"                                                | `e2e/preferencias.test.mjs`, `e2e/portada.test.mjs`                            |
| UX-27 | 4. Consistencia                 | Componentes                     | Cumple              | Tokens y componentes comunes                                                             | `unit/diseno.test.ts`                                                          |
| UX-28 | 5. Prevención de errores        | Formulario                      | Cumple              | Dice al empezar qué completar; consentimiento desmarcado                                 | `e2e/formulario.test.mjs`                                                      |
| UX-29 | 6. Reconocer antes que recordar | Formulario y navegación         | Cumple              | Etiquetas visibles y migas                                                               | `e2e/formulario.test.mjs`, `e2e/accesibilidad.test.mjs`                        |
| UX-30 | 7. Flexibilidad y eficiencia    | Contacto                        | Cumple              | WhatsApp o formulario; teclado completo                                                  | `e2e/portada.test.mjs`, `helpers/comunes.mjs`                                  |
| UX-31 | 8. Diseño minimalista           | Todo el sitio                   | Cumple parcialmente | Observación experta                                                                      | —                                                                              |
| UX-32 | 9. Reconocer y corregir errores | Formulario                      | Cumple              | Error junto al campo, resumen, foco en el primero, texto conservado y retiro al corregir | `e2e/formulario.test.mjs`, `e2e/recorridos.test.mjs`                           |
| UX-33 | 10. Ayuda y documentación       | Preguntas y guías               | Cumple parcialmente | Preguntas frecuentes y guías del Estudio; sin prueba con personas                        | `e2e/paginas.test.mjs`                                                         |

### Navegación

| ID    | Principio o patrón                                                        | Página o componente | Estado    | Evidencia                               | Prueba                                                                                              |
| ----- | ------------------------------------------------------------------------- | ------------------- | --------- | --------------------------------------- | --------------------------------------------------------------------------------------------------- |
| UX-34 | Encabezado fijo que se reduce, migas, sección activa y salto al contenido | Todas las páginas   | Cumple    | Comprobado en navegador                 | `e2e/portada.test.mjs`, `e2e/paginas.test.mjs`, `e2e/accesibilidad.test.mjs`, `helpers/comunes.mjs` |
| UX-35 | Un solo h1 y sin saltos de nivel                                          | 11 páginas          | Cumple    | Comprobado sobre la compilación         | `e2e/salida.test.mjs`                                                                               |
| UX-36 | Ningún control tapado al recorrer con foco                                | 375 y 1440 px       | Cumple    | Medido en ambos sentidos en el ciclo 09 | `e2e/accesibilidad.test.mjs`                                                                        |
| UX-37 | Menú móvil                                                                | Encabezado          | Cumple    | Foco, Escape y cierre al ensanchar      | `e2e/portada.test.mjs`                                                                              |
| UX-38 | Mega menú, búsqueda, filtros, paginación y autocompletado                 | —                   | No aplica | Hay 3 áreas y 3 artículos               | —                                                                                                   |
| UX-39 | Carrusel, volver arriba y seguimiento del desplazamiento                  | —                   | No aplica | El encabezado ya acompaña               | —                                                                                                   |

### Formularios

| ID    | Principio o patrón                                            | Página o componente | Estado    | Evidencia                                                         | Prueba                    |
| ----- | ------------------------------------------------------------- | ------------------- | --------- | ----------------------------------------------------------------- | ------------------------- |
| UX-40 | Etiquetas, ayuda, errores y conservación de lo escrito        | Contacto            | Cumple    | Foco en el primer campo inválido                                  | `e2e/formulario.test.mjs` |
| UX-41 | Formulario por pasos, barra de progreso y guardado automático | —                   | No aplica | Una sola pantalla; guardar datos jurídicos sería un riesgo        | —                         |
| UX-42 | Deshacer e interfaz optimista                                 | —                   | No aplica | No hay acciones reversibles; nunca se muestra éxito sin respuesta | `e2e/formulario.test.mjs` |
| UX-43 | Contraseñas                                                   | —                   | No aplica | El sitio no pide contraseñas. El panel usa el código de Access    | —                         |

### Estados

| ID    | Principio o patrón                 | Página o componente | Estado    | Evidencia                                    | Prueba                                                     |
| ----- | ---------------------------------- | ------------------- | --------- | -------------------------------------------- | ---------------------------------------------------------- |
| UX-44 | Envío, éxito, error y sin conexión | Contacto            | Cumple    | Mensaje propio por caso                      | `e2e/formulario.test.mjs`, `unit/contacto-cliente.test.ts` |
| UX-45 | Vacío                              | Listados y portada  | Cumple    | No quedan secciones vacías                   | `e2e/limites.test.mjs`                                     |
| UX-46 | 404 y 500                          | Páginas de error    | Cumple    | Con salida y sin detalles internos           | `e2e/paginas.test.mjs`, `e2e/error-servidor.test.mjs`      |
| UX-47 | Esqueletos de carga                | —                   | No aplica | Páginas estáticas                            | —                                                          |
| UX-48 | Sin JavaScript                     | Todo el sitio       | Cumple    | Navegación a la vista y WhatsApp como salida | `e2e/recorridos.test.mjs`                                  |

### Privacidad y patrones prohibidos

| ID    | Principio o patrón                                                             | Página o componente | Estado | Evidencia                                                                              | Prueba                                                       |
| ----- | ------------------------------------------------------------------------------ | ------------------- | ------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| UX-49 | Sin cookies propias ni terceros antes de permitirlos                           | Todo el sitio       | Cumple | Mapa y video se cargan al pulsar, o solos con «Aceptar todas»                          | `e2e/paginas.test.mjs`, `e2e/consentimiento.test.mjs`        |
| UX-50 | Aviso de cookies con elección real y sin preferencia visual                    | Todo el sitio       | Cumple | Tres botones iguales, nada premarcado, se cambia desde el pie; sin prueba con personas | `e2e/consentimiento.test.mjs`, `unit/consentimiento.test.ts` |
| UX-51 | Consentimiento desmarcado y aviso de destino                                   | Contacto            | Cumple | Dice a quién llega en la maqueta                                                       | `e2e/formulario.test.mjs`                                    |
| UX-52 | Sin urgencia falsa, casillas marcadas, costos ocultos ni promesas de resultado | Textos              | Cumple | Revisión automática de frases y observación experta                                    | `unit/etica.test.ts`, `e2e/salida.test.mjs`                  |

### Confianza

| ID    | Principio o patrón                         | Página o componente  | Estado                   | Evidencia                                                                    | Prueba                        |
| ----- | ------------------------------------------ | -------------------- | ------------------------ | ---------------------------------------------------------------------------- | ----------------------------- |
| UX-53 | Prueba social                              | Testimonios          | Cumple parcialmente      | Son ficticios a pedido del propietario y lo dicen; no se pueden publicar así | `unit/contenido-demo.test.ts` |
| UX-54 | Profesionales, credenciales y fotos reales | Equipo y portada     | No cumple                | Faltan                                                                       | —                             |
| UX-55 | Botón "Agenda tu consulta"                 | Encabezado y portada | Decisión del propietario | Crea la expectativa de una agenda que no existe                              | —                             |

### Requiere personas o datos de campo

| ID    | Principio o patrón                                       | Página o componente | Estado        | Evidencia                                             | Prueba                 |
| ----- | -------------------------------------------------------- | ------------------- | ------------- | ----------------------------------------------------- | ---------------------- |
| UX-56 | Pruebas de usabilidad, cinco segundos, primer clic y SUS | Todo el sitio       | No verificado | No se han hecho                                       | —                      |
| UX-57 | Lectores de pantalla                                     | Todo el sitio       | No verificado | No se ha hecho                                        | —                      |
| UX-58 | Métricas de campo                                        | Sitio publicado     | No verificado | Solo está publicada una maqueta privada, sin el panel | —                      |
| UX-59 | Sistema propio en lugar de Bootstrap o Storybook         | Componentes         | No aplica     | El sistema propio y `/muestra` cumplen ese papel      | `e2e/muestra.test.mjs` |

## Pantalla del panel

- Menú lateral agrupado, que se pliega a iconos en escritorio y se abre sobre la pantalla en el
  teléfono. Arriba se ve siempre dónde se está, si hay cambios sin publicar y la cuenta.
- Las pantallas de datos usan todo el ancho y las de formulario tienen un tope.
- Guardar y publicar son acciones distintas, y cada una lo dice.
- Borrar una entrada para siempre pide escribir una palabra. Borrar una imagen para siempre pide
  confirmación, y antes debe estar en la papelera. Ambas son solo de quien administra.
- Con la sesión vencida o sin acceso, un diálogo avisa sin borrar lo escrito.
- Publicar muestra el historial y explica por qué el botón está deshabilitado.
- Ante un error o un conflicto, lo escrito se conserva y el aviso dice qué hacer.
- Se nombra cada cosa por su título y no por su dirección interna.
- Comprobado en Chrome y Firefox, de 320 a 1920 px, con teclado y con axe
  (`tests/e2e/pantalla-*.test.mjs`). Sin lector de pantalla, teléfono real ni personas usuarias.

## Prueba con el cliente

Cinco tareas, en su propio teléfono, sin ayudar y sin analítica nueva. Se anota si lo logra, dónde
duda y lo que dice. Antes de empezar, mostrar la portada cinco segundos y preguntar de qué es el
sitio.

1. Encuentra si el Estudio atiende un asunto de familia.
2. Averigua quién podría atenderlo.
3. Envía una consulta con datos inventados y, antes, comete un error a propósito.
4. Agranda el texto y vuelve a como estaba.
5. Busca cómo escribir por WhatsApp y qué pasa con tus datos.

Preguntar al final qué esperaba que pasara con "Agenda tu consulta".

## Próximos ciclos

1. Prueba con el cliente.
2. Contenido y fotos reales.
3. Publicar el panel, probar el ingreso real y probarlo con quienes lo van a usar.
4. Lectores de pantalla y teléfonos.
