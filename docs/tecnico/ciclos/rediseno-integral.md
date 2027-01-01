# Rediseño integral

Dirección «La ruta como margen»: hay un solo borde izquierdo para la marca, el título, el texto y el
pie, y en ese margen vive la línea que dice en qué parte del recorrido está la persona. Este
documento reúne los doce ciclos, del 0 al 11.

## Ciclo 0. Partida

Parte de `main` en `4c8b028`. No cambia el código del sitio.

### Prueba intermitente de interiores

Fallaban dos casos de `tests/e2e/interiores.test.mjs` que pulsan una situación en la página del área.
El resumen aparece por CSS (`:target`) apenas cambia el fragmento, antes de que el navegador entregue
el `hashchange` que escucha el sitio. La prueba podía seguir antes de que se procesara el cambio, y el
evento atrasado reponía el área anterior. En el caso del mensaje sin espacio, además, el área ya venía
elegida y la espera no esperaba nada.

Con la entrega del evento retrasada 1,5 s, los pasos anteriores eligen Penal y luego vuelve Familia en
Chrome y Firefox. Esperando una marca puesta después del oyente del sitio, se mantiene Penal. La prueba
usa esa marca en los tres casos que cambian el fragmento, sin quitar afirmaciones.

El archivo completo pasó 20 veces seguidas, 33 de 33 en cada una, con Chrome y Firefox.

### Capturas de partida

Las herramientas admiten ahora otra carpeta de salida y limitar rutas y tamaños. Se agregaron la
llegada a Contacto con una situación, el aviso de cookies en cada tamaño, la comparación lado a lado y
la separación del trabajo en bloques para entregarlo en solicitudes chicas.

La referencia de `main` tiene 14 rutas en 7 tamaños (320×568, 360×740, 390×844, 768×1024, 1024×768,
1440×900 y 2560×1440), los estados, el panel y el rendimiento de la portada.

### Evidencias

Las carpetas de `reports/` son locales y no se versionan.

- `reports/excelencia-visual/ciclos/0/causa-intermitencia.log`
- `reports/excelencia-visual/ciclos/0/interiores-20.log`
- `reports/excelencia-visual/ciclos/0/` con `sitio/`, `estados/`, `panel/`, `medidas/` y `hojas/`
- `reports/excelencia-visual/ciclos/0/verificar.log`

### Verificación

`npm run verificar` terminó con «Todo correcto»: 1380 pruebas unitarias en 68 archivos, 1019 en
navegador y las del servicio de contacto. La auditoría de dependencias, que es informativa, avisa 8
vulnerabilidades (2 moderadas y 6 altas). Este ciclo no toca las dependencias.

## Ciclo 1. Fundamentos

Hay un solo borde izquierdo para todo y la ruta vive en ese margen.

### Decisiones

- Un contenedor único, `.pagina`, de hasta 150 rem. El margen izquierdo es 1.25 rem bajo 40 rem,
  3.5 rem hasta 64 y 4.5 rem desde ahí. Los círculos y la línea cuelgan hacia ese margen.
- Medida de lectura en una variable, `--medida: 31`. La portada usa líneas algo más largas, porque
  con la misma medida pasaba el alto máximo que fija la prueba de tableta.
- Las páginas interiores tienen un segundo eje: foto, índice, personas y datos empiezan en el mismo
  punto. El índice pasa a la derecha del texto y sigue antes en el documento.
- La foto de cabecera crece hasta 64 rem de ancho y 36 rem de alto.
- Se quitaron `destacado`, `lectura` y el tamaño de etiqueta. Quedan las separaciones `seccion` y
  `bloque`.
- Se quitaron las apariciones al desplazarse y el acercamiento de las fotos. La línea de avance del
  artículo se mantiene.
- Entre 48 y 64 rem «Ingresar» sale de la barra. Está en el pie en todos los anchos, en la misma fila
  que «Cookies» para que la portada del teléfono no cambie de alto.

### Pruebas cambiadas

- `ancho-portada`: las secciones de la portada comparten el borde de la marca, sin la columna de
  56 px. La regla del 90 % de áreas conserva sus 56 px de holgura: a 2560 el contenedor de 150 rem
  con 4.5 rem por lado queda en 88,6 %.
- `movimiento`: en vez de «las secciones entran animadas», se ven siempre y sin animación.
- `ingresar`: entre 48 y 64 rem no está en la barra y sí en el pie. En los demás anchos se exige lo de
  antes, y además el enlace del pie.
- `ruta-escritorio`, área sin personas: las dos columnas llenan el ancho hasta 1440. A 1920 se
  detienen en una línea cómoda, con la segunda a 4 o 6 rem de la primera.
- `turnstile`, script bloqueado: la revisión de accesibilidad se hace desde arriba. Con la nueva
  composición el botón del mapa quedaba bajo el encabezado fijo en esa posición.

### Evidencias

- `reports/excelencia-visual/ciclos/1/rojo.log`: fundamentos 12 de 12 en rojo antes de implementar.
- `reports/excelencia-visual/ciclos/1/` con `sitio/`, `medidas/`, `hojas/` y `verificar.log`.
- Sin desborde con texto al 175 % a 320, 768, 1024, 1440 y 2560 en las doce rutas.

