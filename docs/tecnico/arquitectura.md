# Arquitectura

Sitio de páginas estáticas, sin base de datos. Solo el servicio de contacto corre en el servidor.

![Arquitectura actual y publicación](diagramas/a1-arquitectura.svg)

Hay cuatro diagramas del estado real, editables con draw.io:
[A1, arquitectura](diagramas/a1-arquitectura.drawio),
[A2, secuencia del formulario](diagramas/a2-secuencia-formulario.svg),
[A3, datos, confianza y superficie de ataque](diagramas/a3-datos-y-confianza.svg) y
[A4, ciclo de trabajo y calidad](diagramas/a4-ciclo-y-calidad.svg). Cada `.svg` tiene su `.drawio`
al lado. Los once diagramas de `Documentacion/`, que no se versiona, describen el diseño objetivo y
no el estado actual.

## Partes

- **Contenido.** Archivos en `src/content`, validados al compilar con los esquemas de
  `src/lib/contenido`. Lo oculto y los borradores no se publican.
- **Páginas.** Astro las genera en `src/pages` con los componentes de `src/components`.
- **Lógica.** `src/lib` no depende de la interfaz y tiene pruebas unitarias.
- **Servicio de contacto.** Revisa origen, tipo, tamaño y datos. No guarda nada. En la maqueta la
  verificación es simulada ([decisión 0002](decisiones/0002-adaptadores-simulados.md)). El envío es
  real por Resend si el Worker tiene las claves, y simulado si no
  ([decisión 0004](decisiones/0004-correo-con-resend.md)).
- **Panel.** Solo en desarrollo ([decisión 0001](decisiones/0001-stack-y-panel.md)).
- **Seguridad.** Política de contenido generada por Astro y encabezados en `public/_headers` para
  los archivos, y en el propio servicio para sus respuestas. Sin cookies ni solicitudes a terceros
  al cargar. El mapa y los videos se cargan al hacer clic. El único almacenamiento del navegador es
  la clave de preferencias del panel de accesibilidad, que solo se escribe si la persona cambia algo.
- **Errores.** El sitio genera las páginas 404 y 500 (`PaginaError`). Las respuestas 403, 429, 502,
  503 y 504 las produce la infraestructura (Cloudflare o el servicio) y no tienen página propia; ver
  [seguridad](seguridad.md#respuestas-que-genera-la-infraestructura).

## Versiones principales

Astro 7, TypeScript 6 estricto, Tailwind 4, Keystatic 0.6 y el adaptador de Cloudflare 15. Las
versiones exactas están en `package.json` y `package-lock.json`.

## Crecimiento

Si hace falta, se pueden agregar R2 para archivos, D1 para reservas o un portal como proyecto
aparte. Nada de eso está construido.
