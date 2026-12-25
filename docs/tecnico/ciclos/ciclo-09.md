# Ciclo 09: maqueta ficticia, envío real y revisión

- Identificador: CICLO-09
- Fecha: 2026-12-24
- Base: `feat/ciclo-08`. Rama: `feat/ciclo-09`.
- Estado: Aprobado localmente por el líder técnico. Pendiente de commit, CI y publicación por el propietario.
- Papeles: líder técnico (dirige y audita), implementador y explorador.

## Objetivo

Dejar la maqueta presentable y probable por una persona no técnica: contenido ficticio, formulario
que envía correo, panel y accesibilidad entendibles, subdominio listo para publicar y el producto
verificado, incluida la carga y un diagnóstico de seguridad.

## Decisiones del propietario

- P-001: el botón queda "Agenda tu consulta". Difiere de RF-01 ("Contáctanos") por decisión suya.
- P-002: el nombre queda "Abogados Litigantes".
- P-003: la frase de privacidad sobre los registros queda igual, aunque el código anota además el
  código de estado HTTP. No son datos personales.
- RF-27 pedía los derechos a nombre del Estudio; quedan a nombre de Dinovance.

Decisiones posteriores, del 2026-12-24:

- "Contacto" sale del menú porque el botón "Agenda tu consulta" ya lleva ahí (RF-13; RNF-05 se
  mantiene). El pie agrega "Formulario de contacto" y el botón marca la página actual en `/contacto`.
- Se quita el texto "recibe datos de tu conexión" bajo el mapa y los videos (RF-12, RF-22, RNF-17).
  Siguen sin cargar hasta el clic y `/privacidad` lo explica.
- Se descartó una propuesta de columnata y fondo desenfocado. Después el propietario aprobó la
  dirección «una conversación con tu abogado» y pidió llevarla a todas las páginas.
- Al rehacer los documentos 15, 16 y 17: donde la guía dice "Abra Contacto" debe decir "Pulse Agenda
  tu consulta", y las capturas del encabezado, el pie y el mapa cambian.

## Rediseño y preparación para publicar

- **Sitio:** la dirección aprobada en todas las rutas, con la composición descrita en el
  [sistema de diseño](../sistema-de-diseno.md). Un solo nombre para la acción: «Agenda tu consulta».
- **Panel:** punto de interés de la portada, foto de «Quiénes somos», pasos y líneas posteriores al
  envío; fotos de área y entrevista opcionales.
- **Publicación:** límites de peso de imagen, datos para buscadores y redes, y un seguro que impide
  publicar datos de ejemplo. Ver [SEO](../seo.md) y [fotografías](../fotografias.md).
- **Fallo de `axe is not defined` en Firefox:** la prueba inyectaba axe y lo ejecutaba en pasos
  separados; si la página se recargaba entre ambos, como puede hacer el servidor de desarrollo, axe
  desaparecía. Ahora va en un solo paso, con una prueba que provoca la recarga.

Resultado tras el rediseño (2026-12-24): `npm run verificar` correcto, con 584 pruebas unitarias y
464 en navegador; Lighthouse móvil 100 en rendimiento, accesibilidad y buenas prácticas en seis
rutas, CLS 0; JMeter con 600 usuarios, 49.400 solicitudes en 60 s, 0 errores y p95 de 511 ms.

La prueba del panel falló una vez en la auditoría (`StaleElementReferenceError`): Astro recargaba la
muestra mientras se leía. Ahora esa referencia caducada, y solo ella, se reintenta en el mismo plazo.

Los fallos intermitentes de `muestra` venían de que cada vista previa reescribe `src/generado` y
recargaba su servidor de desarrollo. Ahora corre sobre una copia, y PE-18 repite solo si hubo recarga.

## Hallazgos y resultado

