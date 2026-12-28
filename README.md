# Sitio web del Estudio

Maqueta funcional, versión 0.1.0. El nombre del cliente, el dominio ([dominio]) y los datos
legales son ficticios. Todo el contenido es inventado y debe reemplazarse antes de publicar.

## Instalar

Requiere Node 22.23.4 (ver `.nvmrc`), y Chrome y Firefox para las pruebas en navegador.

```sh
npm ci
```

## Ver el sitio

```sh
npm run dev
```

El sitio queda en `http://127.0.0.1:4321`.

Para verlo como se publicará, con el formulario funcionando:

```sh
npm run build
npm run preview
```

La muestra de componentes está en `/muestra`, solo en desarrollo.

## Abrir el panel

```sh
npm run panel
```

Compila, levanta sitio y panel en `http://127.0.0.1:8788/entrar` y deja elegir un rol de prueba,
sin cuenta de Cloudflare. Mientras carga la base, la página pide esperar. Lo que se guarda queda en `.panel-local/` y no cambia `src/content`. En
línea el panel vivirá en `/admin`, detrás de Cloudflare Access. Hoy está cerrado, porque faltan su base
y su acceso ([publicación](docs/tecnico/publicacion.md)).

## Verificar

```sh
npm run verificar
```

Corre formato, estilo, tipos, pruebas unitarias con cobertura, búsqueda de claves y auditoría,
compila, y luego corre las pruebas en navegador y del servicio. Las partes independientes corren a
la vez. En un equipo de 16 hilos tarda cerca de siete minutos. Termina con error si algo falla.
Funciona igual en Windows y en Linux. `.gitattributes` fija los finales de línea en LF.

| Comando                 | Qué hace                                                       |
| ----------------------- | -------------------------------------------------------------- |
| `npm run build`         | Compila el sitio en `.cloudflare/output`                       |
| `npm run check`         | Revisa tipos                                                   |
| `npm run lint`          | Revisa el código                                               |
| `npm run format`        | Aplica el formato                                              |
| `npm run format:check`  | Comprueba el formato                                           |
| `npm test`              | Pruebas unitarias                                              |
| `npm run test:coverage` | Pruebas unitarias con cobertura                                |
| `npm run test:e2e`      | Pruebas en navegador. Requiere `npm run build`                 |
| `npm run test:api`      | Pruebas de rutas con las colecciones. Requiere `npm run build` |
| `npm run secretos`      | Busca claves en los archivos y en el historial                 |
| `npm run auditoria`     | Informa las vulnerabilidades altas y críticas                  |

Mediciones que se corren a mano, después de `npm run build`:

- `node tests/lighthouse.mjs`: Lighthouse móvil. Descarga la versión fija con `npx` y tarda varios
  minutos, porque mide una página a la vez.
- `node tests/carga.mjs`: carga breve y local del servicio de contacto.
- `node tests/carga/jmeter.mjs`: 600 usuarios a la vez contra la vista previa local. Requiere
  JMeter y la variable `JMETER_HOME`.
- `node tests/capturas.mjs`: capturas en `reports/capturas`.
- `npm run test:visual`: compara capturas con las referencias de `tests/visual/referencias`; solo
  `-- --actualizar` las escribe.

## Estructura

| Carpeta            | Contenido                                       |
| ------------------ | ----------------------------------------------- |
| `src/pages`        | Páginas y rutas del servidor                    |
| `src/components`   | Componentes. La muestra está en `src/dev`       |
| `src/lib`          | Lógica sin interfaz, con pruebas unitarias      |
| `src/content`      | Datos iniciales del contenido                   |
| `src/assets`       | Imágenes                                        |
| `src/styles`       | `global.css`, con los colores y las tipografías |
| `src/integrations` | Diferencias entre desarrollo y compilación      |
| `migrations`       | Tablas de la base D1                            |
| `scripts`          | Panel local, carga de datos y verificación      |
| `tests`, `postman` | Pruebas                                         |
| `docs`             | Documentación                                   |

## Documentación

El índice está en [docs/README.md](docs/README.md). Separa dos públicos:

- **Para el Estudio:** [guía del panel](docs/estudio/guia-panel.md),
  [qué necesitamos del Estudio](docs/estudio/que-necesitamos-del-estudio.md),
  [probar la maqueta](docs/estudio/probar-la-maqueta.md) y
  [accesibilidad](docs/estudio/accesibilidad.md).
- **Para el equipo técnico:** [arquitectura](docs/tecnico/arquitectura.md),
  [publicación](docs/tecnico/publicacion.md), [pruebas](docs/tecnico/pruebas.md),
  [seguridad](docs/tecnico/seguridad.md), [API del panel](docs/tecnico/api-panel.md), [UX/UI](docs/tecnico/ux-ui.md), [pendientes](docs/tecnico/pendientes-tecnicos.md),
  [decisiones](docs/tecnico/decisiones) y [ciclos de trabajo](docs/tecnico/ciclos).

## Maqueta y producción

`src/lib/sitio.ts` reúne la dirección del sitio y la marca `maqueta`. Con `maqueta: true` todas
las páginas piden no indexarse y muestran el aviso de contenido de ejemplo. Con `maqueta: false`
no hay simulación: el formulario solo envía con Resend y Turnstile configurados, y si falta algo
responde que no pudo (502). Cada compilación que se publique necesita la clave de sitio de
[Turnstile](docs/tecnico/publicacion.md#publicar-la-maqueta). El envío de correo se configura
según [publicación](docs/tecnico/publicacion.md#recibir-los-correos-del-formulario).
