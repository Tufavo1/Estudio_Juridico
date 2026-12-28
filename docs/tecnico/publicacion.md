# Publicación

Estos pasos los ejecuta solo el propietario. La maqueta está publicada en
<https://mockup-estudio-juridico.dinovance.cl>, con Access sobre todo el sitio, Turnstile y envío por
Resend. La versión en línea es la del 2026-12-27, publicada a mano. **El panel está cerrado en línea:
faltan su base D1 y su acceso.** Falta confirmar que una consulta real llegue al correo.

> **Cada compilación que se publique necesita la clave de sitio de Turnstile.** Sin
> `PUBLIC_TURNSTILE_CLAVE_SITIO` al compilar, o sin `TURNSTILE_SECRETO` en el Worker, el formulario
> **deja de enviar**: responde 502 y ofrece WhatsApp. El registro lo anota como `sin_turnstile`.

## Publicar la maqueta

Para subir cambios del sitio sin el panel. Requiere `.env.cloudflare` en la raíz, que Git ignora, con
`RESEND_API_KEY`, `CORREO_DESTINO` y `TURNSTILE_SECRETO`. La clave de sitio es pública y está en
Cloudflare, **Turnstile**, widget `estudio-maqueta`.

```sh
git switch main && git pull
export CLOUDFLARE_ACCOUNT_ID=ID_DE_LA_CUENTA
CLAVE=CLAVE_DE_SITIO
npm run verificar
PUBLIC_TURNSTILE_CLAVE_SITIO="$CLAVE" npm run build
grep -rlF -- "$CLAVE" .cloudflare/output/v1/workers/default/assets
npx cf deploy --prebuilt --dry-run --secrets-file .env.cloudflare
npx cf deploy --prebuilt --secrets-file .env.cloudflare
```

No corras `npm run verificar` ni `npm run panel` después de compilar: pueden reemplazar esa
compilación por una sin la clave.

**Bien si:** la verificación dice `Todo correcto.`, `grep` muestra `contacto.html` y el ensayo lista
los tres secretos. Después, una consulta inventada llega al correo.

Si la verificación se queda detenida, revisa el espacio de `/tmp`. Se puede usar otra carpeta con
`TMPDIR`.

Todo cabe en los planes gratuitos. Lo marcado **[Comprobar en la cuenta]** no se pudo probar sin
ella.

**Cuándo.** Haz los pasos del panel cuando apruebes la pantalla probándola con `npm run panel`. Desde
que el sitio se compila desde la base, cambiar archivos en `src/content` ya no lo actualiza.

## Publicar el panel, en orden

Antes: la cuenta de Cloudflare donde está `dinovance.cl`, el repositorio privado en GitHub y este
proyecto con `npm ci` hecho.

### Antes de todo: Turnstile

**Hecho en la maqueta el 2026-12-27.** Sirve para repetirlo en otro dominio. El motivo está en la
[decisión 0007](decisiones/0007-verificacion-con-turnstile.md).

1. En Cloudflare, **Turnstile**, **Add widget**: dominio `mockup-estudio-juridico.dinovance.cl`,
   modo **Managed**, sin pre-clearance. Guarda la clave de sitio y el secreto.
2. En el Worker `estudio-sitio-web`, **Settings**, **Variables and Secrets**, agrega
   `TURNSTILE_SECRETO` como **Secret**, o inclúyelo en `.env.cloudflare`.
3. Define `PUBLIC_TURNSTILE_CLAVE_SITIO` en **todas** las compilaciones que se publiquen: como
   variable de Workers Builds (paso 7) y delante de `npm run build` o `npm run publicar` si compilas
   a mano. La clave de sitio es pública.

No definas esa variable al correr `npm run verificar`: las pruebas esperan el modo simulado.

**Bien si:** después de desplegar, una consulta inventada llega al correo.
**[Comprobar en la cuenta]** el widget real, sus cookies y la política de contenido.

### 0. Subir los cambios

El propietario crea la rama, el commit y la solicitud, y la integra con
`gh pr merge NUMERO --merge --delete-branch`. Mientras GitHub Actions no tenga minutos, la revisión es
`npm run verificar` en el equipo.

