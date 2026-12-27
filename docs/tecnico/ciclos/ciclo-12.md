# Ciclo 12

## Estado

Al 2026-12-25. **Hecho** significa hecho y probado en local. **Nada está listo para producción:** el
ingreso real con Access no se ha probado y el panel no está publicado.

| Subciclo    | Tema                              | Estado  | Qué falta                                             |
| ----------- | --------------------------------- | ------- | ----------------------------------------------------- |
| 12.1        | Respaldo e integración con Git    | Parcial | Que el propietario haga los commits con la guía       |
| 12.2 y 12.3 | Sesión e ingreso                  | Parcial | Ingreso, salida, 401 y revocación en la cuenta        |
| 12.4        | Aprobación al publicar y papelera | Hecho   | Comprobar el token D1 Read en la cuenta               |
| 12.5 a 12.8 | Ancho, navegación y resumen       | Hecho   | Teléfono real y personas usuarias                     |
| 12.9        | Auditoría UX/UI del panel         | Hecho   | Personas usuarias, lector de pantalla y teléfono real |
| 12.10       | Seguridad del panel               | Parcial | Repetir con el ingreso real                           |
| 12.11       | Dependencias con avisos           | Hecho   |                                                       |
| 12.12       | Formulario público (SEC-001)      | Parcial | Crear el widget, cargar claves y comprobar publicado  |
| 12.13       | Revisión de D1                    | Hecho   | Nada se ejecutó sobre bases reales                    |
| 12.14       | Publicación efectiva              | Parcial | Deploy hook, Builds y Rollback en la cuenta           |
| 12.15       | CPU y capacidad                   | Parcial | Métricas de Cloudflare. No se midió memoria           |
| 12.16       | Pruebas en navegador y controles  | Hecho   | No hay regresión visual del panel                     |
| 12.17       | Corrección documental             | Hecho   |                                                       |
| 12.18       | Diagramas                         | Hecho   |                                                       |

**Pruebas.** `npm run verificar`: 1.318 unitarias, 796 en navegador, 32 solicitudes y 122
comprobaciones del servicio, en 406 segundos y sin fallos. Una corrida previa falló en una prueba del
editor que leía un campo mientras se redibujaba. Se corrigió la espera y se repitió todo.

**Git.** La rama `feat/ciclo-10` está en el commit `2037fed`. Todo el panel y el ciclo 12 siguen sin
commit. La guía de integración está fuera del repositorio, en `respaldos/COMANDOS-INTEGRACION.md`.

## 12.2 y 12.3 Sesión e ingreso

Fecha: 2026-12-25.

**Defecto.** El sitio llevaba de Ingresar a `/admin` sin explicar nada. Salir no volvía a ninguna
página y en el panel local daba 404. Con la sesión vencida el panel mostraba un error genérico. La
página de cuenta sin acceso no tenía estilo ni salida, e insertaba el mensaje sin escapar.

**Causa.** No había página de ingreso ni destino de retorno. `pedir` no enviaba
`X-Requested-With` y seguía las redirecciones. El panel local no atendía la salida y redirigía a
`/entrar` sin `no-store`.

**Corrección.**

- Página estática `/ingresar`, con `noindex` y fuera del mapa del sitio. El aviso de sesión cerrada
  usa `#salida` y `:target`, sin guion y sin reflejar texto de la dirección.
- Cerrar sesión en el menú de cuenta y en Cuenta, con `returnTo` y confirmación si hay cambios.
- Diálogo de Sesión terminada y de Acceso denegado que no borran lo escrito. El servidor marca el
  403 de cuenta sin acceso con `sinAcceso`.
- La página sin acceso escapa su mensaje y usa el estilo y las letras del panel en direcciones
  propias (`/admin/acceso.css`), para que el resto siga cerrado.
- El panel local atiende la salida solo hacia el mismo origen, responde 401 a la pantalla sin cookie
  y marca la sesión como simulada.
- `pageshow` con `persisted` vuelve a pedir la página.

Las pruebas de `acceso.ts`, usuarios y permisos ya cubrían firma, emisor, audiencia, vencimiento,
`nbf`, correo, usuario desconocido, suspendido, pendiente y rol. La verificación no cambió.

## 12.4 Aprobación al publicar y papelera de imágenes

Fecha: 2026-12-25.

### Publicación

