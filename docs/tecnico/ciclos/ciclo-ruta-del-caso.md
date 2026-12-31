# La ruta de tu caso

Registro local iniciado el 27 de diciembre de 2026. El sitio parte por la situación de la persona y
una línea bronce une tres paradas: tu situación, quién te atiende y tu consulta.

## Estado

| Bloque                         | Estado                                          |
| ------------------------------ | ----------------------------------------------- |
| 0. Prueba inestable            | Terminado, listo para integrarse por separado   |
| A. La ruta en la portada       | Terminado, aprobado por el propietario a 390 px |
| B. El contexto viaja           | Terminado                                       |
| C. Barra de acción             | Terminado                                       |
| D. Menú y encabezado           | Terminado                                       |
| E. Áreas, equipo y Contacto    | Terminado                                       |
| F. Escritorio y cierre         | Terminado                                       |
| G. Correcciones de la revisión | Terminado                                       |

## Línea base

Las revisiones de código pasaron antes de editar: 1324 pruebas unitarias en 66 archivos, formato,
lint, tipos, búsqueda de claves y dependencias sin vulnerabilidades. Las medidas de partida de la
portada son las del cierre del [ciclo anterior](ciclo-ux-adaptativa.md): 5024 px a 390 y 5832 a 320.

## Bloque 0

El servicio de contacto respondía 413 sin terminar de leer el cuerpo. El motor local cerraba la
conexión mientras el servidor de vista previa seguía escribiendo, y ese corte (`write EPIPE`) se
convertía en 500. En una copia aislada, con diez envíos simultáneos, falló 814 veces de 8000 con
cuerpos de 1 MB y 1 de 8000 con 200 KB. Al leer y descartar el resto, con un tope de 1 MB, no falló
ninguno de 16 000.

El implementador agregó siete pruebas unitarias y vio fallar cinco. La versión final suma un plazo
de cinco segundos, mantiene el 413 si la lectura se corta y no cambia el contrato del servidor. La
prueba no se tocó y `seguridad.test.mjs` pasó 30 ejecuciones seguidas sin reintentos.

En una copia de `main` con solo este bloque pasaron formato, lint, tipos, 1331 pruebas unitarias y
861 de 862 en navegador. La restante, de `salida.test.mjs`, falló porque la copia enlazaba las
dependencias desde otra carpeta y la ruta local quedaba en lo compilado. Con las dependencias
copiadas pasó. No se corrió la búsqueda de claves en la copia porque necesita el historial de Git.

## Bloque A, muestra a 390 px

**Vuelta 1.** El implementador escribió `tests/e2e/ruta-portada.test.mjs`, la vio fallar por falta
de la pregunta y construyó `RutaSituacion.astro`. Las áreas usan `details`, sin JavaScript.

**Vuelta 2.** El líder técnico vio dos defectos en las capturas y los corrigió. Los pasos de «Cómo
trabajamos» tenían los mismos círculos numerados que las paradas, y la pregunta competía en tamaño
con el título principal.

| Medida, Chrome y Firefox                | Resultado      | Límite |
| --------------------------------------- | -------------- | ------ |
| Fin de «Agenda tu consulta» a 390 × 844 | 601 y 607 px   | 611 px |
| Fin de la segunda área a 390 × 844      | 492 y 498 px   | 611 px |
| Alto de la portada a 390                | 4322 y 4275 px | 5300   |
| Alto de la portada a 320                | 5039 y 4903 px | 6300   |
| Desborde horizontal a 320 y 390         | 0              | 0      |

El límite de 611 px es donde empieza el aviso de cookies actual, así que en la primera visita no
tapa la pregunta, las áreas ni las acciones.

**Aprobación.** El propietario aprobó la muestra a 390 px.

**Vuelta 3, cierre.** La primera verificación completa encontró dos fallos.

- _Salto de contenido de 0,014 con conexión lenta._ Con el procesador saturado también ocurría en la
  portada anterior, con 0,012. La barra de desplazamiento aparecía durante la carga y angostaba la
  página 15 px. Además el espacio entre secciones dependía del último bloque y el ancho de los
  botones, de la letra. Se corrigieron las tres causas. Sin saturar el procesador se pasó de 25
  cargas con algún salto, de 25, a ninguna de 30. Con el procesador saturado, de 45 de 45 a 7 de 45,
  todas bajo 0,008 y por la marca del encabezado, que se atiende en el bloque D.
- _Prueba del panel inestable._ `pantalla-diseno` suponía que una imagen estaba en la primera
  página, pero el orden depende de la fecha de creación. Fallaba 1 de cada 6 veces también sin este
  trabajo. Ahora busca la imagen, conserva sus comprobaciones y pasó 12 veces seguidas. Va con el
  bloque 0.

Se intentó `scrollbar-gutter`, pero daba medidas negativas con la barra oculta, y se cambió por
`overflow-y: scroll`.