**Bien si:** `npm run verificar` termina con `Todo correcto.`, la solicitud queda integrada en `main`
y la copia local está al día.

### 1. Crear la base

```sh
npx cf auth login
npx cf d1 create --name estudio-contenido
```

**Bien si:** muestra el identificador de la base (ID). Guárdalo. Los comandos siguientes usan el ID,
no el nombre.

### 2. Aplicar las migraciones

```sh
npx cf d1 migrations apply ID_DE_LA_BASE --dir migrations
npx cf d1 migrations list ID_DE_LA_BASE --dir migrations
```

**Bien si:** el primero muestra los cinco archivos `0001` a `0005` con ✅ y el segundo devuelve
`[]`. Probado con `--local`. **[Comprobar en la cuenta]**

### 3. Cargar los datos iniciales

En **My Profile**, **API Tokens**, crea un token personalizado con el permiso de cuenta **D1**,
**Edit**. El ID de la cuenta aparece en la portada de Workers & Pages.

```sh
read -rsp 'Token de D1: ' D1_TOKEN && export D1_TOKEN
CLOUDFLARE_ACCOUNT_ID=ID_DE_LA_CUENTA D1_BASE_ID=ID_DE_LA_BASE node scripts/sembrar.mjs
unset D1_TOKEN
```

Borra ese token al terminar. Borradores y ocultos se cargan como tales, y repetirlo no pisa lo
editado. Una imagen de más de 400 KB detiene la carga y se indica cuál.

**Bien si:** termina con `Listo:` y la cantidad de entradas e imágenes. **[Comprobar en la cuenta]**

### 4. Proteger `/admin` con Access

El sitio ya tiene una aplicación de Access para todo el dominio. Crea **otra**, solo para el panel:

1. **Zero Trust**, **Access controls**, **Applications**, **Create new application**,
   **Self-hosted and private**.
2. Agrega dos direcciones públicas del mismo dominio: ruta `admin` y ruta `api/admin`.
3. Política **Allow** con los correos del equipo, uno por uno. Ingreso con **One-time PIN**.
4. En **Cookie settings** activa **HTTP Only**, deja **SameSite** en **Lax** y deja apagado
   **Cookie Path Attribute**.
5. Anota el dominio del equipo, la etiqueta **AUD** de **esta** aplicación y el ID de su política.

La ruta más específica manda y **no hereda** los correos de la aplicación del dominio
([rutas de aplicación](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)).
Así, una persona invitada a probar la maqueta no entra a `/admin` si no está también en esta
política. Cada aplicación tiene su propia AUD
([validar el token](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)).
La documentación no dice en forma expresa cuál recibe el Worker cuando dos se superponen. Por la
regla anterior debe ser la del panel: compruébalo entrando. Si con todo bien configurado `/admin`
responde 404, revisa primero `ACCESS_AUD`.

**Bien si:** en una ventana privada `/admin` pide el código, un correo ajeno no pasa y el resto del
sitio sigue pidiendo acceso como antes. **[Comprobar en la cuenta]**

### 5. Guardar los secretos

En **Workers & Pages**, el Worker `estudio-sitio-web`, **Settings**, **Variables and Secrets**, con
tipo **Secret**. Van como secreto aunque no lo sean: al publicar se borran las variables puestas en
la consola.

| Nombre          | Valor                                       |
| --------------- | ------------------------------------------- |
| `ACCESS_EQUIPO` | `https://TU-EQUIPO.cloudflareaccess.com`    |
| `ACCESS_AUD`    | AUD de la aplicación del panel (paso 4)     |
| `ADMIN_INICIAL` | correo de la primera persona administradora |

`TURNSTILE_SECRETO` ya quedó guardado en el paso de Turnstile. Debe seguir en la lista.

`ADMIN_INICIAL` solo sirve con la lista de usuarios vacía y se puede borrar después del primer
ingreso. Opcional, para que el panel agregue y quite correos de la política: `ACCESS_API_TOKEN`
(permiso de cuenta **Access: Policies Write**), `ACCESS_CUENTA_ID` y `ACCESS_POLITICA_ID`. Lee antes
el riesgo en [seguridad](seguridad.md). Sin ellos, cada correo nuevo se agrega a mano.