| ID        | Prioridad | Hallazgo o pedido                                                    | Resultado                                             |
| --------- | --------- | -------------------------------------------------------------------- | ----------------------------------------------------- |
| H-01      | P1        | `verificar` fallaba por revisar `Documentacion/`                     | Carpeta excluida de las herramientas                  |
| H-02      | P2        | 20 avisos de dependencias                                            | 6, todos de pruebas; 0 sin desarrollo                 |
| H-03      | P2        | La sección de contacto no llevaba al formulario                      | Botón "Contáctanos", luego "Agenda tu consulta"       |
| H-04      | P3        | El pie repetía la dirección y tenía el año fijo                      | Corregido                                             |
| H-05      | P3        | Título de relacionados del tamaño del de sección                     | Corregido                                             |
| H-06      | Hipótesis | El menú quedaba abierto al ensanchar con texto ampliado              | Confirmado y corregido                                |
| H-07      | Pedido    | Contenido ficticio en lugar del relleno                              | Hecho; fuera de los datos para buscadores             |
| H-08      | P3        | Documentación desactualizada                                         | Corregida                                             |
| H-09      | Pedido    | Envío real por Resend y WhatsApp definitivo                          | Hecho; sin probar con Resend real                     |
| H-10      | Pedido    | Créditos de Dinovance y subdominio                                   | Hecho; sin publicar                                   |
| H-11      | Pedido    | Panel poco entendible                                                | En español, con grupos y ayudas                       |
| H-12      | Pedido    | No se entendía para qué sirve `/muestra`                             | Explicado                                             |
| H-13      | Pedido    | Carga con más de 500 usuarios                                        | 600 usuarios en local, 0 errores                      |
| H-14      | Pedido    | Accesibilidad con demasiadas opciones                                | Tres controles en un menú no modal                    |
| H-15      | P2        | No se sabía qué campos son obligatorios                              | Indicación al empezar                                 |
| H-16      | P2        | Los errores no se retiraban al corregir                              | Corregido                                             |
| H-17      | Pedido    | Reglas de UX/UI                                                      | [UX/UI](../ux-ui.md) y `AGENTS.md`                    |
| H-18      | Pedido    | Brechas de pruebas                                                   | Ver [pruebas](../pruebas.md#ciclo-09)                 |
| H-19      | Pedido    | Diagramas del estado real                                            | Cuatro en `docs/tecnico/diagramas/`                   |
| H-20      | Pedido    | Trazabilidad                                                         | En [pruebas](../pruebas.md)                           |
| Regresión | P2        | El contenido nuevo movía el artículo al cargar la fuente (CLS 0,238) | Precarga de fuentes; CLS 0                            |
| SEC-000   | Pedido    | Diagnóstico de seguridad                                             | [Seguridad](../seguridad.md#diagnóstico-del-ciclo-09) |

## Avances

- La maqueta tiene contenido ficticio completo y el formulario puede enviar correo.
- Accesibilidad, panel y catálogo se entienden sin conocimientos técnicos.
- Subdominio configurado, pasos de publicación escritos y diagramas del estado real.

## Pruebas ejecutadas

| Comprobación                  | Antes         | Después  |
| ----------------------------- | ------------- | -------- |
| Pruebas unitarias             | 483           | 517      |
| Pruebas en navegador          | 375           | 413      |
| API: solicitudes y aserciones | 32 y 122      | 32 y 122 |
| `npm audit` / sin desarrollo  | 20 / sin dato | 6 / 0    |

`npm run verificar`: antes fallaba en este equipo (H-01); después, correcto.

**Lighthouse móvil local** (13.9.1, mediana de 3). Rendimiento, accesibilidad y buenas prácticas:
100 en `/`, área, artículo, contacto y perfil. SEO 66 a 69 por el `noindex`. CLS 0 en las cinco.
LCP 1.211 a 1.368 ms; en el ciclo 08, `/` 1.248 ms y `/contacto` 1.224 ms (hoy 1.362 y 1.211).

**Carga con JMeter 5.6.3** (AMD Ryzen 7 5800X, Java 21): 600 usuarios, 49.121 solicitudes en 60 s,
820 por segundo, 0 errores, p50 339 ms, p95 502 ms, p99 583 ms. Mide este computador, no
Cloudflare.

**Regresión visual:** 8 referencias (240 KB) en `tests/visual/referencias/`; dos corridas seguidas
sin diferencias. Antes se comprobó que falla al alterar una referencia.

**Seguridad:** Nmap, `npm audit`, Gitleaks, Semgrep y ZAP sobre instancias propias.

## No ejecutadas, y por qué

- Publicación en Cloudflare y Access: la hace el propietario.
- Envío real por Resend: necesita su cuenta y su clave.
- Integración continua sobre estos cambios, incluida la subida de capturas: no hay commit ni push.
- Lector de pantalla, teléfonos reales y pruebas con personas.
- Denegación de servicio, fuerza bruta y pruebas sobre lo publicado: fuera de alcance.

## Dónde hubo TDD y dónde no

- **Rojo y luego verde:** H-01, H-03 a H-07, H-09 a H-12, H-14 a H-16, precarga de fuentes y
  comparación de imágenes. En H-04, el año fijo no se podía ver fallar durante 2026.
- **Cobertura que pasó a la primera:** `svgo`, 430 px, horizontal, 503 y reintento, y las pruebas
  añadidas por el diagnóstico de seguridad.
- **Demostrado sin prueba permanente:** captura al fallar (fallo provocado y retirado) y SEC-001.
- **Sin prueba:** documentos, diagramas, plan de JMeter y paso nuevo de la integración continua.

## Pendientes

- **P0:** antes de publicar con las claves de Resend, activar Access (SEC-001).
- **P1:** primera publicación y envío real; Turnstile y límite de solicitudes; prueba con el
  cliente; reemplazar todo dato ficticio antes de producción.
- **P2:** CI de este ciclo; lector de pantalla
  y teléfonos; panel en línea.
- **P3:** textos en inglés del panel; avisos de Newman; formulario de ejemplo de `/muestra` sin
  `method`; revisar la integración de los separadores U+2028 en el nombre.

## Cambios en pruebas existentes

Contenido y textos esperados (contenido ficticio, WhatsApp, subdominio, botones del panel y del
menú de accesibilidad); prueba del pie por rótulos; espera añadida a dos pruebas intermitentes del
menú; exención de `.break-all` en la medición de palabras cortadas; identificador PU-22 a RNF-04; y
esperas fijas reemplazadas por condiciones. No se borró ni se debilitó ninguna comprobación.

## Contradicciones de `Documentacion/` con el código

Menciona Dependabot, que no está configurado, y presenta Turnstile y el panel con GitHub como
activos; hoy son simulado y local. No se modificó esa carpeta.

### Fotos AVIF

Las fotos AVIF subidas en el panel detenían la compilación. Ahora se aceptan (PU-25) si la caja
`ftyp` declara `avif` o `avis`, el archivo está completo y la extensión corresponde. HEIC, los
archivos cortados, los de otra extensión y los de más de 5 MB se siguen rechazando. La salida
publicada conserva las medidas y no lleva metadatos (`tests/e2e/avif.test.mjs`).
