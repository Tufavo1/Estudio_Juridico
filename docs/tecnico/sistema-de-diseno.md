# Sistema de diseño

El sitio usa `src/styles/global.css` y el panel tiene reglas propias en `src/panel/panel.css`. Para cambiar la marca se edita la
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
hasta 48 px y el texto de lectura llega a 18 px en columnas de unos 68 caracteres. La medida es una
sola variable, `--medida`, en veces el tamaño del texto. La bajada de cabecera llega
hasta unos 80 caracteres y los párrafos evitan dejar una palabra sola. La portada admite líneas algo más largas.
Las etiquetas van en texto normal de 16 px con peso 600, sin mayúsculas forzadas.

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

| Grupo     | Nombres                                                                                           |
| --------- | ------------------------------------------------------------------------------------------------- |
| Texto     | `menor`, `cuerpo`, `bajada`, `titulo-3`, `titulo-2`, `titulo-interior`, `titulo-1`, `marca`       |
| Espaciado | `margen`, `seccion` (entre secciones), `bloque` (título y contenido), `toque` (44 px), `flotante` |
| Anchos    | `texto` (la medida de lectura), `titulo` (52 rem), `portada` (31 rem), `pagina` (150 rem)         |
| Radios    | `control`, `panel`, `redondo`                                                                     |
| Sombra    | `flotante`                                                                                        |

El diseño responde al ancho del contenedor, así que el texto ampliado reacomoda igual que una
pantalla angosta. Las composiciones dependen de cuántas entradas hay:

- **Equipo** (inicio y área): con una o dos personas, cada una ocupa media grilla o más, con reseña y
  enlace; con tres o más, retratos en fila.
- **Áreas en el inicio:** una lista con una fila por área (`FilaArea`). Nombre y resumen en el eje,
  situaciones en su columna desde 64 rem y foto al borde derecho, cuadrada en tableta y 3:2 en
  computador. Desde 96 rem la foto crece con el ancho y las situaciones son filas con filete que llenan su columna.
  Sin foto, texto a un lado y situaciones al otro. En el teléfono la portada no las repite.
- **Listado de áreas:** la misma fila, con el primer párrafo del área y cuatro situaciones. De 60 a
  75 rem las situaciones siguen bajo la descripción, junto a la foto. Desde 150 rem la foto es 9:4,
  también en el inicio. Los enlaces de situaciones llevan aire propio, así no se pegan. En el
  teléfono la foto abre cada fila.
- **Páginas interiores:** migas, título, bajada y foto propia si existe.
- **Cierre:** bloque de llamado con «Agenda tu consulta» y WhatsApp, o la consulta completa en
  inicio, área y perfil.

Los fondos ocupan todo el ancho y todas las páginas usan un solo contenedor, `.pagina`, de hasta
150 rem. Marca, migas, título, texto, secciones, consulta, cierre y pie parten en el mismo borde
izquierdo, `--eje`:

| Ancho útil     | Izquierda | Derecha  | Círculo de la ruta             |
| -------------- | --------- | -------- | ------------------------------ |
| Bajo 40 rem    | 1.25 rem  | igual    | dentro del contenido           |
| De 40 a 64 rem | 3.5 rem   | 1.25 rem | de 2 rem, a 0.75 rem del borde |
| Desde 64 rem   | 4.5 rem   | 4.5 rem  | de 2 rem, a 1 rem del borde    |

En las cabeceras con foto, desde 60 rem van lado a lado, el título y la foto parten arriba y la foto a la altura de las
mayúsculas. Con la letra muy grande el nombre del encabezado toma su propia fila antes que partirse.

Las páginas interiores tienen un segundo eje desde 64 rem. La columna de texto mide la lectura y lo
que la acompaña (foto, índice, personas o datos) empieza siempre en el mismo punto, a 4 o 6 rem
(`.dos-columnas` y `.con-indice`). El índice va antes del texto en el documento y se dibuja a su
derecha. La foto de cabecera llega hasta 64 rem de ancho y 36 rem de alto. En esas páginas
`seccion` sube a 5 rem.

Dentro de `.pagina` los párrafos no pasan de la medida ni el formulario de 48 rem. La frase
principal conserva el límite de `portada`. En móvil se mantienen el resumen y el enlace de cada
área. Los ejemplos y el desarrollo de los artículos secundarios se consultan en las páginas de
detalle. Bajo 40 rem la consulta de la portada queda en dos enlaces y el pie no los repite. Entre 44
y 64 rem las secciones usan dos columnas.

## Página de un área

