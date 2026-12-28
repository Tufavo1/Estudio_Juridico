# Cambios

## Publicado en la maqueta el 2026-12-27

Incluye también los ciclos 09, 11 y 12. El panel está en el código, pero cerrado en línea.

- Formulario con un solo medio de contacto a la vez, correo o celular.
- Portada más corta en el teléfono y uso del ancho en pantallas grandes.
- Aviso de cookies más bajo, y sin mover la página al cargar.
- Panel: vista previa al lado del editor, búsqueda y páginas en la biblioteca.
- Corregido: el panel dejaba de seguir una publicación tras un corte.
- Turnstile configurado para el formulario.

## Ciclo 12

- Publicar aprueba una versión, los datos del estudio los publica quien administra y hay historial.
- Las imágenes pasan por una papelera antes de borrarse.
- Página de ingreso, cierre de sesión y avisos de sesión vencida.
- Panel rediseñado: barra plegable, uso del ancho y resumen en dos zonas.
- El formulario con correo real exige Turnstile.
- Newman se reemplaza por un ejecutor propio y `npm audit` queda sin avisos.
- Corregido: lo escrito mientras se guardaba una entrada se daba por guardado.
- Corregido: el alta de usuarios aceptaba correos no válidos.
- Auditoría de uso del panel: foco que no queda tapado, errores junto a su campo, aviso al descargar
  con la sesión vencida y texto ampliado sin desborde.

## Ciclo 11

- Panel de administración propio: usuarios y roles, editor con vista previa, historial, papelera,
  imágenes, publicación, métricas, reportes y respaldo. Funciona en el teléfono y con teclado.
  [Guía](docs/estudio/guia-panel.md).
- Se retira Keystatic.
- Métricas propias solo con permiso y tope de envíos del formulario.
- Corregido: el menú móvil se cerraba al abrirse en Chrome entre 768 y 782 px.

## Ciclo 09

- Contenido ficticio completo en lugar del texto de relleno.
- El formulario puede enviar el correo de verdad por Resend, y dice cuándo es una simulación.
- Menú de accesibilidad de tres botones, panel en español y ordenado, y catálogo de piezas explicado.
- Errores del formulario que se retiran al corregir e indicaciones visibles.
- Subdominio de la maqueta, créditos de Dinovance y plan de carga con JMeter.

## 0.1.0 (2026-12-23)

Primera maqueta funcional, con contenido de ejemplo.

- Portada, áreas, equipo, artículos, contacto, privacidad, aviso legal y páginas de error.
- Formulario de contacto con envío y verificación simulados.
- Botón de WhatsApp y código QR.
- Panel de edición local.
- Pruebas unitarias, en navegador y del servicio, y verificación en paralelo.
