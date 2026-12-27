# Ciclo 11. Panel de administración propio

> Actualización 2026-12-25 (ciclo 12). Este registro es histórico. El [ciclo 12](ciclo-12.md)
> cambió la aprobación al publicar, agregó la papelera de imágenes, cerró SEC-001 en el código y
> retiró Newman. Las notas de abajo lo señalan donde corresponde.

## Inicio

Etapa 1: punto de control de CPU, base D1, datos iniciales, compilación desde D1 y entrada propia
del Worker. Etapa 2A: servidor completo del panel. El punto de control descartó generar páginas en el Worker. El líder técnico eligió el
2026-12-25 compilar al publicar.

## Punto de control de CPU

### Método

Prototipo desechable con la compilación real para servidor (Astro 7.5.3, adaptador 15) sobre workerd
local mediante Miniflare 5, con D1 local. Equipo de medición: AMD Ryzen 7 5800X.

- Perfil: inspector de workerd, solo el aislado del Worker. Cada muestra activa vale un intervalo
  de muestreo (cerca de 0,11 ms). Una respuesta vacía marca un piso de ruido de hasta 2,6 ms en p95,
  que no se descontó.
- Proceso: nanosegundos de CPU de todos los hilos de workerd antes y después de cada solicitud.
  Incluye D1 y la caché simulados, así que sobrestima. Sirve para contrastar.
- En frío es la primera solicitud de un proceso nuevo, con 200 repeticiones. En caliente son 500
  repeticiones después de 100 de calentamiento.

### Resultados con el método de perfil

Milisegundos de CPU. La meta es un p95 de 4 ms o menos.

| Caso                            | Frío mediana | Frío p95 | Caliente mediana | Caliente p95 |
| ------------------------------- | ------------ | -------- | ---------------- | ------------ |
| Portada generada por Astro      | 33,4         | 39,6     | 2,3 a 2,4        | 4,1 a 4,8    |
| Artículo generado por Astro     | 30,5         | 36,4     | 1,7              | 2,9 a 3,0    |
| Aviso legal generado por Astro  | 25,0         | 30,2     | 1,7              | 2,9          |
| Página guardada, con caché      | 1,4          | 2,0      | 1,4 a 1,8        | 3,4 a 3,7    |
| Página guardada, sin caché      | 1,6          | 2,0      | 2,5 a 2,7        | 4,5          |
| Validar JWT y consultar usuario | 1,7          | 2,2      | 1,6              | 3,0          |
| Plantillas de texto, sin Astro  | 2,4          | 3,0      | 2,1 a 3,8        | 3,8 a 6,6    |
| Respuesta vacía                 | 0,6          | 6,8      | 1,3              | 2,6          |

Con el método de proceso, la primera solicitud cuesta 41 ms en la portada, 36 ms en el artículo y
46 ms en el aviso legal, frente a 4 ms de una respuesta vacía. Los dos métodos coinciden.

El costo en frío es la preparación del motor de Astro en cada aislado nuevo. La primera portada
cuesta 29 ms, la segunda 5 ms y las siguientes entre 3 y 4 ms. Una página sin contenido cuesta
casi lo mismo, así que no depende del volumen de datos.

### Conclusión

- Generar en cada visita queda descartado.
- Generar al publicar tampoco cabe, porque la primera página de cada publicación parte en frío.
- Entregar una página guardada y validar el ingreso sí caben.
- La compilación para servidor no importa sharp. Con generación en el Worker las imágenes pasan a
  direcciones `/_image`, así que las de D1 deben tener sus anchos preparados antes.
- El código QR de WhatsApp usa una biblioteca que necesita Node. Debe calcularse al guardar.

## Límites usados

Documentación oficial consultada el 2026-12-25.

- Workers gratuito: 100.000 solicitudes al día, 10 ms de CPU por solicitud y 1 s de arranque.
- D1 gratuito: 500 MB por base, 2 MB por fila, 5 millones de filas leídas y 100.000 escritas al día.

## Hecho en la etapa 1