Es la primera parada de la ruta. Desde 40 rem el título lleva el círculo 1 en el margen, la línea
baja desde él hasta la consulta. Bajo 60 rem las personas están sobre la línea y las tres paradas se
numeran 1, 2 y 3. Desde 60 rem las personas van al lado, o no hay, y el título y la consulta quedan
como anillos sin número, así la línea no salta ninguno. En el teléfono el título queda en el eje, sin
círculos ni línea.

El texto sigue a la bajada en el orden escrito. Las situaciones son filas a lo ancho de la columna,
de 56 px o más, con filete y una flecha, y el texto no se mueve al señalarlas. Si el texto no trae
lista queda «Agenda tu consulta» con el área elegida. Desde 60 rem la foto y las personas van a la
derecha, y desde 100 rem llegan al margen sin pasar de 36 rem de alto. Bajo 60 rem, también en el teléfono, bajan después del texto. La foto se recorta desde
arriba. Después de la consulta van los artículos y las otras áreas,
sin fondo propio.

## Equipo y perfil

`/equipo` es la segunda parada. Desde 40 rem el título lleva el círculo 2 y una línea une a cada
persona con un punto hueco. Cada fila responde a su propio ancho: angosta, el retrato acompaña al
nombre y lo demás va debajo. Desde 34 rem el retrato tiene su columna, de hasta 20 rem, y las áreas
van en línea bajo la reseña. Desde 72 rem las áreas tienen su columna, como filas con filete. Desde
110 rem de página, un número par de personas va de a dos y la línea marca cada pareja.

En el perfil las áreas son enlaces bajo la bajada. El retrato va tras el nombre en el teléfono, sin
pasar de media pantalla. Desde 40 rem acompaña a la presentación y desde 64 rem va en el segundo
eje, alineado con el título y con el borde derecho del contenido. Los artículos que escribió van bajo
las dos columnas, de a dos, y desde 110 rem ocupan una tercera zona. Con
varias áreas, la consulta las ofrece junto a su título y la elegida queda en el formulario.

## Artículos

En la lista manda el más reciente: foto grande, título 2, resumen y sus datos. Los demás son filas
con filete, título 3, área, fecha y una foto menor a la derecha, miniatura bajo 40 rem. Desde 64 rem
el principal va a la izquierda y las filas a la derecha. Si es el único usa todo el ancho. Desde 110 rem la miniatura va junto a su texto y crece hasta 30 rem. Con más de cuatro
artículos, desde 60 rem el principal ocupa todo el ancho y las filas van debajo en dos columnas. La misma
fila sirve para anterior, siguiente, relacionados, perfil y área. «Para informarte» sigue la misma
jerarquía y en el teléfono queda en texto. Cada dato tiene su lugar, sin puntos medios, salvo en la
portada del teléfono.

En un artículo el área va sobre el título. Bajo 40 rem las migas muestran solo los niveles
superiores y la página actual queda para el lector de pantalla. Desde 60 rem la cabecera y la lectura comparten columna
y al lado van la foto y el índice, que queda fijo y marca con bronce el apartado que se lee
(`aria-current`). El autor va bajo el índice si la pantalla tiene 50 rem de alto o 96 rem de ancho.
Si no, va al terminar el texto. Desde 110 rem el autor y la consulta toman una tercera zona. Con área
publicada, el encabezado, el menú, la barra, el cierre y WhatsApp llevan esa área a la consulta.

## Portada

El orden es el mismo en todos los anchos: título, pregunta, áreas que se abren, los dos botones y la
descripción.

| Ancho útil     | Composición                                                                               |
| -------------- | ----------------------------------------------------------------------------------------- |
| Bajo 40 rem    | recorte de la foto arriba, fundido con el azul, y el título apoyado en el fundido         |
| De 40 a 60 rem | foto completa arriba y el panel debajo, sin que el texto la pise                          |
| Desde 60 rem   | panel azul liso a la izquierda y la foto desde donde termina la columna de texto, fundida |

El corte de 60 rem deja la composición de dos lados en una ventana de 1024 con barra de
desplazamiento. Al lado del texto la portada llena lo que queda de pantalla (`--alto-portada`, al
menos el 33 % del ancho). Abrir un área alarga la sección hacia abajo y no mueve el título ni cambia
la foto. En una ventana baja de 40 a 60 rem, las áreas van de a dos al lado de la foto. La foto se
genera limpia: el panel y el fundido los dibuja la hoja. En computador la foto se encuadra según el
punto de interés elegido en el panel, si no es el centro.

Sin fotografía, desde 60 rem el título usa el ancho, la pregunta queda a la izquierda con su línea
y los botones y la descripción la acompañan a la derecha.

