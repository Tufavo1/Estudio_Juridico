# Auditoría de UX y UI del panel

Fecha: 2026-12-25. Subciclo 12.9. Cubre la pantalla del panel con ingreso simulado y datos ficticios,
con los roles administrador, editor y lector, a 390, 768, 1440, 1920 y 2560 px. La hizo alguien que
no participó en construirla. Complementa la [matriz de UX](ux-ui.md).

## Alcance y límites

**No hubo pruebas con personas usuarias, con lector de pantalla ni en un teléfono real.** El
teléfono se imitó fijando el tamaño de la ventana y el texto al doble se imitó cambiando el tamaño
de la letra raíz desde un guion. Tampoco se probó el ingreso real con Cloudflare Access ni una
publicación contra Cloudflare desde este recorrido.

Métodos usados en las tablas:

- **Prueba:** prueba automatizada en Chrome y Firefox. `ux` es `tests/e2e/pantalla-ux.test.mjs` y
  los demás nombres son los de `tests/e2e/pantalla-*.test.mjs`.
- **Visual:** captura revisada, en `reports/ciclo-12/auditoria/` (no se versiona). Las capturas del
  recorrido son anteriores a las correcciones.
- **Medida:** dato tomado del navegador durante el recorrido.
- **Heurística:** revisión del código y del recorrido contra el principio. No demuestra que una
  persona lo entienda.

Prioridad de lo pendiente: **media** dificulta una tarea y **baja** es una mejora.

## Matriz

### Ingreso, sin acceso y sesión vencida

| Principio                   | Componente        | Evidencia                                                                          | Incumplimiento                                      | Corrección    | Prueba   | Resultado |
| --------------------------- | ----------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------- | ------------- | -------- | --------- |
| Privacidad                  | Ingreso y salida  | Prueba: no pide datos, sin caché y atrás no muestra nada                           | Ninguno                                             | No hizo falta | `sesion` | Cumple    |
| Nielsen 9, errores          | Sin acceso        | Visual `sin-acceso-1440.png`: dice qué pasó, qué hacer y cómo salir                | Ninguno                                             | No hizo falta | `sesion` | Cumple    |
| Nielsen 3, control          | Diálogo de sesión | Prueba: aparece una vez, ofrece seguir o volver a entrar y conserva lo escrito     | Se suma un aviso abajo con el mismo mensaje (media) | Un solo aviso | `ux`     | Cumple    |
| Nielsen 1, estado del sitio | Descargar CSV     | Prueba: con la sesión vencida el enlace guardaba la respuesta de error sin más     | No avisaba que la sesión terminó                    | Aplicada      | `ux`     | Cumple    |
| Consistencia                | Textos de acceso  | Visual: la página dice "la persona administradora" y el diálogo "quien administra" | Dos formas de nombrar lo mismo (baja)               | Pendiente     | No tiene | Parcial   |

### Marco: navegación, barra superior, cuenta y teléfono

