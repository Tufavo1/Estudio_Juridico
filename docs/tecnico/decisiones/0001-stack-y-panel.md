# 0001. Stack y panel de edición

Fecha: 2026-12-22. Estado: Vigente salvo el panel, reemplazado por la
[decisión 0006](0006-panel-propio.md).

## Contexto

El sitio es estático, sin base de datos, y necesita un panel para editar textos y fotos.
El panel elegido es Keystatic y el hosting es Cloudflare Workers.

## Decisión

- Astro 7 con TypeScript estricto, Tailwind 4 y salida estática.
- El adaptador de Cloudflare se usa en la compilación y en la vista previa.
- Keystatic y React se cargan solo con `astro dev`, que corre sobre Node y sin el adaptador.
- La separación está en `src/integrations/entorno.mjs`.
- TypeScript 6, porque `@astrojs/check` todavía no admite la versión 7.

## Motivos

- Con el adaptador en desarrollo, la API de Keystatic respondió 500 (`exports is not defined`).
- El modo local escribe en disco. Según la documentación de Cloudflare, el sistema de archivos
  de Workers es temporal y en memoria.
- El modo local no pide inicio de sesión, así que no puede publicarse.

## Alternativas descartadas

- Incluir el panel local en la compilación y protegerlo: agrega código y no permite guardar.
- Usar ya el modo `github`: requiere una GitHub App y secretos del propietario.

## Consecuencias

- El desarrollo (Node) y la publicación (Workers) usan entornos distintos. Lo que dependa del
  servidor, como el formulario, se debe probar con `npm run preview`.
- Con `npm run dev` no hay enlaces (bindings) de Cloudflare.
- Pasar a modo `github` obliga a incluir el panel en la compilación y a revisar esta decisión.