**Bien si:** la lista muestra los nombres con el valor oculto y siguen ahí `RESEND_API_KEY` y
`CORREO_DESTINO`. Sin `ACCESS_EQUIPO` y `ACCESS_AUD` el panel responde 404.

### 6. Primera publicación

Crea un token de cuenta **D1**, **Read**, y compila desde la base:

```sh
read -rsp 'Token de D1 de solo leer: ' D1_TOKEN && export D1_TOKEN
PUBLIC_TURNSTILE_CLAVE_SITIO=CLAVE_DE_SITIO \
  CLOUDFLARE_ACCOUNT_ID=ID_DE_LA_CUENTA D1_BASE_ID=ID_DE_LA_BASE npm run publicar
unset D1_TOKEN
npx cf deploy --prebuilt --dry-run
npx cf deploy --prebuilt
```

`npm run publicar` solo compila. El último comando es el que publica. Los secretos ya guardados se
conservan.

En esta primera compilación todavía no hay nada aprobado, así que sale el contenido tal como está en
la base. Revísalo antes y, apenas publiques, abre `/admin`: ahí queda registrado qué versión está en
línea y desde entonces solo sale lo aprobado.

**Bien si:** la compilación termina con `Compilación lista.`, el sitio se ve igual que antes,
`/version.json` responde y `/admin` abre el panel con tu correo como administrador.
**[Comprobar en la cuenta]** que el formulario siga enviando.

### 7. Conectar Workers Builds y el deploy hook

En el Worker, **Settings**, **Builds**, **Connect**, elige el repositorio.

| Campo              | Valor                      |
| ------------------ | -------------------------- |
| Rama de producción | `main`                     |
| Build command      | `npm run build`            |
| Deploy command     | `npx cf deploy --prebuilt` |

Reúne antes todos los valores de la tabla de abajo y no integres nada en `main` hasta haberlos
guardado. Desactiva las compilaciones de otras ramas. En **Build variables and secrets**:

| Nombre                         | Valor                  | Tipo     |
| ------------------------------ | ---------------------- | -------- |
| `ORIGEN_CONTENIDO`             | `d1`                   | variable |
| `CLOUDFLARE_ACCOUNT_ID`        | ID de la cuenta        | variable |
| `D1_BASE_ID`                   | ID de la base          | variable |
| `D1_TOKEN`                     | token **D1**, **Read** | secreto  |
| `PUBLIC_TURNSTILE_CLAVE_SITIO` | clave de sitio         | variable |

El token que Workers Builds usa por defecto no incluye D1. La versión de Node sale de `.nvmrc`.
Las claves del Worker no van aquí. Si falta `ORIGEN_CONTENIDO` o la clave de sitio, la compilación
se detiene.

Luego, en **Deploy Hooks**, crea uno para `main` y guárdalo en el Worker como secreto
`DEPLOY_HOOK`, igual que en el paso 5. Es una clave: quien la tenga puede lanzar compilaciones.

**Bien si:** al pulsar **Publicar** en el panel aparece una compilación en **Builds**, termina en
verde y `/version.json` sube de número. La documentación no dice en qué planes están los deploy
hooks. **[Comprobar en la cuenta]**

### 8. Comprobar

| Revisión                                  | Bien si                               |
| ----------------------------------------- | ------------------------------------- |
| Cambiar un texto en el panel y publicar   | Se ve en el sitio a los pocos minutos |
| `/keystatic` y `/muestra`                 | Responden 404                         |
| `/admin` en ventana privada               | Pide el código                        |
| Enviar el formulario con datos inventados | Verifica, dice que se recibió y llega |
| Permitir el análisis y navegar            | El panel muestra esas visitas         |
| Descargar un respaldo desde el panel      | Se guarda un archivo                  |
| `content-encoding` en una página          | Sigue llegando comprimida             |

El navegador donde usaste el panel no se cuenta: prueba las visitas desde otro.

### 9. Volver atrás

**El código:** en el Worker, **Deployments**, menú de la versión anterior, **Rollback**. O por
comandos:

```sh
npx cf workers versions list --worker estudio-sitio-web
npx cf workers deployments create --worker estudio-sitio-web --strategy percentage \
  --versions '[{"version_id":"ID_DE_LA_VERSION","percentage":100}]'
```

