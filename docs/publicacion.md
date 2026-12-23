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

## 5. Revisar lo publicado

- Abrir la dirección en un teléfono Android y en un iPhone.
- Enviar una consulta de prueba. Debe avisar que es una simulación.
- Comprobar que `/keystatic` y `/muestra` responden 404.
- Comprobar que `http://` redirige a `https://`.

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
- <https://developers.cloudflare.com/workers/ci-cd/builds/>
- <https://developers.cloudflare.com/workers/ci-cd/builds/configuration/>
- <https://developers.cloudflare.com/workers/ci-cd/builds/build-image/>
- <https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/>
- <https://docs.github.com/en/get-started/learning-about-github/githubs-plans>