En computador la portada separa menos sus secciones (`seccion` de 3 rem) y el cierre va compacto.

## La ruta

Una línea bronce une tres paradas numeradas: tu situación, quién te atiende y tu consulta. Es el signo
propio del sitio y siempre indica un lugar del recorrido, nunca adorna. Parte en la portada, con
la primera parada, y atraviesa las secciones hasta la consulta. Desde 40 rem vive en el
margen: círculos y línea quedan a la izquierda del eje, sin mover títulos ni contenido.
`.linea-ruta` y `.punto-ruta`
le dan forma y `.parada` numera los títulos. El punto lleno es el área abierta o la que se está viendo.
Bajo 18 rem de ancho la línea se retira para dejar el espacio al texto.

## Encabezado

Con `position: sticky`, salvo por debajo de 18 rem de ancho o con 30 rem de alto o menos. Ahí se desplaza con el contenido, para dejar espacio al texto ampliado y a los teléfonos en horizontal. Se compacta al desplazarse (`IntersectionObserver`, sin escuchar el
desplazamiento). Sin JavaScript tampoco se fija, porque los enlaces quedan a la vista y crece. En computador, **Áreas** es un desplegable que abre con clic o teclado y cierra con
Escape o clic fuera. Sale desde su botón en 150 ms, y con teclado aparece sin animación. Bajo
22 rem «Menú» va sin su ícono para que el nombre quepa en una línea. El botón de accesibilidad vive en la barra. «Ingresar» está en la barra desde
64 rem y en el menú bajo 48. Entre ambos queda solo en la línea final del pie, donde está siempre. Bajo 48 rem el menú es un `<dialog>`
a pantalla completa en azul marino, con las áreas sobre la línea de la ruta y las dos acciones abajo.
Con teclado el foco va a «Áreas». Con el dedo entra al panel sin recuadro. Sin JavaScript los enlaces
quedan a la vista.

## Accesibilidad

El botón de la barra abre un menú no modal (`popover`) con tres controles: tamaño del texto (100,
125, 150 y 175 %), «Más contraste» y «Lectura fácil». Se guarda en `localStorage` solo cuando la
persona cambia algo. El menú abre bajo el borde de su botón, sin taparlo. `public/preferencias-accesibilidad.js` aplica lo guardado antes del primer
pintado y repite las reglas de `src/lib/accesibilidad.ts`; una prueba comprueba que coinciden.

## Aviso de cookies

Un párrafo corrido y tres botones `secundaria` de igual ancho: «Aceptar», «Rechazar» y «Solo
visitas», que responden la pregunta tal como está escrita. `/privacidad` los nombra igual. El enlace
a la política va dentro del párrafo con 44 px de zona táctil. Las opciones van en una fila desde
18 rem de ancho y si no, una bajo otra. Desde 64 rem es una sola franja, con el texto en el eje y los
botones a la derecha.

El aviso fijo reserva espacio al final de la página, respeta el área segura inferior y limita su
alto al 70 % de la pantalla. En Contacto por debajo de 48 rem la primera invitación se desplaza
con la página. Al reabrirla desde el pie vuelve a quedar fija.

## Pie

La marca lo abre en el eje, sin rótulo, con los datos legales debajo. Siguen contacto, áreas y legal,
y la línea final lleva los derechos y «Ingresar», con 44 px. Desde 64 rem son cuatro columnas, desde 17 rem dos, y en el teléfono
la marca y el contacto usan todo el ancho mientras áreas y legal comparten fila.

## Consulta y WhatsApp

El formulario usa una sola pantalla y el mismo orden en todas las páginas: título, lo elegido,
área, nombre, medio de respuesta, avisos, mensaje, consentimiento, verificación, resultado y botón.
Área y nombre comparten fila a partir de 64 rem.
En el cierre de la portada desde 64 rem la leyenda del medio de respuesta comparte fila con la
etiqueta de su campo, y los avisos y el mensaje, de 88 px de alto, usan todo el ancho. El contador va
en el renglón de la etiqueta y, sin errores, la casilla y el botón comparten fila. Solo se muestra y
habilita el campo del medio elegido. Cada campo lleva su etiqueta pegada, la ayuda antes, el error
debajo con icono y 48 px de alto. Los avisos van juntos en un bloque suave justo antes del mensaje,
sin borde lateral. El texto de la casilla mide 44 px.