**Defecto.** Un editor publicaba todo lo pendiente, incluidos los datos del estudio, que solo cambia
quien administra. Además, la compilación leía el estado actual de la base: lo guardado después de
pedir la publicación, o cualquier compilación disparada por otra vía, salía sin aprobación.

**Causa.** `publicar` exigía solo `editar` y no miraba qué había pendiente. Pedir la publicación no
fijaba ninguna versión y `leerPublicado` leía la tabla `contenido`. La solicitud se registraba
después de llamar al deploy hook, así que dos a la vez lo llamaban dos veces.

**Corrección.**

- Lista única `RESERVADAS` en `permisos.ts`, usada por las rutas, la publicación y la pantalla.
- La aprobación se registra antes de llamar al hook, con una sola sentencia que exige la misma
  versión revisada, ninguna solicitud reciente y, sin permiso de administrar, nada reservado. Si el
  hook falla, la fila queda `fallida`.
- La compilación lee las copias de la versión aprobada (`src/lib/d1/aprobada.ts`). Sin ninguna
  aprobación sigue leyendo el estado actual.
- No se borra una entrada que la versión aprobada pendiente todavía usa.
- La pantalla Publicar explica el bloqueo y deshabilita el botón.

### Imágenes

**Defecto.** Un editor borraba imágenes para siempre.

**Causa.** `DELETE /api/admin/imagenes` pedía `editar` y no había papelera.

**Corrección.** Migración `0005_papelera_imagenes.sql`. Quien edita aparta y restaura, y borrar para
siempre exige `administrar`, que la imagen esté apartada y sin uso. Apartada no se elige ni se
publica. Al borrar una entrada, la pantalla la aparta y la borra tras confirmar.

### Pruebas vistas fallar

| Prueba                                             | Motivo real del fallo                        |
| -------------------------------------------------- | -------------------------------------------- |
| La primera publicación queda para quien administra | Editor: 200 `publicando`, se esperaba 403    |
| Datos del estudio pendientes, y los ya aprobados   | `reservados` indefinido, se esperaba `false` |
| Ajuste guardado entre la revisión y el registro    | 200 `publicando`, se esperaba 403            |
| Otro cambio entre la revisión y el registro        | 200 `publicando`, se esperaba 409            |
| Dos solicitudes simultáneas                        | 2 llamadas al hook, se esperaba 1            |
| Hook fallido queda `fallida`                       | Ninguna fila registrada                      |
| Lo guardado después de aprobar no sale             | Compiló la versión 8, la aprobada era la 4   |
| Sin nueva aprobación no salen los pendientes       | Compiló la versión 5, la aprobada era la 3   |
| No borrar lo que usa la versión aprobada pendiente | El borrado respondió 200, se esperaba 409    |
| Editor no borra una imagen para siempre            | 200, se esperaba 403                         |
| Matriz y papelera: apartar y restaurar             | 404, las rutas no existían                   |
| Papelera: borrar sin apartar                       | Respuesta sin mensaje, la imagen se borraba  |
| Apartada no se elige                               | 201, se esperaba 422                         |
| No publicar lo que muestra una apartada            | `no such table: imagenes_papelera`           |
| Volver a subir o restaurar la saca de la papelera  | `papelera` indefinido                        |
| Esquema con la tabla nueva                         | Faltaba `imagenes_papelera`                  |
| Pantalla de imágenes (Chrome y Firefox)            | Quien edita aún veía Borrar                  |
| Pantalla Publicar con datos del estudio pendientes | No aparecía la explicación, espera agotada   |

Las dos de pantalla se vieron fallar con el servidor ya corregido.

### Pruebas existentes ajustadas

Describían el comportamiento defectuoso. No se quitó ninguna comprobación.

- `panel-publicacion.test.ts`: la ayuda `publicar` y la primera solicitud de «revisa por partes» las
  hace quien administra en vez del editor.
- `panel-imagenes.test.ts`: borra quien administra, y antes del borrado que debe salir bien se aparta
  la imagen.
- `pantalla-imagenes.test.mjs`: la prueba de borrado ahora aparta y restaura como editor y borra como
  administrador.
- `panel-permisos.test.ts` y `d1-esquema.test.ts`: se agregaron las rutas y la tabla nuevas.

### Resultados

