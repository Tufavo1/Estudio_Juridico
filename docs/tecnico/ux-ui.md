# UX/UI

Actualizado el 28 de diciembre de 2026. Se complementa con el [sistema de diseño](sistema-de-diseno.md), la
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

| ID    | Principio o patrón                                                | Página o componente             | Estado              | Evidencia                                                                                                                             | Prueba                                                                                 |
| ----- | ----------------------------------------------------------------- | ------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| UX-01 | Fitts                                                             | Botones, menú y barra           | Cumple              | Objetivos de 44 px. En el teléfono la consulta queda al alcance del pulgar                                                            | `e2e/accesibilidad.test.mjs`, `e2e/barra-accion.test.mjs`                              |
| UX-02 | Hick y sobrecarga de opciones                                     | Menú, accesibilidad, formulario | Cumple parcialmente | Observación experta: desplegable de Áreas, 2 enlaces y una acción; 3 controles de accesibilidad. Sin prueba con personas              | `e2e/preferencias.test.mjs`, `e2e/rediseno.test.mjs`                                   |
| UX-03 | Jakob y modelo mental                                             | Todo el sitio                   | Cumple parcialmente | Patrones habituales (marca, menú, pie legal). La portada parte por la situación en todos los anchos. Observación experta              | `e2e/portada.test.mjs`, `e2e/ruta-portada.test.mjs`, `e2e/portada-escritorio.test.mjs` |
| UX-04 | Miller, memoria de trabajo y fragmentación                        | Listas y secciones              | Cumple parcialmente | 3 áreas, 3 valores, 3 artículos, 5 preguntas plegadas. Observación experta                                                            | `e2e/paginas.test.mjs`                                                                 |
| UX-05 | Carga cognitiva y navaja de Occam                                 | Formulario y accesibilidad      | Cumple parcialmente | Solo los campos necesarios y tres controles. Observación experta                                                                      | `e2e/formulario.test.mjs`, `e2e/preferencias.test.mjs`                                 |
| UX-06 | Región común, proximidad, semejanza, conexión uniforme y Prägnanz | Tarjetas, secciones, formulario | Cumple parcialmente | Una rejilla y un patrón de tarjeta; `fieldset` para el contacto. Observación experta                                                  | —                                                                                      |
| UX-07 | Von Restorff y atención selectiva                                 | Botón principal                 | Cumple              | Un solo nombre para la acción, «Agenda tu consulta»; las páginas de error tienen un botón principal y enlaces                         | —                                                                                      |
| UX-08 | Posición serial                                                   | Menú y portada                  | Cumple parcialmente | El menú abre con las áreas y cierra con la acción. Las áreas parten por las situaciones. Observación experta                          | `e2e/menu.test.mjs`, `e2e/interiores.test.mjs`                                         |
| UX-09 | Estética y usabilidad                                             | Todo el sitio                   | No verificado       | Exige personas                                                                                                                        | —                                                                                      |
| UX-10 | Doherty                                                           | Formulario y carga              | Cumple parcialmente | Indicador de envío y respuesta local rápida. Sin métricas de campo                                                                    | `e2e/formulario.test.mjs`                                                              |
| UX-11 | Tesler                                                            | Portada, áreas y formulario     | Cumple              | Se elige la situación y el sitio completa área, envío y WhatsApp. En un perfil se elige el área con un toque. Al formulario, 2 toques | `unit/contexto.test.ts`, `e2e/contexto.test.mjs`, `e2e/equipo.test.mjs`                |
| UX-12 | Postel                                                            | Servicio de contacto            | Cumple              | Normaliza la entrada y valida con rigor                                                                                               | `unit/contacto-esquema.test.ts`, `e2e/seguridad.test.mjs`                              |
| UX-13 | Pareto                                                            | Recorridos principales          | Cumple parcialmente | Áreas, equipo y el botón de consulta en el menú. Hipótesis: son lo que más se busca                                                   | `e2e/recorridos.test.mjs`                                                              |
| UX-14 | Usuario activo (paradoja)                                         | Todo el sitio                   | Cumple parcialmente | Se usa sin instrucciones previas; ayuda junto a cada campo. Observación experta                                                       | —                                                                                      |
| UX-15 | Fluir (flow)                                                      | Contacto                        | No verificado       | Exige personas                                                                                                                        | —                                                                                      |
| UX-16 | Gradiente de meta, Zeigarnik                                      | Ruta y Contacto                 | Cumple parcialmente | Tres paradas y resumen de lo elegido. Nada se guarda, por ser datos jurídicos. El efecto exige personas                               | `e2e/ruta-portada.test.mjs`, `e2e/interiores.test.mjs`                                 |
| UX-17 | Pico y final                                                      | Confirmación del envío          | No verificado       | Hay confirmación clara, pero el efecto exige personas                                                                                 | `e2e/formulario.test.mjs`                                                              |
| UX-18 | Parkinson                                                         | Formulario                      | No aplica           | No hay tareas con plazo ni asistentes que acortar                                                                                     | —                                                                                      |
| UX-19 | Sesgos cognitivos                                                 | Textos y testimonios            | Cumple parcialmente | Sin urgencia, escasez ni cifras de éxito; testimonios ficticios marcados                                                              | `unit/etica.test.ts`                                                                   |