Antes del formulario hay un solo acceso a WhatsApp. Los datos, el código QR, el mapa y lo que pasa
después van aparte y en el teléfono quedan después. En Contacto el formulario mide lo que la
columna de texto y lo que pasa después lo sigue en el código y a la vista, antes de los datos y del
mapa. En computador van al lado en el segundo eje y, desde 100 rem, el mapa toma una tercera zona. El
título usa el tamaño de los títulos interiores y lleva el círculo 3. La ayuda del mensaje y su
contador dicen el mismo máximo. Si el envío falla se dice que lo escrito sigue y se invita a probar
de nuevo o escribir por WhatsApp, con un solo enlace.

Área y situación viajan en la dirección, por ejemplo
`/contacto#consulta-familia--pension-de-alimentos`. El formulario muestra «Tu consulta: …» bajo su
título, en el lugar de las indicaciones para que nada se mueva, con «Quitar situación». El mensaje
llega vacío y la situación se antepone al enviar, solo con 10 caracteres escritos o más. El máximo
del campo descuenta esa línea. Cambiar de área también la quita. WhatsApp lleva lo mismo en su
mensaje. Nada se guarda en el navegador.

Al confirmar, el resultado ocupa el lugar del formulario con los pasos, WhatsApp y «Enviar otra
consulta», y el bloque toma su alto. Si queda fuera de la vista o a menos de 16 px del encabezado, la
página baja o sube hasta él. En el bloque de consulta la tarjeta queda transparente. El botón no cambia de tamaño
mientras envía.

`BarraAccion` acompaña la lectura según el ancho:

- **Bajo 48 rem:** barra inferior con «Agenda tu consulta» y WhatsApp. Se guarda cuando la página ya
  muestra una acción de consulta, al escribir, con el menú o con el aviso de cookies.
- **De 48 a 64 rem:** nada, porque el encabezado ya ofrece la consulta.
- **Desde 64 rem:** WhatsApp como botón flotante.

En Contacto se oculta el acceso flotante porque ya hay un enlace directo. El bloque de WhatsApp
muestra el código QR y las instrucciones de escaneo a partir de 40 rem.

## Papel y colores forzados

Al imprimir salen la marca y el contenido. La barra fija, los menús, la franja final y el pie no se
imprimen, y el mensaje del formulario no se parte entre dos hojas. Con colores forzados, en la barra
del panel solo la sección actual lleva marca.

## Páginas secundarias y estados

Los avisos (`Aviso`) van sobre fondo suave con icono. Error y éxito suman un borde fino de su color.
En las legales el texto queda en el eje y el índice al lado. Ingresar usa la cabecera de las demás
páginas. En 404 y 500 el texto y un botón van en el eje y las salidas, áreas publicadas y Contacto,
son filas en el segundo eje bajo «También puedes ir a». El 500 suma WhatsApp porque su texto lo nombra.

Sin un número de WhatsApp válido ningún texto de la interfaz lo ofrece. Sin áreas la portada no
numera paradas. Un nombre de estudio de más de 32 caracteres va algo menor y se reparte en líneas
junto al menú. Bajo 22 rem ese encabezado se desplaza con la página.

## Movimiento

Las secciones están a la vista desde el inicio y las fotos no se mueven. El movimiento usa
`--curva-salida`, `--curva-mover`, `--duracion-corta` (150 ms) y `--duracion-media` (220 ms) en el
encabezado, los desplegables y las transiciones. Los botones se achican a 0.98 al presionarlos. El
artículo muestra una línea de avance. Todo es CSS, y se anula con movimiento reducido o «Lectura
fácil». No hay movimiento continuo ni efectos que sigan al cursor. El indicador de envío gira solo
mientras se envía.

El encabezado anima su alto. Se midió a 390 y 1440 px: 14 recálculos en 220 ms, menos de 1 ms en
total, y el contenido no se mueve. Se mantiene.

## Estabilidad de la carga

Nada se mueve solo mientras la página o el panel cargan: cada pantalla se dibuja cuando tiene sus
datos, y bajo 60 rem el menú del panel no ocupa lugar antes de pasar a su diálogo. El tope es un
CLS de 0,02 con red lenta, vigilado en `tests/e2e/saltos.test.mjs` y
`tests/e2e/pantalla-pulido.test.mjs`.

## Componentes

Están en `src/components` y se ven en `/muestra` durante el desarrollo. `ListaEquipo` y
`TarjetaPersona` arman el equipo del inicio y de cada área; `FilaPersona`, el de `/equipo`;
`FilaArea`, las filas de áreas del inicio y del listado; `Consulta`, el formulario con lo que pasa después; `LlamadoAccion`,
el bloque de cierre; `RutaSituacion`, la primera parada; `BarraAccion`, las acciones que acompañan; `Indice`, el índice de artículos y textos legales. `.tarjeta-enlace` es la base
de las tarjetas con enlace que cubre todo el bloque.

