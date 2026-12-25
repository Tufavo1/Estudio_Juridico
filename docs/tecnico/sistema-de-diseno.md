# Sistema de diseño

Todos los valores visuales están en `src/styles/global.css`. Para cambiar la marca se edita la
paleta base (`--paleta-*`); los componentes usan solo nombres por función.

## Dirección

Azul marino y blanco cálido, sobrio y editorial. Fraunces en titulares (con eje óptico) e Inter en
textos. Aire amplio, filetes finos en vez de sombras, dorado como detalle y una acción principal por
vista. El dorado nunca va en botones; el botón primario es marino.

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

## Medidas

| Grupo     | Nombres                                                         |
| --------- | --------------------------------------------------------------- |
| Texto     | `menor`, `cuerpo`, `bajada`, `titulo-3`, `titulo-2`, `titulo-1` |
| Espaciado | `margen`, `seccion`, `toque` (44 px), `flotante`                |
| Anchos    | `texto`, `titulo`, `pagina`                                     |
| Radios    | `control`, `panel`, `redondo`                                   |
| Sombra    | `flotante`                                                      |

`titulo-1` llega a 4,5 rem en escritorio. `.etiqueta` es el rótulo de sección (0,75 rem, mayúsculas,
espaciado de 0,12 em y color de acento; sobre fondo marino usa `acento-inverso`). `--spacing-seccion`
llega a 7,5 rem.

Las transiciones duran 150 ms y se anulan con la preferencia de movimiento reducido o con "Detener
animaciones". El menú se pliega bajo 48 rem.

## Encabezado

Fijo (`position: sticky`). Pasa de 80 a 64 px, con fondo sólido, filete y sombra suave, cuando un
centinela sale de la vista (`IntersectionObserver`, sin escuchar el desplazamiento) y se marca con
`data-compacto`. `scroll-padding-top` del `html` evita que anclas y foco queden bajo él. La marca
es el nombre del sitio en Fraunces con un filete dorado; para usar un logo se reemplaza el
contenido de ese enlace. Bajo 48 rem el menú es un panel lateral con `<dialog>`; sin JavaScript los
enlaces quedan a la vista y el encabezado no se fija.

## Panel de accesibilidad

Botón flotante abajo a la izquierda (el de WhatsApp va a la derecha) que abre un `<dialog>` con:
tamaño del texto (100, 125, 150 y 175 %), alto contraste, espaciado de lectura (valores de WCAG
1.4.12), subrayado de enlaces, detener animaciones, foco más visible y restablecer. Cada opción es
un atributo `data-*` de `<html>` y su efecto está en `global.css`; el alto contraste sobrescribe los
tokens semánticos entre las marcas `contraste-alto`. Se guarda en `localStorage` bajo una sola
clave, `preferencias-accesibilidad`, solo cuando la persona cambia algo. `public/preferencias-accesibilidad.js`
la aplica antes del primer pintado y repite las reglas de `src/lib/accesibilidad.ts`; una prueba
comprueba que coinciden. Sin JavaScript el botón no aparece.

## Movimiento

Las secciones de la portada entran con `animation-timeline: view()` (opacidad y 12 px de
desplazamiento), solo con soporte, sin movimiento reducido y sin "Detener animaciones". No hay
nada continuo ni efectos de paralaje. Los botones y enlaces cambian de color con una transición
corta y la flecha de las áreas se corre 4 px.

## Componentes

Están en `src/components` y se ven en `/muestra` durante el desarrollo: `Base`, `Encabezado`,
`Pie`, `Boton`, `BloqueWhatsapp`, `WhatsappFlotante`, `PanelAccesibilidad`, `PaginaError`, `TarjetaArea`, `TarjetaPersona`,
`TarjetaArticulo`, `Testimonio`, `Preguntas`, `Video`, `Mapa`, `CargaAlClic`, `Campo`, `Aviso`,
`Notificacion`, `Migas`, `EncabezadoPagina`, `ListadoArticulos`, `LlamadoAccion`, `DatosContacto` y
`FormularioContacto`.

`TarjetaArea` es una fila numerada de lista editorial. `.tarjeta` y `.tarjeta-enlace` son la base común de
tarjetas y filas: filete superior y enlace que cubre todo el bloque. `Aviso` lleva un icono según su
tipo.

Sobre fondos oscuros se usan las variantes `inversa` e `inversaSecundaria` de `Boton`.

El texto visible trata de tú, en tono neutro.
