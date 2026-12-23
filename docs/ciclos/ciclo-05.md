# Ciclo 05: contacto

- Identificador: CICLO-05
- Fecha: 2026-12-23
- Rama: `feat/ciclo-05-contacto`, creada desde `develop`
- Estado: Aprobado
- Aprobación: líder técnico, 2026-12-23

## Objetivo

Construir el formulario de contacto y su servicio, con envío simulado.

## Roles

- Líder técnico: define el alcance y audita.
- Desarrollo: implementa y prueba.

## Cambios

- Observaciones del ciclo 04: la imagen del artículo 1 tiene otro fondo y el JSON-LD omite el
  teléfono mientras sea de ejemplo.
- `POST /api/contacto`, y 404 para el resto de `/api`. Ver la decisión 0002.
- Formulario en `/contacto#formulario`. Los botones "Contáctanos" de portada, áreas, perfiles y
  artículos llevan ahí.
- Política de privacidad y aviso legal describen el formulario.
- Página 500.

## Formulario

- Estados: inicial, enviando, éxito, validación, 403, 502, sin conexión, tiempo agotado (15 s) y
  respuesta inesperada. Los errores conservan lo escrito.
- Sin JavaScript no se muestra, y en su lugar hay un aviso con WhatsApp.
- La política se abre en otra pestaña, para no perder lo escrito.
- Los registros llevan identificador, estado, resultado y duración.

## JavaScript del formulario

| Variante                                 | Minificado | Comprimido |
| ---------------------------------------- | ---------- | ---------- |
| Sin el esquema en el navegador (elegida) | 3,3 KB     | 1,6 KB     |
| Con el esquema (incluye Zod)             | 108 KB     | 33 KB      |

Medido con `gzip -9`. La página de contacto suma además el menú (0,3 KB) y el mapa (0,4 KB).

## Workers

En `astro preview` se comprobó que conviven los archivos y el código de servidor: 404 real,
encabezados en ambos, 405 con `Allow` y sin panel. El runtime sí usa `500.astro` ante un error no
atrapado del servidor (sin la página responde 500 vacío), por eso se creó.

## Resultados desde una instalación limpia

| Comando                   | Resultado                                                                    |
| ------------------------- | ---------------------------------------------------------------------------- |
| `npm ci`                  | Correcto, 812 paquetes                                                       |
| `npm run check`           | 0 errores, 0 advertencias                                                    |
| `npm run lint`            | Sin observaciones                                                            |
| `npm run format:check`    | Correcto                                                                     |
| `npm test`                | 408 de 408                                                                   |
| `npm run test:coverage`   | Líneas 100 %, ramas 98,66 %, funciones 100 %                                 |
| `npm run build`           | Correcto                                                                     |
| `npm run test:e2e`        | 260 de 260, en 101 s                                                         |
| `npm run test:api`        | Humo: 5 solicitudes. Contacto: 17 solicitudes, 34 comprobaciones. Sin fallos |
| `node tests/capturas.mjs` | 11 capturas en `reports/ciclo-05/`                                           |

Las pruebas `vacios.test.mjs` y `error-servidor.test.mjs` cambian archivos de `src`, compilan,
restauran y vuelven a compilar.

## Casos del plan de pruebas

| Caso  | Qué se comprobó                                    | Resultado    |
| ----- | -------------------------------------------------- | ------------ |
| PA-01 | Datos válidos, 200 con `ok`                        | Aprobado     |
| PA-02 | Sin nombre, 400                                    | Aprobado     |
| PA-03 | Sin correo ni teléfono, 400                        | Aprobado     |
| PA-04 | Consentimiento falso, 400                          | Aprobado     |
| PA-05 | Mensaje de 1.001 caracteres, 400                   | Aprobado     |
| PA-06 | Campo trampa, 200                                  | Aprobado (1) |
| PA-07 | Pase inválido, 403                                 | Aprobado     |
| PA-08 | Origen de otro sitio, 403                          | Aprobado     |
| PA-09 | `text/plain`, 415                                  | Aprobado     |
| PA-10 | Cuerpo mayor a 10 KB, 413                          | Aprobado     |
| PA-11 | GET, 405                                           | Aprobado     |
| PA-12 | Encabezados de seguridad                           | Aprobado     |
| PA-13 | Menos de 1.500 ms                                  | Aprobado (2) |
| PA-14 | Error sin detalles internos                        | Aprobado     |
| PA-15 | Mapa del sitio y `robots.txt`                      | Aprobado     |
| PE-10 | Casilla desmarcada y bloquea el envío              | Aprobado     |
| PE-11 | Errores junto a cada campo                         | Aprobado     |
| PE-12 | Envío válido confirma la simulación                | Aprobado     |
| PE-13 | Aviso de no relación antes del botón               | Aprobado     |
| PE-27 | Privacidad y aviso desde el pie y el formulario    | Aprobado     |
| PU-13 | Sin datos de la consulta en la salida del servidor | Aprobado     |

1. Newman comprueba la respuesta. Que no se envía lo comprueba la prueba unitaria PU-08.
2. Medido en local, con envío simulado.

El 502 no tiene caso en Newman: se cubre con pruebas unitarias y con la red simulada en el
navegador.

## Seguridad

- Sin dependencias nuevas, claves ni datos personales.
- El servidor manda: origen, tipo, tamaño, validación, verificación y falla cerrada.
- La salida compilada, incluido el código del servidor, no lleva contenido oculto.
- Falta el límite de solicitudes, que se configura en Cloudflare.

## Limitaciones y pendientes

- Envío y verificación simulados.
- El teléfono solo admite celular chileno.
- Un gestor de contraseñas que rellene el campo trampa haría que la consulta se descarte con
  respuesta de éxito.
- Si la compilación se publicara con otra dirección delante (proxy), habría que revisar el
  control de origen.
- Lighthouse y la revisión manual de accesibilidad siguen pendientes.

## Próximo ciclo (propuesto)

Lighthouse, revisión manual de accesibilidad, pendientes del panel y preparación de la vista
previa.
