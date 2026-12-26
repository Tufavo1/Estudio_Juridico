# Publicación de la maqueta

Estos pasos los ejecuta solo el propietario. La maqueta está publicada en
<https://mockup-estudio-juridico.dinovance.cl> desde el 2026-12-25, protegida con Access y con envío
real por Resend.

**Orden usado.** Proteger con Access **antes** de publicar; después publicar, crear la clave,
publicar con claves y probar. El panel no se publica.

Las marcas **[No comprobado]** señalan lo que todavía no se probó.

## 1. Subir la rama

El repositorio debe ser privado. Con los cambios del ciclo 10 sin commit sobre `main`:

```sh
git checkout -b feat/ciclo-10
npm ci
npm run verificar
git add -A -- . ':(exclude)Documentacion' ':(exclude)src/assets/contenido/articulos/articulo-de-ejemplo-1/imagen.jpg'
git commit -m "feat: ciclo 10, aviso de cookies y páginas sin modificaciones de terceros"
git push -u origin feat/ciclo-10
```

La imagen excluida es un original sin uso que no está en el repositorio; agrégala solo si la quieres
guardar.

## 2. Solicitud de integración a `main`

Con la herramienta `gh` o desde la página del repositorio:

```sh
gh pr create --base main --head feat/ciclo-10 --title "Ciclo 10" --body "Ver docs/tecnico/ciclos/ciclo-10.md."
```

La integración continua corre en la solicitud. Espera a que termine bien antes de integrar.

## 3. Proteger `main`

En el repositorio: **Settings**, **Branches**, **Add classic branch protection rule**, con el
nombre `main`:

- **Require a pull request before merging**.
- **Require status checks to pass before merging**, con el control `verificar`. Aparece en la
  lista después de que la integración continua haya corrido una vez.

GitHub indica que una cuenta personal gratuita no puede proteger ramas de repositorios privados.
Se necesita GitHub Pro o una organización con plan que lo permita.

## 4. Activar el código de un solo uso

En una organización nueva de Zero Trust no viene activo. En **Zero Trust**, **Integrations**,
**Identity providers**, **Add new identity provider**, elige **One-time PIN**.

Zero Trust es gratis hasta 50 usuarios y en la cuenta usada ya estaba activo, con el plan Free. La
documentación de Cloudflare indica que al activarlo se pide un medio de pago.

## 5. Proteger con Access

Es obligatorio y va antes de la primera publicación: con el correo real no hay verificación humana ni límite
de solicitudes ([decisión 0004](decisiones/0004-correo-con-resend.md)).

Para invitar correos concretos:

1. En **Zero Trust**, **Access controls**, **Applications**, **Create new application**,
   **Self-hosted and private**, **Add public hostname**.
2. Escribe el nombre `mockup-estudio-juridico.dinovance.cl`.
3. Agrega una política **Allow** con los correos de las personas invitadas. No permitas un dominio
   público como `gmail.com`: dejaría entrar a cualquiera con un correo de ese dominio.

Existe otro camino: en **Workers & Pages**, el Worker, pestaña **Access**, **Protect this Worker
behind Access**, **All traffic**, **Apply Access**. Protege el Worker completo, incluidos sus dominios
propios, pero esa pantalla solo ofrece permitir la cuenta de Cloudflare o un dominio de correo
completo, así que no sirve para invitar correos sueltos. Si existen ambas protecciones, la del nombre
de host se aplica primero.

Después del paso 6, **comprueba en una ventana privada** que se pide el acceso, que un correo invitado recibe el código y
entra, y que sin un correo autorizado no se ve el sitio ni se puede enviar el formulario. No sigas si
algo de esto falla.

Para retirar el acceso: quita los correos de la política, o borra el Worker. Mantén `maqueta: true`,
que conserva `noindex` y el aviso de maqueta. Qué pedir a quienes prueban está en
[probar la maqueta](../estudio/probar-la-maqueta.md).

En la aplicación, en **Cookie settings**, activa **HTTP Only** y deja **SameSite** en **Lax**. El
propietario aplicó `HTTP Only` el 2026-12-25 y se comprobó en la cookie; `SameSite` no se pudo
comprobar.

El acceso con código por correo se comprobó el 2026-12-25, con cuatro personas invitadas.

## 6. Iniciar sesión y publicar

Sin claves, el formulario responde que es una simulación y no envía nada. Compila siempre antes de
publicar: `--prebuilt` sube lo último que se compiló en la carpeta.

```sh
npm ci
npm run build
npx cf auth login
npx cf deploy --prebuilt --dry-run
npx cf deploy --prebuilt
```

El último comando publica el Worker `estudio-sitio-web` en
`https://mockup-estudio-juridico.dinovance.cl`. `cloudflare.config.ts` desactiva la dirección
`workers.dev` y las URL de vista previa, así que no queda otra entrada. Inicia sesión con la cuenta
de Cloudflare donde está `dinovance.cl`.

El dominio propio crea solo el registro DNS y el certificado. Falla si ya existe un registro CNAME
con ese nombre; el 2026-12-24 el subdominio no resolvía. El certificado queda en registros públicos:
el nombre del subdominio no es secreto y no sirve como protección. Sin el paso 5,
cualquiera que conozca la dirección puede ver la maqueta.

Plan gratuito: 100.000 solicitudes al día y 10 ms de CPU por solicitud en Workers. Las solicitudes a
archivos estáticos son gratis e ilimitadas.

