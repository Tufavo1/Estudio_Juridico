# Sistema de diseño

Todos los valores visuales están en `src/styles/global.css`. Para cambiar la marca se edita la
paleta base (`--paleta-*`); los componentes usan solo nombres por función.

## Dirección

**Una conversación con tu abogado.** Todo parte de la consulta: alguien cuenta su problema, un
profesional escucha, revisa los papeles y explica qué hacer. La fotografía muestra ese momento y el
texto responde lo que se pregunta quien llega.

1. Una sola serie de fotos: consulta real en apariencia, luz cálida, madera y gris oscuro. Sin
   mazos, esposas ni balanzas en primer plano, ni escenas de angustia.
2. La superficie azul marino se apoya sobre la fotografía. Se usa en la portada y en el cierre, no
   en todas las secciones.
3. Títulos con serifa de tamaño moderado y texto en sans clara.
4. El bronce señala una sola cosa: la acción o el estado activo. Nunca adorna.

Se descartaron tres propuestas con letras enormes y figuras: se distinguían por el efecto y no por
los servicios, las personas y el contacto.

## Letra

Source Serif 4 en títulos (peso 600) y Figtree en texto e interfaz, ambas libres y servidas desde el
sitio. Se precargan las dos. El título principal va de 34 a 54 px, el de las páginas interiores
hasta 48 px y el texto de lectura llega a 18 px en columnas de unos 68 caracteres.

## Paleta

| Paleta base                 | Valor                | Uso principal                   |
| --------------------------- | -------------------- | ------------------------------- |
| `marino-900` y `marino-950` | `#14233f`, `#0d182d` | Botón principal, portada y pie  |
| `marfil` y `arena`          | `#f7f4ed`, `#ebe5d9` | Fondos que separan secciones    |
| `blanco` y `tinta`          | `#ffffff`, `#1d2430` | Fondo y texto                   |
| `gris-700`                  | `#565e6b`            | Texto de apoyo                  |
| `bronce-700` y `bronce-300` | `#8a6231`, `#d8b27a` | Acento sobre claro y sobre azul |

Sobre claro, el botón principal es marino. **Sobre azul, el principal es bronce** (`bronce`) y el
secundario va con borde claro (`inversaSecundaria`).

## Color

| Nombre                                                         | Uso                                           |
| -------------------------------------------------------------- | --------------------------------------------- |
| `superficie`, `superficie-suave`, `superficie-inversa`         | Fondos                                        |
| `texto`, `texto-suave`, `texto-inverso`, `texto-inverso-suave` | Textos                                        |
| `borde`                                                        | Filetes decorativos (neutro cálido)           |
| `borde-control`                                                | Borde de campos y botones                     |
| `accion`, `accion-activa`, `accion-texto`                      | Enlaces y botones                             |
| `acento`                                                       | Detalle puntual: filetes, números y etiquetas |
| `acento-inverso`                                               | Lo mismo sobre fondo marino                   |
| `foco`, `foco-inverso`                                         | Contorno de foco                              |
| `error`, `exito` y sus superficies                             | Estados                                       |

`tests/unit/diseno.test.ts` comprueba los contrastes (4,5:1 en texto, 3:1 en controles y foco; 7:1 en texto en el modo de alto contraste) y
que ningún componente escriba colores, medidas sueltas ni estilos en línea. `borde` no se mide
porque es decorativo. Un par nuevo de colores debe agregarse a la prueba.

## Medidas y composición

| Grupo     | Nombres                                                                            |
| --------- | ---------------------------------------------------------------------------------- |
| Texto     | `menor`, `cuerpo`, `bajada`, `lectura`, `titulo-3` a `titulo-1`, `titulo-interior` |
| Espaciado | `margen`, `seccion`, `toque` (44 px), `flotante`                                   |
| Anchos    | `texto`, `titulo`, `portada`, `pagina` (80 rem)                                    |
| Radios    | `control`, `panel`, `redondo`                                                      |
| Sombra    | `flotante`                                                                         |

El diseño responde al ancho del contenedor, así que el texto ampliado reacomoda igual que una
pantalla angosta. Las composiciones dependen de cuántas entradas hay:

- **Equipo** (inicio y área): con una o dos personas, cada una ocupa media grilla o más, con reseña y
  enlace; con tres o más, retratos en fila.
- **Áreas:** bloques que alternan el lado de la foto. Sin foto, texto a un lado y situaciones al
  otro.