### Gestalt

| ID    | Principio o patrón                   | Página o componente        | Estado              | Evidencia                                                                                                                 | Prueba                                                                                                             |
| ----- | ------------------------------------ | -------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| UX-20 | Proximidad, semejanza y región común | Secciones y tarjetas       | Cumple parcialmente | Ver la fila de leyes. Observación experta                                                                                 | —                                                                                                                  |
| UX-21 | Continuidad, cierre y conexión       | Línea de la ruta y filetes | Cumple parcialmente | La línea parte en la portada o en el título del área o del equipo, une paradas y personas, y el punto lleno marca el área | `e2e/ruta-portada.test.mjs`, `e2e/portada-escritorio.test.mjs`, `e2e/areas-pagina.test.mjs`, `e2e/equipo.test.mjs` |
| UX-22 | Figura y fondo                       | Color y menús              | Cumple              | Contraste medido; el menú móvil ocupa la pantalla                                                                         | `unit/diseno.test.ts`, `e2e/menu.test.mjs`                                                                         |
| UX-23 | Destino común                        | Movimiento                 | No aplica           | No hay grupos que se muevan juntos                                                                                        | —                                                                                                                  |

### Heurísticas de Nielsen

| ID    | Principio o patrón              | Página o componente             | Estado              | Evidencia                                                                                | Prueba                                                                         |
| ----- | ------------------------------- | ------------------------------- | ------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| UX-24 | 1. Estado visible               | Menú, formulario, accesibilidad | Cumple              | Sección activa, envío en curso, "Activado"                                               | `e2e/paginas.test.mjs`, `e2e/formulario.test.mjs`, `e2e/preferencias.test.mjs` |
| UX-25 | 2. Lenguaje del mundo real      | Sitio y panel                   | Cumple parcialmente | Español llano y sin términos técnicos. Observación experta, sin prueba con personas      | `e2e/pantalla-diseno.test.mjs`                                                 |
| UX-26 | 3. Control y libertad           | Menús                           | Cumple              | Escape, «Cerrar» y "Volver a lo normal"                                                  | `e2e/preferencias.test.mjs`, `e2e/portada.test.mjs`                            |
| UX-27 | 4. Consistencia                 | Componentes                     | Cumple              | Tokens y componentes comunes                                                             | `unit/diseno.test.ts`                                                          |
| UX-28 | 5. Prevención de errores        | Formulario                      | Cumple              | Dice al empezar qué completar; consentimiento desmarcado                                 | `e2e/formulario.test.mjs`                                                      |
| UX-29 | 6. Reconocer antes que recordar | Formulario y navegación         | Cumple              | Etiquetas visibles, migas y resumen de la situación elegida                              | `e2e/formulario.test.mjs`, `e2e/interiores.test.mjs`                           |
| UX-30 | 7. Flexibilidad y eficiencia    | Contacto                        | Cumple              | WhatsApp o formulario; teclado completo                                                  | `e2e/portada.test.mjs`, `helpers/comunes.mjs`                                  |
| UX-31 | 8. Diseño minimalista           | Todo el sitio                   | Cumple parcialmente | Observación experta                                                                      | —                                                                              |
| UX-32 | 9. Reconocer y corregir errores | Formulario                      | Cumple              | Error junto al campo, resumen, foco en el primero, texto conservado y retiro al corregir | `e2e/formulario.test.mjs`, `e2e/recorridos.test.mjs`                           |
| UX-33 | 10. Ayuda y documentación       | Preguntas y guías               | Cumple parcialmente | Preguntas frecuentes y guías del Estudio; sin prueba con personas                        | `e2e/paginas.test.mjs`                                                         |

