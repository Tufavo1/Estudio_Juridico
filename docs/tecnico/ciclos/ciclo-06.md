# Ciclo 06: calidad y seguridad

- Identificador: CICLO-06
- Fecha: 2026-12-23
- Rama: `feat/ciclo-06-calidad`, creada desde `develop`
- Estado: Aprobado
- Aprobación: líder técnico, 2026-12-23

## Objetivo

Medir y corregir la calidad y la seguridad de la maqueta.

## Roles

- Líder técnico: define el alcance y audita.
- Desarrollo: implementa y prueba.

## Cambios

- Contacto: el formulario y WhatsApp van primero, dos columnas en escritorio y avisos precisos.
- El formulario se dibuja desde el principio. Antes movía la página al cargar.
- La compilación ya no lleva la ruta de la carpeta local ni marcas de módulos.
- Palabras muy largas y texto ampliado ya no ensanchan la página.
- Borde en el botón inverso, para los colores forzados. Más ancho en el enlace de las migas.
- La compilación rechaza imágenes de más de 5 MB o de otro tipo, y explica la entrevista incompleta.
- Dependencias de las pruebas corregidas, búsqueda de claves, integración continua y
  `npm run verificar`.
- Las pruebas que escriben archivos trabajan sobre una copia temporal del proyecto.

## Lighthouse 13.9.1, móvil, mediana de 3

| Página                             | Rendimiento | Accesibilidad | Buenas prácticas | SEO maqueta | SEO temporal | LCP    | CLS |
| ---------------------------------- | ----------- | ------------- | ---------------- | ----------- | ------------ | ------ | --- |
| `/`                                | 100         | 100           | 100              | 69          | 100          | 0,92 s | 0   |
| `/areas/familia`                   | 100         | 100           | 100              | 69          | 100          | 0,91 s | 0   |
| `/articulos/articulo-de-ejemplo-1` | 100         | 100           | 100              | 69          | 100          | 0,91 s | 0   |
| `/contacto`                        | 100         | 100           | 100              | 66          | 100          | 0,91 s | 0   |
| `/equipo/socio-a`                  | 100         | 100           | 100              | 66          | 100          | 0,91 s | 0   |

El SEO de la maqueta baja solo por `noindex`. "SEO temporal" es de una compilación con `maqueta` en
`false`, hecha en una copia y borrada después. Antes de la corrección, `/contacto` tenía 89 en
rendimiento y CLS 0,221.

## Resultados desde una instalación limpia

| Comando                 | Resultado                                                                    |
| ----------------------- | ---------------------------------------------------------------------------- |
| `npm ci`                | Correcto                                                                     |
| `npm run check`         | 0 errores, 0 advertencias                                                    |
| `npm run lint`          | Sin observaciones                                                            |
| `npm run format:check`  | Correcto                                                                     |
| `npm run test:coverage` | 424 de 424. Líneas 100 %, ramas 98,67 %, funciones 100 %                     |
| `npm run build`         | Correcto                                                                     |
| `npm run test:e2e`      | 290 de 290, en 142 s                                                         |
| `npm run test:api`      | Humo: 5 solicitudes. Contacto: 17 solicitudes, 34 comprobaciones. Sin fallos |
| `npm run secretos`      | Sin claves detectadas                                                        |
| `npm run auditoria`     | 20 avisos (13 moderados, 7 altos), informativo                               |

Trazabilidad en `docs/tecnico/pruebas.md` y decisiones de dependencias en `docs/tecnico/seguridad.md`.
Evidencia en `reports/ciclo-06/`.

## Desviaciones

- La búsqueda de claves es un script propio, porque `gitleaks` no está instalado.
- `OPTIONS` no se prueba en la vista previa local, que lo responde antes que el sitio.
- El flujo de integración continua no se ha ejecutado. Solo se validó la sintaxis YAML.

## Pendientes

- Revisión con lector de pantalla y en teléfonos reales.
- Repetir Lighthouse y las pruebas de seguridad sobre la vista previa publicada.
- Envío y verificación reales del formulario, y límite de solicitudes.