- Base: `migrations/0001_contenido.sql` y `0002_panel.sql`. La versión del contenido sube sola al
  cambiar algo publicado, y `cambio` marca cada entrada para saber qué falta publicar.
- Datos iniciales: `scripts/sembrar.mjs`. No pisa lo editado, no revive lo borrado y no carga
  imágenes sin uso.
- Compilación desde D1: `ORIGEN_CONTENIDO`, `src/lib/d1` y `src/integrations/contenido.mjs`, con
  `/version.json`.
- Texto enriquecido con lista cerrada.
- Entrada del Worker: `/api/contacto` sin Astro, y `/admin` y `/api/admin` cerrados.

## CPU de la entrada del Worker

Método de perfil, 200 en frío y 500 en caliente. Milisegundos.

| Ruta                         | Frío mediana | Frío p95 | Caliente mediana | Caliente p95 |
| ---------------------------- | ------------ | -------- | ---------------- | ------------ |
| Contacto antes, con Astro    | 13,3         | 14,4     | 2,4              | 4,4          |
| Contacto ahora, envío válido | 4,8          | 5,2      | 3,0              | 5,8          |
| Contacto ahora, con errores  | 4,9          | 5,4      | 2,7              | 5,6          |
| `/admin`                     | 1,0          | 1,1      | 0,0              | 3,2          |
| `/api/admin`                 | 1,0          | 1,1      | 0,0              | 2,8          |

El contacto queda bajo el tope de 10 ms y sobre la meta de 4. La respuesta es la misma que antes en
16 casos comparados, con estado, cabeceras y cuerpo. El envío real por Resend no se midió.

## Diferencias con el sitio anterior

Comparados los archivos publicados byte a byte:

- Compilado desde los datos iniciales: igual, salvo el archivo nuevo `version.json`.
- Compilado desde D1 local: igual al de los datos iniciales, salvo el número de `version.json`.

## Pruebas vistas fallar antes

| Prueba                           | Motivo del fallo                                  |
| -------------------------------- | ------------------------------------------------- |
| `origen`, `d1-*`, `texto-seguro` | No existían los módulos                           |
| `e2e/origen-d1`                  | Se ignoraba el origen y no existía `version.json` |
| `worker`                         | No existía la entrada                             |
| `sembrar`                        | No existía el comando                             |

No se borró ni debilitó ninguna prueba anterior. Dos expectativas de pruebas nuevas estaban mal y
se corrigieron: el texto entre etiquetas quitadas queda como texto inerte, y el servidor de
archivos distingue mayúsculas.

## Decisiones menores

- El sitio de datos iniciales se sigue leyendo directo de `src`, así el panel actual funciona igual.
- Una publicación exige ajustes, portada y al menos un área publicados.
- Si el contenido cambia mientras se lee, se vuelve a leer hasta tres veces.
- No se agregó la conexión D1 a `cloudflare.config.ts`. La compilación usa la API, y declarar la
  conexión sin identificador haría que `cf deploy` creara una base solo.

## Dependencias

Las cuatro ya estaban instaladas como parte de Astro y del adaptador. Se declaran porque ahora se
importan: `yaml`, `satteri`, `@astrojs/markdown-satteri` y, para desarrollo, `miniflare`.

## Hecho en la etapa 2A

- Servidor del panel en `src/lib/panel`: identidad de Access, tres roles con una sola tabla de
  permisos, contenido con historial y papelera, publicación, imágenes, usuarios y actividad.
  Contrato en [api-panel](../api-panel.md) y amenazas en [seguridad](../seguridad.md).
- `migrations/0003_publicacion.sql`: copias de lo publicable y revisiones aprobadas.
- Pantalla mínima dentro del Worker (`src/panel`). La completa es la etapa 2B.
- `npm run panel` con ingreso simulado y `npm run publicar` como respaldo.
- La conexión D1 se declara en `cloudflare.config.ts` solo si existe `D1_BASE_ID`.
- El sitio público compilado desde los datos iniciales no cambió.

### CPU de las rutas del panel

