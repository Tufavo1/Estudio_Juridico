# Guía del panel

El panel sirve para cambiar textos e imágenes. Por ahora funciona solo en el computador donde está
el proyecto. Está casi todo en español, con algunos botones en inglés.

## Abrir

1. En una terminal, dentro del proyecto, escribe `npm run dev`.
2. Abre `http://127.0.0.1:4321/keystatic` en el navegador.

Al terminar, cierra la terminal o presiona Ctrl y C. No uses `--host`, porque otras personas de la
red podrían entrar al panel.

## Cómo está ordenado

| Grupo             | Qué contiene                                                       |
| ----------------- | ------------------------------------------------------------------ |
| Página de inicio  | **Textos de la portada**                                           |
| Contenido         | **Áreas de práctica**, **Equipo**, **Artículos** y **Testimonios** |
| Datos del estudio | **Datos y contacto**                                               |

Cada campo dice bajo su nombre dónde se ve en el sitio.

## Botones

| Botón         | Qué hace                                               |
| ------------- | ------------------------------------------------------ |
| `Crear`       | Crea una entrada                                       |
| `Guardar`     | Guarda una entrada                                     |
| `Save`        | Guarda los textos de la portada o los datos y contacto |
| `Choose file` | Elige una imagen                                       |
| `Remove`      | Quita un elemento o una imagen                         |

El menú de cada entrada permite borrarla (`Delete entry`). Guardar cambia los archivos del
computador. No publica nada en internet.

## Textos de la portada

Puedes cambiar el título principal, el texto de presentación, Quiénes somos, los valores (al menos
uno), los pasos de «Cómo trabajamos», lo que pasa después de enviar, la entrevista y las preguntas
frecuentes.

**Imagen de portada (opcional).** Foto horizontal en JPG, PNG, WebP o AVIF, de hasta 5 MB. El
desenfoque del lado del texto y el recorte para teléfono se crean solos. Conviene que las personas
queden hacia la derecha. Sin foto, la portada se muestra solo con texto.

**Punto de interés de la foto de portada.** Dos números de 0 a 100 que dicen qué parte no se debe
cortar: de izquierda a derecha y de arriba a abajo. Si no los tocas se usa el centro.

**Foto de «Quiénes somos» (opcional).** Acompaña a esa sección.

**Cómo trabajamos.** Hasta cuatro pasos, cada uno con un nombre corto y una explicación. **Qué pasa
después de enviar:** hasta cuatro líneas junto al formulario. Si dejas vacía cualquiera de las dos
listas se muestran los textos habituales.

**Entrevista.** Completa título, texto y enlace, o déjalos vacíos para ocultarla. La foto es
opcional y hoy no se muestra. El enlace es una dirección del sitio, como
`/articulos/nombre-del-articulo`, o una que empiece con `https://`.

## Áreas de práctica

Título, resumen de hasta 160 caracteres, contenido, imagen opcional, video opcional, ícono y orden.
Solo aparece si marcas **Publicada**. Una publicada no puede quedar sin contenido. El primer párrafo
del contenido dice a quién ayuda el área, y los primeros puntos de su lista se muestran como
situaciones.

## Equipo

Nombre, cargo, título profesional, foto opcional, biografía breve, currículum, áreas y orden. Solo
aparece si marcas **Visible en el sitio**. Sin foto se muestran las iniciales.

## Artículos

Título, resumen, contenido, estado, fecha, autor, área, imagen y video opcional. Con estado
**Borrador** no aparece en el sitio. En las listas de autor y área se ve la dirección de la página,
no el nombre completo. Revisa que la fecha exista, porque el panel acepta fechas imposibles.

## Testimonios

Quién lo dice, testimonio, detalle, fecha de la autorización escrita, orden y **Visible en el
sitio**. La portada muestra solo el primero según el orden. Publica solo testimonios con
autorización escrita.

## Datos y contacto

Nombre, razón social, RUT, domicilio, correo, WhatsApp, mensaje inicial, horario, mapa, primera
consulta y redes sociales.

## Imágenes

Usa JPG, PNG, WebP o AVIF de hasta 5 MB. Las fotos HEIC de algunos teléfonos no sirven. El panel deja subir otras, pero después el sitio no se puede
compilar y el mensaje indica cuál es la imagen. No necesitas achicarlas: el sitio las comprime solo
y les quita los datos de la cámara.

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