### Verificación

`npm run verificar` terminó con «Todo correcto»: 1031 pruebas en navegador, las unitarias y las del
servicio de contacto.

## Ciclo 2. Estructura compartida

El aviso de cookies deja ver la página desde 320×568 y sus botones responden lo que pregunta.

### Decisiones

- Aviso en un párrafo y tres botones iguales: «Aceptar», «Rechazar» y «Solo visitas». Los valores
  guardados y lo que permite cada uno no cambian. `/privacidad` usa los mismos nombres.
- Alto medido en la portada, en Chrome: 165 px a 320×568, 151 a 360×740, 130 a 390×844 y 69 a
  1440×900. En el primer tamaño antes ocupaba 285.
- La zona táctil del enlace crece sobre todo hacia arriba, para no montarse sobre los botones.
- Bajo 22 rem «Menú» va sin ícono y el nombre de ejemplo cabe en una línea a 320.
- El pie abre con la marca, sin el rótulo «Estudio», y sigue contacto, áreas y legal.
- El desplegable de Áreas sale desde su botón, alineado con él, en 150 ms. Con teclado no se anima.
- La bajada de cabecera admite unos 80 caracteres y los párrafos usan `text-wrap: pretty`, que
  Firefox todavía no aplica.

### Pruebas cambiadas

- `consentimiento`: los nombres de los botones y «Elección actual» pasan a los nuevos. Se agregan el
  alto del aviso sin tapar título ni consulta, la fila de botones iguales y la coincidencia con la
  política.
- `menu`: la marca en una línea se exige también a 320.
- `rediseno`: origen, alineación y duración del desplegable, sin animación con teclado.
- `fundamentos`: la bajada de `/equipo` entra en una línea a 1440.
- `pie`: archivo nuevo con el orden, el borde común, la fila del teléfono y los 44 px.
- `ruta-escritorio`, portada a 390: el alto total pasa de 4342 a 4310 en Chrome y a 4263 en Firefox
  por el pie más corto. Las cajas de cada pieza se exigen iguales.
- `helpers/navegador`: solo se corrige un comentario.

### Evidencias

- `reports/excelencia-visual/ciclos/2/rojo.log`: las pruebas nuevas en rojo antes de implementar.
- `reports/excelencia-visual/ciclos/2/` con `sitio/`, `estados/`, `medidas/`, `hojas/` y
  `verificar.log`.
- Las capturas anotan tres estados a 1440 que no se alcanzan, los mismos que ya fallaban en la
  partida.

### Verificación

`npm run verificar` terminó con «Todo correcto»: 1045 pruebas en navegador, las unitarias y las del
servicio de contacto.

## Ciclo 3. Portada

Quien llega ve en tableta y computador lo mismo que en el teléfono: la pregunta y las áreas dentro
de la portada.

### Decisiones

- Un solo orden en todos los anchos: título, pregunta, áreas, botones y descripción. Las filas usan
  serif, miden 56 px y empiezan en el eje. Círculo, línea y puntos quedan en el margen.
- Desde 60 rem, panel liso a la izquierda y foto a la derecha. El corte es menor que 64 rem porque
  una ventana de 1024 con barra de desplazamiento mide 1009 y quedaba con la foto arriba.
- La foto ancha se sirve desde 40 rem y se genera sin velo ni desenfoque. Solo con el degradado, la
  zona oscurecida dejaba una mancha entre el panel y el abogado y ocultaba a las dos personas que
  consultan.
- `#areas` pasa a «En qué te ayudamos», una lista con `FilaArea`. `/areas` conserva sus bloques que
  alternan, porque una prueba fija ese orden. El ciclo 4 puede partir del componente nuevo.
- El cierre queda en 737 px a 1440: menos separación, pasos sin filetes, datos en una línea y la
  forma de respuesta junto a los avisos. El formulario no cambia sus campos.
- Para no alargar la portada, `seccion` baja a 3 rem en computador y 2 rem en tableta. El encargo
  pedía subirla solo si el tope lo permitía y no lo permitía.

- Con el teléfono acostado las áreas van de a dos y sin puntos, para que los botones sigan en la
  primera pantalla. Lo detectó `horizontal` en la primera verificación y no se cambió la prueba.

### Pruebas cambiadas

- `portada-escritorio`: archivo nuevo, 8 casos en Chrome y Firefox.
- `portada-imagen`: la versión ancha se exigía oscura a la izquierda y ahora se exige sin velo. Se
  agrega el límite de 2400 de ancho.
- `ruta-escritorio`: la línea se exige desde la portada, en el primer círculo. La revisión de cruces
  no cuenta lo que queda sobre ese inicio, que es la foto.
- `ancho-portada`: lo que se medía en la foto del área principal se mide en todas las filas y la foto
  va a la derecha del nombre. Antes de medir el alto se quita la cuarta área en vez de la fila
  `areas-resto`.