**Bien si:** **Deployments** muestra esa versión con el 100 %. **[Comprobar en la cuenta]**

El Rollback devuelve el sitio y el código del panel, no la base. El panel muestra que el sitio está
en una versión anterior y solo quien administra puede volver a publicar. Antes de hacerlo, si el
problema era el código, corrígelo en `main`: la compilación usa siempre esa rama.

**Cuidado con el formulario:** la versión publicada antes del ciclo 12 envía correo real sin
verificar que escribe una persona. Es la del 2026-12-25. Vuelve a ella solo mientras Access cubra todo el dominio, o
revoca antes la clave de Resend.

**El contenido:** en el panel, historial de la entrada o restaurar un respaldo, y volver a publicar.
Es una publicación nueva, con número mayor. No sirve el Rollback para esto.
D1 además permite volver a un minuto de los últimos 7 días en el plan gratuito con
`npx cf d1 time-travel`.

**En GitHub:** botón **Revert** de la solicitud integrada y nueva solicitud.

**Si Workers Builds falla:** publica a mano con los comandos del paso 6.

## Qué versión se compila

Toda compilación desde la base, la pida el deploy hook, un cambio en `main` o `npm run publicar`,
entrega la última versión aprobada en el panel: la mayor entre la que está en línea y las solicitudes
de publicación no fallidas. Lo guardado después, y los borradores, no salen. `/version.json` dice
cuál es. Los datos del estudio los aprueba solo quien administra. Para leer basta el token **D1**,
**Read**: la compilación solo consulta. Que ese permiso admita las consultas por la API queda
**[Comprobar en la cuenta]**.

## Estados de una publicación

El panel solo afirma lo que puede comprobar: compara lo aprobado con `/version.json` del sitio.

| En el historial  | Qué significa                                       |
| ---------------- | --------------------------------------------------- |
| Pedida           | Cloudflare aceptó la solicitud o aún no contesta    |
| En línea         | El sitio ya muestra esa versión                     |
| No se pudo pedir | Cloudflare rechazó la solicitud o no respondió      |
| Sin confirmar    | Pasaron 10 minutos y el sitio no muestra la versión |

Si el deploy hook no responde a tiempo la solicitud queda `fallida` y hay que volver a publicar,
aunque Cloudflare hubiera alcanzado a recibirla. El reintento es inmediato. Si Cloudflare tenía una
compilación en cola, entrega la misma y el historial lo dice. Admite 10 solicitudes por minuto por
Worker. El plan gratuito compila de a una, con 3.000 minutos al mes y 20 minutos como máximo por
compilación.

### Si queda Sin confirmar

1. En Cloudflare, el Worker, **Builds**: busca la compilación con el identificador del historial.
2. En cola o en curso: esperar. El panel la confirma solo cuando el sitio muestre la versión.
3. Con error: corregir lo que diga el registro y volver a publicar desde el panel.
4. En verde y el sitio sigue igual: revisar que las variables de compilación incluyan
   `ORIGEN_CONTENIDO=d1` y que el Deploy command sea el del paso 7.

### Si el sitio muestra una versión anterior

Ocurre tras un Rollback o si se publicó una compilación hecha desde archivos, que lleva la versión 0.
El panel no cambia nada por sí solo. Publicar de nuevo, solo por quien administra y con confirmación,
compila el contenido aprobado con el código actual de `main`. Los cambios sin publicar también salen.
Si `/version.json` no se puede leer, el panel dice que no pudo comprobarlo. Dice lo mismo si el
sitio muestra un número mayor que el de la base, como al restaurar una copia antigua de D1: no
afirma que está al día.

### Saber si la compilación falló

No está implementado, porque el panel tendría que recibir más permisos que los actuales. Requiere que
el propietario lo autorice:

- Consultar la API de Workers Builds. Exige un token propio de usuario con permiso de **edición** de
  Workers Builds, porque no hay uno documentado de solo lectura.
- Recibir los avisos de compilación con Event Subscriptions y Queues, que agrega un recurso y un
  consumidor en la cuenta.

## Regla de límite de la zona, opcional

