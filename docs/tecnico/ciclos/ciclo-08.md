# Ciclo 08: rediseño visual

- Identificador: CICLO-08
- Fecha: 2026-12-23
- Estado: Implementado. Pendiente de la revisión final del usuario y de la integración.
- Aprobación: el usuario aprobó el alcance. Las fases F1 a F4 se revisaron con capturas durante el
  ciclo.

## Objetivo

Pasar de una maqueta correcta pero genérica a una identidad editorial sobria, sin cambiar el
contenido ni la arquitectura, y sin perder accesibilidad ni velocidad.

## Decisiones

- **Sin Bootstrap ni librerías de animación.** El sistema de diseño propio ya cubría todo y las
  reglas de `diseno.test.ts` (tokens, nada de colores o medidas sueltas) solo se pueden cumplir
  con CSS propio. Una librería sumaría peso y una segunda fuente de valores visuales.
- **Hero tipográfico, sin foto inventada.** No hay fotografías ni logo reales del Estudio. La
  portada compone con tipografía y un índice numerado de áreas. Si el Estudio sube una imagen de
  portada, la usa con medidas reservadas y carga prioritaria.
- **Sin banner de cookies.** El sitio no instala cookies ni usa almacenamiento al cargar; un
  banner sin nada que consentir solo añadiría ruido. El inventario real está en
  `/privacidad#cookies`, con una única excepción: la clave de preferencias del panel de
  accesibilidad, que se guarda solo si la persona cambia algo.
- **Sin filtros para daltónicos.** No ayudan a las personas con daltonismo y distorsionan los
  colores. Se resuelve de raíz con WCAG 1.4.1: ninguna información depende solo del color (menú
  activo subrayado, errores con icono y texto, enlaces subrayados en los textos). Lo comprueba una
  prueba.
- **Preferencias aplicadas antes del primer pintado, sin script en línea.** La política de
  contenido no admite `unsafe-inline`, así que `public/preferencias-accesibilidad.js` se carga
  síncrono en `<head>`. Cuesta una solicitud (unos 170 ms en la simulación móvil de Lighthouse).
- **Aparición de secciones solo con CSS** (`animation-timeline: view()`), con contenido visible si
  no hay soporte, con movimiento reducido o con "Detener animaciones". La sección que asoma en el
  primer pantallazo no se anima: Lighthouse la medía translúcida.
- **Dorado solo como detalle.** Filetes, etiquetas y números; nunca en botones. `acento-inverso`
  para fondos marinos.

## Cambios por fase