### Navegación

| ID    | Principio o patrón                                              | Página o componente | Estado    | Evidencia                                      | Prueba                                                                                              |
| ----- | --------------------------------------------------------------- | ------------------- | --------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| UX-34 | Encabezado compacto, migas, sección activa y salto al contenido | Todas las páginas   | Cumple    | Comprobado en navegador                        | `e2e/portada.test.mjs`, `e2e/paginas.test.mjs`, `e2e/accesibilidad.test.mjs`, `helpers/comunes.mjs` |
| UX-35 | Un solo h1 y sin saltos de nivel                                | Todas las rutas     | Cumple    | Comprobado sobre la compilación                | `e2e/titulos.test.mjs`, `unit/titulos.test.ts`                                                      |
| UX-36 | Ningún control tapado al recorrer con foco                      | 375 y 1440 px       | Cumple    | Medido en ambos sentidos en el ciclo 09        | `e2e/accesibilidad.test.mjs`                                                                        |
| UX-37 | Menú móvil                                                      | Encabezado          | Cumple    | Foco, Escape y cierre al ensanchar             | `e2e/portada.test.mjs`                                                                              |
| UX-38 | Mega menú, búsqueda, filtros, paginación y autocompletado       | —                   | No aplica | El sitio público muestra 3 áreas y 3 artículos | —                                                                                                   |
| UX-39 | Carrusel, volver arriba y seguimiento del desplazamiento        | —                   | No aplica | El encabezado acompaña al desplazarse          | —                                                                                                   |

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

| ID    | Principio o patrón                                                             | Página o componente | Estado | Evidencia                                                                                | Prueba                                                       |
| ----- | ------------------------------------------------------------------------------ | ------------------- | ------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| UX-49 | Sin cookies propias ni terceros antes de permitirlos                           | Todo el sitio       | Cumple | Mapa y video se cargan al pulsar, o solos con «Aceptar»                                  | `e2e/paginas.test.mjs`, `e2e/consentimiento.test.mjs`        |
| UX-50 | Aviso de cookies con elección real y sin preferencia visual                    | Todo el sitio       | Cumple | Las tres opciones tienen igual peso. Se cambia desde el pie. Falta probarlo con personas | `e2e/consentimiento.test.mjs`, `unit/consentimiento.test.ts` |
| UX-51 | Consentimiento desmarcado y aviso de destino                                   | Contacto            | Cumple | Dice a quién llega en la maqueta                                                         | `e2e/formulario.test.mjs`                                    |
| UX-52 | Sin urgencia falsa, casillas marcadas, costos ocultos ni promesas de resultado | Textos              | Cumple | Revisión automática de frases y observación experta                                      | `unit/etica.test.ts`, `e2e/salida.test.mjs`                  |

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
- La biblioteca permite filtrar por archivo o descripción y cambiar de página sin perder el texto
  alternativo en edición. La prueba `tests/e2e/biblioteca.test.mjs` cubre el cambio de ancho,
  el foco y la recuperación del borrador dentro de la vista.
- Guardar y publicar son acciones distintas, y cada una lo dice. El editor avisa si hay algo sin
  guardar, muestra «Guardando…» y confirma con «Guardado».