Worker compilado, método de perfil, D1 local con 57 entradas. En frío 40 procesos nuevos y en
caliente 300 repeticiones. Milisegundos.

| Ruta                            | Frío mediana | Frío p95 | Caliente mediana | Caliente p95 |
| ------------------------------- | ------------ | -------- | ---------------- | ------------ |
| `/admin`                        | 1,8          | 2,1      |                  |              |
| Sesión                          | 1,9          | 2,3      | 3,2              | 4,5          |
| Listar con búsqueda             | 2,1          | 2,4      | 2,6              | 4,4          |
| Leer una entrada                |              |          | 2,7              | 4,6          |
| Guardar publicado               | 5,8          | 6,0      | 3,2              | 4,1          |
| Revisar cinco antes de publicar | 6,1          | 6,6      | 3,4              | 4,5          |
| Pedir la publicación            | 3,1          | 3,5      | 4,3              | 6,8          |
| Subir imagen de 568 KB          | 7,1          | 7,5      | 3,0              | 4,0          |
| Subir miniatura                 | 3,0          | 3,6      | 2,3              | 3,8          |
| Cambios pendientes              |              |          | 3,0              | 5,0          |
| Estado de publicación           | 2,3          | 2,6      | 2,8              | 5,2          |
| Sin token                       | 0,4          | 9,0      | 0,0              | 3,6          |

Todas bajo el tope de 10 ms en p95. La meta de 4 no se cumple en varias: guardar, revisar y subir en
frío, y la publicación en caliente. El ruido del método llega a 9 ms en p95 en una respuesta que casi
no hace nada, con medianas estables. Falta la medición real en Cloudflare.

### Pruebas

| Prueba                                                    | Cómo se vio fallar                                  |
| --------------------------------------------------------- | --------------------------------------------------- |
| `panel-acceso`, `-permisos`, `-usuarios`                  | Con módulos vacíos que siempre cerraban             |
| `panel-contenido`, `-publicacion`, `-imagenes`            | Igual                                               |
| Ingreso simulado fuera de lo publicado                    | Importando a propósito la entrada de desarrollo     |
| `e2e/panel-local`, resto de `panel-compilado`, `publicar` | Se escribieron después del código, sin fallo previo |

Un dato de prueba estaba mal (un icono que no existe) y se corrigió. No se borró ni debilitó ninguna
prueba. Las de la etapa 1 sobre el panel cerrado siguen igual.

### Decisiones menores

- Restaurar desde la papelera deja un borrador, así publicar es siempre una decisión aparte.
- No se borra definitivamente algo que sigue en el sitio publicado.
- El ingreso se anota una vez por persona y día, y la actividad se guarda 180 días.
- En actividad de usuarios queda el correo afectado, necesario para saber qué pasó.
- Sin límite de solicitudes: no está claro que el binding sea gratuito.
- Sin dependencias nuevas. `scripts/panel.mjs` usa `vite` y `miniflare`, ya instalados.

> Actualización 2026-12-25 (ciclo 12): la actividad se guarda 12 meses, como dice la etapa 3.

## Ajustes a la etapa 2A

- Referencias: ocultar el área y los abogados que usan los artículos da el mismo sitio que antes,
  compilado desde D1. Un enlace escrito a una página no publicada sí quedaba roto: ahora publicar y
  compilar lo rechazan e indican la entrada.
- El usuario pendiente se activa en su primer ingreso con token válido. El suspendido nunca.
- Tope del formulario: 20 envíos por hora y 80 por día, sin guardar IP. SEC-001 sigue abierto.

> Actualización 2026-12-25 (ciclo 12): SEC-001 está corregido en el código, pendiente de activar en la cuenta ([12.12](ciclo-12.md)).

## Hecho en la etapa 3, servidor

- Métricas propias en `src/lib/metricas`, con `POST /api/visita` atendido antes de Astro.
- Resumen, reportes, CSV y respaldo con restauración, según el contrato de la etapa.
- Privacidad y aviso al día. La versión del consentimiento pasa a 2.
- Sin dependencias nuevas.

