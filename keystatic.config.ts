import { collection, config, fields, singleton } from '@keystatic/core';
import { ESTADOS, ICONOS, LARGO_RESUMEN, MODALIDADES, PATRONES } from './src/lib/contenido/limites';
import { slugDesdeTitulo } from './src/lib/slug';

const conTexto = { regex: PATRONES.conTexto, message: 'Este campo es obligatorio.' };

type Opciones = { description?: string; multiline?: boolean };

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

const nombreConSlug = (label: string) =>
  fields.slug({
    name: { label, validation: { isRequired: true, pattern: conTexto } },
    slug: {
      label: 'Dirección de la página',
      description: 'Se genera sola. Cambiarla rompe los enlaces ya compartidos.',
      generate: slugDesdeTitulo,
    },
  });

/** Cada colección guarda sus imágenes en su propia carpeta, que Astro optimiza al compilar. */
const imagen = <R extends boolean>(label: string, carpeta: string, obligatoria: R) =>
  fields.image({
    label,
    description: 'JPG, PNG o WebP de hasta 5 MB.',
    directory: `src/assets/contenido/${carpeta}`,
    publicPath: `../../assets/contenido/${carpeta}/`,
    validation: { isRequired: obligatoria as boolean },
  });

const video = fields.text({
  label: 'Video (opcional)',
  description: 'Enlace de YouTube o Vimeo. Se carga solo cuando la persona lo pide.',
  validation: {
    pattern: {
      regex: new RegExp(`^$|${PATRONES.video.source}`),
      message: 'Usa un enlace https de YouTube o Vimeo.',
    },
  },
});

const orden = fields.integer({
  label: 'Orden',
  description: 'Los números menores aparecen primero.',
  defaultValue: 1,
  validation: { isRequired: true, min: 0 },
});

const cuerpo = (label: string) =>
  fields.markdoc({
    label,
    description: 'No puede quedar vacío si la página está publicada.',
    // Se guarda como .md para que Astro lo lea sin dependencias adicionales.
    extension: 'md',
    options: { heading: [2, 3], image: false, table: false, codeBlock: false, code: false },
  });

