# Sitio web del Estudio

Maqueta funcional. El nombre del cliente, el dominio ([dominio]) y los datos legales están [Por definir].

## Requisitos

- Node 22.23.4 (ver `.nvmrc`).
- Chrome y Firefox para las pruebas en navegador.

## Uso

```sh
npm ci
npm run dev
```

El sitio queda en `http://127.0.0.1:4321` y el panel en `http://127.0.0.1:4321/keystatic`.

La muestra de componentes queda en `http://127.0.0.1:4321/muestra` y, como el panel, solo existe
con `npm run dev`.

El panel guarda archivos en `src/content` y no pide inicio de sesión. Solo existe con
`npm run dev`. No se debe usar `--host`, porque dejaría el panel abierto a la red.

## Comandos

| Comando                 | Qué hace                                              |
| ----------------------- | ----------------------------------------------------- |
| `npm run build`         | Compila el sitio en `.cloudflare/output`              |
| `npm run preview`       | Sirve la compilación en el runtime de Workers         |
| `npm run check`         | Revisa tipos                                          |
| `npm run lint`          | Revisa el código                                      |
| `npm run format`        | Aplica el formato                                     |
| `npm run format:check`  | Comprueba el formato                                  |
| `npm test`              | Pruebas unitarias                                     |
| `npm run test:coverage` | Pruebas unitarias con cobertura                       |
| `npm run test:e2e`      | Pruebas en Chrome y Firefox. Requiere `npm run build` |
| `npm run test:api`      | Pruebas de rutas con Newman. Requiere `npm run build` |
| `npm run secretos`      | Busca claves en los archivos y en el historial        |
| `npm run auditoria`     | Informa las vulnerabilidades altas y críticas         |
| `npm run verificar`     | Corre todo lo que corre la integración continua       |

Mediciones que se corren a mano, después de `npm run build`:

- `node tests/lighthouse.mjs`: Lighthouse móvil. Descarga la versión fija con `npx`.
- `node tests/carga.mjs`: carga breve y local del servicio de contacto.

El panel no permite limitar las imágenes al subirlas. Si una pesa más de 5 MB o no es JPG, PNG o
WebP, la compilación falla y la versión anterior sigue en línea.

## Carpetas

- `src/pages`: páginas.
- `src/components`: componentes. `src/dev`: la muestra.
- `src/lib`: lógica sin interfaz, con pruebas.
- `src/styles/global.css`: colores y tipografías.
- `src/content`: contenido que edita el panel.
- `src/integrations`: separación entre desarrollo y compilación.
- `tests` y `postman`: pruebas. `node tests/capturas.mjs` guarda capturas en `reports/`, después
  de `npm run build`.
- `docs`: ciclos, decisiones y sistema de diseño.

## Maqueta y producción

`src/lib/sitio.ts` reúne la dirección del sitio y la marca `maqueta`. Con `maqueta: true` todas
las páginas piden no indexarse y muestran el aviso de contenido de ejemplo. Para publicar el sitio
definitivo se cambia a `false`.

Con `maqueta: false` el formulario responde que no pudo enviar (502) hasta que existan los
adaptadores reales. Ver `docs/decisiones/0002-adaptadores-simulados.md`.