- Cada entrada tiene un solo estado legible, que nunca da por publicado lo que está pendiente.
- El texto de un área muestra en vivo las situaciones que saldrán en el sitio.
- La Portada tiene un índice de secciones y las casillas se pulsan en toda su fila.
- Los nombres de proveedores y los identificadores quedan plegados en «Detalle técnico».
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

## Revisión del contacto del 27 de diciembre de 2026

La revisión complementa la matriz histórica. En Contacto, Inicio y las áreas se reutiliza
`FormularioContacto.astro`. El área puede venir seleccionada. «Otra consulta o no estoy seguro»
envía el valor existente `otra`. Se mantiene el requisito de un correo o un celular chileno.
El selector deshabilita el otro medio y conserva su valor en la página mientras se corrige.
La confirmación depende del servicio y distingue la simulación. Véase [A2](diagramas/a2-secuencia-formulario.drawio).

### Evidencia por principio

Las filas corresponden al formulario de Contacto. Los nombres breves remiten a casos de
`tests/e2e/formulario.test.mjs`. Tras corregir el foco, la compilación aislada pasó los 53 casos
del grupo, incluidos Chrome, Firefox y la comprobación de política de contenido. Los dos casos de
distribución adaptable y los 27 de consentimiento también pasaron. Véase el
[registro de experiencia adaptativa](ciclos/ciclo-ux-adaptativa.md).
Las hipótesis sobre percepción y conducta requieren observación con personas.

| Principio                  | Problema                            | Solución y evidencia                      | Prueba                   | Resultado y estado                           |
| -------------------------- | ----------------------------------- | ----------------------------------------- | ------------------------ | -------------------------------------------- |
| Jakob                      | Elección poco familiar              | Radios nativos con etiquetas              | alterna medios           | Cambio comprobado, parcial                   |
| Hick                       | Dos campos alternativos simultáneos | Solo se muestra el elegido                | alterna medios           | Un campo visible, parcial                    |
| Fitts                      | Puntería en móvil                   | Etiquetas pulsables de altura táctil      | accesibilidad, 2.5.8     | Comprobado en la regresión completa          |
| Tesler                     | Explicar dos veces lo mismo         | Área y situación llegan puestas           | contexto                 | Comprobado en Chrome y Firefox               |
| Miller                     | Recordar instrucciones              | Ayuda próxima al control                  | ayuda a escribir         | Ayuda presente, percepción pendiente         |
| Prägnanz                   | Opciones dispersas                  | Un grupo con leyenda                      | dice al empezar          | Agrupación comprobada, parcial               |
| Postel                     | Variantes de escritura              | Se normaliza antes de validar             | contacto-esquema, Vitest | Comprobado en la regresión completa          |
| Doherty                    | Espera incierta                     | Estado de envío inmediato                 | mientras envía           | Estado comprobado, latencia pendiente        |
| Pareto                     | Prioridad del canal                 | Correo inicial y cambio directo           | alterna medios           | Frecuencia de uso sin medir                  |
| Von Restorff               | Acción difícil de distinguir        | Un botón principal de envío               | revisión visual          | Percepción pendiente                         |
| Posición serial            | Advertencia tardía                  | Aviso antes del mensaje                   | alterna medios           | Orden comprobado, recuerdo pendiente         |
| Usabilidad estética        | Densidad visual                     | Espaciado reducido y paleta institucional | revisión visual          | Percepción pendiente                         |
| Zeigarnik                  | Interrupción al corregir            | Borrador conservado y resumen elegido     | ante sinConexion         | Recuperación parcial, reanudación sin medir  |
| Carga cognitiva            | Doble contacto                      | Un dato activo                            | alterna medios           | Parcial                                      |
| Reconocimiento y Nielsen 6 | Recordar el medio                   | Radio seleccionado y etiqueta             | acepta solo el celular   | Restablecimiento parcial                     |
| Revelación progresiva      | Campo innecesario                   | Alternancia sin pasos                     | alterna medios           | Parcial                                      |
| Prevención y Nielsen 5     | Correo incorrecto                   | Error al salir del campo                  | alterna medios           | Parcial                                      |
| Jerarquía visual           | Inicio ambiguo                      | Área primero                              | PE-11                    | Foco comprobado, parcial                     |
| Proximidad                 | Error distante                      | Aviso junto al control                    | PE-11                    | Parcial                                      |
| Similitud                  | Controles incongruentes             | Componente Campo común                    | ayuda a escribir         | Revisión visual pendiente                    |
| Región común               | Alternativas aisladas               | fieldset compartido                       | dice al empezar          | Parcial                                      |
| Continuidad                | Resumen desordenado                 | Enlaces en orden del documento            | PE-11                    | Parcial                                      |
| Cierre                     | Fin incierto                        | Confirmación diferenciada                 | PE-12                    | Simulación comprobada, parcial               |
| Figura y fondo             | Contraste insuficiente potencial    | Colores institucionales y revisión axe    | PE-11                    | Automática parcial, manual pendiente         |
| Conexión uniforme          | Error sin vínculo                   | aria-describedby                          | PE-11                    | Parcial                                      |
| Nielsen 1                  | Envío opaco                         | aria-busy y texto                         | mientras envía           | Parcial                                      |
| Nielsen 2                  | Área desconocida                    | Opción de duda                            | inspección del selector  | Prueba con personas pendiente                |
| Nielsen 3                  | Cambio de opinión                   | Valores conservados al alternar           | alterna medios           | Parcial                                      |
| Nielsen 4                  | Controles dispares                  | Autocompletado estándar                   | ayuda a escribir         | Parcial                                      |
| Nielsen 7                  | Entrada lenta                       | Teclado de correo o teléfono              | ayuda a escribir         | Atributos comprobados, dispositivo pendiente |
| Nielsen 8                  | Campos redundantes                  | Medio inactivo oculto                     | alterna medios           | Parcial                                      |
| Nielsen 9                  | Errores difíciles de localizar      | Foco, resumen y corrección individual     | PE-11 y al corregir      | Parcial                                      |
| Nielsen 10                 | Falta de orientación                | Política y alternativa de WhatsApp        | ante fallo               | Alternativa comprobada, parcial              |