| Principio                     | Componente                  | Evidencia                                                                                    | Incumplimiento                                                                                      | Corrección                                                                       | Prueba                        | Resultado |
| ----------------------------- | --------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------- | --------- |
| Hick, Miller, arquitectura    | Menú lateral                | Medida: 14 enlaces para administrador y 11 para editor y lector, en tres grupos de 2 a 7     | Ninguno medible                                                                                     | No hizo falta                                                                    | `navegacion`, `accesibilidad` | Cumple    |
| Jakob, Nielsen 1 y 6          | Sección activa y ubicación  | Prueba: enlace marcado y nombre arriba                                                       | Ninguno                                                                                             | No hizo falta                                                                    | `navegacion`                  | Cumple    |
| Fitts                         | Menú, abierto y compacto    | Prueba: 44 px                                                                                | Ninguno                                                                                             | No hizo falta                                                                    | `navegacion`                  | Cumple    |
| Teclado y foco                | Salto, título y cajón móvil | Prueba: foco al título, enlace para saltar, Escape y foco atrapado                           | Ninguno                                                                                             | No hizo falta                                                                    | `accesibilidad`, `navegacion` | Cumple    |
| Movimiento reducido           | Barra y cajón               | Prueba: sin transición cuando se pide                                                        | Ninguno                                                                                             | No hizo falta                                                                    | `navegacion`                  | Cumple    |
| Contraste                     | Texto, foco y bordes        | Medida: texto 15,6 a 1, apoyo 6,5, bronce 5,4, foco 5,8 y borde de campo 4,8. axe sin graves | El borde del botón de menú mide 1,5 a 1, pero el icono identifica el control                        | No hizo falta                                                                    | `accesibilidad`               | Cumple    |
| Accesibilidad, foco no tapado | Barras fijas                | Prueba y visual `foco-editor-390.png` y `foco-editor-640.png`: campos tapados por completo   | WCAG 2.4.11. Al tabular, el campo quedaba detrás de las barras                                      | Aplicada: margen de desplazamiento y barras no fijas con menos de 30 rem de alto | `ux`                          | Cumple    |
| Responsivo, texto ampliado    | Barra superior              | Medida: con el texto al doble mide 230 px a 390 y 305 px a 1280                              | Ocupa cerca de un tercio de la pantalla (media). Falta confirmarlo con el ajuste real del navegador | Pendiente                                                                        | No tiene                      | Parcial   |
| Nielsen 5, prevención         | Sin conexión y sin guardar  | Prueba: avisa y pide confirmar antes de salir                                                | Ninguno                                                                                             | No hizo falta                                                                    | `accesibilidad`, `sesion`     | Cumple    |

### Resumen

| Principio                     | Componente                       | Evidencia                                                                          | Incumplimiento                         | Corrección    | Prueba     | Resultado |
| ----------------------------- | -------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------- | ------------- | ---------- | --------- |
| Von Restorff, jerarquía       | Accesos rápidos                  | Visual `resumen-1440.png`: un solo botón lleno                                     | Ninguno                                | No hizo falta | `diseno`   | Cumple    |
| Proximidad, región común      | Publicación y cifras             | Visual `resumen-2560.png`: tres zonas separadas por título y fondo                 | Ninguno                                | No hizo falta | `layout`   | Cumple    |
| Patrón de panel, estado vacío | Visitas sin datos                | Prueba: lo dice en vez de mostrar ceros                                            | Ninguno                                | No hizo falta | `reportes` | Cumple    |
| Fitts                         | Enlaces de la tabla de secciones | Medida: "Áreas" medía 39 por 44 px, bajo la meta de 44 (sí cumplía los 24 de WCAG) | Meta del proyecto                      | Aplicada      | `ux`       | Cumple    |
| Responsivo, texto ampliado    | Tabla por sección                | Prueba: al doble y a 390 px sobraban 232 px                                        | Desplazamiento horizontal de la página | Aplicada      | `ux`       | Cumple    |

### Listas: artículos, áreas, equipo y testimonios

| Principio                       | Componente             | Evidencia                                                                  | Incumplimiento                          | Corrección    | Prueba             | Resultado |
| ------------------------------- | ---------------------- | -------------------------------------------------------------------------- | --------------------------------------- | ------------- | ------------------ | --------- |
| Gestalt: semejanza, continuidad | Tabla y fichas         | Visual `contenido-articulos-1440.png` y `contenido-areas-390.png`          | Ninguno                                 | No hizo falta | `layout`, `diseno` | Cumple    |
| Hick, densidad                  | Acciones por fila      | Visual: un botón "Acciones" abre tres opciones, en vez de mostrarlas todas | Cuesta un clic más (decisión ya tomada) | No hizo falta | `listas`           | Cumple    |
| Nielsen 3, deshacer             | Papelera               | Prueba: "Deshacer" y restaurar                                             | Ninguno                                 | No hizo falta | `listas`           | Cumple    |
| Prevención de errores           | Borrar para siempre    | Prueba: solo administrador, con palabra escrita y botón rojo               | Ninguno                                 | No hizo falta | `listas`           | Cumple    |
| Estado vacío                    | Búsqueda sin resultado | Visual `articulos-sin-resultado.png`                                       | Ninguno                                 | No hizo falta | `listas`           | Cumple    |
| Flexibilidad, Fitts             | Orden                  | Prueba: flechas y arrastre                                                 | Ninguno                                 | No hizo falta | `listas`           | Cumple    |
| Fitts                           | Enlace del título      | Medida: los títulos cortos quedaban bajo 44 px de ancho                    | Meta del proyecto                       | Aplicada      | `ux`               | Cumple    |

