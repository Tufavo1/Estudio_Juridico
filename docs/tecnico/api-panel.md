# API del panel

Contrato del servidor para construir la pantalla. Todo vive en el mismo origen que el sitio.

## Reglas comunes

- Identidad: Cloudflare Access agrega `Cf-Access-Jwt-Assertion`. La pantalla no envía nada propio
  de identidad. Sin token válido todo responde 404.
- Respuestas JSON con `ok`. Los errores traen `mensaje` en español, listo para mostrar.
- La pantalla envía siempre `X-Requested-With: XMLHttpRequest`. Con esa cabecera Cloudflare Access
  responde 401 cuando la sesión venció, en vez de redirigir. Sin ella su comportamiento no está
  documentado. La pantalla tampoco sigue redirecciones.
- Todo cambio (cualquier método distinto de GET) lleva `X-Panel: 1` y `Content-Type`
  `application/json`, salvo las subidas de imagen. El navegador pone `Origin` y `Sec-Fetch-Site`,
  que se exigen iguales al sitio. Un `DELETE` también lleva cuerpo JSON.
- Lo que viene de la base se muestra siempre como texto (`textContent`), nunca como HTML.
- Cada edición envía `revision`, la que se estaba viendo. Si otra persona guardó antes: 409.
- Respuestas sin caché y sin indexar.
- Las fechas van en ISO 8601 UTC. La pantalla las muestra en hora de Chile.

```js
fetch('/api/admin/contenido/areas/familia', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json', 'X-Panel': '1' },
  body: JSON.stringify({ revision: 3, datos, cuerpo, estado: 'publicado' }),
});
```

## Permisos

| Permiso       | Administrador | Editor | Lector |
| ------------- | ------------- | ------ | ------ |
| `ver`         | Sí            | Sí     | Sí     |
| `editar`      | Sí            | Sí     | No     |
| `administrar` | Sí            | No     | No     |

La tabla está en `src/lib/panel/permisos.ts` y las rutas en `src/lib/panel/atender.ts`. Todo cambio
sobre `ajustes` exige `administrar`, y publicarlo también. La lista de colecciones reservadas es
`RESERVADAS`, en `permisos.ts`. Lo que no está declarado responde 404.

## Códigos

| Código | Significa                                                       |
| ------ | --------------------------------------------------------------- |
| 200    | Hecho                                                           |
| 201    | Creado                                                          |
| 202    | Revisando antes de publicar. Volver a pedir                     |
| 400    | El JSON no se pudo leer                                         |
| 401    | Sesión vencida. Lo responde Access, o el panel local            |
| 403    | Sin cuenta activa, rol sin permiso o solicitud de otro origen   |
| 404    | No existe, o no hay identidad                                   |
| 405    | Método no permitido, con `Allow`                                |
| 409    | Conflicto: otra persona guardó antes o la acción no corresponde |
| 413    | Demasiado grande                                                |
| 415    | Formato no admitido                                             |
| 422    | Datos no válidos. Puede traer `problemas`                       |
| 500    | Fallo interno, sin detalles                                     |
| 502    | No se pudo pedir la publicación                                 |

`problemas` es una lista de `{ donde, campo, mensaje }`. `donde` es `coleccion/slug`.

## Pantalla

`GET /admin`, `/admin/panel.js` y `/admin/panel.css` salen del Worker (`src/lib/panel/pantalla.ts`,
archivos en `src/panel/`) y exigen `ver`. No hay archivos públicos del panel. La política es
`default-src 'none'` con script, estilo, fuentes y conexiones solo del propio sitio, e imágenes del
propio sitio o `blob:`. No se admiten estilos ni scripts escritos en la página, ni el atributo
`style` en el HTML. Para agregar archivos se declaran en `ARCHIVOS`. Para navegar entre secciones
usar la parte `#` de la dirección. La pantalla está en TypeScript y la compila
`src/panel/compilar.mjs`, que la incluye en el Worker.

## Sesión

`GET /api/admin/sesion` (`ver`): `{ usuario: { correo, nombre, rol }, permisos: ['ver', ...] }`.
Si no hay cuenta activa responde 403 con `mensaje` y `sinAcceso: true`, que la distingue de un rol
sin permiso. La página que se entrega en ese caso enlaza el estilo del panel y la salida. Solo el
panel local agrega `simulado: true`.

La salida es `/cdn-cgi/access/logout?returnTo=<origen>/ingresar#salida`. La atiende Cloudflare, no el
Worker (`src/lib/panel/salida.ts`). `returnTo` debe apuntar a un dominio de una aplicación de Access
de la misma cuenta, o Access responde 400.

