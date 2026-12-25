# Guía del panel

El panel sirve para cambiar textos e imágenes. Por ahora funciona solo en el computador donde está
el proyecto. Los botones están en inglés.

## Abrir

1. En una terminal, dentro del proyecto, escribe `npm run dev`.
2. Abre `http://127.0.0.1:4321/keystatic` en el navegador.

Al terminar, cierra la terminal o presiona Ctrl y C. No uses `--host`, porque otras personas de la
red podrían entrar al panel.

## Botones

| Botón         | Qué hace                       |
| ------------- | ------------------------------ |
| `Create`      | Crea una entrada               |
| `Save`        | Guarda los cambios             |
| `Delete`      | Borra la entrada               |
| `Choose file` | Elige una imagen               |
| `Add`         | Agrega un elemento a una lista |
| `Remove`      | Quita un elemento o una imagen |

Guardar cambia los archivos del computador. No publica nada en internet.

## Portada

Entra en **Portada**. Puedes cambiar el título, la bajada, Nosotros, los valores (al menos uno),
la entrevista y las preguntas frecuentes.

**Imagen de portada (opcional)**: es la foto grande de la portada. Usa una foto horizontal o
vertical en formato 4:5, en JPG o WebP, de hasta 5 MB. Si la dejas vacía, la portada se muestra solo
con texto y funciona igual.

La entrevista tiene cuatro campos: título, texto, imagen y enlace. Completa los cuatro, o deja los
cuatro vacíos para ocultarla. Si queda a medias, el sitio no se puede compilar y aparece un
mensaje que dice qué falta.

El enlace es una dirección del sitio, como `/articulos/nombre-del-articulo`, o una que empiece con
`https://`.

## Áreas

Entra en **Áreas de práctica**. Cada área tiene título, ícono, resumen de hasta 160 caracteres,
imagen, video opcional, orden y contenido. Solo aparece si marcas **Publicada**. Una publicada no
puede quedar sin contenido.

## Equipo

Entra en **Equipo**. Cada persona tiene nombre, título profesional, cargo, foto opcional,
biografía breve, áreas, orden y currículum. Solo aparece si marcas **Visible en el sitio**. Sin
foto se muestran las iniciales.

## Artículos

Entra en **Artículos**. Cada uno tiene título, fecha, autor, área, resumen, imagen, video opcional,
estado y contenido. Con estado **Borrador** no aparece en el sitio. En las listas de autor y área
se ve la dirección de la página, no el nombre completo. Revisa que la fecha exista, porque el panel
acepta fechas imposibles.

## Testimonios

Entra en **Testimonios**. Cada uno tiene autor autorizado, detalle, texto, fecha de la
autorización, orden y la marca de visible. Publica solo testimonios con autorización escrita.

## Imágenes

Usa JPG, PNG o WebP de hasta 5 MB. El panel deja subir otras, pero después el sitio no se puede
compilar y el mensaje indica cuál es la imagen.

## Videos

Pega el enlace de YouTube o Vimeo. No se suben archivos de video.

## Qué no escribir

No prometas resultados ni porcentajes de éxito. Hay una revisión automática de frases prohibidas
que no reemplaza la lectura de una persona.

## Qué pasa con lo que guardas

- Guardar cambia los archivos del computador. Se ven al momento mientras el panel está abierto.
- Para que lleguen al sitio publicado, el propietario del proyecto debe revisarlos y publicarlos.
- El panel no existe en el sitio publicado: la dirección `/keystatic` no se encuentra.
- Administrarlo desde internet está pendiente. El detalle técnico está en
  [la decisión 0003](../tecnico/decisiones/0003-administracion-en-produccion.md).

## Antes de dar por listo un cambio

Avisa a quien mantiene el proyecto para que lo revise antes de publicar. Esa persona ejecuta las
pruebas (ver [pruebas](../tecnico/pruebas.md)); algunas esperan el contenido de ejemplo y habrá que
actualizarlas al cargar el contenido real.