### Portada, listados y editor

Las medidas son de Chrome con contenido de ejemplo. Las pruebas están en `tests/e2e/`.

| Principio                | Problema                                  | Página y componente    | Aplicación y evidencia                              | Prueba          | Estado  |
| ------------------------ | ----------------------------------------- | ---------------------- | --------------------------------------------------- | --------------- | ------- |
| Occam y diseño mínimo    | Portada de 7632 px a 390                  | Inicio en teléfono     | Sin datos ni formulario repetidos, 5024 px          | `ancho-portada` | Cumple  |
| Hick                     | Las mismas acciones en consulta y pie     | Inicio en teléfono     | Dos acciones en la consulta, el pie no las repite   | `ancho-portada` | Cumple  |
| Continuidad              | Dos márgenes izquierdos a 1920            | Inicio                 | Un solo borde en cada ancho, 72 px desde 64 rem     | `ancho-portada` | Cumple  |
| Consistencia             | La marca cambiaba de lugar entre páginas  | Encabezado             | Misma posición en todas las páginas                 | `ancho-portada` | Cumple  |
| Semejanza y Von Restorff | Todas las secciones con el mismo patrón   | Inicio en teléfono     | Pasos numerados, filas de equipo y lista de títulos | Captura a 390   | Parcial |
| Reconocer, no recordar   | Vista previa y campos nunca a la vez      | Editor desde 1600 px   | Vista previa al lado, ocupa 94 % en vez de 44 %     | `editor-amplio` | Cumple  |
| Control y libertad       | Encabezado fijo en pantallas bajas        | Teléfono en horizontal | Se desplaza con la página                           | `horizontal`    | Cumple  |
| Tesler                   | La consulta de un artículo salía sin área | Artículo               | Todos los accesos llevan el área del texto          | `articulos`     | Cumple  |
| Posición en serie        | Los artículos pesaban parecido            | Lista e inicio         | El más reciente en grande y los demás en filas      | `articulos`     | Cumple  |