## Contenido

Colecciones: `areas`, `equipo`, `articulos`, `testimonios`, `portada`, `ajustes`. Estados:
`borrador`, `publicado`, `oculto`, `papelera`. `portada` y `ajustes` son una sola entrada, siempre
publicada: no se crean, ocultan, duplican ni borran.

`datos` lleva los campos del esquema de la colección (`src/lib/contenido/esquemas.ts`), sin `orden`
ni la marca de publicado. Las imágenes son la ruta de la biblioteca, por ejemplo
`panel/foto-0123456789abcdef.jpg`. `cuerpo` es Markdown, solo en `areas`, `equipo` y `articulos`.
Un borrador puede estar incompleto. Lo publicado cumple el esquema, tiene texto, usa imágenes que
existen y no promete resultados. Límites: `datos` 60.000 letras, `cuerpo` 100.000 y la solicitud
220 KB.

Las rutas siguientes van bajo `/api/admin/contenido`. `E` es `/:coleccion/:slug`.

| Método y ruta                          | Permiso       | Entrada                                  | Respuesta                 |
| -------------------------------------- | ------------- | ---------------------------------------- | ------------------------- |
| `GET`                                  | `ver`         | `?coleccion&estado&buscar&pagina`        | `entradas`, `hayMas`      |
| `POST /:coleccion`                     | `editar`      | `datos`, `cuerpo?`, `estado?`            | 201 `entrada`             |
| `GET E`                                | `ver`         |                                          | `entrada`                 |
| `PUT E`                                | `editar`      | `revision`, `datos`, `cuerpo`, `estado?` | `entrada`                 |
| `POST E/estado`                        | `editar`      | `revision`, `estado`                     | `entrada`                 |
| `POST E/duplicar`                      | `editar`      | `{}`                                     | 201 `entrada` en borrador |
| `POST E/papelera`                      | `editar`      | `revision`                               | `entrada`                 |
| `POST E/restaurar`                     | `editar`      | `revision`                               | `entrada` en borrador     |
| `DELETE E`                             | `administrar` | `revision`                               | Solo desde la papelera    |
| `GET E/historial`                      | `ver`         |                                          | `versiones`               |
| `GET E/historial/:revision`            | `ver`         |                                          | `version`                 |
| `POST E/historial/:revision/restaurar` | `editar`      | `revision` actual                        | `entrada`                 |

- La lista trae `{ coleccion, slug, titulo, estado, orden, revision, actualizado, actualizadoPor }`,
  100 por página. Sin `estado` no incluye la papelera. `buscar` mira textos, hasta 100 letras, y
  solo ignora mayúsculas en letras sin tilde.
- `entrada` completa agrega `datos` y `cuerpo`. Tras un cambio trae `slug`, `estado` y la nueva
  `revision`.
- La dirección (`slug`) la elige el servidor desde el título y no cambia después.
- El historial guarda 30 versiones por entrada. Restaurar recupera datos y texto, no el estado.

`POST /api/admin/orden/:coleccion` (`editar`): `{ slugs: [...] }` con todas las entradas fuera de la
papelera, en el orden deseado. Solo `areas`, `equipo` y `testimonios`. Si la lista cambió: 409.

## Publicación

| Método y ruta                                        | Permiso  | Respuesta                      |
| ---------------------------------------------------- | -------- | ------------------------------ |
| `GET /api/admin/cambios`                             | `ver`    | `cambios`                      |
| `POST /api/admin/cambios/:coleccion/:slug/descartar` | `editar` | Entrada: `revision`            |
| `POST /api/admin/publicar`                           | `editar` | `estado`, `mensaje`, `faltan?` |
| `GET /api/admin/publicacion`                         | `ver`    | `estado`, `mensaje`, `version` |
| `GET /api/admin/publicaciones`                       | `ver`    | `publicaciones`                |

- `cambios`: `{ coleccion, slug, titulo, revision, accion }` con `accion` `nueva`, `editada` o
  `retirada`.
- Publicar aprueba la versión revisada. La compilación entrega esa versión, no lo que se guarde
  después.
- Si hay cambios reservados sin aprobar y quien pide no administra: 403, sin llamar al deploy hook.
  Vale también para la primera publicación.
- Si el contenido cambia entre la revisión y el registro de la solicitud: 409. Volver a publicar.
  Dos solicitudes a la vez producen una sola llamada al hook. Si el hook falla, la solicitud queda
  `fallida`, se responde 502 y se puede reintentar.
- `GET /api/admin/publicacion` trae además `publicada`, `reservados`, verdadero si quedan cambios
  reservados por aprobar, y `revertida`. La pantalla deshabilita el botón a quien no administra.