### CPU de lo nuevo

Mismo método, 30 procesos nuevos por caso y 180 días de métricas cargadas. Milisegundos en frío.

| Ruta                            | Mediana | p95 |
| ------------------------------- | ------- | --- |
| Visita                          | 1,7     | 2,2 |
| Contacto válido con tope        | 4,3     | 4,5 |
| Resumen                         | 3,2     | 3,6 |
| Reportes de 90 días             | 5,7     | 6,2 |
| CSV de 90 días                  | 4,4     | 4,7 |
| Índice del respaldo             | 2,5     | 2,7 |
| Copiar una entrada              | 2,5     | 3,0 |
| Copiar imagen de 568 KB         | 4,8     | 5,7 |
| Restaurar una entrada           | 6,1     | 6,5 |
| Restaurar imagen de 568 KB      | 9,2     | 9,7 |
| Restaurar una imagen de muestra | 6,7     | 7,1 |

Restaurar la imagen más grande queda casi en el tope de 10 ms, con un máximo observado de 11,4. En
caliente baja a 3,3 de mediana y 4,4 de p95. Por eso las imágenes de los datos iniciales se limitan
a un máximo, hoy de 400 KB. Falta medirlo en Cloudflare.

### Pruebas

| Prueba                                              | Cómo se vio fallar                    |
| --------------------------------------------------- | ------------------------------------- |
| Referencias en `panel-publicacion`                  | Publicaba con el enlace roto          |
| `referencias-d1` y enlace roto en `d1-leer`         | Se escribieron sin fallo previo       |
| Usuario pendiente                                   | Respondía 403                         |
| `contacto-cupo`, cliente y formulario               | No existía el tope                    |
| `metricas`, `metricas-cliente`, `panel-reportes`    | Con módulos vacíos o sin la ruta      |
| `panel-respaldo` y rutas nuevas en `panel-permisos` | Sin las rutas                         |
| Imagen inicial demasiado pesada                     | Fallaba al leerla, sin un aviso claro |
| `e2e/medicion`, `e2e/respaldo-d1`, caso de visita   | Se escribieron después del código     |

| Prueba anterior que cambió              | Reemplazo                         |
| --------------------------------------- | --------------------------------- |
| `panel-permisos` rechazaba al pendiente | El pendiente entra y queda activo |
| Consentimiento y ayudante con versión 1 | Los mismos casos con versión 2    |

### Decisiones menores

- Publicaciones de un período: entradas publicadas cuya última modificación cae dentro. Los datos
  iniciales cuentan como del día en que se cargaron.
- Las listas de los reportes muestran las 20 primeras.
- Restaurar anota quién lo hizo en la actividad.
- Las consultas se cuentan aunque no haya permiso, porque solo suman la materia.
- El ingreso se anota una vez por persona y día de Chile, y la actividad se guarda 12 meses.

## Retiro de Keystatic y paridad

Aprobado por el líder técnico. Se quitan `keystatic.config.ts`, la integración, React y sus tipos.

| Medida                          | Antes | Después |
| ------------------------------- | ----- | ------- |
| Paquetes instalados             | 926   | 765     |
| Paquetes de producción          | 570   | 397     |
| Avisos de `npm audit`           | 6     | 6       |
| Avisos en producción            | 0     | 0       |
| Worker compilado, KB            | 728   | 729     |
| Worker compilado comprimido, KB | 179   | 179     |

El Worker no cambia porque Keystatic nunca se compilaba. Los 6 avisos son de Newman.

### Casos de las pruebas que se reemplazaron

