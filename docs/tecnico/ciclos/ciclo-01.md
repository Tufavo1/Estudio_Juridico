# Ciclo 01: base del proyecto

- Identificador: CICLO-01
- Fecha: 2026-12-22
- Rama: `feat/ciclo-01-base`, creada desde `develop`
- Estado: Aprobado
- Aprobación: líder técnico, 2026-12-22

## Objetivo

Dejar la base del proyecto funcionando y validar Keystatic con Astro 7 y Cloudflare.

## Roles

- Líder técnico: define el alcance y audita.
- Desarrollo: implementa y prueba.

## Cambios

- Proyecto Astro con TypeScript estricto, Tailwind y adaptador de Cloudflare.
- Colores y tipografías locales en `src/styles/global.css`.
- Portada mínima.
- Función de slug (PU-16), usada también por el panel.
- Panel Keystatic local con la colección de áreas, solo en desarrollo.
- Scripts de revisión, formato y pruebas.

## Archivos principales

- `package.json`, `astro.config.mjs`, `cloudflare.config.ts`, `keystatic.config.ts`
- `tsconfig.json`, `vitest.config.ts`, `eslint.config.mjs`, `.prettierrc.json`
- `src/integrations/entorno.mjs`, `src/lib/slug.ts`, `src/pages/index.astro`
- `src/styles/global.css`, `src/content/areas/area-de-ejemplo.yaml`
- `tests/`, `postman/humo.postman_collection.json`

## Prueba primero (PU-16)

Rojo, con la función devolviendo el título sin cambios:

```
AssertionError: expected '  Derecho de Familia y Pensión: Niñez…' to be 'derecho-de-familia-y-pension-ninez'
Tests  1 failed (1)
```

Verde, con la implementación:

```
Test Files  1 passed (1)
Tests  1 passed (1)
```

## Resultados desde una instalación limpia

| Comando                 | Resultado                             |
| ----------------------- | ------------------------------------- |
| `npm ci`                | Correcto, 809 paquetes                |
| `npm run check`         | 0 errores, 0 advertencias             |
| `npm run lint`          | Sin observaciones                     |
| `npm run format:check`  | Correcto                              |
| `npm test`              | 1 de 1                                |
| `npm run test:coverage` | 100 % en `src/lib` (una sola función) |
| `npm run build`         | Correcto                              |
| `npm run test:e2e`      | 2 de 2 (Chrome y Firefox)             |
| `npm run test:api`      | 4 de 4 comprobaciones                 |

No quedaron pruebas fallidas. No se ejecutaron Lighthouse ni axe, que corresponden a ciclos con páginas.

## Validación de Keystatic

| Punto                     | Resultado                                                                                                                          |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Panel en desarrollo       | `/keystatic` responde 200. `/api/keystatic/tree` responde 200 solo con la cabecera `no-cors: 1` que envía el panel, y 400 sin ella |
| Escritura                 | Crear y editar desde el panel cambió `src/content/areas/area-de-ejemplo.yaml`                                                      |
| Compilación               | Correcta, solo archivos estáticos                                                                                                  |
| Rutas en la compilación   | `/keystatic` y su API responden 404 en el runtime de Workers                                                                       |
| React en páginas públicas | La compilación no contiene React ni Keystatic, y la portada no tiene scripts                                                       |

### Modo `github` en Workers

Comprobado en una copia temporal, con datos ficticios y sin iniciar sesión:

- La compilación con Keystatic en modo `github` termina bien.
- `/keystatic` responde 200.
- Sin secretos declarados en `cloudflare.config.ts`, la API responde 500.
- Con secretos declarados y `nodejs_compat`, `/api/keystatic/github/login` responde 307 hacia GitHub.

No comprobado: el inicio de sesión completo, la lectura y escritura en un repositorio y el panel
en un Worker publicado. La documentación de Keystatic pide un host capaz de ejecutar Node y no
menciona Cloudflare. Conclusión: parece viable, pero falta probarlo de punta a punta.

## Seguridad

- Sin claves ni datos personales en el repositorio.
- El panel local no tiene inicio de sesión. No se publica y no se debe usar `--host`.
- `npm audit --omit=dev`: 7 avisos (5 moderados, 2 altos). Vienen de `svgo` y sus dependencias,
  que usa Astro al compilar.
- `npm audit` completo: 27 avisos (12 moderados, 14 altos, 1 crítico). El crítico y la mayoría
  de los altos vienen de `newman`, que solo se usa en pruebas locales.
- No se aplicó `npm audit fix --force`, porque propone bajar a Astro 5 y Newman 4.
- Los encabezados de seguridad (CSP, HSTS y otros) aún no están configurados.

## Decisiones

Ver `docs/tecnico/decisiones/0001-stack-y-panel.md`.

## Riesgos pendientes

- Desarrollo y publicación usan entornos distintos (Node y Workers).
- El paso a modo `github` no está probado de punta a punta.
- Riesgo aceptado: avisos de `npm audit` sin corrección compatible.
- Falta la página 404 y decidir `notFoundHandling`.
- El sitio no usa todavía las colecciones de contenido de Astro.

## Próximo ciclo (propuesto)

Plantilla común (encabezado, pie, WhatsApp), colecciones de contenido con Zod y página 404,
siempre con la prueba primero.
