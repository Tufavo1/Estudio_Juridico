# Fotografías

Autor, licencia y uso de cada fotografía de la maqueta. Es el único lugar donde se anota; al cambiar
una foto se actualiza esta tabla.

## De Pexels

Licencia Pexels (<https://www.pexels.com/license/>): uso gratuito, sin atribución obligatoria. No
permite dar a entender que las personas de la foto respaldan el servicio, así que los modelos no se
presentan como abogados ni clientes del Estudio. Revisadas el 2026-12-24.

| Foto    | Autor          | Uso                                    | Archivo en `src/assets/contenido/`                   |
| ------- | -------------- | -------------------------------------- | ---------------------------------------------------- |
| 8112178 | Pavel Danilyuk | Portada y tarjeta para redes           | `portada/imagenHero-muestra.jpg`                     |
| 8112231 | Pavel Danilyuk | Quiénes somos                          | `portada/imagenNosotros-muestra.jpg`                 |
| 8112166 | Pavel Danilyuk | Área Familia                           | `areas/familia/imagen-muestra.jpg`                   |
| 5668858 | Sora Shimazaki | Área Penal                             | `areas/penal/imagen-muestra.jpg`                     |
| 8112180 | Pavel Danilyuk | Área Penal económico                   | `areas/penal-economico/imagen-muestra.webp`          |
| 8112158 | Pavel Danilyuk | Artículo sobre la audiencia de familia | `articulos/articulo-de-ejemplo-1/imagen-muestra.jpg` |

Cada foto está en `https://www.pexels.com/photo/` seguido de su número. Los recortes se rehacen con
`node scripts/preparar-fotos.mjs <carpeta de originales>`.

## Sin origen registrado

Estas ya estaban en el proyecto y no se anotó de dónde vienen. **Antes de publicar el sitio real hay
que confirmar su licencia o reemplazarlas.**

- Retratos: `equipo/socio-a/`, `equipo/socia-b/` y `equipo/socio-c/` (perfiles ficticios). El
  `foto-muestra.jpg` de cada uno es el mismo retrato recortado sobre fondo arena.
- Artículos 2 y 3: `articulos/articulo-de-ejemplo-2/` y `articulos/articulo-de-ejemplo-3/`.
