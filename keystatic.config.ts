// Configuración del panel de edición (Keystatic): qué se puede editar y cómo se guarda en archivos.

import { collection, config, fields, singleton } from '@keystatic/core';
import { createElement } from 'react';
import {
  ESTADOS,
  ICONOS,
  LARGO_RESUMEN,
  LARGOS_PASOS,
  MODALIDADES,
  PATRONES,
} from './src/lib/contenido/limites';
import { slugDesdeTitulo } from './src/lib/slug';

// Validación común para los campos obligatorios.
const conTexto = { regex: PATRONES.conTexto, message: 'Este campo es obligatorio.' };

type Opciones = { description?: string; multiline?: boolean };

// Marca del panel: fondo marino y trazo dorado, legibles sobre el tema claro y el oscuro.
function marca() {
  return createElement(
    'svg',
    { width: 24, height: 24, viewBox: '0 0 24 24', 'aria-hidden': true },
    createElement('rect', { width: 24, height: 24, rx: 5, fill: '#0f1f3a' }),
    createElement('path', {
      d: 'M12 5v13M8 18h8M6 8h12M6 8l-2.5 5h5zM18 8l-2.5 5h5z',
      fill: 'none',
      stroke: '#e7c97a',
      strokeWidth: 1.4,
      strokeLinejoin: 'round',
    }),
  );
}

// Atajos para no repetir la configuración de cada tipo de campo.
const obligatorio = (label: string, opciones: Opciones = {}, largo?: number) =>
  fields.text({
    label,
    ...opciones,
    validation: { isRequired: true, pattern: conTexto, ...(largo && { length: { max: largo } }) },
  });

const conFormato = (label: string, regex: RegExp, message: string, description: string) =>
  fields.text({
    label,
    description,
    validation: { isRequired: true, pattern: { regex, message } },
  });

const nombreConSlug = (label: string, description: string) =>
  fields.slug({
    name: { label, description, validation: { isRequired: true, pattern: conTexto } },
    slug: {
      label: 'Dirección de la página',
      description: 'Se genera sola. Cambiarla rompe los enlaces ya compartidos.',
      generate: slugDesdeTitulo,
    },
  });

/** Cada colección guarda sus imágenes en su propia carpeta, que Astro optimiza al compilar. */
const imagen = <R extends boolean>(label: string, carpeta: string, obligatoria: R, donde: string) =>
  fields.image({
    label,
    description: `${donde} JPG, PNG, WebP o AVIF de hasta 5 MB.`,
    directory: `src/assets/contenido/${carpeta}`,
    publicPath: `../../assets/contenido/${carpeta}/`,
    validation: { isRequired: obligatoria as boolean },
  });

// Video opcional, orden en la lista y texto largo con formato.
const video = (donde: string) =>
  fields.text({
    label: 'Video (opcional)',
    description: `${donde} Pega el enlace de YouTube o Vimeo. Se carga solo cuando la persona lo pide.`,
    validation: {
      pattern: {
        regex: new RegExp(`^$|${PATRONES.video.source}`),
        message: 'Usa un enlace https de YouTube o Vimeo.',
      },
    },
  });

const orden = (donde: string) =>
  fields.integer({
    label: 'Orden en la lista',
    description: `${donde} El número menor aparece primero, por ejemplo 1.`,
    defaultValue: 1,
    validation: { isRequired: true, min: 0 },
  });

const cuerpo = (label: string, donde: string) =>
  fields.markdoc({
    label,
    description: `${donde} No puede quedar vacío si la página está a la vista.`,
    // Se guarda como .md para que Astro lo lea sin dependencias adicionales.
    extension: 'md',
    options: { heading: [2, 3], image: false, table: false, codeBlock: false, code: false },
  });