| Comando                      | Resultado                   |
| ---------------------------- | --------------------------- |
| `npm test`                   | 61 archivos, 1231 correctas |
| `npm run lint`               | Sin avisos                  |
| `npm run check`              | 0 errores                   |
| `npm run format:check`       | Correcto                    |
| `npm run build`              | Correcto                    |
| e2e `pantalla-imagenes`      | 12 correctas                |
| e2e `pantalla-listas`        | 24 correctas                |
| e2e `pantalla-diseno`        | 24 correctas                |
| e2e `pantalla-accesibilidad` | 42 correctas                |
| e2e `panel-a-sitio`          | 4 correctas                 |
| e2e `origen-d1`              | 8 correctas                 |
| e2e `panel-local`            | 4 correctas                 |
| e2e `panel-compilado`        | 7 correctas                 |
| e2e `referencias-d1`         | 2 correctas                 |
| e2e `respaldo-d1`            | 1 correcta                  |

### Pendiente

- `npm run verificar` completo lo ejecuta el líder técnico.
- El diagrama `a7-guardar-y-publicar` no se revisó y puede no mostrar la aprobación. Actualizado después, en 12.18.
- Que el token **D1 Read** admita las consultas solo se comprueba en la cuenta.

## 12.5 a 12.8 Ancho, navegación y resumen

**Defecto.** Todas las pantallas tenían un tope de 68 rem: ocupaban el 68 % del espacio a 1920 px y
el 49 % a 2560 px. La barra lateral no se plegaba ni quedaba fija, el menú del teléfono empujaba el
contenido y quién entraba se leía como una frase en la columna. El resumen era una sola columna.

**Causa.** `.vista { max-width: 68rem }` para todo y gráficos con tope propio de 640 px.

**Corrección.** Cada pantalla declara `datos` o `formulario`. Marco nuevo en `src/panel/marco.ts` con
barra plegable, panel en `<dialog>`, barra superior y menú de cuenta. Resumen en dos zonas. Gráfico
que se redibuja con `ResizeObserver`. Sin dependencias nuevas.

### Pruebas vistas fallar

| Prueba                              | Motivo real del fallo                             |
| ----------------------------------- | ------------------------------------------------- |
| Dirección de salida                 | `expected '' to be '/cdn-cgi/access/logout?…'`    |
| Salida local y redirección abierta  | `expected 200 to be 303`, `expected null to be …` |
| 401 de la pantalla sin rol          | `expected 303 to be 401`                          |
| Sesión simulada y cuenta sin acceso | Faltaban `simulado` y `sinAcceso`                 |
| Página sin acceso                   | El mensaje salía sin escapar                      |
| Avisos de `pedir`                   | `expected [] to deeply equal ['sesion']`          |
| `pantalla-layout`, 32 de 32         | Ninguna pantalla declaraba su tipo                |
| `pantalla-navegacion`, 17 de 20     | Sin `#menu` en escritorio, `.ubicacion` ni rótulo |
| `pantalla-sesion`, 20 de 20         | Sin `#cuenta-boton` ni diálogos                   |
| Caché de la redirección local       | `null !== 'no-store'`                             |
| Estilo de la página sin acceso      | `expected 403 to be 200` en `/admin/acceso.css`   |

Durante la implementación las pruebas encontraron y se corrigieron:

| Prueba                                   | Mensaje                                         |
| ---------------------------------------- | ----------------------------------------------- |
| Rótulo de la barra compacta              | Espera agotada, el texto traía espacios del SVG |
| Barra superior a 320 px                  | Medía 132 px de alto                            |
| `panel-permisos`, `panel.css` sin cuenta | 200, se esperaba 403                            |
| `usuarios` a 768 px                      | Desborde de 50 px                               |
| Línea base en `contenido/areas`          | 24.8 px de desvío por columnas fijas a 1280 px  |
| Menú del teléfono con Escape             | `'true' !== 'false'` en `aria-expanded`         |
| Canónica en cada página                  | Aparecía 0 veces en `/ingresar`                 |

### Pruebas existentes adaptadas

No se quitó ninguna comprobación.

- `ingresar`: el enlace del encabezado apunta a `/ingresar`.
- `pantalla-accesibilidad`: el enlace de salida de Cuenta ahora lleva `returnTo`.
- `panel-local`: quién entró se lee como nombre y rol, ya no como frase.
- `salida`: `/ingresar` se suma a las páginas de error como página sin canónica, porque no se indexa.

