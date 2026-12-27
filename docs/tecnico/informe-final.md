# Informe final, versión 0.1.0

Fecha: 2026-12-23. Describe la versión 0.1.0; los cambios posteriores están en el
[ciclo 09](ciclos/ciclo-09.md).

> **Documento histórico.** Nota del 2026-12-25: la maqueta está publicada en una versión anterior,
> con envío real. El panel propio reemplazó a Keystatic y no está publicado. Lo actual está en
> [arquitectura](arquitectura.md), [pruebas](pruebas.md), [seguridad](seguridad.md),
> [pendientes](pendientes-tecnicos.md) y el [ciclo 12](ciclos/ciclo-12.md).

## Objetivo

Entregar una maqueta funcional del sitio del Estudio, con contenido de ejemplo, que se pueda
probar en computador y teléfono.

## Estado

Terminada en local y aprobada. No está publicada. El envío del formulario es simulado y el
panel funciona solo en desarrollo.

## Resultados

- Todas las rutas previstas, con formulario, WhatsApp, código QR y panel local.
- 429 pruebas unitarias y 291 en navegador correctas. Cobertura de líneas 100 %.
- Lighthouse móvil local (ciclo 6): 100 en rendimiento, accesibilidad y buenas prácticas. SEO de
  66 a 69 por el `noindex` de la maqueta, y 100 sin él en una compilación temporal.
- De 88 casos del plan: 70 aprobados, 6 parciales, 7 no aplican en la maqueta y 5 pendientes de
  una persona ([detalle](pruebas.md)).

## Riesgos

- La publicación en Cloudflare no se ha probado.
- Sin revisión con lector de pantalla ni en teléfonos reales.
- Quedan 7 avisos altos de dependencias, que no llegan al sitio publicado
  ([seguridad](seguridad.md)).
- La vista previa será accesible para cualquiera que tenga el enlace.
- Proteger `main` en un repositorio privado puede requerir un plan pagado de GitHub.

## Pendientes

El propietario debe publicar según [publicacion.md](publicacion.md). Lo que falta del Estudio, de
producción y de revisión humana está en [pendientes técnicos](pendientes-tecnicos.md).
