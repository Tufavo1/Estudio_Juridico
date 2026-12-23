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

## Carpetas

- `src/pages`: páginas.
- `src/lib`: lógica sin interfaz, con pruebas.
- `src/styles/global.css`: colores y tipografías.
- `src/content`: contenido que edita el panel.
- `src/integrations`: separación entre desarrollo y compilación.
- `tests` y `postman`: pruebas.
- `docs`: ciclos y decisiones.