- `rediseno`, portada sin foto: el tope de 520 px a 1440 pasa a 720, porque ahora incluye la ruta. Se
  agrega a 1440 la medida de huecos que solo se hacía en el teléfono.

### Evidencias

- `reports/excelencia-visual/ciclos/3/rojo.log`: 13 de 16 en rojo y la prueba de la foto.
- `reports/excelencia-visual/ciclos/3/` con `sitio/`, `estados/`, `medidas/`, `hojas/` y
  `verificar.log`. La primera corrida, con el fallo en horizontal, quedó en
  `verificar-fallo-horizontal.log`.
- Portada a 390: mismas cajas que antes. Alto a 1440: 5241 px, con tope de 5359.
- Rendimiento contra el ciclo 0: LCP 80 ms a 1440 y 64 ms a 390, CLS 0. Las imágenes a 1440 pasan de
  94 a 105 kB y a 390 no cambian.
- Sin desborde con texto al 175 % a 320, 768, 1024, 1440 y 2560.

## Ciclo 4. Áreas

La página de un área se lee como la primera parada: el nombre, sus situaciones, quién las atiende y
la consulta con el área puesta.

### Decisiones

- El texto sigue a la bajada sin cambiar el orden que se escribió. La foto y las personas van en la
  segunda columna desde 60 rem, el mismo corte de la portada, también en el artículo. Desde 100 rem
  llegan al margen sin pasar de 36 rem de alto.
- Bajo 60 rem, incluido el teléfono, la foto y las personas bajan después del texto. Con la foto
  arriba, en Penal económico la primera situación terminaba a 805 px a 390. La foto se recorta desde
  arriba y la cara se ve completa a 320, 360, 390 y 430.
- Las situaciones son filas con filete y flecha. Sin lista queda «Agenda tu consulta» con el área.
- La ruta va del 1 del título al 3 de la consulta, desde 40 rem. El punto de las personas está en el
  margen, a la altura de su título.
- Un área sin personas publicadas mantiene el texto en dos columnas.
- `/areas` usa `FilaArea` con el primer párrafo y cuatro situaciones. Se quitó `BloqueArea`. Desde
  96 rem la foto crece hasta 48 rem sin pasar de 3:2 y las situaciones son filas con filete, en el
  listado y en la portada.
- En el artículo el enlace a su área pasa bajo los datos, así el título parte junto a las migas y la
  foto. Queda para su ciclo el aire bajo la cabecera.
- Portada sin foto: la pregunta a la izquierda con su línea y los botones con la descripción a la
  derecha.
- Con la letra muy grande el nombre toma su propia fila, y en la tableta la foto de la portada cede
  alto para que la pregunta se vea al llegar.

### Pruebas cambiadas

- `areas-pagina`: archivo nuevo.
- `rediseno`, «alternando el lado de la foto»: el plan pide la foto siempre a la derecha. Se exige al
  borde, con el texto en el eje, y se conservan foto, situaciones y enlace. Se agregan el reparto a
  1920 y 2560 y la portada sin foto en dos columnas.
- `interiores`, «las personas acompañan al texto»: partían a la altura del texto. Ahora van en su
  columna bajo la foto, y se exige además que el texto siga a la bajada.
- `menu` y `portada-escritorio`: se agregan la marca sin partir palabras a 320 y el título y la
  pregunta en la primera pantalla a 1440 con texto al 175 %.

### Evidencias

- `reports/excelencia-visual/ciclos/4/rojo.log`: las pruebas nuevas en rojo antes de implementar.
  Los recorridos del contexto ya pasaban.
- `reports/excelencia-visual/ciclos/4/` con `sitio/`, `estados/` y `verificar.log`. La verificación
  completa pasa con 1085 pruebas en navegador.

## Ciclo 5. Equipo

El equipo es la segunda parada y desde un perfil se consulta sin volver a explicar el área.

### Correcciones del ciclo 4

- Los enlaces de situaciones de las filas de área llevan aire propio. Los de una y dos líneas quedan
  igual de separados.
- En `/areas`, de 60 a 75 rem, las situaciones siguen bajo la descripción y la foto toma la mitad.
- Desde 150 rem las fotos de las filas de área son 9:4, en el listado y en la portada.
- En la página de un área se quitó el punto de las personas cuando tienen su columna.
- Los artículos relacionados de un área terminan en el mismo borde que las otras áreas.

### Decisiones

- `/equipo` lleva el círculo 2 y una línea con un punto hueco por persona. Cada fila responde a su
  ancho: retrato de hasta 20 rem, nombre como título 2 y cargo con título en una línea. Las áreas van
  en línea bajo la reseña y, con ancho, en una columna de filas con filete.
- Desde 110 rem un número par de personas va de a dos y la línea marca cada pareja. Con número impar
  queda una por fila.
- En el perfil el retrato parte con el título en el segundo eje y las áreas van bajo la bajada. A 768
  acompaña a la presentación. En el teléfono va tras el nombre, sin pasar de media pantalla.
- La consulta de un perfil con varias áreas ofrece «Sobre qué quieres consultar». Usa los destinos
  que ya existían, sin JavaScript nuevo.
