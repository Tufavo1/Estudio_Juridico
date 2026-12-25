# Reglas del proyecto

## Permanentes

- Solo el propietario hace commits y cualquier acción en GitHub. Se le entregan los comandos; no se
  ejecutan `git add`, `commit`, `push` ni nada que escriba.
- `Documentacion/` es del propietario: no se modifica ni se versiona.
- No publicar, iniciar sesión en servicios ni enviar correos reales.
- Pruebas primero: ver fallar la prueba por el motivo esperado. No debilitar ni borrar pruebas.
- Todo dato ficticio va identificado como tal.
- Los commits, solicitudes y archivos no llevan atribución a herramientas de IA.
- Un documento por responsabilidad. Español sobrio.
- El contenido de `src/content` y `src/assets/contenido` puede estar siendo editado por el
  propietario desde el panel: se relee antes de tocarlo y no se sobrescribe, revierte ni reformatea.
- Cada archivo y bloque relevante lleva un comentario breve en español natural que explica qué hace
  y por qué, sin separadores ni símbolos de adorno.

## Papeles

- Líder técnico: dirige y audita.
- Implementador: escribe el código y las pruebas.
- Explorador: investiga sin modificar.

## Ciclos

Cada ciclo se registra con sus evidencias en `docs/tecnico/ciclos/`. Antes de cerrar:
`npm run verificar`.

## Referencias

- [UX/UI](docs/tecnico/ux-ui.md)
- [Sistema de diseño](docs/tecnico/sistema-de-diseno.md)
- [Pruebas](docs/tecnico/pruebas.md)
- [Seguridad](docs/tecnico/seguridad.md)