La prueba de `pantalla-diseno` sobre el único acceso a publicar no se tocó. El resumen muestra ahora
los cambios por publicar, por encargo, con otras palabras que la barra.

### Resultados

| Comando                                                 | Resultado                             |
| ------------------------------------------------------- | ------------------------------------- |
| `npm test`                                              | 62 archivos, 1248 pruebas, sin fallos |
| `npm run lint`, `format:check`, `build`                 | Sin errores                           |
| `npm run check`                                         | 0 errores, 0 avisos, 1 sugerencia     |
| `pantalla-accesibilidad`, `diseno`, `layout`            | 42, 24 y 32, sin fallos               |
| `pantalla-editor`, `imagenes`, `listas`                 | 20, 12 y 24, sin fallos               |
| `pantalla-navegacion`, `reportes`, `sesion`, `usuarios` | 20, 14, 20 y 10, sin fallos           |
| `ingresar`, `salida`, `paginas`, `indexacion`           | 2, 30, 186 y 5, sin fallos            |
| `panel-a-sitio`, `cerrado`, `compilado`                 | 4, 3 y 8, sin fallos                  |
| `panel-espera`, `panel-local`                           | 1 y 4, sin fallos                     |
| `accesibilidad`, `recursos`                             | 10 y 2, sin fallos                    |

Con el área útil entera, las pantallas de datos miden 1600 px a 1920 y 2240 px a 2560. Con barra de
desplazamiento, 1585 y 2225 px. La pantalla y su contenido principal ocupan el 100 % en ambos casos.

### Capturas y regresión visual

Antes y después en `reports/ciclo-12/`, que no se versiona. No se agregó regresión visual del panel:
muestra fechas y horas del día, así que las referencias fallarían sin que cambie el diseño. Las
capturas de `docs/estudio/capturas-panel` mostraban el diseño anterior y se regeneraron en el 12.16.

### Pendiente

- Solo se puede probar en Cloudflare real: el ingreso, el retorno con `returnTo` y su fragmento, el
  401 con `X-Requested-With` y la revocación de la sesión.
- La descarga del CSV es un enlace directo: con la sesión vencida no mostraba el diálogo.
  Corregido en el 12.9.
- `npm run verificar` completo lo ejecuta el líder técnico.

### Revisión del líder técnico

- En Reportes, el encabezado Cantidad quedaba a 62 px de sus cifras en Chrome y a 67 px en Firefox.
  La prueba nueva de `pantalla-reportes` falló con esos valores y pasa tras la corrección.
- En las tablas anchas la fila señalada lleva fondo, para seguirla hasta sus acciones.
- La captura del rótulo compacto se tomó cuando ya se había ocultado. La prueba de
  `pantalla-navegacion` sí comprueba que está a la vista.

## 12.9 Auditoría UX/UI del panel

La matriz por pantalla está en [auditoría UX del panel](../auditoria-ux-panel.md). Se hizo
aparte de la construcción del panel. No hubo pruebas con usuarios.

Corregido, con pruebas en `tests/e2e/pantalla-ux.test.mjs` vistas fallar en Chrome y Firefox:

- El foco del editor quedaba tapado por las barras fijas.
- Descargar el CSV con la sesión vencida no avisaba.
- Los errores del correo de alta y de la subida de imágenes salían lejos de su campo.
- Borrar una imagen o quitar a una persona se confirmaba con un botón corriente.
- El alta de usuarios admitía doble envío.
- Con la sesión vencida había dos avisos.
- La barra superior cortaba el nombre de la pantalla a 1024 y 1280 px. La primera versión de esta
  prueba pasaba con el defecto, porque no había cambios sin publicar. Se corrigió antes de usarla.
- Desborde con el texto al doble, renglones de más de 80 letras, enlaces de menos de 44 px e
  insignias partidas.

## 12.10 Seguridad del panel

