# Demostración del panel

Guion para mostrar el panel en un equipo propio, con datos ficticios. No usa internet, no envía
correos y no publica. Actualizado: 2026-12-25.

## Preparar

1. `npm ci` y `npm run panel`. Tarda un poco la primera vez.
2. Abrir <http://127.0.0.1:8788/entrar> y elegir un rol.
3. Para empezar de nuevo, detener el panel y usar otra carpeta con `PANEL_CARPETA`.

No escribir nombres, correos ni casos reales durante la demostración.

## Recorrido, unos diez minutos

1. Como administrador, **Resumen**: qué hay publicado y qué falta.
2. **Artículos**: escribir uno, mirar la vista previa y guardarlo.
3. **Imágenes**: subir una, mandar otra a la papelera y restaurarla.
4. **Publicar**: ver la lista de cambios y descartar uno. En local dice que la publicación no está
   activada, y es correcto.
5. **Usuarios**: explicar los tres roles.
6. Cerrar sesión y entrar como editor: no ve usuarios, ni puede cambiar los datos del estudio.
7. **Reportes** estará vacío, porque no se inventan visitas.

## Qué decir con exactitud

| Parte                                     | Estado                                                        |
| ----------------------------------------- | ------------------------------------------------------------- |
| Contenido, imágenes, historial y papelera | Funciona y está probado en local                              |
| Roles y permisos                          | Funcionan y están probados en local                           |
| Ingreso de la demostración                | Simulado, dice **Ingreso simulado** en la pantalla            |
| Ingreso con código por correo             | Programado. Falta configurarlo y probarlo con una cuenta real |
| Botón Publicar                            | Programado. Falta conectarlo a Cloudflare                     |
| Formulario contra programas automáticos   | Programado. Falta crear la verificación en Cloudflare         |
| Sitio de prueba en línea                  | Es una versión anterior, sin panel, solo para invitados       |

No decir que está listo para producción, ni que cerrar sesión corta el acceso en el mismo instante:
la documentación de Cloudflare indica de 20 a 30 segundos.

## Qué falta para usarlo de verdad

Los pasos están en [publicación](publicacion.md). Además, los datos y textos reales, el dominio, la
revisión jurídica y la aprobación del Estudio
([qué necesitamos](../estudio/que-necesitamos-del-estudio.md)).