Comprobado en este equipo, con `cf` 1.3.0 y sin ninguna sesión: `cf build` y
`cf deploy --prebuilt --dry-run` terminaron sin error. El 2026-12-25 se comprobaron el inicio de
sesión, la publicación, el dominio y el certificado.

### Alternativa: publicación automática desde GitHub

En Cloudflare: **Workers & Pages**, **Create application**, **GitHub**, y elegir el repositorio.
El nombre del Worker debe ser `estudio-sitio-web`, igual que en `cloudflare.config.ts`. En
**Settings**, **Build**:

| Campo              | Valor                      |
| ------------------ | -------------------------- |
| Rama de producción | `main`                     |
| Build command      | `npm run build`            |
| Deploy command     | `npx cf deploy --prebuilt` |

La versión de Node sale de `.nvmrc`. Cloudflare reemplaza por defecto los comandos por los de
`wrangler`, por eso hay que escribirlos. **[No comprobado]** Toda esta opción. La documentación
revisada de Workers Builds describe un archivo de configuración de `wrangler`, y este proyecto usa
`cloudflare.config.ts`. Si la compilación falla por eso, usa los comandos de arriba.

## 7. Crear la clave de Resend

Sirve el plan gratuito y no hace falta configurar DNS.

1. Crea la cuenta en Resend **con el mismo correo que recibirá las consultas**: el remitente
   `onboarding@resend.dev` solo entrega a la dirección de la cuenta.
2. En **API Keys**, crea una clave con el permiso **Sending access**.
3. En la raíz del proyecto, crea `.env.cloudflare` con dos líneas. Git lo ignora y no debe
   compartirse:

   ```sh
   RESEND_API_KEY=la-clave-creada
   CORREO_DESTINO=el-correo-de-la-cuenta
   ```

El plan gratuito admite 100 correos al día y 3.000 al mes. Verificar `dinovance.cl` en Resend
permitiría usar otro remitente y otros destinatarios.

## 8. Publicar con las claves

Solo después de comprobar el paso 5.

```sh
npm run build
npx cf deploy --prebuilt --dry-run --secrets-file .env.cloudflare
npx cf deploy --prebuilt --secrets-file .env.cloudflare
```

No está documentado si los secretos se conservan al publicar sin el archivo. Usa siempre
`--secrets-file` en cada publicación mientras el correo esté activo. Con una sola de las dos
variables el servicio falla (502) en vez de simular. La publicación automática desde GitHub no lee
este archivo.

Comprobado en este equipo: la simulación de publicación acepta el archivo y no muestra los valores.

**Cortar el envío rápido:** en Resend, **API Keys**, revoca la clave. El formulario pasará a
responder que no pudo enviar (502). También sirve borrar el secreto `RESEND_API_KEY` del Worker.

## 9. Prueba real

- Envía una consulta de prueba, sin datos reales. Debe decir "Recibimos tu consulta" y llegar al
  correo (revisa también el correo no deseado).
- Abre la dirección en un teléfono Android y en un iPhone.
- Comprueba que `/keystatic` y `/muestra` responden 404.
- Comprueba que `http://` redirige a `https://`.
- Repite la comprobación en ventana privada del paso 5.

El envío real con Resend se comprobó el 2026-12-25.

Después de publicar el ciclo 10, comprueba además:

- Las páginas ya no piden `static.cloudflareinsights.com` ni muestran ese error en la consola.
  **[No comprobado]**
- Las páginas siguen llegando comprimidas (`content-encoding` en la respuesta). **[No comprobado]**

No actives la instalación automática de Web Analytics para este sitio: cargaría su script sin
permiso de la visita.

Antes de pasar a producción: dominio del Estudio en `SITIO.url` y en `cloudflare.config.ts`,
`maqueta` en `false` y sin `X-Robots-Tag` en `public/_headers` (ver
[pendientes técnicos](pendientes-tecnicos.md)). Después, abre `/robots.txt` y `/sitemap-0.xml`.

## Volver atrás

En Cloudflare: **Workers & Pages**, el Worker, **Deployments**, menú de la versión anterior,
**Rollback**.

Por comandos:

```sh
npx cf workers versions list --worker estudio-sitio-web
npx cf workers deployments create --worker estudio-sitio-web --strategy percentage \
  --versions '[{"version_id":"ID_DE_LA_VERSION","percentage":100}]'
```

**[No comprobado]** Los dos comandos se revisaron en la ayuda local, sin ejecutarlos.

Para deshacer un cambio en GitHub, se revierte la solicitud de integración con el botón **Revert**
y se integra la solicitud nueva.

## Fuentes

- <https://developers.cloudflare.com/cf/projects/>
- <https://developers.cloudflare.com/workers/previews/>
- <https://developers.cloudflare.com/workers/configuration/cloudflare-access/>
- <https://developers.cloudflare.com/cloudflare-one/identity/one-time-pin/>
- <https://developers.cloudflare.com/changelog/2025-10-03-one-click-access-for-workers>
- <https://www.cloudflare.com/plans/zero-trust-services/>
- <https://resend.com/docs/api-reference/emails/send-email>
- <https://resend.com/pricing>
- <https://developers.cloudflare.com/workers/ci-cd/builds/>
- <https://developers.cloudflare.com/workers/ci-cd/builds/configuration/>
- <https://developers.cloudflare.com/workers/ci-cd/builds/build-image/>
- <https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/>
- <https://docs.github.com/en/get-started/learning-about-github/githubs-plans>