## Pantalla del panel

Usa la paleta y las letras del sitio. `src/panel/panel.css` repite sus valores, porque la pantalla
se compila aparte: un cambio de marca se hace en los dos archivos. El botón lleno señala la acción
principal. Las tablas pasan a fichas en pantallas angostas, y los estados se dicen con texto en una
insignia, no solo con color. Las confirmaciones usan `<dialog>` y los avisos una zona que los
lectores de pantalla anuncian. Con la vista previa al lado, el aviso sale abajo a la izquierda para
no taparla. Un texto sin espacios se parte antes que ensanchar una tabla. TypeScript sin framework, sin fuentes ni código de terceros. Los
iconos son de `lucide-static` y se incorporan al compilar.

El panel nombra su espacio (`--espacio-1` a `-8`), sus radios, sus tamaños de letra y las dos curvas
del sitio. Lo desactivado queda atenuado y sin relleno, para que no se lea como elegido.

### Estados

Cada entrada tiene un solo estado, igual en la lista y en el editor: «En el sitio», «Cambios sin
publicar», «Nueva, sin publicar», «Borrador», «Oculto» o «Papelera», con «se quita al publicar» si
el sitio todavía la muestra. Sale de cómo está guardada y de la lista de cambios pendientes. Si el
sitio muestra una versión anterior o no se pudo comprobar, lo que diría «En el sitio» dice «Sin
confirmar», también en el resumen. En el
editor, el botón dice «Guardando…» y luego «Guardado» sin cambiar de tamaño, y bajo los botones se
lee si hay algo sin guardar. Al guardar, esa línea calla para el lector de pantalla y habla el
aviso, así se oye una vez. Ante cambios sin guardar el botón lleno es «Seguir editando». Si una
pantalla no carga, se ofrece «Recargar». Guardar deja el foco en su botón, y salir mientras se
guarda no devuelve al editor. Una solicitud de publicación que falló dice «El pedido no se completó.
Mira el sitio y prueba de nuevo.» Los identificadores y los nombres de proveedores van plegados en
«Detalle técnico».

### Marco

- **Barra lateral.** Marino, fija y con su propio desplazamiento. Desde 60 rem mide 15 rem, o 4.5 rem
  compacta con iconos. Sin una elección guardada parte compacta entre 60 y 80 rem. La elección queda
  en `localStorage` con la clave `panel-menu`. En compacta cada enlace conserva su nombre y muestra
  un rótulo al pasar el cursor o recibir foco, que se cierra con Escape.
- **Teléfono.** Bajo 60 rem la misma navegación entra en un `<dialog>` sobre el contenido. Se cierra
  con Escape, al tocar fuera y al navegar, y el foco vuelve al botón.
- **Barra superior.** Una sola y fija: botón del menú, grupo y pantalla, estado de publicación y menú
  de cuenta. En el teléfono la publicación pasa a un segundo renglón. Con la columna bajo 40 rem el
  nombre de quien entró queda en el menú.
- **Texto muy grande.** Con la columna bajo 14 rem la barra superior, el índice y la de guardar dejan
  de ser fijas.
- **Movimiento.** La barra y el panel se deslizan en 180 ms, solo sin movimiento reducido.

### Ancho

Cada pantalla declara su tipo en `.vista`. Las de `datos` (resumen, listas, imágenes, usuarios,
actividad, reportes y publicar) usan todo el ancho. Las de `formulario` (editor, cuenta, respaldo y
ajustes) llegan a 68 rem. El editor pone la vista previa al lado cuando su columna mide 66 rem o
más, como a 1440 px, y con sobra llega a 94 con los campos en 44. La Portada lleva un índice de
secciones, fijo al lado desde 54 rem y plegado bajo ese ancho, que marca la sección que se está
viendo, y su vista previa va al lado desde
80 rem. En las tablas el texto principal es la columna flexible y las demás tienen su medida, con
las acciones al final. El resumen pasa a dos zonas desde 56 rem de columna y los reportes ponen
tres clasificaciones por renglón desde 100 rem. El gráfico se vuelve a dibujar al cambiar de ancho.

### Biblioteca de imágenes

La biblioteca y la papelera tienen filtros independientes por nombre de archivo o descripción.
Hasta 47,99 rem se muestran cuatro fichas por página y en ventanas mayores, doce. Los controles de
paginación se ofrecen antes y después de la lista cuando hay varias páginas. El estado anuncia la
página y los resultados. Al cambiar el ancho se conserva la primera imagen visible dentro de la
nueva página. Las descripciones sin guardar se conservan en memoria mientras la vista está abierta.

El texto visible trata de tú, en tono neutro.