### Editor, portada y datos del estudio

| Principio                  | Componente                                | Evidencia                                                                                | Incumplimiento                             | Corrección    | Prueba   | Resultado |
| -------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------ | ------------- | -------- | --------- |
| Nielsen 9, proximidad      | Errores de formulario                     | Prueba y visual `editor-error-campo-390.png`: resumen con enlaces y texto junto al campo | Ninguno                                    | No hizo falta | `editor` | Cumple    |
| Nielsen 3 y 5              | Cambios sin guardar, conflicto, historial | Prueba: avisa, conserva, permite copiar y recuperar                                      | Ninguno                                    | No hizo falta | `editor` | Cumple    |
| Nielsen 1, lenguaje        | "Guardar no publica"                      | Visual `contenido-areas-familia-1440.png`                                                | Ninguno                                    | No hizo falta | `diseno` | Cumple    |
| Privacidad y permisos      | Solo lectura                              | Visual `lector-contenido-areas-familia-1440.png`: nota y campos bloqueados               | Ninguno                                    | No hizo falta | `editor` | Cumple    |
| Accesibilidad, teclado     | Barra de formato                          | Prueba: flechas y atajo                                                                  | Ninguno                                    | No hizo falta | `editor` | Cumple    |
| Hick, Miller, densidad     | Portada                                   | Medida: 77 controles y 7.344 px de alto a 1440, sin índice                               | Cuesta encontrar un campo (media)          | Pendiente     | No tiene | Parcial   |
| Doherty                    | Guardar                                   | Heurística: los botones se deshabilitan sin decir "Guardando"                            | Sin señal clara si la red es lenta (media) | Pendiente     | No tiene | Parcial   |
| Responsivo, texto ampliado | Punto de la foto                          | Prueba: al doble y a 390 px sobraban 105 px                                              | Desplazamiento horizontal                  | Aplicada      | `ux`     | Cumple    |
| Largo de línea             | Ayudas                                    | Medida: 91 letras por renglón                                                            | Sobre 80 letras                            | Aplicada      | `ux`     | Cumple    |
| Densidad en el teléfono    | Barra de guardar                          | Visual `editor-errores-390.png`: dos botones apilados y la ayuda                         | Ocupa 124 de 700 px (baja)                 | Pendiente     | No tiene | Parcial   |

### Imágenes y papelera

| Principio                    | Componente        | Evidencia                                                          | Incumplimiento                        | Corrección    | Prueba     | Resultado |
| ---------------------------- | ----------------- | ------------------------------------------------------------------ | ------------------------------------- | ------------- | ---------- | --------- |
| Nielsen 9, accesibilidad     | Subir imagen      | Prueba: el error no estaba ligado al archivo ni a la descripción   | Quien llega al campo no oye el motivo | Aplicada      | `ux`       | Cumple    |
| Consistencia, Von Restorff   | Confirmar borrado | Prueba: el botón que borraba para siempre era azul, como "Guardar" | No se distinguía lo irreversible      | Aplicada      | `ux`       | Cumple    |
| Nielsen 5, prevención        | Papelera          | Prueba: solo se aparta lo que no se usa y borra solo administrador | Ninguno                               | No hizo falta | `imagenes` | Cumple    |
| Reconocer antes que recordar | Ficha y selector  | Prueba y visual `imagenes-1440.png`: miniatura y dónde se usa      | Ninguno                               | No hizo falta | `imagenes` | Cumple    |
| Hick, Miller                 | Biblioteca        | Medida: 31 controles y 7.320 px a 390, sin buscar ni paginar       | Crecerá con cada imagen (media)       | Pendiente     | No tiene   | Parcial   |

### Publicar e historial