export default config({
  storage: { kind: 'local' },
  collections: {
    areas: collection({
      label: 'Áreas de práctica',
      slugField: 'titulo',
      path: 'src/content/areas/*',
      format: { contentField: 'contenido' },
      schema: {
        titulo: nombreConSlug('Título'),
        icono: fields.select({ label: 'Ícono', options: ICONOS, defaultValue: 'scale' }),
        resumen: obligatorio(
          'Resumen',
          { multiline: true, description: 'Se muestra en la tarjeta. Hasta 160 caracteres.' },
          LARGO_RESUMEN,
        ),
        imagen: imagen('Imagen', 'areas', true),
        video,
        orden,
        publicada: fields.checkbox({ label: 'Publicada', defaultValue: false }),
        contenido: cuerpo('Contenido'),
      },
    }),
    equipo: collection({
      label: 'Equipo',
      slugField: 'nombre',
      path: 'src/content/equipo/*',
      format: { contentField: 'curriculum' },
      schema: {
        nombre: nombreConSlug('Nombre'),
        tituloProfesional: obligatorio('Título profesional'),
        cargo: obligatorio('Cargo'),
        foto: imagen('Foto (opcional)', 'equipo', false),
        bioBreve: obligatorio('Biografía breve', { multiline: true }),
        areas: fields.multiRelationship({ label: 'Áreas en que trabaja', collection: 'areas' }),
        orden,
        visible: fields.checkbox({
          label: 'Visible en el sitio',
          description: 'Sin marcar, la persona no aparece en ninguna página.',
          defaultValue: false,
        }),
        curriculum: cuerpo('Currículum'),
      },
    }),
    articulos: collection({
      label: 'Artículos',
      slugField: 'titulo',
      path: 'src/content/articulos/*',
      format: { contentField: 'contenido' },
      schema: {
        titulo: nombreConSlug('Título'),
        fecha: fields.date({
          label: 'Fecha',
          defaultValue: { kind: 'today' },
          validation: { isRequired: true },
        }),
        autor: fields.relationship({
          label: 'Autor',
          collection: 'equipo',
          validation: { isRequired: true },
        }),
        area: fields.relationship({
          label: 'Área',
          collection: 'areas',
          validation: { isRequired: true },
        }),
        resumen: obligatorio('Resumen', { multiline: true }),
        imagen: imagen('Imagen', 'articulos', true),
        video,
        estado: fields.select({
          label: 'Estado',
          description: 'Un borrador no aparece en el sitio.',
          options: ESTADOS,
          defaultValue: 'borrador',
        }),
        contenido: cuerpo('Contenido'),
      },
    }),
    testimonios: collection({
      label: 'Testimonios',
      slugField: 'autor',
      path: 'src/content/testimonios/*',
      format: { data: 'yaml' },
      schema: {
        autor: nombreConSlug('Autor autorizado'),
        detalle: obligatorio('Detalle', { description: 'Por ejemplo, el tipo de causa.' }),
        texto: obligatorio('Testimonio', { multiline: true }),
        fechaAutorizacion: fields.date({
          label: 'Fecha de la autorización escrita',
          validation: { isRequired: true },
        }),
        orden,
        visible: fields.checkbox({ label: 'Visible en el sitio', defaultValue: false }),
      },
    }),
  },
  singletons: {
    portada: singleton({
      label: 'Portada',
      path: 'src/content/portada/',
      format: { data: 'yaml' },
      schema: {
        titulo: obligatorio('Título principal'),
        bajada: obligatorio('Bajada', { multiline: true }),
        imagenHero: imagen('Imagen de portada (opcional)', 'portada', false),
        nosotros: obligatorio('Nosotros', { multiline: true }),
        valores: fields.array(obligatorio('Valor'), {
          label: 'Valores',
          itemLabel: (valor) => valor.value,
          validation: { length: { min: 1 } },
        }),
        entrevista: fields.object(
          {
            titulo: fields.text({ label: 'Título' }),
            texto: fields.text({ label: 'Texto', multiline: true }),
            imagen: imagen('Imagen', 'portada', false),
            enlace: fields.text({
              label: 'Enlace',
              description: 'Ruta del sitio, como /articulos/nombre, o enlace https.',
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
            description: 'Completa los cuatro campos, o déjalos todos vacíos para ocultarla.',
          },
        ),
        preguntas: fields.array(
          fields.object({
            pregunta: obligatorio('Pregunta'),
            respuesta: obligatorio('Respuesta', { multiline: true }),
          }),
          { label: 'Preguntas frecuentes', itemLabel: (p) => p.fields.pregunta.value },
        ),
      },
    }),
    ajustes: singleton({
      label: 'Ajustes del sitio',
      path: 'src/content/ajustes/',
      format: { data: 'yaml' },
      schema: {
        nombre: obligatorio('Nombre del estudio'),
        razonSocial: obligatorio('Razón social'),
        rut: obligatorio('RUT'),
        domicilio: obligatorio('Domicilio'),
        correo: conFormato(
          'Correo',
          PATRONES.correo,
          'Escribe un correo válido.',
          'Si aún no existe, escribe [Por definir].',
        ),
        whatsapp: conFormato(
          'WhatsApp',
          PATRONES.whatsapp,
          'Escribe un celular chileno, como +56 9 1234 5678.',
          'Celular que recibe los mensajes.',
        ),
        mensajeInicial: obligatorio('Mensaje inicial de WhatsApp', { multiline: true }),
        horario: obligatorio('Horario'),
        mapa: conFormato(
          'Mapa',
          PATRONES.mapa,
          'Usa el enlace para insertar de Google Maps.',
          'En Google Maps: Compartir, Insertar un mapa, y copiar solo la dirección.',
        ),
        primeraConsulta: fields.object(
          {
            modalidad: fields.select({
              label: 'Primera consulta',
              options: MODALIDADES,
              defaultValue: 'no',
            }),
            valor: fields.text({ label: 'Valor, si es pagada' }),
          },
          { label: 'Primera consulta' },
        ),
        redes: fields.array(
          fields.object({
            nombre: obligatorio('Nombre'),
            url: conFormato('Enlace', PATRONES.https, 'Usa un enlace https.', 'Perfil público.'),
          }),
          { label: 'Redes sociales', itemLabel: (r) => r.fields.nombre.value },
        ),
      },
    }),
  },
});