- Lo reservado cuenta como aprobado cuando el deploy hook contestó. Mientras no conteste, un editor
  recibe 403, porque la solicitud todavía puede fallar.
- Descartar vuelve la entrada a lo último publicado. Una entrada nueva queda como borrador. Antes de
  la primera publicación responde 409.
- `publicar` revisa de a cinco entradas. Mientras responda 202 con `estado: 'revisando'`, volver a
  pedir. `faltan` es cuántas quedan.
- `estado`: `publicado`, `pendiente`, `publicando`, `demorada` (más de 10 minutos), `sin_activar`
  (no hay deploy hook), `revertida` (el sitio muestra una versión anterior a `publicada`) o
  `sin_verificar` (no se pudo leer `/version.json`, o muestra un número mayor que el de la base, como
  tras restaurar una copia antigua de D1). La pantalla consulta cada 15 segundos mientras
  sea `publicando`, solo con la pestaña a la vista.
- Con el sitio en una versión anterior, `publicar` responde 403 a quien no administra. A quien
  administra le vuelve a pedir la compilación, aunque no haya cambios. La confirmación la hace la
  pantalla.
- Si no se puede leer `/version.json` y hay cambios, `publicar` responde 503 a quien no administra.
- `publicaciones`: las últimas 20, de la más nueva a la más antigua, como `{ version, estado, pedida,
terminada, build?, reutilizada?, motivo?, pedidaPor? }`. `estado` es `pedida`, `publicada`,
  `fallida` o `sin_confirmar`. `motivo` es `sin_respuesta` o `rechazada`. `build` es el identificador
  de la compilación y `reutilizada` indica que ya estaba en cola. `pedidaPor` solo llega a quien
  administra.
- Del deploy hook solo se guarda el identificador, si tiene forma de UUID. Una respuesta correcta sin
  él se acepta. `success: false` es un fallo.
- El orden cambiado aparece como `editada`.

## Imágenes

El navegador reduce la imagen antes de subirla (por ejemplo con `canvas`, que además quita los datos
de la cámara) y después sube su miniatura.

| Método y ruta                              | Permiso       | Entrada                             |
| ------------------------------------------ | ------------- | ----------------------------------- |
| `GET /api/admin/imagenes`                  | `ver`         |                                     |
| `GET /api/admin/imagenes/archivo?ruta=`    | `ver`         | `&miniatura=1` opcional             |
| `POST /api/admin/imagenes?nombre=&alt=`    | `editar`      | El archivo como cuerpo, con su tipo |
| `POST /api/admin/imagenes/miniatura?ruta=` | `editar`      | El archivo como cuerpo, con su tipo |
| `PATCH /api/admin/imagenes`                | `editar`      | `{ ruta, alt }`                     |
| `POST /api/admin/imagenes/papelera`        | `editar`      | `{ ruta }`                          |
| `POST /api/admin/imagenes/restaurar`       | `editar`      | `{ ruta }`                          |
| `DELETE /api/admin/imagenes`               | `administrar` | `{ ruta }`, solo desde la papelera  |

- Tipos `image/jpeg`, `image/png`, `image/webp`, `image/avif`. SVG no.
- Original hasta 400 KB y 2400 píxeles por lado. Miniatura hasta 100 KB y 480 píxeles, más angosta
  que el original y una sola por imagen.
- Subir responde 201 con `imagen: { ruta, ancho, alto, bytes }`. La lista trae además `alt`,
  `miniatura`, `papelera` y `usos`.
- Una imagen no se modifica. No se aparta ni se borra si la usa una entrada, también en la papelera,
  en el sitio publicado o en la versión aprobada que aún no llega: 409 con dónde.
- Borrar para siempre exige que antes esté en la papelera y no se puede deshacer.
- Apartada no se puede elegir en una entrada ni publicar: 422. Subirla de nuevo o restaurarla desde
  un respaldo la saca de la papelera.
- `archivo` se puede usar directo como `src` de una etiqueta `img`.

## Usuarios y actividad

| Método y ruta                | Permiso       | Entrada                              |
| ---------------------------- | ------------- | ------------------------------------ |
| `GET /api/admin/usuarios`    | `administrar` |                                      |
| `POST /api/admin/usuarios`   | `administrar` | `{ correo, rol, nombre? }`           |
| `PATCH /api/admin/usuarios`  | `administrar` | `{ correo, rol?, nombre?, estado? }` |
| `DELETE /api/admin/usuarios` | `administrar` | `{ correo }`                         |
| `GET /api/admin/actividad`   | `administrar` | `?antes=id`                          |