- **F1, tokens y tipografía.** Paleta cálida (`superficie-suave` #faf8f4, `borde` #e6e1d6,
  `acento-inverso` #c9a96a), `titulo-1` hasta 4,5 rem, Fraunces con eje óptico en titulares,
  clase `.etiqueta` y más aire entre secciones.
- **F2, encabezado.** Fijo, con estado compacto (80 a 64 px) detectado con `IntersectionObserver`,
  `scroll-padding-top`, marca con filete dorado, acción "Agenda tu consulta" y menú móvil con
  `<dialog>`.
- **F3, portada y listados.** Hero editorial, áreas como lista numerada, retratos 4:5 con
  monograma, testimonios y artículos con tratamiento editorial, base común de tarjetas y campo
  opcional `imagenHero` en el panel.
- **F4, pie y cookies.** Pie en cuatro columnas, QR solo en contacto, botón flotante dentro de un
  landmark y sección `#cookies`.
- **F5, contacto y errores.** Formulario en un panel, indicador de envío, mensajes específicos por
  código (413, 415, 429, 500, 503, 504 y respuestas que no son JSON), `Aviso` con icono, página de
  error común (`PaginaError`) y la 500 con el enlace real a WhatsApp. En móvil, los retratos sin
  foto son compactos.
- **F5b, panel de accesibilidad.** Tamaño del texto (100 a 175 %), alto contraste, espaciado de
  lectura, subrayado de enlaces, detener animaciones, foco más visible y restablecer.
- **F6, movimiento.** Aparición de secciones y microinteracciones sutiles (botones, enlaces, flecha
  de áreas).

## Pruebas

| Comprobación                                   | Antes                                      | Después                                       |
| ---------------------------------------------- | ------------------------------------------ | --------------------------------------------- |
| Pruebas unitarias                              | 429                                        | 477                                           |
| Pruebas en navegador                           | 291                                        | 336                                           |
| axe en 11 páginas, 390 y 1440 px (violaciones) | 22                                         | 0                                             |
| axe con alto contraste, 390 y 1440 px          |                                            | 0                                             |
| axe con texto al 175 % a 320 px (11 páginas)   |                                            | 0, sin desbordamiento                         |
| Lighthouse móvil `/`                           | 100 / 100 / 100 / 69, LCP 941 ms, CLS 0,02 | 100 / 100 / 100 / 69, LCP 1.248 ms, CLS 0,018 |
| Lighthouse móvil `/contacto`                   | 100 / 100 / 100 / 66, LCP 926 ms, CLS 0    | 100 / 100 / 100 / 66, LCP 1.224 ms, CLS 0     |

Las cuatro cifras de Lighthouse son rendimiento, accesibilidad, buenas prácticas y SEO. El SEO de
69 y 66 viene del `noindex` de la maqueta, igual que antes. Los 22 avisos previos de axe eran la
regla `region` (botón de WhatsApp fuera de un landmark).

El LCP subió unos 300 ms en la simulación móvil: unos 170 ms por el script de preferencias, el
resto por el CSS más grande. Sigue lejos del umbral de 2,5 s. La fuente Fraunces con eje óptico
pesa 67 kB (latín) frente a unos 36 kB sin él, y se descarga solo si la página la usa; medido sin
ese eje, el LCP cambia menos de 20 ms.

Pruebas nuevas: contraste de los pares nuevos y del alto contraste (7:1), preferencias
(`tests/unit/accesibilidad.test.ts`), mensajes del formulario por código
(`tests/unit/contacto-cliente.test.ts`), esquema de la imagen de portada, encabezado fijo y menú
móvil (`portada.test.mjs`), hero y listados (`paginas.test.mjs`, `limites.test.mjs`), panel de
accesibilidad (`preferencias.test.mjs`), no depender solo del color (`accesibilidad.test.mjs`) y
aparición de secciones (`movimiento.test.mjs`).

Cambios en pruebas existentes, todos por el diseño aprobado: los botones del hero, el QR solo en
contacto, el texto en mayúsculas de las etiquetas, el mensaje ante respuestas que no son JSON y la
espera de la animación del panel del menú.

Capturas en `docs/tecnico/ciclos/ciclo-08/capturas/` (`antes` y `despues`).

## Texto ampliado: legibilidad a 320 px

Con el texto al 175 % a 320 px no había desbordamiento, pero la lectura era mala: la marca se
partía, las palabras se cortaban letra a letra y las rejillas seguían en varias columnas. Causa:
las consultas de medios (`md:`, `lg:`) miden la pantalla, no el tamaño de letra, y con la raíz al
175 % cada columna quedaba en unos 40 px.

Corrección: las rejillas y los quiebres de la interfaz usan consultas de contenedor. `body` es el
contenedor (`@container`), los quiebres `@xs`, `@sm`, `@md` y `@lg` se declaran en `global.css`
(18, 40, 48 y 64 rem) y miden el ancho útil en rem, así que al ampliar el texto las columnas pasan
a una sola antes. Además: los titulares usan `cqi` en su `clamp`, el menú móvil y el encabezado
sin JavaScript reaccionan al contenedor, y los rellenos de avisos, formulario y botones se reducen
cuando el espacio es poco.

Prueba (falló antes del cambio, 3 casos × 12 rutas × 2 navegadores): `preferencias.test.mjs`,
"el texto al N % a X px todo se puede leer". A 320 px con 175 %, a 390 px con 150 % y a 768 px con
175 %, en las 11 páginas ninguna palabra se corta, ningún bloque de texto (títulos, párrafos,
listas, etiquetas) queda más angosto que 12 caracteres o que su propio texto, la marca ocupa una
línea y no hay desbordamiento horizontal. Los enlaces y botones se miden solo por palabras
cortadas, porque pueden ocupar el ancho de su texto. Capturas: `capturas/despues/texto-175-inicio-320.png`,
`texto-175-areas-320.png` y `texto-175-contacto-320.png` (revisadas a ojo: palabras enteras, una
columna, marca en una línea).

El script de preferencias sigue como archivo externo y síncrono. Se evaluó dejarlo en línea con su
hash en la CSP, pero Astro solo calcula hashes de lo que procesa, no de `is:inline`, y habría que
mantener el hash a mano cada vez que cambie el script. No se hizo; el costo sigue siendo unos
170 ms de LCP simulado, lejos del umbral de 2,5 s.

## Auditoría de UX

Medido con Selenium en Chrome a 390 y 1440 px sobre 9 páginas (script de la sesión, sin
versionar), más lo ya medido en el ciclo.

| Ley                   | Evidencia                                                                                                                                                                                                                                       | Resultado |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Fitts                 | Todos los controles visibles miden al menos 44 px (`min-h-toque`, 2,75 rem); la única excepción medida es el campo trampa, oculto a personas. Los botones flotantes quedan en esquinas del pulgar y se apartan al enfocar contenido.            | Cumple    |
| Hick                  | El menú tiene 4 enlaces y una llamada a la acción; el pie agrupa en 4 columnas; el formulario no pide más que nombre, un contacto, tipo, mensaje y consentimiento.                                                                              | Cumple    |
| Jakob                 | Marca a la izquierda que lleva a inicio, menú en hamburguesa en teléfono, pie con datos legales, formulario con etiquetas visibles, migas de pan.                                                                                               | Cumple    |
| Miller                | Listas de 3 áreas, 3 valores, 3 artículos y 5 preguntas; columnas del pie de 3 a 4 elementos; las preguntas están plegadas.                                                                                                                     | Cumple    |
| Prägnanz y Gestalt    | Una rejilla y un patrón de tarjeta compartidos; secciones separadas por espacio y filetes, no por cajas; proximidad entre título, texto y enlace.                                                                                               | Cumple    |
| Von Restorff          | Un solo botón primario por vista (medido: 0 o 1 por página; 0 en listados) y el acento dorado reservado a numeración y filetes.                                                                                                                 | Cumple    |
| Posición serial       | El menú abre con Áreas y cierra con la llamada "Agenda tu consulta"; el pie termina en los avisos legales; la portada termina en contacto.                                                                                                      | Cumple    |
| Estética y usabilidad | Tipografía serif y sobria, contraste alto (axe 0 violaciones, también en alto contraste), movimiento solo de revelado y reducible.                                                                                                              | Cumple    |
| Doherty               | La API responde en unos 20 ms en local y p95 156 ms bajo 50 conexiones; el botón muestra estado de espera; LCP simulado 1,2 s en móvil.                                                                                                         | Cumple    |
| Pareto                | Los tres caminos que importan (ver áreas, conocer al equipo, contactar) están en el menú y en la portada sin desplazarse mucho; el panel de accesibilidad queda aparte.                                                                         | Cumple    |
| Tesler                | La complejidad se absorbe en el sistema: el teléfono se normaliza, el panel de accesibilidad recuerda la elección, el formulario explica cada error junto a su campo.                                                                           | Cumple    |
| Postel                | El servidor normaliza el teléfono (acepta espacios y prefijo +56), recorta espacios del nombre y del correo, trata un campo vacío como ausente y devuelve mensajes claros por campo; es estricto con tipos, largos, saltos de línea y orígenes. | Cumple    |

Sin fallos baratos que corregir. Observaciones que pasan a pendientes: medir con personas reales
si "Agenda tu consulta" y "Escríbenos por WhatsApp" compiten en la portada, y probar el menú en
teléfonos reales.

## Verificación de producto (F8)

- Seguridad: `tests/e2e/seguridad-sitio.test.mjs` (encabezados y CSP en todas las rutas, panel
  inexistente con 16 variantes de ruta y dos métodos, sin cookies y regla `Secure; HttpOnly;
SameSite=Strict` para cualquiera que se añada, páginas de error sin trazas), y en
  `preferencias.test.mjs` un almacenamiento manipulado (JSON roto, claves ajenas, `"><script>`,
  `url(...)`, `expression(...)`) no llega al DOM. Esas dos pruebas ya pasaban al escribirlas: el
  código ya se defendía, y quedan como protección. Hallazgo: las redirecciones de barra final las
  genera el servidor sin los encabezados de `_headers`; sin cuerpo útil. Ver `docs/tecnico/seguridad.md`.
- Administración en producción: decisión 0003 (`docs/tecnico/decisiones/0003-administracion-en-produccion.md`).
- Indexación: `robots.txt` generado desde `src/lib/robots.ts`, bloqueo de rastreadores de IA,
  `X-Robots-Tag` mientras haya maqueta; `tests/unit/robots.test.ts` e `indexacion.test.mjs`.
- Recorridos de extremo a extremo en Chrome y Firefox, con y sin JavaScript:
  `tests/e2e/recorridos.test.mjs` (20 pruebas).
- API: `postman/contacto.postman_collection.json` pasa a 27 solicitudes y 116 aserciones, con
  validación por campo, 405 para PUT y DELETE, panel inexistente, robots.txt y una prueba de
  encabezados y ausencia de cookies sobre cada respuesta.
- Carga: JMeter no está instalado (ni Java) y no se instaló. Se dejó `tests/carga/plan.jmx` (XML
  bien formado, sin ejecutar) y se corrió `node tests/carga.mjs`: 50 conexiones, 20 s, 8.505
  solicitudes, 425 por segundo, p50 120 ms, p95 156 ms, p99 202 ms, 0 errores (i5-12500H, con el
  servidor y el generador en la misma máquina).

## Intermitencia conocida

La prueba "corta los cuerpos grandes" de `seguridad.test.mjs` falla a veces con 500 en lugar de 413
por el servidor local de vista previa. Pasa al repetirla aislada y no depende de este ciclo.

## Pendientes

- Revisión jurídica de la política de privacidad, las cookies, el aviso legal y los testimonios.
- Fotografías reales (equipo, portada) y logo. La marca es el nombre del sitio en Fraunces.
- Recorrido con lector de pantalla real (NVDA, VoiceOver, TalkBack) y prueba en teléfonos.
- Repetir Lighthouse sobre el sitio publicado.