En `dinovance.cl`, **Security**, **WAF**, **Rate limiting rules**: si la ruta es `/api/contacto` o
`/api/visita`, contar por IP, 5 solicitudes en 10 segundos, bloquear 10 segundos. El plan gratuito
permite una sola regla para toda la zona
([documentación](https://developers.cloudflare.com/waf/rate-limiting-rules/)).
**[Comprobar en la cuenta]**

## Ensayo sin cuenta

`npm run panel` levanta sitio y panel en este equipo con los tres roles
([api-panel](api-panel.md)). Para ensayar las migraciones:

```sh
base=$(mktemp -d)
npx cf d1 migrations apply 11111111-2222-4333-8444-555555555555 --local --persist-to "$base/cf" --dir migrations
```

El ensayo completo, con carga y compilación desde la base, está en `tests/e2e/origen-d1.test.mjs`.

## Armar la maqueta desde cero

Ya está hecho en la maqueta actual. Sirve para repetirlo en otra cuenta o dominio.

### Proteger `main`

**Settings**, **Branches**, regla para `main`: exigir solicitud y el control `verificar`. Una cuenta
personal gratuita de GitHub no protege ramas de repositorios privados.

### Proteger todo el sitio con Access

Va **antes** de la primera publicación. El correo real exige
Turnstile ([decisión 0007](decisiones/0007-verificacion-con-turnstile.md)). Mantén Access
mientras sea maqueta.

1. En **Zero Trust**, **Integrations**, **Identity providers**, agrega **One-time PIN**. Zero Trust
   es gratis hasta 50 usuarios, y al activarlo puede pedir un medio de pago.
2. Aplicación **Self-hosted and private** con el dominio completo y una política **Allow** con los
   correos invitados. No permitas un dominio público como `gmail.com`.

**Bien si:** en ventana privada se pide el acceso y un correo no autorizado no ve nada. Qué pedir a
quienes prueban está en [probar la maqueta](../estudio/probar-la-maqueta.md).

### Publicar por primera vez

Con las claves de correo puestas, antes hace falta [Turnstile](#antes-de-todo-turnstile).

```sh
npm ci
PUBLIC_TURNSTILE_CLAVE_SITIO=CLAVE_DE_SITIO npm run build
npx cf auth login
npx cf deploy --prebuilt --dry-run
npx cf deploy --prebuilt
```

`--prebuilt` sube lo último que se compiló. `cloudflare.config.ts` desactiva `workers.dev` y las
vistas previas. El dominio propio crea el registro DNS y el certificado.

### Recibir los correos del formulario

1. Crea la cuenta en Resend **con el correo que recibirá las consultas**: el remitente
   `onboarding@resend.dev` solo entrega a esa dirección.
2. En **API Keys**, crea una clave con permiso **Sending access**.
3. En la raíz, crea `.env.cloudflare`, que Git ignora:

   ```sh
   RESEND_API_KEY=la-clave-creada
   CORREO_DESTINO=el-correo-de-la-cuenta
   TURNSTILE_SECRETO=el-secreto-del-widget
   ```

4. Publica con las claves:

   ```sh
   PUBLIC_TURNSTILE_CLAVE_SITIO=CLAVE_DE_SITIO npm run build
   npx cf deploy --prebuilt --dry-run --secrets-file .env.cloudflare
   npx cf deploy --prebuilt --secrets-file .env.cloudflare
   ```

**Bien si:** la consulta de prueba llega al correo. El plan gratuito admite 100 al día y 3.000 al
mes. Para cortar el envío rápido, revoca la clave en Resend.

## Antes de pasar a producción

Dominio del Estudio en `SITIO.url`, en `cloudflare.config.ts` y en el widget de Turnstile, `maqueta` en `false` y sin
`X-Robots-Tag` en `public/_headers` ([pendientes](pendientes-tecnicos.md)). La aplicación de Access
de todo el dominio se quita y la del panel se mantiene. No actives Web Analytics automático: carga
su script sin permiso de la visita.

## Fuentes

- <https://developers.cloudflare.com/workers/ci-cd/builds/>
- <https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/>
- <https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/>
- <https://developers.cloudflare.com/d1/reference/time-travel/>