| Principio              | Componente          | Evidencia                                                       | Incumplimiento                      | Corrección    | Prueba                  | Resultado |
| ---------------------- | ------------------- | --------------------------------------------------------------- | ----------------------------------- | ------------- | ----------------------- | --------- |
| Nielsen 1, Doherty     | Avance y estado     | Prueba: avance por partes, actualización sola sin mover el foco | Ninguno                             | No hizo falta | `publicacion`, `listas` | Cumple    |
| Prevención, Tesler     | Descartar y reponer | Prueba: confirmación y motivo cuando no se puede publicar       | Ninguno                             | No hizo falta | `publicacion`, `listas` | Cumple    |
| Privacidad             | Quién pidió         | Prueba: solo lo ve quien administra                             | Ninguno                             | No hizo falta | `publicacion`           | Cumple    |
| Semejanza, legibilidad | Insignia de estado  | Visual `publicar-historial-768.png` y medida: 47 px de alto     | "No se pudo pedir" en dos renglones | Aplicada      | `ux`                    | Cumple    |
| Largo de línea         | Ayuda del historial | Medida: 91 letras por renglón                                   | Sobre 80 letras                     | Aplicada      | `ux`                    | Cumple    |

### Usuarios

| Principio             | Componente                                              | Evidencia                                                                                       | Incumplimiento                               | Corrección       | Prueba     | Resultado |
| --------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------- | ---------------- | ---------- | --------- |
| Nielsen 9, proximidad | Alta de una persona                                     | Visual `usuarios-error-alta-1440.png` y medida: el error salía a 927 px del campo, sin marcarlo | Error lejos, sin foco ni `aria-invalid`      | Aplicada         | `ux`       | Cumple    |
| Nielsen 5, prevención | Suspender, quitar, propio acceso, última administración | Prueba: confirmación y protección                                                               | Ninguno                                      | No hizo falta    | `usuarios` | Cumple    |
| Lenguaje, ayuda       | Estado Pendiente y roles                                | Prueba: cada uno se explica                                                                     | Ninguno                                      | No hizo falta    | `usuarios` | Cumple    |
| Jerarquía             | Quitar                                                  | Visual `usuarios-confirmar-quitar.png`: se confirma con botón azul                              | Botón corriente para quitar un acceso (baja) | Botón de peligro | `ux`       | Cumple    |
| Responsivo, densidad  | Tabla a 768 px                                          | Visual `usuarios-768.png`: la fecha se parte en tres renglones                                  | Columnas apretadas (baja)                    | Pendiente        | No tiene   | Parcial   |

### Actividad, reportes, respaldo y cuenta

| Principio                    | Componente               | Evidencia                                                                 | Incumplimiento                                              | Corrección    | Prueba               | Resultado |
| ---------------------------- | ------------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------- | -------------------- | --------- |
| Privacidad                   | Actividad                | Prueba y heurística: dice que dura 12 meses y que no incluye el contenido | Ninguno                                                     | No hizo falta | `usuarios`           | Cumple    |
| Accesibilidad, no solo color | Gráficos                 | Prueba: cada gráfico tiene su tabla y se redibuja sin deformarse          | Ninguno                                                     | No hizo falta | `reportes`, `layout` | Cumple    |
| Lenguaje, confianza          | Aclaración de las cifras | Visual `reportes-datos-390.png`: advierte que las visitas reales son más  | Ninguno                                                     | No hizo falta | `reportes`           | Cumple    |
| Largo de línea               | Textos de ayuda          | Medida: 95 letras en reportes y 86 en respaldo                            | Sobre 80 letras                                             | Aplicada      | `ux`                 | Cumple    |
| Prevención de errores        | Restaurar respaldo       | Prueba: pide escribir RESTAURAR y no publica                              | Sin archivo, el error sale abajo y no junto al campo (baja) | Pendiente     | `reportes`           | Parcial   |
| Reconocer antes que recordar | Cuenta                   | Visual `cuenta-390.png`: nombre, correo, rol explicado y salida           | Ninguno                                                     | No hizo falta | `accesibilidad`      | Cumple    |

## Clics por tarea frecuente

Contados sobre el recorrido, desde el resumen y sin contar lo que se escribe. Es una medida
heurística: no dice cuánto tarda ni si la persona encuentra el camino.