- El equipo de la portada no cambia.

### Pruebas cambiadas

- `equipo`: archivo nuevo, con 1, 2, 3 y 6 personas en una copia.
- `areas-pagina`: se agregan la separación de situaciones, el reparto entre 60 y 75 rem, la foto a
  2560 y el borde de los relacionados. «La ruta va del 1 al 3» exigía un punto en las personas a 768
  y a 1440. Ahora exige uno a 768 y ninguno a 1440, porque ahí parecía cerrar las situaciones.
- `rediseno`, página del equipo en teléfono: las áreas compartían el borde del texto junto al retrato.
  Ahora el texto pasa bajo el retrato y se exige que las áreas partan en el eje, bajo el retrato y el
  texto. A 1440 se exige lo de antes.
- `fundamentos`, segunda columna del perfil: se medía el bloque de áreas, que pasó bajo la bajada. Se
  mide el retrato.
- `portada-escritorio`, lista de áreas: la foto no podía pasar de 1,51 de proporción. Desde 2560 se
  admite hasta 2,4, el tope que ya fijan `ancho-portada` y `rediseno`.

### Lo que detectó la primera verificación

`barra-accion` falló en el perfil a 390: la barra contaba los enlaces de área de la consulta como una
acción y se escondía cuando era lo único a la vista. Ahora no los cuenta. La prueba no cambió. La
salida quedó en `verificar-fallo-barra.log`.

### Evidencias

- `reports/excelencia-visual/ciclos/5/rojo.log`: las pruebas nuevas en rojo antes de implementar.
- `reports/excelencia-visual/ciclos/5/` con `antes/`, `sitio/`, `perfil-b/`, `personas/`,
  `consulta/`, `texto175/`, `medidas/` y `verificar.log`.
- Portada: 4263 px a 390 (tope 5300), 4707 a 320 (6300), 6848 a 768 (7000) y 5227 a 1440 (5359).
- Sin desborde en `/equipo` y el perfil con texto al 175 % a 320, 768, 1024, 1440 y 2560.

### Verificación

`npm run verificar` terminó con «Todo correcto»: 1381 pruebas unitarias en 68 archivos, 1111 en
navegador y las del servicio de contacto.

## Ciclo 6. Artículos

Quien lee un artículo lo hace con su medida y sin distracciones, y al terminar consulta con el área
ya puesta.

### Ajustes del ciclo 5

- A 1440 el retrato del perfil termina en el borde derecho del contenido, sin pasar de 28 rem.
- Los artículos que escribió van bajo las dos columnas, de a dos desde 80 rem. Con tercera zona no
  cambian.
- El texto del artículo sigue a su cabecera sin esperar a la foto.

### Decisiones

- El área es un enlace sobre el título. La foto parte a la altura de las mayúsculas, como en las
  demás cabeceras.
- Desde 60 rem la cabecera y la lectura comparten columna, y al lado van la foto, el índice fijo y el
  autor. El autor acompaña con 50 rem de alto o 96 rem de ancho. Si no, va tras el texto. Desde
  110 rem el autor y la consulta toman una tercera zona.
- El índice marca el apartado que se lee con `aria-current="location"`, un tramo bronce y el texto
  más marcado, sin cambiar de ancho. Si no cabe, se desplaza por dentro.
- Con área publicada, «Agenda tu consulta» del encabezado, el menú, la barra y el cierre lleva a
  `/contacto#consulta-<área>` y WhatsApp la nombra. El servidor no cambia.
- En las listas el más reciente va en grande. Las filas dicen título, área y fecha, con la foto a la
  derecha, y dejan el resumen y el autor a la página del artículo. Las usan el listado, anterior y
  siguiente, los relacionados, el perfil y el área.
- En la portada el destacado lleva título 2 desde 40 rem y su foto es 9:4 desde 80 rem, para no
  alargarla. La entrevista conserva su texto. En el teléfono se ve como antes y une sus datos con
  puntos medios.
- El esquema exige foto en cada artículo, así que la página sin foto solo se simuló quitándola del
  documento.

### Pruebas cambiadas

- `articulos`: archivo nuevo, con 1, 2, 3 y 12 artículos en una copia.
- `presentacion` (unitaria): se agrega el destino con área.
- `rediseno`, índice del artículo: se exigía `position: sticky` en el índice. Ahora es fijo el bloque
  que lo contiene junto al autor, así que se exige que con el último apartado arriba el índice siga
  entero bajo el encabezado.
- `rediseno`, llamado al final de las listas: el artículo de Familia lleva a `#consulta-familia`.
- `rediseno`, lo que sigue al texto: se miden solo las piezas que se dibujan, porque la copia del
  autor bajo el texto se oculta cuando va al lado.
- `barra-accion`, destino por página: el artículo lleva su área en la consulta y en WhatsApp.
- `fundamentos`, segunda columna: el retrato del perfil ya no parte en el eje a 1440. Se exige que
  termine en el borde del contenido y quede a 63 px o más del texto. A 2560 se sigue exigiendo el
  eje.

### Evidencias

