# 0006. Panel propio en lugar de Keystatic

Fecha: 2026-12-25. Estado: Preparada, sujeta a la aprobación de la pantalla. Reemplaza el panel de la
[decisión 0001](0001-stack-y-panel.md).

## Contexto

Keystatic solo funcionaba en el computador del proyecto, guardaba archivos y no tenía usuarios,
roles ni métricas. El Estudio necesita administrar en línea sin costo.

## Decisión

Panel propio dentro del mismo Worker: identidad de Cloudflare Access, contenido en D1 y compilación
al publicar. Se retiran Keystatic y React.

## Consecuencias

- El panel es código propio y hay que mantenerlo.
- Hasta publicar el panel, el contenido se edita en los archivos de `src/content`.
- Las reglas que cuidaba el panel anterior las cubren el servidor y sus pruebas.
