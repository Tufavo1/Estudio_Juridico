# Experiencia adaptativa del sitio y el panel

Registro local del 27 de diciembre de 2026, en dos etapas del mismo día. La segunda corrigió
regresiones de la primera y completó la portada móvil, los anchos, el editor y la pantalla
horizontal. Las cifras vigentes están en el [cierre](#cierre). Complementa la [matriz de UX](../ux-ui.md) y la [auditoría del panel](../auditoria-ux-panel.md).

## Integración y línea base

La rama local `main` y la referencia local `origin/main` apuntaban a `389352b`. Los registros de
los ciclos 10, 11 y 12 corresponden a `2037fed`, `8733e25` y `edf6eec`. El cambio de Turnstile
`cc7017d` ya estaba integrado por `5609b6d` desde `panel/15-turnstile`. Se evitó aplicar de nuevo
el parche. No se consultó GitHub.

Antes de editar había dos entradas sin seguimiento. Se dejó intacta y fuera del respaldo
`Documentacion/`. Se conservó la imagen del artículo de ejemplo 1. La copia local verificada
`reports/ux/original.tar` contiene los 762 archivos de HEAD y esa imagen. SHA-256
`e84c5c116afe37deb7f968113ace15cd738b559c899bd351f69df9c0f30a00b7`.
El archivo temporal inicial `base.tar` estaba truncado. Se eliminó y se contrastó la copia sustitutiva archivo por archivo con los objetos de Git y la imagen local.

Se usaron Node 22.23.4, Astro 7.5.3, TypeScript 6.0.3, Tailwind 4.3.5, Vitest 5.1.2,
Selenium 4.55.0 y axe-core 4.14.1. La línea base local de `npm test` pasó 1322 pruebas en
65 archivos. El sitio usa `npm run dev` y el panel `npm run panel`. Las pruebas de interfaz
levantan vistas previas propias y el panel usa una base temporal con datos ficticios.

## Decisiones y archivos

- **Formulario.** En `src/components/FormularioContacto.astro` se mantuvo una sola pantalla.
  El selector nativo admite las áreas publicadas, la selección previa y «Otra consulta o no estoy
  seguro». Evita alargar la página al publicar nuevas áreas. El nombre sigue al área. El medio
  elegido determina el único campo de respuesta activo. Los avisos de confidencialidad y de
  maqueta preceden al mensaje. Se conservan los valores al alternar sin persistir la consulta.
  `src/lib/contacto/telefono.ts` comparte la normalización del celular chileno con `src/lib/whatsapp.ts`.
  Se mantuvo el requisito existente porque el servidor solo admite ese formato. Cambiar el alcance
  de los números admitidos requiere una decisión aparte.
- **Consentimiento y navegación.** En `src/components/AvisoCookies.astro` aceptar y rechazar
  tienen la misma presentación y comparten fila cuando caben. Se conserva la elección de análisis,
  la política y la reapertura desde el pie. El aviso inicial pasa al flujo de Contacto en móvil.
  `WhatsappFlotante.astro` evita duplicar el acceso en Contacto. `BloqueWhatsapp.astro` conserva
  el enlace directo y muestra el QR y las instrucciones de escaneo cuando hay espacio.
- **Diseño adaptable.** En `src/styles/global.css` se retiraron las reglas de la antigua pareja
  de campos que apilaban los radios. Área y nombre comparten fila en escritorio. En contenedores
  inferiores a 18 rem el encabezado se desplaza con el contenido. En la primera etapa el límite institucional de 150 rem
  se aplica en `src/pages/index.astro` a la composición de portada y a las áreas. En `Encabezado.astro` y `Pie.astro` se usa también en la portada para alinear la marca y el pie. En Firefox a 1920 px el margen pasó de 340 a 48 px y a 2560 de 660 a 128 px. Las páginas interiores conservan el ancho convencional. Los fondos siguen
  ocupando el ancho completo. Se mantienen los límites de 80 rem para contenido convencional,
  40 rem para lectura y 31 rem para el texto principal. La foto crece entre 38 y 56 rem en
  escritorio. En móvil se mantienen los enlaces a los detalles de áreas y artículos y se evitan
  los listados de ejemplos y resúmenes secundarios repetidos.
- **Panel.** En `src/panel/pantallas/imagenes.ts` biblioteca y papelera filtran por archivo o
  descripción. El filtro no distingue mayúsculas ni tildes. Se muestran cuatro fichas en móvil y
  doce en escritorio. Al paginar se anuncia el resultado y se conserva la descripción sin guardar
  en memoria mientras se permanece en la vista. La API aún entrega todos los metadatos. El menor
  número de fichas visibles no implica paginación en D1.
- **Editor.** La revisión de `src/panel/pantallas/editor.ts` confirmó que al alternar se conserva
  el formulario y se genera la vista previa desde el borrador, con foco en la vista previa.
  Se mantiene bajo 100 rem. Desde ese ancho la segunda etapa agregó la vista al lado.
- **Documentación.** Se registraron criterios en `docs/tecnico/ux-ui.md` y el recorrido en
  [la secuencia editable](../diagramas/a2-secuencia-formulario.drawio) y
  [su representación](../diagramas/a2-secuencia-formulario.svg).

## Comparación y pruebas

Las medidas de portada de esta tabla corresponden al ensayo específico de Firefox antes del
último ajuste de espaciado del formulario. Los anchos son útiles de contenido, en píxeles CSS.
Las aprobaciones de esta tabla se limitan al comportamiento que se midió.

| Hallazgo                   | Estado inicial        | Estado posterior      | Inicial                     | Posterior | Prueba             | Evidencia                 | Aprobación |
| -------------------------- | --------------------- | --------------------- | --------------------------- | --------- | ------------------ | ------------------------- | ---------- |
| Portada a 320              | Listas extensas       | Resúmenes enlazados   | 8745 px                     | 8125 px   | ancho-portada      | Alto del documento        | Parcial    |
| Portada a 390              | Listas extensas       | Resúmenes enlazados   | 7630 px                     | 7145 px   | ancho-portada      | Alto del documento        | Parcial    |
| Áreas a 1920               | Ancho convencional    | Ancho institucional   | 1240 px                     | 1824 px   | ancho-portada      | Ancho de la rejilla       | Sí         |
| Áreas a 2560               | Ancho convencional    | Ancho institucional   | 1240 px                     | 2304 px   | ancho-portada      | Ancho de la rejilla       | Sí         |
| Foto a 2560                | Recorte vertical      | Más altura disponible | 608 px                      | 896 px    | ancho-portada      | Alto de la portada        | Parcial    |
| Respuesta                  | Ambos campos visibles | Solo el medio elegido | 2                           | 1         | formulario         | Controles activos         | Parcial    |
| Radios a 390               | Apilados              | Una fila              | 44 px de desnivel en Chrome | 0 px      | contacto-adaptable | Posición de los controles | Sí         |
| Biblioteca ficticia a 390  | Todas las fichas      | Primera página        | 27                          | 4         | biblioteca         | Fichas visibles           | Sí         |
| Biblioteca ficticia a 1920 | Todas las fichas      | Primera página        | 27                          | 12        | biblioteca         | Fichas visibles           | Sí         |

Las pruebas citadas se encuentran en `tests/e2e/` con extensión `.test.mjs`. Se actualizaron
también `consentimiento` y `recorridos` para contrastar preferencias, foco y orden de lectura.
La primera prueba de portada encontró 144 px de ejemplos en Chrome y 146 en Firefox a 320 px.
Después pasó en ambos navegadores. La biblioteca mostró primero 27 fichas en vez de 12 y después
12 en vez de 4 en móvil. Axe detectó que el nombre accesible de la acción de papelera interrumpía
el texto visible. Se corrigió el nombre. El ensayo de biblioteca con axe pasó en ambos navegadores.
Las suites de imágenes y diseño del panel pasaron 36 pruebas en la revisión intermedia.

En la primera ejecución de `npm run verificar`, RNF-10 rechazó estilos locales del encabezado y
del aviso. Se centralizaron las reglas en la hoja de estilos sin cambiar la prueba.
Los registros locales de las ejecuciones están en `reports/ux/verificar*.log`.

## Evidencias y alcance

En `reports/ux/`, los archivos `antes.jsonl` y `final.jsonl` registran página, ancho solicitado,
desbordamiento, alto del documento, alto y ancho del formulario, ancho del contenedor de cabecera,
número de H1 y título. Son siete rutas en Chrome a 320, 360, 375, 390, 414, 430, 530, 768, 820,
1024, 1280, 1440, 1920, 2560 y 3440 px con 844 px de alto. Las capturas completas a 390 y 1920
usan el patrón `{antes,final}-{página}-{ancho}.jpg` y `panel-{antes,final}-{ancho}.png`.
Las capturas generales parten con cookies rechazadas. La primera visita exige una prueba separada.
Los informes JSON de Lighthouse para inicio, contacto y familia se generan sobre archivos estáticos
locales. No miden el tiempo del Worker ni el INP de visitantes.

### Mediciones complementarias

Con barras de desplazamiento ocultas, 390 × 844 píxeles CSS y fuentes cargadas, las capturas de
Chrome reproducen los 1061 px de formulario de la auditoría. Se distinguen de las siete rutas
anteriores, donde la barra de desplazamiento reduce el ancho útil. Se revisaron las composiciones
completas y el encuadre de la foto principal. La evidencia local está en `reports/ux/`.

| Hallazgo                     |  Inicial |   Final | Prueba                                   | Evidencia                        | Aprobación |
| ---------------------------- | -------: | ------: | ---------------------------------------- | -------------------------------- | ---------- |
| Formulario en Contacto a 390 |  1061 px |  956 px | Campo de respuesta único y aviso previo  | `{base,actual}-contacto-390.jpg` | Sí         |
| Contacto completo a 390      |  3328 px | 3069 px | Enlace directo en vez del QR móvil       | `comparacion.jsonl`              | Sí         |
| Portada a 390                |  7632 px | 7075 px | Altura con el formulario integrado       | `{base,actual}-index-390.jpg`    | Parcial    |
| Aviso a 390 × 800            |   293 px |  233 px | Desplazamiento sin cubrir los campos     | `cookies-flujo-390.png`          | Sí         |
| Biblioteca a 390             | 14170 px | 3139 px | 27 imágenes de prueba y controles al pie | `panel-{antes,final}-390.png`    | Sí         |
| Biblioteca a 1920            |  2935 px | 1908 px | Misma colección ficticia                 | `panel-{antes,final}-1920.png`   | Sí         |

Los 72 registros de `comparacion.jsonl` corresponden a 18 rutas estáticas antes y después, a 390 y
1920 px. Cada ruta tiene un título propio, un H1 y `noindex`. No aparecieron imágenes sin cargar
ni desbordamientos. La primera visita a Contacto muestra las cookies antes de la cabecera en móvil.
El primer campo queda más abajo hasta que se elige una opción. Al volver a abrir desde el pie,
el aviso permanece fijo. No se ha comprobado cada posición posible de los flotantes en otras rutas.

En `reflujo.jsonl` se midieron 36 combinaciones de Chrome y Firefox en Inicio, Contacto y Familia.
Se usaron anchos de 1280, 640 y 320 con alturas proporcionales para aproximar el reflujo a 100,
200 y 400 %, texto al doble en 390, orientación horizontal y reducción de altura a 380 px.
El centro del mensaje con foco se pudo alcanzar en todas y el botón midió al menos 44 px.
No se accionó el zoom nativo ni el teclado de un teléfono.

La prueba de teléfono vacío reprodujo el foco retenido en Enviar. La selección del primer error
excluye ahora los controles deshabilitados. En la copia recompilada pasaron 53 pruebas de
formulario, 2 de adaptación y 27 de consentimiento. El panel de esa copia no pudo iniciarse
porque el auxiliar para el sitio omite las migraciones. Se comprobó por separado con el panel local.

### Seguimiento de publicación

El hallazgo DT-21 del informe del 26 de diciembre se reprodujo en ambos navegadores. Si fallaba
la primera consulta de la barra después de la solicitud, el panel todavía no sabía que debía
vigilar la publicación. En `src/panel/app.ts` la barra anuncia el fallo y vuelve a leer el estado
con la pestaña visible. Tras tres reintentos fallidos se indica que se recargue la página.
Un 401 o 403 detiene los intentos. En `pantalla-publicacion.test.mjs` se simuló un corte y se
comprobó que el estado se recupera con una sola solicitud de publicación y una llamada al
servicio ficticio. La prueba pasó en Chrome y Firefox. No se llamó a un servicio real.

DT-03 sigue abierto. Al restaurar D1 puede coincidir el número de una edición nueva con el de
otra versión publicada. Comparar números no demuestra identidad de contenido. Se dejó intacto
el contrato de `version.json` mientras se decide si añadir un identificador por aprobación y
su migración local.

## Segunda etapa

La verificación completa sobre el trabajo de la primera etapa encontró una regresión. A 768 y 800 px
el margen ampliado partía la barra del encabezado en dos filas de 96 px. Además la portada
combinaba dos márgenes izquierdos a 1920 px y en el teléfono solo había bajado un 7 %.

- **Anchos.** `.institucional` conserva el margen común hasta 80 rem y crece desde ahí hasta 3 rem.
  Lo usan la cabecera, el pie, la portada y los listados. Las páginas de lectura y trámite siguen a
  80 rem. Los párrafos no pasan de 40 rem ni el formulario de 48. En pantallas anchas cada sección
  reparte sus piezas en columnas.
- **Portada en el teléfono.** La consulta queda en dos enlaces porque Contacto tiene el formulario.
  Se omiten los datos que repite el pie, los pasos que repite Quiénes somos, la reseña del equipo y
  el resumen de los artículos secundarios. Todo sigue a un enlace de distancia.
- **Tableta.** Entre 44 y 64 rem las áreas, Quiénes somos y los artículos usan dos columnas.
- **Pantalla horizontal.** Con 30 rem de alto o menos el encabezado se desplaza con la página. La
  foto va al lado del texto, y se omite cuando no cabe sin cortar la cara.
- **Editor.** Desde 100 rem la vista previa acompaña al formulario y sigue lo que se escribe sin
  mover el foco. Bajo ese ancho se mantiene el botón. Se amplió de 68 a 94 rem el tope que exigía
  `pantalla-layout.test.mjs`, solo para el editor y desde 1600 px, porque ese ancho es el diseño
  nuevo. Los campos siguen limitados a 44 rem.
- **Hoja de estilos.** Se quitó un interlineado de título definido dos veces y una proporción de
  foto que otra regla anulaba.

### Rechazado en la auditoría y corregido

| Defecto                                                | Cómo se encontró      | Corrección                             |
| ------------------------------------------------------ | --------------------- | -------------------------------------- |
| El contador del mensaje quedaba 41 px a la izquierda   | Captura a 768 y 1920  | El límite de línea excluye formularios |
| La tableta casi no había bajado de alto                | Medida a 768          | Dos columnas                           |
| La foto cortaba la cara a 844 × 390                    | Captura               | Foto al lado del texto                 |
| Testimonio y Preguntas desalineados 24 px              | Captura a 1920        | Misma rejilla                          |
| La página variaba 1 px al cargar en Firefox            | Verificación completa | Los botones no animan su interlineado  |
| El aviso de cookies empujaba Contacto, con CLS de 0,23 | Lighthouse            | Se muestra antes del primer pintado    |

## Cierre

Medidas en Chrome sin barra de desplazamiento, con 844 px de alto y contenido de ejemplo. El estado
inicial es la compilación anterior a este trabajo. Son emulaciones locales, no dispositivos reales.

| Hallazgo                           | Prioridad | Inicial          | Final               | Prueba           | Aprobación |
| ---------------------------------- | --------- | ---------------- | ------------------- | ---------------- | ---------- |
| Alto de la portada a 320           | Alta      | 8746 px          | 5832 px (−33 %)     | `ancho-portada`  | Sí         |
| Alto de la portada a 390           | Alta      | 7632 px          | 5024 px (−34 %)     | `ancho-portada`  | Sí         |
| Alto de la portada a 768           | Media     | 8223 px          | 6880 px (−16 %)     | `ancho-portada`  | Sí         |
| Alto del formulario a 390          | Alta      | 1061 px          | 956 px (−10 %)      | `formulario`     | Parcial    |
| Primer campo de Contacto a 390     | Alta      | a 862 px         | a 548 px            | `formulario`     | Sí         |
| Campos de contacto visibles        | Alta      | 2                | 1                   | `formulario`     | Sí         |
| Aviso de cookies a 390             | Alta      | 293 px           | 233 px (−20 %)      | `consentimiento` | Parcial    |
| Botón de WhatsApp sobre Contacto   | Media     | Tapaba contenido | No aparece          | `consentimiento` | Sí         |
| Ancho útil de los listados a 1920  | Alta      | 1240 px          | 1824 px             | `ancho-portada`  | Sí         |
| Ancho útil de los listados a 2560  | Alta      | 1240 px          | 2304 px             | `ancho-portada`  | Sí         |
| Foto de portada a 2560             | Media     | 608 px           | 896 px              | `ancho-portada`  | Sí         |
| Encabezado fijo a 844 × 390        | Alta      | 64 px siempre    | Se va con la página | `horizontal`     | Sí         |
| Ancho ocupado por el editor a 1920 | Media     | 44 %             | 94 %                | `editor-amplio`  | Sí         |
| Biblioteca a 390, 27 imágenes      | Media     | 14170 px         | 3139 px             | `biblioteca`     | Sí         |

El formulario queda como parcial porque el aviso de confidencialidad y el de maqueta ocupan parte
del alto y no se pueden quitar. El aviso de cookies queda como parcial porque mantiene tres
decisiones con botones de 44 px. En la primera visita a Contacto desde un teléfono, el aviso va antes
del formulario y lo baja hasta que se elige una opción.

### Rendimiento

Lighthouse móvil sobre archivos locales, mediana de tres mediciones por página. No mide el servidor
real ni el INP de visitantes.

| Página   | Rendimiento | Accesibilidad | LCP inicial | LCP final | CLS | Peso inicial | Peso final |
| -------- | ----------- | ------------- | ----------- | --------- | --- | ------------ | ---------- |
| Inicio   | 100         | 100           | 1351 ms     | 1427 ms   | 0   | 167 KB       | 170 KB     |
| Contacto | 100         | 100           | 901 ms      | 1501 ms   | 0   | 82 KB        | 84 KB      |
| Familia  | 100         | 100           | 1350 ms     | 1351 ms   | 0   | 115 KB       | 108 KB     |

Entre corridas el LCP de Contacto alternó entre 901 y 1502 ms, también en el estado inicial. Hay una
solicitud más por página, la del archivo que muestra el aviso de cookies. La hoja de estilos pasó de 10,2 a 11,3 KB comprimida.

### Verificación

La verificación completa pasó sobre el estado final: 1324 pruebas unitarias en 66 archivos, 862 en
Chrome y Firefox y las del servicio de contacto, en 422 segundos. Se usó una copia del script con
otros puertos, porque los habituales estaban ocupados por servidores de la primera etapa. Las capturas
finales están en `reports/ux/finales/`, sin versionar.

## Publicación

El propietario integró las solicitudes 25 a 29 y publicó `main` en la maqueta el 2026-12-27, después de
otra verificación completa: 1324 pruebas unitarias y 862 en navegador. Configuró Turnstile con el widget
`estudio-maqueta`. Se comprobó sin sesión que Access protege el sitio, el formulario y `/admin`. Falta
confirmar un envío real.

## Seguridad y pendientes

Se conservan el consentimiento, el señuelo, el límite de solicitudes, Turnstile, los permisos de la
API y la protección contra la indexación. La vista previa del editor muestra como texto cualquier
intento de HTML. Durante el ciclo no se publicó nada ni se enviaron correos reales.

- **Requieren personas o equipos reales:** teléfonos, Safari, lector de pantalla, teclado virtual y
  utilidad del editor para quienes lo usarán. Sin eso no se declara conformidad completa.
- **Cuatro o más personas en el equipo:** entre 1280 y 1536 px quedan unos 200 px libres.
- **Biblioteca:** la API aún entrega todos los metadatos. La paginación es solo visual.
- **Teléfonos fijos y extranjeros:** el formulario admite celulares chilenos. Ampliarlo lo decide el
  propietario.
- **DT-03:** sigue abierto. Las pruebas rojas de un primer intento están en
  `reports/ux/dt03-pruebas-rojas.patch`, sin versionar. Requiere una migración y es del ciclo 14.