- `reports/excelencia-visual/ciclos/6/rojo.log`: las pruebas nuevas en rojo antes de implementar.
- `reports/excelencia-visual/ciclos/6/` con `antes/`, `ronda1/`, `sitio/`, `casos/`, `medidas/` y
  `verificar.log`. `casos.mjs` genera los casos con datos inventados en una copia.

## Ciclo 7: contacto y formularios

### Ajustes del ciclo 6

- Con más de cuatro artículos, desde 60 rem el destacado ocupa todo el ancho y los demás van en dos
  columnas. De dos a cuatro no cambia.
- Bajo 40 rem las migas de un artículo muestran solo los niveles superiores. La página actual sigue
  disponible para el lector de pantalla.

### Decisiones

- La situación se muestra sobre los campos, con «Quitar situación», y el mensaje llega vacío. Se
  antepone al enviar solo si la persona escribió 10 caracteres o más, así el servidor no cambia y
  sigue pidiendo un mensaje propio. El máximo del campo descuenta esa línea.
- El resumen ocupa el lugar de las indicaciones. Con fila propia la página saltaba al llegar.
- Un solo orden en todas las páginas, con los avisos juntos antes del consentimiento y un solo
  WhatsApp antes del formulario.
- La confirmación reemplaza al formulario y conserva su alto, para que la página no salte aunque la
  respuesta tarde. En el bloque de consulta la tarjeta queda transparente.
- En Contacto el formulario mide lo que la columna de texto, con datos al lado en el segundo eje y
  una tercera zona desde 100 rem.
- En pantallas anchas y bajas de la portada, el medio de respuesta y el mensaje van lado a lado para
  no alargarla.
- La tarjeta de la consulta deja margen bajo el encabezado al llegar desde un perfil o un área.

### Pruebas cambiadas

- `contacto`: archivo nuevo.
- `articulos`: dos casos nuevos, migas en el teléfono y listado con más de cuatro.
- `contexto` (unitaria y de navegador): se exigía la situación escrita en el mensaje. Ahora se exige
  anunciada, fuera del mensaje y antepuesta al enviar, y que lo escrito no se toque. El caso de envío
  correcto escribe un mensaje, porque uno vacío ya no basta.
  En la unitaria, los seis casos de `mensajeDelFormulario`, que ya no existe, pasan a cuatro de
  `mensajeConSituacion` y `maximoEscrito`. Reemplazar, no duplicar y avisar por largo no aplican
  porque la situación ya no se escribe en el campo.
- `formulario`, orientación: los avisos van después del mensaje y antes del consentimiento. Las
  indicaciones se buscan fuera del `form`. Tras el envío el contador se lee oculto y se exige que no
  haya botón de envío visible.
- `interiores`: el resumen se lee sin el botón. Ocupa el lugar de las indicaciones y no del título, y
  al volver a un área ya sin situación se anuncia el área.
- `ruta-escritorio`: la situación se busca en el resumen y no en el mensaje.
- `turnstile`: antes del segundo envío se pulsa «Enviar otra consulta».
- `paginas`: el mapa de Contacto está en `#mas-contacto`.

### Evidencias

- `reports/excelencia-visual/ciclos/7/rojo.log`: las pruebas nuevas en rojo antes de implementar.
- `reports/excelencia-visual/ciclos/7/` con `estados/`, `sitio/`, `casos/`, `hojas/` y
  `verificar.log`. `estados.mjs` genera los estados del formulario.
- `npm run verificar`: correcto, con 1380 pruebas unitarias y 1168 en navegador. La primera pasada
  encontró casos en `accesibilidad`, `preferencias`, `articulos` y `fundamentos`, corregidos en el
  sitio sin cambiar esas pruebas, salvo la medida de las migas en `articulos`, que pasó de 1 px a
  exigir el recorte completo.

## Ciclo 8: secundarias y estados

Las páginas secundarias usan el mismo eje y ningún estado deja a la persona sin salida.

### Correcciones del ciclo 7

- Los avisos vuelven a ir justo antes del mensaje, por orden del líder técnico. En la portada ancha quedan sobre el
  mensaje, al lado del medio de respuesta. Desde 80 rem esa columna es más ancha y el mensaje parte
  más bajo, para no pasar el alto máximo.
- Tras enviar, el bloque toma el alto de la confirmación. Reemplaza la decisión de conservar el alto.
- Avisos y resumen con el mismo relleno. Contacto llega al borde derecho desde 64 rem.

### Decisiones

- Avisos sin filete grueso. Ingresar usa la cabecera común y no nombra al proveedor.
- 404 y 500: botón «Ir al inicio» y, como filas, las áreas publicadas y Contacto. El cierre y los
  enlaces a listados se quitaron. El 500 suma WhatsApp porque su bajada lo pide.
- Sin número de WhatsApp se recortan las frases que lo nombraban en Contacto, la consulta breve, el
  500 y los mensajes del navegador. Sin JavaScript el aviso ofrece el correo.
