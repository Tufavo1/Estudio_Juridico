# Ciclo 10: elección sobre cookies y primera publicación

- Fecha: 2026-12-25.
- Estado: implementado, verificado en local y auditado. Falta commit y publicación.

## Publicado antes de este ciclo

La maqueta está en <https://mockup-estudio-juridico.dinovance.cl> (commit `fac4a56`), protegida con
Cloudflare Access para cuatro personas invitadas y con envío real por Resend, confirmado por el
propietario.

## Alcance

- Aviso inferior con tres botones iguales: aceptar todas, solo rendimiento y análisis, rechazar. No
  es modal, nada va marcado y no decidir no es aceptar. Se reabre desde el pie.
- La elección se guarda en el navegador seis meses (`consentimiento-cookies`). Solo cambia lo que se
  carga: con todas, video y mapa se muestran solos.
- `permiteAnalisis()` queda lista para contar visitas cuando exista la medición. Hoy no hay ninguna.
- Páginas con `no-transform`, para que Cloudflare no les inserte su script.
- La vista previa ya no rehace la foto de portada.
- Se quitó el video del área Familia: trataba de robos y hurtos.

## Pruebas

`unit/consentimiento.test.ts`, `unit/portada-integracion.test.ts` y `e2e/consentimiento.test.mjs`
se vieron fallar antes de la corrección (la última, sobre el código anterior: 0 de 23).

Para las demás pruebas en navegador, `abrirNavegador` deja guardado el rechazo antes de cargar la
página. La del aviso lo abre sin eso.

| Prueba                | Antes exigía             | Ahora exige                                  |
| --------------------- | ------------------------ | -------------------------------------------- |
| `paginas` PE-19 y F4  | almacenamiento vacío     | solo la clave de la elección                 |
| `preferencias`        | sin claves del menú      | lo mismo, sin contar la clave de la elección |
| `paginas` PE-08       | video en el área Familia | el mismo video en el artículo 2              |
| `configuracion` PU-21 | `_headers` con seguridad | además la caché de páginas y de `/_astro/`   |
| `seguridad-sitio`     | —                        | un solo `Cache-Control` por respuesta        |

## Resultados en línea del 2026-12-25

Medidos por el líder técnico sobre lo publicado, antes de este ciclo.

- 16 rutas en Chrome y Firefox a 320, 390, 768 y 1440: sin desborde, un h1, axe sin hallazgos graves
  ni críticos, imágenes, menú móvil, errores del formulario, mapa, video y WhatsApp correctos.
- Lighthouse móvil, una corrida por ruta en seis rutas: rendimiento 99 a 100, accesibilidad 100,
  buenas prácticas 92 (por el script que inserta Cloudflare), SEO 58 a 61 (`noindex` y `robots.txt`
  detrás de Access), LCP 1,5 a 1,7 s, CLS 0, TBT 0.
- No se hizo carga sobre Cloudflare, para no gastar la cuota gratuita.
- Revisión de seguridad: ver [seguridad](../seguridad.md#revisión-en-línea-del-2026-12-25).

## Resultados locales

Corrida final del 2026-12-25, con el texto definitivo del aviso.

- `npm run verificar`: salida 0. 603 pruebas unitarias y 488 en navegador. API: 32 solicitudes y 122
  comprobaciones sin fallos. `npm audit`: 6 avisos en herramientas de prueba.
- Lighthouse móvil, mediana de 3 en seis rutas, con el aviso a la vista: rendimiento 99 a 100,
  accesibilidad 100, buenas prácticas 100, SEO 66 a 69 (`noindex`), LCP 1,4 a 2,1 s, CLS 0, TBT 0.
- Alto del aviso a 390×844 y 320×844, en Chrome y Firefox: de 349 y 373 px (41 y 44 %) a 293 px
  (34,7 %). Se acortó el texto, el enlace pasó a la línea del título y se redujo el margen vertical.
  Los tres botones siguen iguales y con 44 px de alto. A 390 px queda a la vista el primer botón de
  la portada y el segundo sigue bajo el aviso hasta elegir.
- Regresión visual: solo superaba la tolerancia `area-1440.png` (5,93 %), por el video quitado. El
  líder técnico la aprobó y actualizó las referencias. Después, 8 vistas sin diferencias.
- Auditoría: el líder técnico repitió `npm run verificar`, con salida 0 y las mismas cifras.
- Capturas del aviso en `reports/ciclo-10/`.

## Pendiente

- Publicar y comprobar que Cloudflare ya no inserta su script y que las páginas llegan comprimidas.
- SEC-001, que bloquea la apertura al público.
- Revisión jurídica del texto de cookies.
