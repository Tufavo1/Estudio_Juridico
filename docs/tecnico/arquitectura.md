# Arquitectura

Sitio de páginas estáticas con un panel propio. En la visita no se consulta la base: el contenido se
compila al publicar.

**Estado al 2026-12-27.** El sitio de maqueta está publicado con la versión actual y Turnstile
configurado. El panel y D1 están implementados y probados en local. En línea el panel está cerrado,
porque no hay base. El ingreso real al panel con Access no se ha probado.

![Arquitectura actual y publicación](diagramas/a1-arquitectura.svg)

Diagramas editables con draw.io. Cada `.svg` tiene su `.drawio` al lado. A1 a A7 describen lo que
existe en el código y marcan lo que falta activar. A8 es la propuesta al publicar y A9 el proceso.

| Diagrama                                      | Qué muestra                        |
| --------------------------------------------- | ---------------------------------- |
| [A1](diagramas/a1-arquitectura.svg)           | Arquitectura actual y publicación  |
| [A2](diagramas/a2-secuencia-formulario.svg)   | Secuencia del formulario           |
| [A3](diagramas/a3-datos-y-confianza.svg)      | Datos, confianza y superficie      |
| [A4](diagramas/a4-ciclo-y-calidad.svg)        | Ciclo de trabajo y calidad         |
| [A5](diagramas/a5-arquitectura-panel.svg)     | Arquitectura del panel             |
| [A6](diagramas/a6-ingreso-y-permisos.svg)     | Ingreso, roles y permisos          |
| [A7](diagramas/a7-guardar-y-publicar.svg)     | Guardar y publicar                 |
| [A8](diagramas/a8-arquitectura-propuesta.svg) | Arquitectura propuesta al publicar |
| [A9](diagramas/a9-despliegue-y-reversion.svg) | DevSecOps, despliegue y reversión  |

Los once diagramas de `Documentacion/`, que no se versiona, describen el diseño objetivo y no el
estado actual.

## Partes

- **Contenido.** Vivirá en la base D1 una vez publicado el panel. Los archivos de `src/content` son los
  datos iniciales y la compilación puede usarlos sin base. Las dos vías validan con los mismos
  esquemas de `src/lib/contenido`. Lo oculto y los borradores no se publican
  ([decisión 0005](decisiones/0005-contenido-en-d1-y-compilacion-al-publicar.md)).
- **Páginas.** Astro las genera en `src/pages` con los componentes de `src/components`.
- **Lógica.** `src/lib` no depende de la interfaz y tiene pruebas unitarias.
- **Entrada del Worker.** `src/worker.ts` resuelve el contacto, las visitas y el panel antes de
  cargar Astro, para cuidar la CPU del plan gratuito.
- **Panel.** Servidor en `src/lib/panel` ([API](api-panel.md)), detrás de Cloudflare Access, con
  roles, historial, papelera, imágenes, publicación, reportes y respaldo
  ([decisión 0006](decisiones/0006-panel-propio.md)). La pantalla está en `src/panel` y la sirve el mismo Worker.
- **Métricas.** Sumas por día en D1, solo con permiso, sin IP ni identificadores
  (`src/lib/metricas`).
- **Servicio de contacto.** Revisa origen, tipo, tamaño y datos, con un tope de envíos. No guarda la
  consulta. El envío es real por Resend si el Worker tiene las claves
  ([decisión 0004](decisiones/0004-correo-con-resend.md)) y en ese caso exige Turnstile
  ([decisión 0007](decisiones/0007-verificacion-con-turnstile.md)). Sin claves, en local y en las
  pruebas, la verificación y el envío son simulados
  ([decisión 0002](decisiones/0002-adaptadores-simulados.md)). En línea el tope de envíos
  no se aplica hasta que exista la base.
- **Seguridad.** Política de contenido generada por Astro y encabezados en `public/_headers` para
  los archivos, y en el propio servicio para sus respuestas. Sin cookies para las visitas ni
  solicitudes a terceros al cargar. El mapa y los videos se cargan al hacer clic
  ([seguridad](seguridad.md)).
- **Errores.** El sitio genera las páginas 404 y 500 (`PaginaError`). Las respuestas 403, 429, 502,
  503 y 504 las produce la infraestructura (Cloudflare o el servicio) y no tienen página propia; ver
  [seguridad](seguridad.md#respuestas-que-genera-la-infraestructura).

## Versiones principales

Astro 7, TypeScript 6 estricto, Tailwind 4 y el adaptador de Cloudflare 15. Las
versiones exactas están en `package.json` y `package-lock.json`.

## Crecimiento

El plan gratuito cubre 100.000 solicitudes al día en el Worker y 500 MB por base. Si se supera, el
plan de pago de Workers amplía los límites sin rehacer el sitio. R2 para archivos o un portal
aparte no están construidos. Las imágenes caben en D1 ([12.15](ciclos/ciclo-12.md)). R2 se
reconsideraría si la base llega al 60 % o aparecen errores 1102, y requiere autorización.