- Sin áreas la portada no numera paradas. Sin equipo la consulta es la segunda.
- Datos al límite: la marca puede partirse con texto ampliado, un nombre largo va menor, el nombre de
  cada persona en `/equipo` y el texto de la casilla miden 44 px.
- Los pasos de la portada los escribe el propietario y pueden nombrar WhatsApp aunque no haya número.

### Pruebas cambiadas

- `secundarias` y `extremos`: archivos nuevos, con `helpers/extremos.mjs`.
- `contacto`, orden de campos: los avisos pasan antes del mensaje.
- `formulario`, avisos: se exigían tras el mensaje y ahora entre el medio de respuesta y el mensaje.
- `contacto`, «confirmar no mueve nada»: conservar el alto era la decisión reemplazada. Ahora exige
  confirmación a la vista y con foco, bloque de su alto y hueco no mayor que una sección, en cinco
  anchos y tres páginas. Se mantiene el salto cero al llegar con una situación. Se agregan relleno de
  avisos y borde derecho de Contacto.
- `rediseno`, 404 y 500: se exigían cuatro enlaces y el llamado. Ahora un solo botón, las áreas y
  Contacto una vez cada una y sin cierre.
- `pantalla-sesion`, ingreso: se exigía «Cloudflare Access». Ahora el texto nuevo y que no se nombre.

### Evidencias

- `reports/excelencia-visual/ciclos/8/rojo.log`: las pruebas en rojo. Las de la segunda ronda se
  comprobaron volviendo el código fuente al estado anterior.
- `reports/excelencia-visual/ciclos/8/` con `sitio/`, `estados/`, `extremos/`, `vacio/` y
  `verificar.log`. `capturas.mjs` genera estados y casos.

## Ciclo 9: panel

Quien entra de vez en cuando ve dónde está, si guardó y qué se publicará.

### Decisiones

- Un solo estado por entrada, calculado con su estado guardado y `/api/admin/cambios`. El resumen
  cuenta «En el sitio» y «Por publicar».
- Junto al texto del área va la regla de las viñetas y una muestra con `situaciones` y
  `nombreDeSituacion`. Solo cuenta la primera lista, y si hay más viñetas la muestra lo dice.
- «Guardando…» y «Guardado» en el botón pulsado, y una línea que dice si hay algo sin guardar.
- Índice en Portada, rótulos por fila y casillas de 44 px.
- Proveedores e identificadores plegados en «Detalle técnico».
- No se agregó el antes y ahora en Publicar: la API no dice qué versión está en el sitio y deducirlo
  del historial podía mostrar algo falso. Queda pendiente.
- Vista previa al lado desde 66 rem de columna, medida en letras para que el texto ampliado vuelva
  al botón. Barra de guardar baja en el teléfono y los avisos sobre ella.
- Reportes muestra el número anterior si es menor que 20 o la cifra se multiplicó por más de 4.

### Pruebas cambiadas

- `pantalla-claridad`: archivo nuevo, 10 casos en Chrome y Firefox.
- `pantalla-publicacion`: el identificador y «Cloudflare rechazó la solicitud» se exigían a la vista.
  Ahora se exige que no se vean, el texto sin proveedor, y el original al abrir el detalle.
- `pantalla-usuarios`: «Cloudflare Access» se exigía a la vista. Ahora plegado.
- `pantalla-layout`: el editor no podía pasar de 68 rem bajo 100 rem de ventana. Con la previa al
  lado desde 1440 px, ahora puede llegar a 94 desde ese ancho. Los campos siguen con tope de 44 rem.
- `pantalla-datos` y `pantalla-marca`: casos nuevos, sin quitar ninguno.

### Evidencias

- `reports/excelencia-visual/ciclos/9/rojo.log`: las pruebas nuevas en rojo antes de implementar.
- `npm run verificar`: todo correcto, 1218 pruebas en navegador.
- `reports/excelencia-visual/ciclos/9/` con `antes/`, `despues/`, `comparacion/` y `verificar.log`.
  `capturas.mjs` genera pantallas, estados y texto al 175 %.

## Ciclo 10: pulido

Dejar terminado lo que ya funciona, sin cambiar la dirección, las secciones ni los textos aprobados.

### Decisiones

- Se resolvieron las observaciones de la auditoría marcadas para este ciclo, también las de los
  ciclos 8 y 9. El único texto nuevo es «También puedes ir a», además de «Recargar» y «Situaciones
  que mostrará el sitio».
- Al guardar se conserva el aviso flotante, que las pruebas exigen. Con la vista previa al lado sale
  bajo los campos, sin taparla ni tapar el menú, y la línea de estado calla para el lector.
- El punto de interés de la portada llega a la foto de computador desde una hoja generada. El centro,
  50 y 50, se trata como no elegido.
- En la revisión a mano apareció un defecto anterior: entre 44 y 64 rem la portada partía los datos y
  los pasos en dos columnas de 120 px y cortaba palabras. Se quitó esa regla.
- Con datos extremos se corrigieron títulos, nombres y direcciones sin espacios, que ensanchaban
  tablas y reportes, y las cifras largas del eje del gráfico, que se cortaban.