El estado indica lo que se midió. El atractivo y la comprensión requieren personas.

### Decisiones sobre componentes

La clasificación indica pertinencia en el ámbito señalado. No certifica implementación.

| Ámbito             | Componentes                                                | Decisión    | Motivo                                                           |
| ------------------ | ---------------------------------------------------------- | ----------- | ---------------------------------------------------------------- |
| Navegación pública | Menú hamburguesa, migas de pan                             | Necesario   | Acceso móvil y ubicación en páginas internas                     |
| Navegación pública | Barra fija                                                 | Recomendado | Solo si deja visibles foco y contenido                           |
| Navegación pública | Animación de navegación, transiciones                      | Opcional    | Respetar movimiento reducido                                     |
| Navegación pública | Panel lateral con `<dialog>`                               | Necesario   | Contiene el menú móvil existente. Se cierra con Escape           |
| Contacto           | Carruseles, deslizadores, galerías, seguimiento de sección | No aplica   | Recorrido breve sin contenido rotativo                           |
| Contacto           | Avisos efímeros, ayudas emergentes, esqueletos de carga    | Descartado  | Errores persistentes y campos disponibles al entrar              |
| Contacto           | Estados de error, indicador de carga, llamada a la acción  | Necesario   | Diagnóstico, envío y prevención de duplicados                    |
| Contacto           | Microinteracciones                                         | Recomendado | Cambio de medio y corrección contextual                          |
| Contacto           | Indicador de pasos                                         | No aplica   | Una sola pantalla                                                |
| Panel              | Pestañas, acordeones                                       | Opcional    | Separar vista previa y opciones secundarias cuando falte espacio |
| Panel              | Estados vacíos, modales de confirmación                    | Necesario   | Orientar ante listas vacías y proteger cambios                   |
| Panel              | Filtros, buscadores, paginación                            | Recomendado | Biblioteca y papelera con búsqueda y páginas de 4 o 12 fichas    |
| Panel              | Galería de imágenes, indicadores de progreso               | Recomendado | Selección visual y seguimiento de operaciones reales             |

## Contacto y confirmación, 31 de diciembre de 2026

| Ley o principio   | Riesgo                                      | Decisión                                                 | Prueba     |
| ----------------- | ------------------------------------------- | -------------------------------------------------------- | ---------- |
| Tesler y control  | La situación escrita no se podía quitar     | Se muestra aparte, con su botón, y se antepone al enviar | `contacto` |
| Prevención        | Enviar sin haber escrito nada               | El mensaje llega vacío y el servidor pide el mínimo      | `contacto` |
| Pico y final      | Formulario vacío y botón activo tras enviar | La confirmación lo reemplaza y dice qué sigue            | `contacto` |
| Semejanza y Jakob | Cada página ordenaba distinto               | Un solo orden y un solo WhatsApp antes del formulario    | `contacto` |

Los avisos de confidencialidad van justo antes del mensaje, para que se lean antes de escribir.
Falta observar con personas si se leen a tiempo.

## Páginas secundarias y estados, 31 de diciembre de 2026

| Ley o principio | Riesgo                                              | Decisión                                  | Prueba        |
| --------------- | --------------------------------------------------- | ----------------------------------------- | ------------- |
| Hick            | Las páginas de error ofrecían siete caminos         | Un botón y, aparte, las áreas y Contacto  | `secundarias` |
| Pico y final    | Un bloque vacío bajo la confirmación                | El bloque toma el alto de la confirmación | `contacto`    |
| Postel          | Nombres y textos largos rompían el encabezado       | Se reparten en líneas y nada se corta     | `extremos`    |
| Modelo mental   | Se pedía escribir por un WhatsApp que no existía    | Sin número válido no se menciona          | `extremos`    |
| Fitts           | Nombres de una letra y la casilla costaban de tocar | Zonas de 44 px                            | `extremos`    |