- `correo` debe ser una dirección válida: si no, 422.
- `rol`: `administrador`, `editor`, `lector`. `estado` que se puede pedir: `activo`, `suspendido`.
- Alta, cambio de estado y baja responden `acceso: { sincronizado, mensaje }`. Si no se sincronizó,
  mostrar `mensaje`. El alta queda `pendiente` y se activa sola en el primer ingreso con un token
  válido de Access. Un usuario `suspendido` no se activa nunca solo.
- Quitar, suspender o degradar a la última persona administradora activa responde 409.
- `actividad`: `{ id, correo, accion, objeto, fecha }`, 50 por página, se guarda 12 meses. El
  ingreso se anota una vez por persona y día de Chile.

## Resumen y reportes

`GET /api/admin/resumen` (`ver`): `{ contenido: { publicado, borrador, oculto, papelera },
porSeccion: [{ coleccion, publicado, borrador, oculto }], cambios, hoy: { visitas, consultas },
semana: { visitas, visitantes, consultas, whatsapp }, medicionDesde }`. Quien administra recibe
además `actividad`, las 8 últimas.

`GET /api/admin/reportes?dias=7|30|90` (`ver`): `{ desde, hasta, medicionDesde, actual, anterior,
porDia, paginas, articulos, procedencia, dispositivos, materias, publicaciones }`.

- `actual` y `anterior`: `{ visitas, visitantes, consultas, whatsapp }`. `porDia` agrega `dia` y
  trae todos los días del período. La semana son los últimos 7 días, con hoy.
- Las listas son `[{ clave, cantidad }]`, las 20 primeras. La clave de una página o artículo es su
  dirección, por ejemplo `/articulos/nota`. Dispositivos: `movil`, `tableta`, `escritorio`.
- `publicaciones`: `{ publicadas, porSeccion: [{ clave, cantidad }] }`, las entradas publicadas que
  se crearon o cambiaron en el período.
- Quien administra recibe además `ingresos: [{ correo, nombre, dias }]`.
- `medicionDesde` nulo significa que todavía no hay mediciones: se dice, no se muestran ceros.
- Otro valor de `dias` responde 422.

`GET /api/admin/reportes/csv?dias=` (`ver`): descarga con los días y las listas. Las celdas que una
planilla leería como fórmula van con una comilla delante.

## Respaldo

Todo exige `administrar` y va por partes. El navegador arma y lee un solo archivo.

| Método y ruta                                      | Entrada o respuesta                                 |
| -------------------------------------------------- | --------------------------------------------------- |
| `GET /api/admin/respaldo`                          | `{ formato: 1, fecha, entradas, imagenes }`         |
| `GET /api/admin/respaldo/entrada/:coleccion/:slug` | `{ coleccion, slug, estado, orden, datos, cuerpo }` |
| `GET /api/admin/respaldo/imagen?ruta=`             | `{ ruta, alt, archivos: [{ ancho, alto, datos }] }` |
| `POST /api/admin/respaldo/restaurar/imagen`        | Lo mismo que entrega la descarga, una por solicitud |
| `POST /api/admin/respaldo/restaurar/entrada`       | Lo mismo que entrega la descarga, una por solicitud |

- Restaurar primero las imágenes y después las entradas.
- Responde `resultado`: `creada`, `reemplazada` o, en entradas sin cambios, `igual`.
- Valen las reglas de guardar. La entrada reemplazada deja su versión en el historial. Una imagen
  reemplazada no tiene historial.
- El máximo de 400 KB vale también al restaurar y en los datos iniciales. Los lados de las subidas
  por el panel siguen en 2400 píxeles.
- No toca usuarios ni métricas y no publica. Queda anotado en la actividad quién restauró qué.

## Visitas

`POST /api/visita` es público y no usa identidad. El sitio lo llama solo con permiso de análisis,
con `{ tipo: 'visita' | 'whatsapp', ruta, nuevo?, procedencia?, ancho? }`. Responde siempre 204.
La respuesta de `/admin` y de la sesión deja la cookie `sin_medir` para no contar al equipo.

## Probar sin cuenta

`npm run panel` compila, levanta sitio y panel en `http://127.0.0.1:8788/entrar` y deja elegir rol.
La base queda en `.panel-local/`. Con `-- --sin-compilar` usa la compilación existente. El ingreso es
simulado y la pantalla lo dice. Imita a Access en dos cosas: `/cdn-cgi/access/logout` borra la cookie
de rol y vuelve solo a una dirección del mismo origen, y un pedido de la pantalla sin cookie recibe 401.
