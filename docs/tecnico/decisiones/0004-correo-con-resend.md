# 0004. Correo de la maqueta con Resend

Fecha: 2026-12-24. Estado: Aceptada (pedido del propietario).

## Contexto

El formulario de la maqueta debe llegar de verdad a un correo, con un plan gratuito y sin agregar
dependencias.

## Decisión

- Adaptador `src/lib/contacto/resend.ts`: una llamada `fetch` a la API de Resend, solo texto plano.
- `RESEND_API_KEY` y `CORREO_DESTINO` son secretos del Worker. Con los dos se envía; sin ninguno
  la maqueta simula y lo dice; con uno solo se responde 502.
- Remitente `onboarding@resend.dev`: funciona sin configurar DNS y el destinatario es el propio
  correo de la cuenta. Verificar `dinovance.cl` en Resend permitiría otro remitente y otros
  destinatarios.
- La privacidad y el aviso del formulario dicen que, si el envío está activo, la consulta la recibe
  Dinovance.

## Riesgo pendiente de aceptación

Con las claves puestas no hay ninguna verificación humana: la maqueta usa el verificador simulado
y su pase está a la vista en el HTML (atributo `data-pase`). Comprobar el origen no frena a un
programa, que puede escribir esa cabecera. Tampoco hay límite de solicitudes. Quien alcance la
dirección puede agotar los 100 correos diarios y llenar la bandeja del propietario. No puede elegir
destinatario ni remitente, ni leer datos de otros.

Por eso **Cloudflare Access es obligatorio mientras el correo real esté activo** sin Turnstile ni
límite de solicitudes. Es un control externo: el código no lo exige ni lo comprueba. Para cortar
el envío de inmediato, revocar la clave en Resend (**API Keys**) o borrar el secreto
`RESEND_API_KEY` del Worker.

## Para producción

Siguen pendientes Turnstile, el límite de solicitudes, el dominio verificado y el correo del
Estudio. Reemplaza el envío simulado de la [decisión 0002](0002-adaptadores-simulados.md) cuando
hay claves.

## Actualización del 2026-12-25

La [decisión 0007](0007-verificacion-con-turnstile.md) exige Turnstile real para enviar correo. El
pase simulado ya no autoriza ningún envío real y sin Turnstile el formulario responde 502. El riesgo
descrito arriba se mantiene solo mientras siga publicada la versión anterior, así que hasta entonces
Access sigue siendo obligatorio. La clave de idempotencia ya no es aleatoria.

## Actualización del 2026-12-27

La versión publicada ya exige Turnstile. Access se mantiene mientras sea maqueta, porque sin la base D1
no hay tope de envíos.
