# Publicación de la maqueta

Estos pasos los ejecuta solo el propietario. Nada de esto se ha ejecutado.

**Antes de empezar.** La vista previa es una dirección accesible para cualquier persona que tenga
el enlace. Pide no aparecer en buscadores, pero no tiene contraseña. El panel no está incluido.

Las marcas **[No comprobado]** señalan lo que no se pudo probar sin una cuenta.

## 1. Subir las ramas

El repositorio debe ser privado. Revísalo en GitHub antes de subir.

```sh
git checkout develop
npm ci
npm run verificar
git push -u origin develop
```

Las ramas `feat/...` son el historial de trabajo y no es necesario subirlas.

## 2. Solicitud de integración a `main`

Con la herramienta `gh`, o desde la página del repositorio:

```sh
gh pr create --base main --head develop --title "Maqueta 0.1.0" --body "Primera versión de la maqueta."
```

La integración continua corre en la solicitud. Espera a que termine bien antes de integrar.
**[No comprobado]** El flujo nunca se ha ejecutado en GitHub.

## 3. Proteger `main`

En el repositorio: **Settings**, **Branches**, **Add classic branch protection rule**, con el
nombre `main`:

- **Require a pull request before merging**.
- **Require status checks to pass before merging**, con el control `verificar`. Aparece en la
  lista después de que la integración continua haya corrido una vez.

GitHub indica que una cuenta personal gratuita no puede proteger ramas de repositorios privados.
Se necesita GitHub Pro o una organización con plan que lo permita.

## 4. Vista previa en Cloudflare

### Opción A: desde el computador

```sh
npm ci
npm run build
npx cf auth login
npx cf deploy --prebuilt --dry-run
npx cf deploy --prebuilt
```

El último comando publica el Worker `estudio-sitio-web` en una dirección `workers.dev`, que el
comando o el panel de Cloudflare muestran.

Para probar cambios sin reemplazar esa versión:

```sh
npx cf previews deploy --preview-name maqueta
```

Comprobado en este equipo, con `cf` 1.3.0 y sin ninguna sesión: `cf build`,
`cf deploy --prebuilt --dry-run` y `cf workers versions create --prebuilt --dry-run` terminaron sin
error, y `cf previews deploy --dry-run` solo valida los argumentos. **[No comprobado]** El inicio
de sesión, la publicación real y si la vista previa exige que el Worker ya exista.

### Opción B: publicación automática desde GitHub

En Cloudflare: **Workers & Pages**, **Create application**, **GitHub**, y elegir el repositorio.
El nombre del Worker debe ser `estudio-sitio-web`, igual que en `cloudflare.config.ts`. En
**Settings**, **Build**:

| Campo              | Valor                      |
| ------------------ | -------------------------- |
| Rama de producción | `main`                     |
| Build command      | `npm run build`            |
| Deploy command     | `npx cf deploy --prebuilt` |
| Preview command    | `npx cf previews deploy`   |

La versión de Node sale de `.nvmrc`. Cloudflare reemplaza por defecto los comandos por los de
`wrangler`, por eso hay que escribirlos. **[No comprobado]** Toda esta opción. La documentación
revisada de Workers Builds describe un archivo de configuración de `wrangler`, y este proyecto usa
`cloudflare.config.ts`. Si la compilación falla por eso, usa la opción A.

## Maqueta privada para que la prueben otras personas

Sirve para que algunas personas vean la maqueta en su teléfono sin que sea pública. Los pasos los
hace el propietario.

1. Compilar y publicar el Worker, como en la opción A del paso 4:

   ```sh
   npm ci
   npm run build
   npx cf auth login
   npx cf deploy --prebuilt --dry-run
   npx cf deploy --prebuilt
   ```

2. **Antes de compartir el enlace**, activar Cloudflare Access. En Cloudflare: **Workers & Pages**,
   el Worker, **Settings**, **Domains & Routes**, y **Enable Cloudflare Access** en `workers.dev` y
   en Preview URLs. Luego **Manage Cloudflare Access** y añadir los correos autorizados.
   La documentación vigente describe otro camino equivalente: en el Worker, pestaña **Access**,
   **Protect this Worker behind Access**, elegir **All traffic** y una política. Usa el que veas en
   el panel.
3. En la política, permitir solo los correos de las personas invitadas. Quien entra recibe un código
   de un solo uso por correo. Zero Trust es gratis hasta 50 usuarios, según la página de planes de
   Cloudflare.
4. Comprobar en una ventana privada que sin un correo autorizado no se ve el sitio.
5. Mantener `maqueta: true` en esta fase: el sitio lleva `noindex` y el aviso de maqueta.

**[No comprobado]** Todo este apartado. No se ejecutó el inicio de sesión, la publicación ni la
activación de Access, y no se verificó que el código de un solo uso venga activado por defecto: la
página de Cloudflare sobre Workers no lo menciona, y puede que haya que añadirlo como método de
acceso en Zero Trust.

Qué pedir a quienes prueban:

- Abrir el sitio en su teléfono y contar si algo se ve cortado, pequeño o confuso.
- Enviar el formulario (es una simulación: no llega al Estudio) y decir si se entendió el resultado.
- Probar el panel de accesibilidad: tamaño de texto, contraste y detener animaciones.

Cómo retirar el acceso: quitar los correos de la política en **Manage Cloudflare Access**, o
borrar el Worker desde Cloudflare.

## 5. Revisar lo publicado

- Abrir la dirección en un teléfono Android y en un iPhone.
- Enviar una consulta de prueba. Debe avisar que es una simulación.
- Comprobar que `/keystatic` y `/muestra` responden 404.
- Comprobar que `http://` redirige a `https://`.
- Antes de este paso: `SITIO.url` con el dominio real, `maqueta` en `false` y sin `X-Robots-Tag` en
  `public/_headers` (ver `docs/tecnico/pendientes-tecnicos.md`). Después, abrir `/robots.txt` y `/sitemap-0.xml`: las
  direcciones deben ser las del dominio real y no `dominio.invalid`.

## Volver atrás

En Cloudflare: **Workers & Pages**, el Worker, **Deployments**, menú de la versión anterior,
**Rollback**.

Por comandos:

```sh
npx cf workers versions list --worker estudio-sitio-web
npx cf workers deployments create --worker estudio-sitio-web --strategy percentage \
  --versions '[{"version_id":"ID_DE_LA_VERSION","percentage":100}]'
```

Para borrar una vista previa:

```sh
npx cf previews delete maqueta --worker estudio-sitio-web
```

**[No comprobado]** Los tres comandos se revisaron en la ayuda local, sin ejecutarlos.

Para deshacer un cambio en GitHub, se revierte la solicitud de integración con el botón **Revert**
y se integra la solicitud nueva.

## Fuentes

- <https://developers.cloudflare.com/cf/projects/>
- <https://developers.cloudflare.com/workers/previews/>
- <https://developers.cloudflare.com/workers/configuration/cloudflare-access/>
- <https://developers.cloudflare.com/changelog/2025-10-03-one-click-access-for-workers>
- <https://www.cloudflare.com/plans/zero-trust-services/>
- <https://developers.cloudflare.com/workers/ci-cd/builds/>
- <https://developers.cloudflare.com/workers/ci-cd/builds/configuration/>
- <https://developers.cloudflare.com/workers/ci-cd/builds/build-image/>
- <https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/>
- <https://docs.github.com/en/get-started/learning-about-github/githubs-plans>