- No se agregó ninguna animación ni librería, ni se quitó ninguna: todas tienen propósito.

### Movimiento

| Qué se mueve                                            | Para qué                    | Duración                         | Con movimiento reducido  |
| ------------------------------------------------------- | --------------------------- | -------------------------------- | ------------------------ |
| Color de enlaces y botones, escala a 0,98 al presionar  | Respuesta al gesto          | 150 ms                           | Sin transición ni escala |
| Alto, sombra y borde del encabezado                     | Compactarlo al bajar        | 220 ms                           | Instantáneo              |
| Entrada del submenú de Áreas y del menú del teléfono    | Decir de dónde salen        | 150 ms, sin ella con teclado     | Instantáneo              |
| Signo más de áreas y preguntas, flecha de una situación | Estado y destino            | 150 ms                           | Instantáneo              |
| Indicador de envío                                      | Avisar que se está enviando | 0,8 s por vuelta, solo al enviar | Detenido                 |
| Línea de avance del artículo                            | Cuánto falta                | Sigue al desplazamiento          | No se muestra            |
| Barra lateral y panel del teléfono                      | Plegar y abrir              | 180 ms                           | Instantáneo              |
| Botones del panel                                       | Respuesta al gesto          | 150 ms                           | Sin transición           |

El encabezado se midió a 390 y 1440: 14 recálculos en 220 ms, menos de 1 ms en total, y el contenido
no se mueve. Se mantiene (`ciclos/10/encabezado-antes.txt`).

### Saltos de contenido

CLS con red lenta simulada.

| Página                   | 390 antes | 390 después | 1440 antes | 1440 después |
| ------------------------ | --------- | ----------- | ---------- | ------------ |
| Portada                  | 0         | 0           | 0          | 0            |
| Áreas                    | 0         | 0           | 0          | 0            |
| Un área                  | 0         | 0           | 0          | 0            |
| Equipo                   | 0         | 0           | 0          | 0            |
| Artículos                | 0         | 0           | 0          | 0            |
| Un artículo              | 0         | 0           | 0          | 0            |
| Contacto                 | 0         | 0           | 0          | 0            |
| Panel, resumen           | 0,0406    | 0,005       | 0,0017     | 0,0017       |
| Panel, artículos         | 0,0461    | 0,0093      | 0,0017     | 0,0017       |
| Panel, áreas             | 0,046     | 0,0092      | 0,0015     | 0,0015       |
| Panel, editor de área    | 0,0406    | 0,0045      | 0,0306     | 0,0017       |
| Panel, editor de portada | 0,0406    | 0,0044      | 0,0017     | 0,0017       |
| Panel, imágenes          | 0,1447    | 0,0043      | 0,1538     | 0,0017       |
| Panel, publicar          | 0,0442    | 0,0078      | 0,0018     | 0,0018       |
| Panel, usuarios          | 0,4401    | 0,0042      | 0,0829     | 0,0017       |

Las páginas públicas ya estaban en 0. En el panel saltaban el menú antes de pasar a su diálogo y las
listas de imágenes y usuarios, que se dibujaban por partes. El resto a 390 es el renglón «Ingreso
simulado», que solo existe en local, y no se reservó.

### Detector

El detector automático de diseño corrió sin red y sobre una copia. Sitio compilado: 9 avisos, código 2. Plantillas,
panel y hojas: 0 avisos, código 0. No se repitió la pasada renderizada de la crítica, así que el largo
de línea y las líneas huérfanas no se volvieron a medir.

| Aviso                                   | Cantidad                 | Clasificación                                                                                                               |
| --------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `nested-cards`                          | 7 páginas con formulario | Decisión: son los estados del envío y el bloque de avisos dentro de la tarjeta. Al confirmar, la tarjeta queda transparente |
| `cramped-padding` en `.preguntas-lista` | 1                        | Falso positivo: cada pregunta trae su propio aire                                                                           |
| `aphoristic-cadence` en la portada      | 1                        | Contenido del propietario                                                                                                   |

Los 27 `side-tab` de la crítica ya no aparecen.

### Pruebas cambiadas

- `unit/portada-imagen`: un caso nuevo para el punto de interés, sin quitar ninguno.
- Archivos nuevos: `e2e/pulido`, `e2e/pantalla-pulido`, `e2e/saltos` y `helpers/saltos.mjs`.

### Lo que detectó la primera verificación

Cinco archivos en rojo (`ciclos/10/verificar-primera.log`), todos por cambios de este ciclo. No se
tocó ninguna prueba existente.

- Guardar una entrada nueva fallaba: se buscaba la línea de estado en una vista ya retirada.
- El umbral del índice del artículo en media pantalla marcaba el apartado siguiente. Quedó en 0,46.
- El margen nuevo del botón acercaba el menú a la marca a 768. Ahora los enlaces van algo más juntos.

### Evidencias

- `reports/excelencia-visual/ciclos/10/rojo.log`: pruebas en rojo antes de cada arreglo. `saltos` del
  sitio nació en verde porque las páginas públicas no saltaban.