### Pruebas que describían el diseño anterior

| Prueba                          | Qué exige ahora                                                          |
| ------------------------------- | ------------------------------------------------------------------------ |
| `portada`, anclas               | `/#equipo` en ambos anchos y `/#areas` en escritorio                     |
| `portada`, acciones             | Un solo botón al formulario, y los demás enlaces dentro de la ruta       |
| `paginas`, orden                | El equipo antes de cómo trabajamos, y las mismas áreas en ruta y sección |
| `rediseno`, portada sin foto    | Huecos de 48 px o menos medidos de forma directa a 390                   |
| `rediseno`, una y seis áreas    | Las filas de la ruta a 390 y las tarjetas a 1280                         |
| `recorridos`, entrada a Familia | El enlace visible de la sección de áreas a 1280                          |

`npm run verificar` terminó con «Todo correcto»: 1331 pruebas unitarias y 878 en navegador. Con el
texto tan agrandado que quedan menos de 18 rem, la línea se retira para no cortar palabras. Con una
cuarta área publicada, los botones quedarían bajo el aviso de cookies en la primera visita, y se
atiende en el bloque C. `tsconfig.json` excluye `reports/`, que Git ya ignora.

## Bloque B, el contexto viaja

**Decisión.** Cada situación enlaza a un destino real dentro del formulario, como
`#consulta-familia--pension-de-alimentos`. El navegador baja solo hasta ahí, también sin JavaScript, y
validar un identificador es comprobar que ese destino existe. Nada del fragmento se inserta como HTML,
se guarda en el navegador ni llega al servidor antes de enviar.

| Medida                                            | Antes          | Ahora                        |
| ------------------------------------------------- | -------------- | ---------------------------- |
| De la portada al formulario con área y situación  | No era posible | 2 toques                     |
| WhatsApp con el contexto conocido                 | Nunca          | En portada, áreas y Contacto |
| Situaciones de un área que llevan a su formulario | Ninguna        | Todas, con 44 px o más       |

Una vuelta. `tests/unit/contexto.test.ts` y `tests/e2e/contexto.test.mjs` fallaron primero por falta del
módulo y de los destinos. `npm run verificar` terminó con «Todo correcto»: 1351 pruebas unitarias y 898
en navegador. El líder técnico repitió las 20 del bloque.

Cambiaron `ruta-portada` y `portada`: cada situación debe llevar su propio identificador, y fuera de los
botones principales no puede quedar ningún enlace al formulario sin contexto.

Límites conocidos: el código QR conserva el mensaje base. Una situación escrita con formato en el
panel se ve como texto en la página del área y no como enlace.

## Bloque C, barra de acción

Se midió el flotante de WhatsApp cada 150 px en seis páginas. Tapaba texto en 23 de 36 posiciones de
Privacidad a 390 px y en 11 de 21 a 768. En las páginas de lectura desde 1024 no tapaba nada.

| Ancho          | Decisión                                           |
| -------------- | -------------------------------------------------- |
| Bajo 48 rem    | Barra inferior con «Agenda tu consulta» y WhatsApp |
| De 48 a 64 rem | Ninguno, el encabezado ya ofrece la consulta       |
| Desde 64 rem   | Se mantiene el flotante                            |

La barra se guarda con las acciones de la portada, los campos del formulario y los botones de la
consulta a la vista, con el aviso de cookies o el menú abierto y al escribir. Mira botones y campos
enteros y no bloques, porque con bloques quedaban posiciones sin ninguna acción. No sale con 30 rem de
alto o menos, si ocuparía más de un tercio de la pantalla ni sin JavaScript.

Con cuatro áreas, en la primera visita, «Agenda tu consulta» termina en 595 px en Chrome y 601 en
Firefox, sobre el aviso que empieza en 611. Antes terminaba en 654 y 660. Las filas bajan a 44 px y la
foto cede alto. El texto y los botones del aviso no cambiaron. Con cinco áreas o más esa medida ya no
se cumple.

`npm run verificar` terminó con «Todo correcto» y 924 pruebas en navegador. `comunes`, `consentimiento`,
`portada` y `salida` exigen de la barra lo que exigían del flotante. `rediseno` centra el índice del
artículo antes de tocarlo, porque en la primera pantalla queda bajo la barra hasta bajar un poco.

## Bloque D, menú y encabezado

El panel blanco lateral pasa a pantalla completa en azul marino, con las áreas en serifa sobre la línea
de la ruta y las dos acciones al alcance del pulgar. El punto lleno marca el área que se está viendo.

| Tema         | Decisión                                                                  |
| ------------ | ------------------------------------------------------------------------- |
| Foco         | Con teclado va a «Áreas» y se ve. Con el dedo entra al panel sin recuadro |
| Cierre       | «Cerrar» y Escape. Sin fondo a la vista, tocar fuera ya no existe         |
| Agenda       | En áreas, perfiles y Contacto baja al formulario de la misma página       |
| Poco espacio | Acostado o con texto al 175 % las acciones se alcanzan desplazando        |
| Marca        | Cabe en una línea desde 360 px. A 320 usa dos                             |