| Tarea                        | Camino                                                                                             | Clics |
| ---------------------------- | -------------------------------------------------------------------------------------------------- | ----- |
| Crear y publicar un artículo | Escribir un artículo, elegir autor, área e imagen, dejar listo, Revisar y publicar, Publicar ahora | 11    |
| Cambiar el horario           | Datos del estudio, Guardar cambios, Revisar y publicar, Publicar ahora                             | 4     |
| Suspender a una persona      | Usuarios, Suspender, confirmar                                                                     | 3     |

## Cobertura

Módulos: **I** ingreso y sesión, **M** marco, **R** resumen, **L** listas, **E** editor, portada y
ajustes, **G** imágenes, **P** publicar, **U** usuarios, **O** actividad, reportes, respaldo y
cuenta.

| Principio                             | I   | M   | R   | L   | E   | G   | P   | U   | O   |
| ------------------------------------- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fitts                                 |     | ●   | ●   | ●   |     |     |     |     |     |
| Hick y Miller                         |     | ●   |     | ●   | ●   | ●   |     |     |     |
| Jakob                                 |     | ●   |     |     |     |     |     |     |     |
| Doherty                               |     |     |     |     | ●   |     | ●   |     |     |
| Tesler                                |     |     |     |     |     |     | ●   |     |     |
| Von Restorff                          |     |     | ●   |     |     | ●   |     |     |     |
| Gestalt y proximidad                  |     |     | ●   | ●   | ●   |     | ●   | ●   |     |
| Nielsen 1, estado                     | ●   | ●   |     |     | ●   |     | ●   |     |     |
| Nielsen 2 y 10, lenguaje y ayuda      |     |     |     |     | ●   |     |     | ●   | ●   |
| Nielsen 3, control                    | ●   |     |     | ●   | ●   |     |     |     |     |
| Nielsen 4, consistencia               | ●   |     |     |     |     | ●   |     |     |     |
| Nielsen 5, prevención                 |     | ●   |     | ●   | ●   | ●   | ●   | ●   | ●   |
| Nielsen 6, reconocer                  |     | ●   |     |     |     | ●   |     |     | ●   |
| Nielsen 7 y 8, eficiencia y sobriedad |     |     |     | ●   | ●   |     |     |     |     |
| Nielsen 9, errores                    | ●   |     |     |     | ●   | ●   |     | ●   |     |
| Estados vacíos, cargando y de error   |     |     | ●   | ●   |     |     |     |     |     |
| Jerarquía y densidad                  |     |     | ●   | ●   | ●   |     |     | ●   |     |
| Responsivo y texto ampliado           |     | ●   | ●   |     | ●   |     |     | ●   |     |
| Accesibilidad                         |     | ●   |     |     | ●   | ●   |     | ●   | ●   |
| Retroalimentación                     | ●   | ●   |     | ●   | ●   |     | ●   |     |     |
| Privacidad                            | ●   |     |     |     | ●   |     | ●   |     | ●   |

Un punto indica que hay al menos una fila con evidencia. Las pantallas muestran "Cargando" mientras
piden datos; no se midieron tiempos de respuesta.

## Pendientes por prioridad

Media:

1. Índice o secciones plegables en Portada.
2. Búsqueda o paginación en la biblioteca de imágenes.
3. Barra superior más baja con el texto ampliado, después de probar el ajuste real del navegador.
4. Texto "Guardando" en el editor mientras responde el servidor.

Baja: columnas de Usuarios a 768 px, error de Restaurar junto a su campo, barra de guardar más baja en el teléfono y una sola forma de nombrar a quien
administra.

## Tareas para probar con personas

Con datos ficticios, en su propio equipo y teléfono, sin ayudar. Anotar si lo logran, dónde dudan y
qué dicen.

1. Escribir un artículo y dejarlo visible en el sitio. Ver si distinguen guardar de publicar.
2. Cambiar el horario de atención.
3. Cambiar la pregunta frecuente de la portada.
4. Quitar el acceso a alguien que ya no trabaja ahí. Ver si eligen suspender o quitar.
5. Recuperar un texto que borraron por error.
6. Decir cuántas consultas llegaron la última semana y qué significa la cifra de visitas.

Además, recorrer las tareas 1 y 4 con un lector de pantalla.