- En la misma carpeta, `sitio/`, `panel/`, `estados/`, `comparacion/`, `peor-caso/`, `detector/`,
  `cls-antes.json`, `cls-despues.json` y `verificar.log`.

## Ciclo 11: auditoría final

Revisar el sitio completo de punta a punta, medirlo y corregir lo encontrado.

### Decisiones

- Se hicieron las 18 correcciones aprobadas. No se hizo lo de «No se hacen» del encargo.
- La portada no pasó de su tope de alto: en computador el formulario comparte filas para recuperar lo
  que ocupan el orden nuevo y los avisos a todo el ancho.
- En el teléfono la portada mide 24 px más, por «Ingresar» en la línea final del pie.
- El aviso de fallo del navegador es propio. El mensaje del servidor no se tocó.
- Las viñetas de las listas siguientes conservan su nota, que solo aparece cuando corresponde.
- El botón vacío de `formulario-fallo-390-completa` era de la captura: en Chrome y Firefox la barra se
  ve bien y se oculta tras fallar el envío.
- La revisión a mano mostró tres defectos que se corrigieron: al imprimir, la barra fija se
  repetía en cada hoja y el pie salía ilegible; con colores forzados todas las secciones del panel
  parecían elegidas; y sin JavaScript en computador el encabezado fijo tapaba la lectura.

- Sin JavaScript en computador las áreas siguen listadas abiertas en el encabezado. Ya no se fija,
  pero queda alto.
- Con una carpeta temporal de ruta larga, Chrome no abre en las pruebas anidadas. La verificación se
  corrió con una ruta corta.

### Rendimiento

Red «Slow 4G» y procesador cuatro veces más lento, primera visita, mediana de tres corridas. La
vista previa local no comprime, así que se repitió comprimiendo el texto para acercarse a Cloudflare.
CLS y TBT quedaron en 0 en todos los casos.

| Página        | LCP sin comprimir | LCP comprimido | Peso sin comprimir | Peso comprimido | Pedidos |
| ------------- | ----------------- | -------------- | ------------------ | --------------- | ------- |
| Portada 390   | 3,08 s            | 2,70 s         | 271 KB             | 141 KB          | 23      |
| Área 390      | 3,05 s            | 2,59 s         | 227 KB             | 114 KB          | 19      |
| Artículo 390  | 3,01 s            | 2,57 s         | 199 KB             | 102 KB          | 17      |
| Contacto 390  | 2,35 s            | 1,91 s         | 208 KB             | 97 KB           | 17      |
| Portada 1440  | 3,36 s            | 2,96 s         | 376 KB             | 246 KB          | 28      |
| Área 1440     | 3,09 s            | 2,61 s         | 241 KB             | 128 KB          | 19      |
| Artículo 1440 | 3,05 s            | 2,60 s         | 216 KB             | 119 KB          | 18      |
| Contacto 1440 | 2,36 s            | 1,92 s         | 208 KB             | 97 KB           | 17      |

La meta de LCP de 2,5 s solo se cumple en Contacto. La de CLS se cumple. Pesan las fuentes, 57 KB en
cuatro pedidos, y la hoja de estilos antes del primer pintado. No se comprobó en el sitio publicado.

La referencia de `antes/` se midió sin frenar la red y solo en la portada. Medida igual, el LCP pasó
de 60 a 60 ms a 390 y de 76 a 88 ms a 1440, y la hoja de estilos de 64 a 86 KB sin comprimir.

La regresión visual da las ocho vistas distintas de las referencias oficiales, como se esperaba del
rediseño, y ninguna diferencia entre dos corridas del estado actual. Las referencias no se tocaron.

### Pruebas cambiadas

- `e2e/pie` y `e2e/pulido`: «Ingresar» pasó de la lista legal a la línea final.
- `e2e/comunes` y `e2e/ancho-portada`: la línea final del pie ya no es un párrafo suelto.
- `e2e/pulido`: en la portada ancha los avisos van bajo el medio de respuesta, a todo el ancho.
- `e2e/contacto` y `e2e/formulario`: la segunda columna abre con lo que pasa después de enviar.
- `e2e/pantalla-claridad`: texto nuevo de la ayuda de las viñetas.
- `e2e/ruta-escritorio`: alto del teléfono, 4334 en Chrome y 4287 en Firefox. Las cajas no cambiaron.
- `e2e/rediseno`: el tope de aire vuelve a 48 px, sin margen de redondeo.
- `e2e/rediseno`: la animación del desplegable se lee en el mismo clic. En GitHub terminaba antes de
  leerla y la prueba falló sin que hubiera un defecto.
- Archivos nuevos: `e2e/correcciones`, `e2e/pantalla-correcciones` y `e2e/temporales`.
- `e2e/consentimiento`: un caso nuevo a 320 px.

### Evidencias

En `reports/excelencia-visual/ciclos/11/`: `rojo.log`, `visual.txt`, `rendimiento*.{txt,json}`,
`remates/` (impresión, colores forzados, texto al 200 %, sin JavaScript y recorrido), `sitio/`,
`panel/`, `estados/`, `comparacion/` y `verificar.log`.
