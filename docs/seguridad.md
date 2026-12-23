# Seguridad

Fecha de la revisión: 2026-12-23. Se vuelve a revisar antes de publicar.

## Dependencias con avisos

`npm audit` informaba 27 avisos (12 moderados, 14 altos, 1 crítico). Quedan 20 (13 moderados y 7
altos), sin críticos.

### Corregidos con `overrides`

Son dependencias de Newman, que solo se usa en las pruebas. Pasaron las pruebas del servicio.

| Paquete      | Versión forzada | Aviso más grave |
| ------------ | --------------- | --------------- |
| `handlebars` | 4.7.10          | Crítico         |
| `node-forge` | 1.4.5           | Alto            |
| `lodash`     | 4.18.1          | Alto            |
| `underscore` | 1.13.9          | Alto            |
| `flatted`    | 3.4.4, en `uvm` | Alto            |

### Altos que quedan

| Paquete                                                              | De dónde viene                  | Llega al sitio publicado | Explotable aquí                                                    | Por qué no se fuerza                                                               |
| -------------------------------------------------------------------- | ------------------------------- | ------------------------ | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `domutils`, `css-select`                                             | `astro` → `svgo`                | No                       | No. El optimizador de SVG de Astro no está activado                | La versión corregida cambia de mayor y ninguna prueba ejercitaría ese código       |
| `@faker-js/faker`                                                    | `newman` → `postman-collection` | No                       | No. Requiere una plantilla maliciosa y las colecciones son propias | `postman-collection` fija la versión 5, y la corregida es la 10, con otra interfaz |
| `newman`, `postman-collection`, `postman-runtime`, `postman-sandbox` | Herramienta de pruebas          | No                       | No. Solo corre contra `127.0.0.1`                                  | Aparecen por los anteriores. La única corrección ofrecida es volver a Newman 4     |

Los moderados vienen de las mismas dos cadenas, `svgo` y Newman. `astro` y sus integraciones
aparecen en la lista por `svgo`.

## Claves

`npm run secretos` revisa los archivos versionados y el historial. No reemplaza a `gitleaks`, que
no estaba instalado.

## Controles comprobados

- Entradas hostiles al servicio de contacto y rutas con `../`: `tests/e2e/seguridad.test.mjs`.
- La compilación no lleva mapas de código, rutas locales, comentarios propios, contenido oculto ni
  metadatos en las imágenes: `tests/e2e/salida.test.mjs`.

## Límites

- Las pruebas dinámicas se hacen contra la vista previa local. `OPTIONS` lo responde esa vista
  previa antes de llegar al código del sitio, con encabezados CORS que en Cloudflare no pone el
  Worker. Se debe repetir la revisión sobre la vista previa publicada.
- La integración continua está escrita y con sintaxis YAML válida, pero no se ha ejecutado.
- Falta el límite de solicitudes, que se configura en Cloudflare.