La prueba nueva `tests/e2e/menu.test.mjs` falló primero en 17 de 35 casos. `npm run verificar` terminó
con «Todo correcto»: 1355 pruebas unitarias y 961 en navegador. El líder técnico repitió las 37 del menú.

En `portada`, el clic en el fondo se reemplazó por comprobar que no queda página visible detrás. En
`recorridos`, el botón de un área o un perfil debe dejar a la vista el formulario de esa página.

## Bloque E, áreas, equipo, Contacto y títulos

- **Área:** situaciones, quién atiende, consulta y después lo demás. A 390×844 la primera situación
  termina en 767 px o menos en Chrome y 723 en Firefox. La foto cede alto en el teléfono.
- **Perfil:** con una sola área publicada, la consulta y WhatsApp ya la llevan.
- **Contacto:** «Tu consulta: Familia. Pensión de alimentos.» reemplaza a la vista al título del
  formulario. Se hace con `:target`, sin JavaScript. Al cambiar el área, el título vuelve.
- **Correos:** son enlaces con 44 px de alto.
- **Títulos:** «Áreas de práctica», «Equipo de abogados», «Artículos legales» y «Agenda tu consulta con
  un abogado». Los que se escriben en el panel toman su nivel al compilar y los vacíos se quitan.

El resumen de Contacto movía la página en 3 a 10 de cada 15 cargas. Se resolvió ocupando el lugar del
título y precargando dos pesos más de la letra: 0 saltos en 90 cargas en Chrome.

`npm run verificar` terminó con «Todo correcto»: 1370 pruebas unitarias y 995 en navegador. El líder
técnico repitió las 34 de `interiores` y `titulos`. No se cambió ninguna prueba existente.

## Bloque F, escritorio y cierre

Desde 40 rem la portada muestra las tres paradas unidas por la línea, en una columna de 3,5 rem a la
izquierda. Las situaciones enlazan a Contacto en la portada y en `/areas`, y el resto de la tarjeta lleva
al área. Bajo 40 rem la portada no cambió.

Se corrigió además un defecto anterior: en escritorio el tabulador quedaba atrapado en el encabezado y
solo se salía con «Saltar al contenido». `atraparFoco` actuaba con el menú cerrado.

| Criterio                                 | Antes          | Ahora                                |
| ---------------------------------------- | -------------- | ------------------------------------ |
| De la portada al formulario con contexto | No era posible | 2 toques                             |
| Alto de la portada a 390                 | 5024           | 4342 en Chrome y 4295 en Firefox     |
| Alto de la portada a 320                 | 5832           | 5059 en Chrome y 4923 en Firefox     |
| Desborde de 320 a 2560 px                | 0              | 0 en 140 combinaciones por navegador |
| Lighthouse móvil, rendimiento            | 100            | De 98 a 100 en seis rutas            |
| Lighthouse móvil, accesibilidad          | 100            | 100 en las seis                      |
| Desplazamiento acumulado                 | 0              | 0 en las seis                        |
| Peso de la portada, densidad 1,75        | 170 KB         | 155 KB                               |

Lighthouse es la mediana de tres en local. En un teléfono de densidad 3 las fotos son más grandes y la
portada pesa 211 KB, sobre el límite de 200. No hay medida anterior con esa densidad.

`npm run verificar` terminó con «Todo correcto»: 1370 pruebas unitarias y 1014 en navegador. En
`ancho-portada`, el borde común y el ancho de las áreas descuentan la columna de la línea.

## Bloque G, correcciones de la revisión

Un revisor que no escribió el código leyó todos los cambios. No encontró inyección ni
claves. Se corrigió lo siguiente, con una prueba que falló antes en los seis primeros casos:

| Problema                                                            | Corrección                         |
| ------------------------------------------------------------------- | ---------------------------------- |
| Cualquier lista de un área se trataba como situaciones              | Solo cuenta la primera             |
| Con comillas, apóstrofo o puntos suspensivos no se creaba el enlace | Se comparan sin signos             |
| Las marcas de negrita o enlace llegaban al mensaje                  | Se quitan                          |
| Un cuerpo pequeño que deja de llegar no tenía plazo, desde antes    | 5 segundos y respuesta 400         |
| El resumen seguía a la vista al limpiar el formulario o si no cabía | Se oculta                          |
| Un área sin personas ni subtítulo se leía desordenada en escritorio | Una sola columna                   |
| Con texto ampliado, la página podía desplazarse detrás del menú     | Vuelve la regla anterior           |
| Usar «Agenda» en escritorio podía dejar sin foco el cierre del menú | Se ignora si el panel está cerrado |

Los dos últimos se corrigieron por lectura del código y no tienen prueba propia.