// Panel local en español, con el menú agrupado según dónde se ve cada cosa.
export default config({
  storage: { kind: 'local' },
  locale: 'es-ES',
  ui: {
    brand: { name: 'Panel del Estudio', mark: marca },
    navigation: {
      'Página de inicio': ['portada'],
      Contenido: ['areas', 'equipo', 'articulos', 'testimonios'],
      'Datos del estudio': ['ajustes'],
    },
  },
  // Colecciones: listas de entradas del mismo tipo, una por archivo.
  collections: {
    // Áreas de práctica.
    areas: collection({
      label: 'Áreas de práctica',
      slugField: 'titulo',
      path: 'src/content/areas/*',
      format: { contentField: 'contenido' },
      columns: ['titulo', 'orden', 'publicada'],
      previewUrl: '/areas/{slug}',
      schema: {
        titulo: nombreConSlug(
          'Título',
          'Nombre del área en el menú de áreas y en su página. Por ejemplo, «Familia».',
        ),
        resumen: obligatorio(
          'Resumen',
          {
            multiline: true,
            description:
              'Texto corto bajo el título, en la tarjeta del área. Hasta 160 caracteres. Por ejemplo, «Alimentos, cuidado de hijos y divorcio».',
          },
          LARGO_RESUMEN,
        ),
        contenido: cuerpo('Contenido', 'Texto principal de la página del área.'),
        imagen: imagen(
          'Imagen (opcional)',
          'areas',
          false,
          'Se ve en la portada, en la lista de áreas y en la página del área. Sin foto el área se muestra solo con texto.',
        ),
        video: video('Se muestra junto a la imagen, en la página del área.'),
        icono: fields.select({
          label: 'Ícono',
          description: 'Dibujo que identifica el área.',
          options: ICONOS,
          defaultValue: 'scale',
        }),
        orden: orden('Posición del área en la portada y en la lista de áreas.'),
        publicada: fields.checkbox({
          label: 'Publicada',
          description: 'Sin marcar, el área no aparece en ninguna página.',
          defaultValue: false,
        }),
      },
    }),
    // Personas del equipo.
    equipo: collection({
      label: 'Equipo',
      slugField: 'nombre',
      path: 'src/content/equipo/*',
      format: { contentField: 'curriculum' },
      columns: ['nombre', 'orden', 'visible'],
      previewUrl: '/equipo/{slug}',
      schema: {
        nombre: nombreConSlug(
          'Nombre',
          'Nombre completo, como aparece en la tarjeta y en el perfil. Por ejemplo, «Ana Pérez Soto».',
        ),
        cargo: obligatorio('Cargo', {
          description: 'Se ve bajo el nombre. Por ejemplo, «Socia».',
        }),
        tituloProfesional: obligatorio('Título profesional', {
          description: 'Se ve en la tarjeta y en el perfil. Por ejemplo, «Abogada».',
        }),
        foto: imagen('Foto (opcional)', 'equipo', false, 'Sin foto se muestran las iniciales.'),
        bioBreve: obligatorio('Biografía breve', {
          multiline: true,
          description: 'Una o dos frases de presentación, en la página del equipo y en el perfil.',
        }),
        curriculum: cuerpo('Currículum', 'Texto principal del perfil.'),
        areas: fields.multiRelationship({
          label: 'Áreas en que trabaja',
          description: 'La persona aparece en la página de cada área que elijas.',
          collection: 'areas',
        }),
        orden: orden('Posición de la persona en la lista del equipo.'),
        visible: fields.checkbox({
          label: 'Visible en el sitio',
          description: 'Sin marcar, la persona no aparece en ninguna página.',
          defaultValue: false,
        }),
      },
    }),
    // Artículos.
    articulos: collection({
      label: 'Artículos',
      slugField: 'titulo',
      path: 'src/content/articulos/*',
      format: { contentField: 'contenido' },
      entryLayout: 'content',
      columns: ['titulo', 'fecha', 'estado'],
      previewUrl: '/articulos/{slug}',
      schema: {
        titulo: nombreConSlug(
          'Título',
          'Titular del artículo en la portada, en la lista y en su página.',
        ),
        resumen: obligatorio('Resumen', {
          multiline: true,
          description: 'Una o dos frases que se ven bajo el título, en las listas de artículos.',
        }),
        contenido: cuerpo('Contenido', 'Texto completo del artículo.'),
        estado: fields.select({
          label: 'Estado',
          description: 'Un borrador no aparece en el sitio. «Publicado» sí.',
          options: ESTADOS,
          defaultValue: 'borrador',
        }),
        fecha: fields.date({
          label: 'Fecha',
          description:
            'Se muestra con el artículo y ordena la lista, del más nuevo al más antiguo.',
          defaultValue: { kind: 'today' },
          validation: { isRequired: true },
        }),
        autor: fields.relationship({
          label: 'Autor',
          description: 'Persona del equipo que firma el artículo.',
          collection: 'equipo',
          validation: { isRequired: true },
        }),
        area: fields.relationship({
          label: 'Área',
          description: 'El artículo aparece también en la página de esta área.',
          collection: 'areas',
          validation: { isRequired: true },
        }),
        imagen: imagen(
          'Imagen',
          'articulos',
          true,
          'Se ve en la lista y en la página del artículo.',
        ),
        video: video('Se muestra dentro del artículo.'),
      },
    }),
    // Testimonios, con la fecha del permiso para publicarlos.
    testimonios: collection({
      label: 'Testimonios',
      slugField: 'autor',
      path: 'src/content/testimonios/*',
      format: { data: 'yaml' },
      columns: ['autor', 'orden', 'visible'],
      previewUrl: '/#testimonios',
      schema: {
        autor: nombreConSlug(
          'Quién lo dice',
          'Nombre que se publica, siempre con autorización escrita. Por ejemplo, «J. P.».',
        ),
        texto: obligatorio('Testimonio', {
          multiline: true,
          description:
            'Las palabras de la persona. La portada muestra solo el primero por orden. No prometas resultados.',
        }),
        detalle: obligatorio('Detalle', {
          description: 'Se ve junto al nombre. Por ejemplo, «Consulta de familia».',
        }),
        fechaAutorizacion: fields.date({
          label: 'Fecha de la autorización escrita',
          description: 'Registro interno del permiso para publicar. No se muestra en el sitio.',
          validation: { isRequired: true },
        }),
        orden: orden('Posición del testimonio. La portada muestra solo el primero.'),
        visible: fields.checkbox({
          label: 'Visible en el sitio',
          description: 'Sin marcar, el testimonio no aparece.',
          defaultValue: false,
        }),
      },
    }),
  },
  // Singletons: contenidos únicos, sin lista.
  singletons: {
    // Textos de la portada.
    portada: singleton({
      label: 'Textos de la portada',
      path: 'src/content/portada/',
      format: { data: 'yaml' },
      previewUrl: '/',
      schema: {
        titulo: obligatorio('Título principal', {
          description: 'La frase grande al entrar al sitio.',
        }),
        bajada: obligatorio('Texto de presentación', {
          multiline: true,
          description: 'El párrafo que acompaña al título principal.',
        }),
        imagenHero: imagen(
          'Imagen de portada (opcional)',
          'portada',
          false,
          'Foto de fondo del inicio. El desenfoque y el recorte para teléfono se crean solos. Deja a las personas hacia la derecha: el texto va a la izquierda.',
        ),
        enfoque: fields.object(
          {
            x: fields.integer({
              label: 'De izquierda (0) a derecha (100)',
              defaultValue: 50,
              validation: { min: 0, max: 100 },
            }),
            y: fields.integer({
              label: 'De arriba (0) a abajo (100)',
              defaultValue: 50,
              validation: { min: 0, max: 100 },
            }),
          },
          {
            label: 'Punto de interés de la foto de portada',
            description: 'Lo que debe quedar a la vista al recortarla. Con 50 y 50 es el centro.',
          },
        ),
        nosotros: obligatorio('Quiénes somos', {
          multiline: true,
          description: 'Párrafo de «Quiénes somos y cómo trabajamos», en la portada.',
        }),
        valores: fields.array(obligatorio('Valor'), {
          label: 'Valores',
          description: 'Palabras destacadas bajo «Quiénes somos». Por ejemplo, «Claridad».',
          itemLabel: (valor) => valor.value,
          validation: { length: { min: 1 } },
        }),
        imagenNosotros: imagen(
          'Foto de «Quiénes somos» (opcional)',
          'portada',
          false,
          'Acompaña a «Quiénes somos y cómo trabajamos».',
        ),
        pasos: fields.array(
          fields.object({
            titulo: obligatorio('Paso', {}, LARGOS_PASOS.titulo),
            texto: obligatorio('Explicación', { multiline: true }, LARGOS_PASOS.texto),
          }),
          {
            label: 'Cómo trabajamos',
            description: `Hasta ${LARGOS_PASOS.cantidad} pasos. Si se deja vacío se muestran los tres habituales.`,
            itemLabel: (p) => p.fields.titulo.value,
            validation: { length: { max: LARGOS_PASOS.cantidad } },
          },
        ),
        despues: fields.array(obligatorio('Línea', {}, LARGOS_PASOS.despues), {
          label: 'Qué pasa después de enviar',
          description: `Junto al formulario, hasta ${LARGOS_PASOS.cantidad} líneas de ${LARGOS_PASOS.despues} caracteres.`,
          itemLabel: (l) => l.value,
          validation: { length: { max: LARGOS_PASOS.cantidad } },
        }),
        entrevista: fields.object(
          {
            titulo: fields.text({ label: 'Título de la entrevista' }),
            texto: fields.text({ label: 'Texto de la entrevista', multiline: true }),
            imagen: imagen(
              'Imagen (opcional)',
              'portada',
              false,
              'Puede quedar vacía: el diseño actual no muestra esta foto.',
            ),
            enlace: fields.text({
              label: 'Enlace',
              description:
                'A dónde lleva el título de la entrevista, en «Para informarte». Por ejemplo, /articulos/nombre.',
              validation: {
                pattern: {
                  regex: new RegExp(`^$|${PATRONES.enlace.source}`),
                  message: 'Usa una ruta del sitio o un enlace https.',
                },
              },
            }),
          },
          {
            label: 'Entrevista',
            description:
              'Completa título, texto y enlace, o déjalos vacíos para ocultarla. La foto es opcional y no se muestra.',
          },
        ),
        preguntas: fields.array(
          fields.object({
            pregunta: obligatorio('Pregunta'),
            respuesta: obligatorio('Respuesta', { multiline: true }),
          }),
          {
            label: 'Preguntas frecuentes',
            description: 'Se abren una a una en la portada.',
            itemLabel: (p) => p.fields.pregunta.value,
          },
        ),
      },
    }),
    // Datos del Estudio y medios de contacto.
    ajustes: singleton({
      label: 'Datos y contacto',
      path: 'src/content/ajustes/',
      format: { data: 'yaml' },
      previewUrl: '/contacto',
      schema: {
        nombre: obligatorio('Nombre del estudio', {
          description: 'Se ve en el encabezado, en la portada y en el pie.',
        }),
        razonSocial: obligatorio('Razón social', {
          description: 'Nombre legal, en el pie y en las páginas legales.',
        }),
        rut: obligatorio('RUT', {
          description: 'En el pie y en las páginas legales. Por ejemplo, 76.123.456-7.',
        }),
        domicilio: obligatorio('Domicilio', {
          description: 'Dirección en el pie, en contacto y en las páginas legales.',
        }),
        correo: conFormato(
          'Correo',
          PATRONES.correo,
          'Escribe un correo válido.',
          'Correo que se muestra en el sitio. Por ejemplo, contacto@estudio.cl. Si aún no existe, escribe [Por definir].',
        ),
        whatsapp: conFormato(
          'WhatsApp',
          PATRONES.whatsapp,
          'Escribe un celular chileno, como +56 9 1234 5678.',
          'Celular que recibe los mensajes de los botones de WhatsApp.',
        ),
        mensajeInicial: obligatorio('Mensaje inicial de WhatsApp', {
          multiline: true,
          description: 'Texto que aparece ya escrito cuando alguien abre el chat.',
        }),
        horario: obligatorio('Horario de atención', {
          description: 'En el pie y en contacto. Por ejemplo, «Lunes a viernes, de 9:00 a 18:00».',
        }),
        mapa: conFormato(
          'Mapa',
          PATRONES.mapa,
          'Usa el enlace para insertar de Google Maps.',
          'Mapa de la sección de contacto. En Google Maps: Compartir, Insertar un mapa, y copiar solo la dirección.',
        ),
        primeraConsulta: fields.object(
          {
            modalidad: fields.select({
              label: 'Primera consulta',
              description: 'Si se anuncia junto a los datos de contacto.',
              options: MODALIDADES,
              defaultValue: 'no',
            }),
            valor: fields.text({
              label: 'Valor, si es pagada',
              description: 'Por ejemplo, $30.000.',
            }),
          },
          { label: 'Primera consulta' },
        ),
        redes: fields.array(
          fields.object({
            nombre: obligatorio('Nombre'),
            url: conFormato('Enlace', PATRONES.https, 'Usa un enlace https.', 'Perfil público.'),
          }),
          {
            label: 'Redes sociales',
            description: 'Perfiles públicos del Estudio.',
            itemLabel: (r) => r.fields.nombre.value,
          },
        ),
      },
    }),
  },
});