- **Páginas interiores:** migas, título, bajada y foto propia si existe.
- **Cierre:** bloque de llamado con «Agenda tu consulta» y WhatsApp, o la consulta completa en
  inicio, área y perfil.

## Encabezado

Fijo (`position: sticky`). Se compacta al desplazarse (`IntersectionObserver`, sin escuchar el
desplazamiento). En computador, **Áreas** es un desplegable que abre con clic o teclado y cierra con
Escape o clic fuera. El botón de accesibilidad vive en la barra. Bajo 48 rem el menú es un panel
lateral con `<dialog>`. Sin JavaScript los enlaces quedan a la vista.

## Accesibilidad

El botón de la barra abre un menú no modal (`popover`) con tres controles: tamaño del texto (100,
125, 150 y 175 %), «Más contraste» y «Lectura fácil». Se guarda en `localStorage` solo cuando la
persona cambia algo. `public/preferencias-accesibilidad.js` aplica lo guardado antes del primer
pintado y repite las reglas de `src/lib/accesibilidad.ts`; una prueba comprueba que coinciden.

## Aviso de cookies

Franja inferior a todo el ancho, con los colores del sistema y sin velo ni ilustraciones. Los tres
botones usan la misma variante `secundaria` y el mismo ancho, para que ninguna opción pese más. No
pasa del 70 % del alto de la pantalla y, mientras está abierto, se reserva su alto al final de la
página y se guarda el botón flotante de WhatsApp.

## Movimiento

Las secciones aparecen al llegar a ellas y las fotos se acercan un 3 % al pasar el cursor. El
artículo muestra una línea de avance. Todo es CSS, y se anula con movimiento reducido o «Lectura
fácil». No hay movimiento continuo ni efectos que sigan al cursor.

## Componentes

Están en `src/components` y se ven en `/muestra` durante el desarrollo. `ListaEquipo` y
`TarjetaPersona` arman el equipo del inicio y de cada área; `FilaPersona`, el de `/equipo`;
`BloqueArea`, la lista de áreas; `Consulta`, el formulario con lo que pasa después; `LlamadoAccion`,
el bloque de cierre; `Indice`, el índice de artículos y textos legales. `.tarjeta-enlace` es la base
de las tarjetas con enlace que cubre todo el bloque.

## Pantalla del panel

Usa la paleta y las letras del sitio. `src/panel/panel.css` repite sus valores, porque la pantalla
se compila aparte: un cambio de marca se hace en los dos archivos. El botón lleno señala la acción
principal. Las tablas pasan a fichas en pantallas angostas, y los estados se dicen con texto en una
insignia, no solo con color. Las confirmaciones usan `<dialog>` y los avisos una zona que los
lectores de pantalla anuncian. TypeScript sin framework, sin fuentes ni código de terceros. Los
iconos son de `lucide-static` y se incorporan al compilar.

### Marco

- **Barra lateral.** Marino, fija y con su propio desplazamiento. Desde 60 rem mide 15 rem, o 4.5 rem
  compacta con iconos. Sin una elección guardada parte compacta entre 60 y 80 rem. La elección queda
  en `localStorage` con la clave `panel-menu`. En compacta cada enlace conserva su nombre y muestra
  un rótulo al pasar el cursor o recibir foco, que se cierra con Escape.
- **Teléfono.** Bajo 60 rem la misma navegación entra en un `<dialog>` sobre el contenido. Se cierra
  con Escape, al tocar fuera y al navegar, y el foco vuelve al botón.
- **Barra superior.** Una sola y fija: botón del menú, grupo y pantalla, estado de publicación y menú
  de cuenta. En el teléfono la publicación pasa a un segundo renglón.
- **Movimiento.** La barra y el panel se deslizan en 180 ms, solo sin movimiento reducido.

### Ancho

Cada pantalla declara su tipo en `.vista`. Las de `datos` (resumen, listas, imágenes, usuarios,
actividad, reportes y publicar) usan todo el ancho. Las de `formulario` (editor, cuenta, respaldo y
ajustes) llegan a 68 rem. En las tablas el texto principal es la columna flexible y las demás tienen
su medida, con las acciones al final. El resumen pasa a dos zonas desde 75 rem y los reportes ponen
tres clasificaciones por renglón desde 100 rem. El gráfico se vuelve a dibujar al cambiar de ancho.

El texto visible trata de tú, en tono neutro.
