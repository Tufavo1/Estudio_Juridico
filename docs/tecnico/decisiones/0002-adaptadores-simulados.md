# 0002. Contacto con adaptadores simulados

Fecha: 2026-12-23. Estado: Aceptada (líder técnico, 2026-12-23).

Nota (2026-12-24): con claves configuradas el envío es real; ver la
[decisión 0004](0004-correo-con-resend.md). La verificación sigue simulada.

Nota (2026-12-25): la verificación real está en el código, pendiente de activar; ver la
[decisión 0007](0007-verificacion-con-turnstile.md).

Condición: toda ruta de servidor nueva debe revisar el origen, porque el control de Astro está apagado.

## Contexto

La maqueta necesita el formulario completo sin enviar ni guardar nada, y sin cargar terceros.

## Decisión

- `POST /api/contacto` es la única parte que corre en el servidor. Las reglas están en
  `procesarContacto`.
- `src/lib/contacto/adaptadores-simulados.ts` entrega un verificador que acepta un pase fijo y un
  envío que no hace nada. Solo existen con `SITIO.maqueta` en `true`.
- Sin adaptadores, el servicio responde 502 con WhatsApp. Nunca responde que envió.
- El servidor lee los tipos de consulta de `/contacto-opciones.json`, generado al compilar. No
  importa el contenido, que incluye lo oculto.
- El control de origen de Astro (`security.checkOrigin`) está apagado, porque el servicio revisa
  el origen de toda solicitud y responde con su formato y encabezados.
- El formulario no repite la validación en el navegador. Reutilizar el esquema subía su código de
  1,6 KB a 33 KB comprimidos.

## Qué falta para producción

- Adaptador de Turnstile: clave de sitio, secreto en Cloudflare y llamada a `siteverify`.
- El componente de Turnstile en la página. Es un script de terceros que se carga sin clic, así que
  hay que informarlo y decidir cuándo cargarlo.
- Adaptador de correo, con el proveedor y la dirección del Estudio [Por definir].
- Límite de solicitudes en Cloudflare.
- Decidir los registros de la plataforma, que pueden guardar la dirección IP.
- Poner `maqueta` en `false` y revisar los textos legales.

## Consecuencias

- El Worker ya no es solo de archivos: tiene código y se ejecuta primero en `/api/*`.
- El 502 se prueba con pruebas unitarias y simulando la red en el navegador, no con las colecciones de la API, para
  no dejar en el sitio una forma de provocarlo.