Fecha: 2026-12-25. Nmap y OWASP ZAP sobre una instancia local aislada. El detalle, la cobertura y la
tabla de hallazgos están en [seguridad](../seguridad.md#panel-pruebas-de-seguridad-subciclo-1210).

- Un defecto real, bajo (CWE-20): el alta de usuarios aceptaba
  `https://sitio.example/?nueva@estudio.example` como correo. Corregido con `z.email()` en
  `src/lib/panel/usuarios.ts`. La prueba de `tests/unit/panel-usuarios.test.ts` se vio fallar, 201 en
  vez de 422.
- Los demás hallazgos relevantes son falsos positivos.
- El escaneo activo se completó con los tres perfiles. El detalle está en
  [seguridad](../seguridad.md).
- Semgrep y Gitleaks, sobre la versión del 12.4 y sobre la final, sin hallazgos reales.

## 12.11 Dependencias con avisos

- Defecto: seis avisos de `npm audit`, cinco altos y uno moderado.
- Causa: Newman y sus dependencias, sin versión corregida compatible.
- Corrección: un ejecutor propio de colecciones, `tests/api/ejecutor.mjs`, con `chai`, que ya estaba
  instalado con Vitest.
- Prueba vista fallar: `ejecutor-api` no encontraba el módulo. Comprueba además que un estado, una
  cabecera o un valor distintos, un guion roto, una función desconocida, una variable sin valor y
  un servidor caído cuentan como fallo.
- Resultado: `npm audit` informa 0 avisos. La API pasa 32 solicitudes y 122 comprobaciones, las
  mismas que con Newman.

## 12.12 Protección del formulario público (SEC-001)

Fecha: 2026-12-25. Decisión en [0007](../decisiones/0007-verificacion-con-turnstile.md).

**Defecto.** Con el correo real se aceptaba el pase simulado, que viaja en el HTML.

**Corrección.** El correo real exige Turnstile verificado en el servidor. Sin la clave de sitio y el
secreto no se envía. La clave de idempotencia de Resend pasa a ser una huella de la consulta y la
hora.

### Pruebas vistas fallar

- El servicio respondía 200 en vez de 502 o 403.
- El adaptador de esqueleto aceptaba tokens rechazados.
- La clave de idempotencia era aleatoria.
- La página llevaba `data-pase` y no tenía widget.

### Resultados

| Prueba en navegador | Correctas |
| ------------------- | --------- |
| `turnstile`         | 14        |
| `formulario`        | 47        |
| `contacto-terceros` | 7         |
| `seguridad`         | 11        |
| `salida`            | 30        |
| `accesibilidad`     | 10        |
| `recursos`          | 2         |
| `consentimiento`    | 23        |

Todo con servicios falsos.

### Pendiente

Crear el widget y cargar las claves **antes** de desplegar
([publicación](../publicacion.md#antes-de-todo-turnstile)). El widget real solo se comprueba con la
cuenta.

## 12.13 Revisión de D1

Fecha: 2026-12-25. Nada se ejecutó sobre bases reales.

- **Planes de consulta.** Usuarios, actividad, métricas, copias y listas usan índice o clave
  primaria. `publicaciones` se recorre completa y son pocas filas. El uso de imágenes recorre los
  datos de `contenido`, decenas de filas.
- **Migraciones.** Cinco, aditivas y repetibles. No hay 0006.
- **Restauración.** Probada en `tests/e2e/respaldo-d1.test.mjs`.

Límites oficiales del plan gratuito, consultados el 2026-12-25
([límites](https://developers.cloudflare.com/d1/platform/limits/),
[precios](https://developers.cloudflare.com/d1/platform/pricing/)):

| Límite                | Valor                                           |
| --------------------- | ----------------------------------------------- |
| Espacio               | 500 MB por base y 5 GB por cuenta               |
| Filas al día          | 5 millones leídas y 100.000 escritas            |
| Al agotar las del día | Las consultas fallan hasta las 00:00 UTC        |
| Fila                  | 2 MB                                            |
| Time Travel           | 7 días                                          |
| Resultado             | Desde el 2026-11-04, máximo 50 MB por resultado |

## 12.14 Publicación efectiva

### Defectos

- Tras un Rollback en Cloudflare, `version.json` quedaba por debajo de lo publicado y el panel decía
  que el sitio estaba al día, sin dejar publicar de nuevo.
- Una respuesta 200 con `success: false` se daba por aceptada.
- De cada solicitud no quedaba rastro: ni identificador, ni motivo, ni historial en la pantalla.
- Mientras el deploy hook de quien administra no contestaba, un editor podía publicar contando como
  aprobado lo reservado, y así quedaba aunque el hook fallara.

### Correcciones

- Estados `revertida` y `sin_verificar`. Volver a publicar una versión anterior es solo de quien
  administra, con confirmación.
- `publicaciones.detalle` guarda el identificador validado o un motivo de una lista cerrada. No hizo
  falta migración.
- Ruta `GET /api/admin/publicaciones` y tabla Últimas publicaciones en Publicar.
- Para lo reservado solo cuentan las solicitudes que el hook ya contestó.
- La consulta automática pide una sola ruta, se pausa con la pestaña oculta y la pantalla se pone al
  día sin mover el foco.
- El panel local sirve un `version.json` con lo publicado y admite un deploy hook falso en este
  equipo (`PANEL_GANCHO`).

### Pruebas vistas fallar

- `panel-publicacion-efectiva`: 17 casos. El estado decía `publicado` con el sitio atrás y con
  `version.json` ilegible, un `version.json` que no era JSON daba error interno, `detalle` estaba
  vacío, `success: false` se aceptaba, la ruta del historial no existía y el editor publicaba durante
  el fallo lento.
- La prueba de dos reintentos simultáneos y la del reintento que falla pasaron a la primera:
  confirman lo que ya había.
- `pantalla-publicacion`: el historial desbordaba 12 px a 768 en Chrome. Las columnas se redujeron a
  cinco.

### Resultados

| Comando                                           | Resultado                             |
| ------------------------------------------------- | ------------------------------------- |
| `npx vitest run`                                  | 65 archivos, 1310 pruebas, sin fallos |
| `npm run lint`, `format:check`, `build`           | Sin errores                           |
| `npm run check`                                   | 0 errores, 0 avisos, 2 sugerencias    |
| `pantalla-publicacion`, `accesibilidad`, `layout` | 10, 42 y 32, sin fallos               |
| `pantalla-diseno`, `listas`, `navegacion`         | 24, 24 y 20, sin fallos               |
| `panel-a-sitio`, `cerrado`, `compilado`           | 4, 3 y 8, sin fallos                  |
| `panel-espera`, `panel-local`, `origen-d1`        | 1, 4 y 8, sin fallos                  |

### Pendiente

- Solo se comprueba con la cuenta real: la forma de la respuesta del deploy hook, el identificador en
  Builds, el efecto del Rollback sobre `version.json` y los tiempos de compilación.
- No se sabe si una compilación falló ([publicación](../publicacion.md)).
- Volver a una versión del Worker anterior a este cambio trae también el panel anterior, sin el aviso.

## 12.15 CPU y capacidad

Fecha: 2026-12-25. Medición repetible: `npm run build` y `node tests/cpu-panel.mjs [repeticiones]`.
AMD Ryzen 7 5800X, 40 en frío y 100 en caliente. Milisegundos de CPU.

| Ruta                       | Frío mediana | Frío p95 | Frío p99 | Caliente p95 |
| -------------------------- | ------------ | -------- | -------- | ------------ |
| Sesión                     | 2,0          | 2,4      | 2,6      | 3,6          |
| Resumen                    | 3,2          | 5,6      | 8,9      | 6,2          |
| Lista de artículos         | 2,2          | 2,6      | 2,7      | 3,9          |
| Cambios sin publicar       | 2,4          | 2,7      | 2,9      | 4,0          |
| Biblioteca de imágenes     | 2,4          | 2,7      | 2,7      | 3,7          |
| Publicar, revisar un grupo | 3,6          | 7,7      | 9,2      | 7,1          |
| Subir 399 KB               | 6,0          | 6,4      | 6,8      | 3,1          |
| Restaurar 399 KB           | 7,7          | 8,4      | 9,2      | 4,1          |

- La latencia local p95 está entre 3 y 15 ms.
- Se confirma el p95 de 8,3 al restaurar medido en el ciclo 11.
- El tope gratuito es de 10 ms por solicitud y al superarlo responde el error 1102
  ([límites](https://developers.cloudflare.com/workers/platform/limits/)). El margen es estrecho al
  restaurar y al publicar en frío. Lo definitivo son las métricas de Cloudflare.
- Una muestra de 2 repeticiones con el equipo cargado dio 13 ms y se descartó por eso.
- No se midió memoria.

**Capacidad.** Cada imagen ocupa en D1 como máximo cerca de 0,67 MB (400 KB más una miniatura de
100 KB, en base64): unas 700 en 500 MB. Las visitas no leen imágenes de D1, solo la compilación y el
panel. Workers gratuito admite 100.000 solicitudes al día. Workers Builds, 3.000 minutos al mes, una
compilación a la vez y 20 minutos como máximo
([límites de Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)).

**Conclusión.** D1 alcanza. R2 no se justifica ahora y requeriría autorización. Umbral sugerido para
reconsiderarlo: 60 % de la base o errores 1102.

## 12.16 Pruebas en navegador y controles

| Qué se pidió cubrir                  | Prueba                                               |
| ------------------------------------ | ---------------------------------------------------- |
| Anchos de 1920 y 2560, barra lateral | `pantalla-layout`, `pantalla-navegacion`             |
| Barra superior y cuenta              | `pantalla-navegacion`, `pantalla-ux`                 |
| Inicio, cierre y sesión vencida      | `ingresar`, `pantalla-sesion`                        |
| Roles y publicación restringida      | `pantalla-publicacion`, unitarias `panel-aprobacion` |
| Eliminación restringida              | `pantalla-imagenes`, unitarias `panel-papelera`      |
| Estados y errores de publicación     | `pantalla-publicacion`                               |
| Accesibilidad                        | `pantalla-accesibilidad`, `pantalla-ux`              |

Las capturas de la guía se regeneran con `node tests/capturas-panel.mjs`.

## 12.17 Corrección documental

Fecha: 2026-12-25. Se actualizaron publicación, seguridad, pruebas, arquitectura, API del panel,
UX/UI, pendientes, las guías del Estudio, el README y el registro de cambios. Lo de ciclos anteriores
se conserva y se señala como histórico o lleva una nota con fecha.

Contradicciones resueltas:

- **JMeter.** Había dos cifras del ciclo 9. 49.121 es de la primera corrida y 49.400 la posterior al
  rediseño, que es la vigente.
- **Retención de actividad.** El ciclo 11 decía 180 días y también 12 meses. El código usa 12 meses.
- **Contenido en D1.** Seguridad describía todavía el panel sin servidor. Quedó como histórico.
- **Modo sin maqueta.** El README decía que no había verificación real.

Las capturas de `docs/estudio/capturas-panel` se regeneraron con el diseño nuevo.

## 12.18 Diagramas

Fecha: 2026-12-25. Se actualizaron A1 a A7 y se agregaron A8 (arquitectura propuesta al publicar) y
A9 (DevSecOps, despliegue y reversión). Lista en [arquitectura](../arquitectura.md). Cada elemento se
marca como implementado, simulado, pendiente u opcional, con texto y trazo en la leyenda. Se
revisaron abriéndolos con draw.io sin red, y el `.svg` sale de la misma herramienta.

## Auditoría independiente

Fecha: 2026-12-25. Un revisor que no participó en el ciclo leyó el código con pruebas propias, sin
modificar nada. Resultado: aprobado con correcciones, solo en local. No encontró forma de que un
editor ponga en línea los datos del estudio ni borre imágenes para siempre.

| Hallazgo                                                                       | Gravedad   | Corrección y prueba                                              |
| ------------------------------------------------------------------------------ | ---------- | ---------------------------------------------------------------- |
| Lo escrito mientras se guarda quedaba marcado como guardado                    | Media-baja | Sigue pendiente y avisa al salir. `pantalla-ux`                  |
| Un editor podía deshacer un Rollback si no se leía `version.json`              | Baja       | Responde 503. `panel-publicacion-efectiva`                       |
| Volver a una versión anterior a Turnstile reabre SEC-001                       | Baja       | Advertencia en [publicación](../publicacion.md)                  |
| Compilar sin la clave de sitio dejaba caído el formulario sin avisar           | Baja       | Workers Builds y `npm run publicar` se detienen. `origen-d1`     |
| Borrar una entrada mientras el servicio no contesta cambiaba lo aprobado antes | Muy baja   | Se rechaza, también con imágenes. `panel-papelera` y la anterior |
| El ejecutor de colecciones omitía comprobaciones asíncronas y claves extrañas  | Muy baja   | Cuentan como fallo. `ejecutor-api`                               |
| Cuatro frases de la documentación contradecían el código                       | Muy baja   | Corregidas                                                       |

El revisor no abrió navegadores ni comprobó nada en Cloudflare.