| Caso anterior                                       | Regla que protegía                  | Servidor                                                   | Pantalla                                                                                                                            |
| --------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/panel`: el inicio se entiende                  | Panel claro, en español y ordenado  | Nada: es de pantalla                                       | `e2e/pantalla-diseno`, nombre del estudio, secciones agrupadas y sin términos internos                                              |
| `e2e/panel`: la lista del equipo muestra nombres    | Las entradas se reconocen           | `panel-contenido`, la lista trae `titulo`                  | `e2e/pantalla-diseno`, la lista del equipo muestra nombres                                                                          |
| `e2e/panel`: crear un artículo completo             | Todos los campos llegan al sitio    | `e2e/panel-a-sitio`, primer caso                           | `e2e/pantalla-diseno`, crea un artículo completo                                                                                    |
| `e2e/panel`: editar el artículo                     | El cambio llega al sitio            | `e2e/panel-a-sitio`, segundo caso                          | `e2e/pantalla-editor`, guarda, conflicto entre dos sesiones e historial                                                             |
| `e2e/panel`: borrar con su imagen                   | Lo borrado no queda publicado       | `e2e/panel-a-sitio`, tercer caso, y `panel-imagenes`       | `e2e/pantalla-listas`, papelera con confirmación escrita, y `e2e/pantalla-diseno`, ofrece borrar la imagen sin uso                  |
| `e2e/panel`: guardar portada y ajustes              | Los textos únicos se publican       | `e2e/panel-a-sitio`, cuarto caso                           | `e2e/pantalla-editor`, la portada agrega, ordena y quita preguntas, y `e2e/pantalla-diseno`, las redes se agregan, ordenan y quitan |
| PU-24 mismos campos                                 | No sobra ni falta un campo          | `contenido-panel`, el servidor admite solo los del esquema | `unit/pantalla-formularios`, un control por cada campo del esquema                                                                  |
| PU-24 ambos aceptan la base y los casos límite      | Lo que se guarda compila            | `contenido-panel`, mismos casos contra el servidor         | `e2e/pantalla-editor`, muestra cada error junto a su campo                                                                          |
| PU-24 orden ausente, negativo o con decimales       | El orden es un entero válido        | El servidor lo asigna; `panel-respaldo` y los esquemas     | `e2e/pantalla-listas`, ordena con botones y arrastrando                                                                             |
| PU-24 estado desconocido                            | Solo estados válidos                | `panel-contenido`, rechaza un estado que no vale           | No aplica: la pantalla solo ofrece estados válidos                                                                                  |
| `contenido-demo`, con el lector de Keystatic        | El contenido de ejemplo es ficticio | La misma prueba, con el lector de los datos iniciales      | No aplica                                                                                                                           |
| `configuracion`: el panel solo existe en desarrollo | Nada sin identidad en lo publicado  | La muestra sola en desarrollo, y `panel-acceso`            | No aplica                                                                                                                           |
| Textos de ayuda bajo cada campo (sin prueba)        | Saber dónde se ve cada dato         | Nada                                                       | `unit/pantalla-formularios`, cada campo tiene una ayuda breve                                                                       |
| Reducir fotos (lo hacía la compilación)             | Aceptar fotos grandes               | El servidor rechaza sobre 400 KB                           | `e2e/pantalla-imagenes`, reduce antes de subir hasta caber en 400 KB, y `unit/pantalla-imagen`                                      |

La dirección de cada página ya no se escribe a mano, como permitía Keystatic: la elige el servidor
desde el título y no cambia, para no romper enlaces.

`e2e/seguridad-sitio`, `salida`, `robots` y Postman siguen igual: comprueban que las rutas antiguas
no responden.

La fecha imposible, que el panel anterior aceptaba, ahora se rechaza y tiene su caso.

### Imágenes

El máximo es 400 KB al subir, al restaurar y en los datos iniciales. Ninguna imagen de los datos
iniciales lo pasa: la mayor pesa 326 KB.

| Caso, con la imagen del tamaño indicado | Frío mediana | Frío p95 | Caliente p95 |
| --------------------------------------- | ------------ | -------- | ------------ |
| Subir 363 KB                            | 6,2          | 7,3      | 2,8          |
| Restaurar 363 KB                        | 7,1          | 8,3      | 3,2          |

Se midió también restaurar 610 000 bytes: 11,7 ms de p95 en frío, sobre el tope. Por eso el límite es
uno solo.

## Etapa 2B, pantalla

Pantalla completa en `src/panel`, en TypeScript sin framework, unida al servidor. Reemplaza la
mínima de la etapa 2A. Pesa 23 KB de JavaScript y 3,7 KB de estilos comprimidos, sin contar las
letras. El Worker compilado pesa 867 KB sin comprimir. El límite gratuito es de 64 MiB.

### Cierre de la auditoría

| Corrección                                      | Causa                                                                 | Prueba, vista fallar antes           |
| ----------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------ |
| Menú móvil se cerraba entre 768 y 782 px        | Al quitar la barra de desplazamiento cambiaba el diseño y se ocultaba | `e2e/ingresar`, anchos 768 y 775     |
| Artículos en la lista, del más nuevo al antiguo | El servidor ordenaba por un número y no por la fecha                  | `panel-contenido`, entre dos páginas |
| Títulos en imágenes, actividad y resumen        | Se mostraba la dirección interna                                      | `e2e/pantalla-diseno`                |
| Cursiva y cita en el editor                     | Faltaban en la barra                                                  | `pantalla-markdown` y editor         |
| `npm run panel` respondía 500 al arrancar       | Atendía antes de cargar la base. Ahora responde 503 y pide esperar    | `e2e/panel-espera`                   |
| Suspender se partía en Usuarios                 | Los botones heredaban el corte de palabras                            | `e2e/pantalla-accesibilidad`         |
| `.panel-local` rompía `lint` tras usar el panel | No estaba excluida                                                    | `configuracion`                      |

La actividad sigue guardando solo direcciones. La pantalla les pone el título al mostrarlas y deja la
dirección si la entrada ya no existe.

### HTML y enlaces peligrosos

El panel permite guardar texto con HTML o enlaces como `javascript:`. Se guarda tal cual, pero el
sitio los elimina al compilar. Lo prueban `tests/unit/texto-seguro.test.ts`, caso por caso, y
`tests/e2e/origen-d1.test.mjs`, que carga ese texto en D1, compila y revisa la página publicada. La
vista previa del panel tampoco los ejecuta.

### Verificación final

`npm run verificar` terminó con salida 0 el 2026-12-25: 1192 pruebas unitarias, 664 en navegador y
las del servicio.

`npm run test:visual` marcó las cuatro vistas de 1440 px (portada, contacto, área y accesibilidad),
con cerca de 1 % de puntos distintos. La causa visible es el enlace **Ingresar** nuevo en el
encabezado, que corre el menú a la izquierda. Las de 375 px son iguales. Se actualizaron esas cuatro: las aprobó el
líder técnico y el propietario las revisa en su solicitud.

## Riesgos abiertos

- SEC-001: sin verificación de personas en el formulario. El tope de envíos lo limita.
- El panel muestra y edita con Access como única puerta. Una política mal puesta deja entrar a quien
  no corresponde, aunque sin usuario en la lista no puede hacer nada.
- Con `ACCESS_API_TOKEN`, el Worker puede cambiar la política de acceso. Ver
  [seguridad](../seguridad.md).
- Varias rutas pasan la meta de 4 ms de CPU en frío y restaurar la imagen más grande queda cerca del
  tope de 10.
- Los 6 avisos de `npm audit` vienen de Newman, que no se publica.
- Sin prueba con personas, lector de pantalla ni teléfono real. El zoom al 200 % se probó como un
  ancho de 640 px.

> Actualización 2026-12-25 (ciclo 12): SEC-001 está corregido en el código y sin activar. Los 6 avisos se cerraron. Los datos del estudio los aprueba quien administra y las imágenes pasan por una papelera (12.4 del [ciclo 12](ciclo-12.md)).

## Solo se comprueba en Cloudflare

- Ingreso con Access, salida por `/cdn-cgi/access/logout` y cuál AUD llega al Worker.
- El alta y baja de correos en la política.
- La publicación de punta a punta: deploy hook, duración de la compilación y regreso del estado.
- CPU real de cada ruta y la regla de límite de la zona.
- El borrado automático de métricas y actividad a los 13 y 12 meses.

El detalle de cada paso está marcado en [publicación](../publicacion.md).
