// Qué se edita en cada sección y cómo se arman los datos que se guardan. La redacción viene del
// panel anterior, ya probada con el propietario.

import type { Coleccion, Datos } from '../../lib/d1/colecciones';
import { ICONOS, LARGO_RESUMEN, LARGOS_PASOS, MODALIDADES } from '../../lib/contenido/limites';

export type Tipo =
  | 'texto'
  | 'parrafo'
  | 'fecha'
  | 'opciones'
  | 'relacion'
  | 'casillas'
  | 'imagen'
  | 'enfoque'
  | 'lista'
  | 'grupos';

export type Campo = {
  clave: string;
  etiqueta: string;
  tipo: Tipo;
  ayuda?: string;
  largo?: number;
  opcional?: boolean;
  opciones?: readonly { label: string; value: string }[];
  de?: 'areas' | 'equipo';
  // Partes de cada fila en una lista de grupos.
  partes?: Campo[];
  maximo?: number;
  // Nombre de un solo elemento de una lista, para rotular cada fila.
  uno?: string;
  // El sitio no lo muestra: se ofrece plegado y solo si ya tiene un dato.
  sinUso?: string;
};

export type Grupo = { titulo: string; ayuda?: string; campos: Campo[] };

export type Seccion = {
  nombre: string;
  uno: string;
  nuevo: string;
  genero: 'o' | 'a';
  unica?: boolean;
  ordenable?: boolean;
  soloAdministra?: boolean;
  grupos: Grupo[];
  cuerpo?: { etiqueta: string; ayuda: string };
};

const campo = (clave: string, etiqueta: string, extra: Partial<Campo> = {}): Campo => ({
  clave,
  etiqueta,
  tipo: 'texto',
  ...extra,
});
const parrafo = (clave: string, etiqueta: string, extra: Partial<Campo> = {}) =>
  campo(clave, etiqueta, { tipo: 'parrafo', ...extra });
const imagen = (clave: string, etiqueta: string, ayuda: string, opcional = true) =>
  campo(clave, etiqueta, { tipo: 'imagen', ayuda, opcional });
const video = (ayuda: string) =>
  campo('video', 'Video', {
    opcional: true,
    ayuda: `${ayuda} Pega el enlace de YouTube o Vimeo.`,
  });

const sinMarcar = (que: string) => `No puede quedar vacío si ${que} está en el sitio.`;

export const SECCIONES: Record<Coleccion, Seccion> = {
  articulos: {
    nombre: 'Artículos',
    uno: 'artículo',
    nuevo: 'Nuevo artículo',
    genero: 'o',
    cuerpo: { etiqueta: 'Texto del artículo', ayuda: sinMarcar('el artículo') },
    grupos: [
      {
        titulo: 'Lo principal',
        campos: [
          campo('titulo', 'Título', {
            ayuda: 'Titular en la portada, en la lista y en su página.',
          }),
          parrafo('resumen', 'Resumen', { ayuda: 'Una o dos frases que se ven bajo el título.' }),
        ],
      },
      {
        titulo: 'Datos del artículo',
        campos: [
          campo('fecha', 'Fecha', {
            tipo: 'fecha',
            ayuda: 'Se muestra con el artículo y ordena la lista, del más nuevo al más antiguo.',
          }),
          campo('autor', 'Autor', {
            tipo: 'relacion',
            de: 'equipo',
            ayuda: 'Persona del equipo que firma.',
          }),
          campo('area', 'Área', {
            tipo: 'relacion',
            de: 'areas',
            ayuda: 'El artículo aparece también en la página de esta área.',
          }),
        ],
      },
      {
        titulo: 'Imagen y video',
        campos: [
          imagen('imagen', 'Imagen', 'Se ve en la lista y en la página del artículo.', false),
          video('Se muestra dentro del artículo.'),
        ],
      },
    ],
  },
  areas: {
    nombre: 'Áreas',
    uno: 'área',
    nuevo: 'Nueva área',
    genero: 'a',
    ordenable: true,
    cuerpo: {
      etiqueta: 'Contenido',
      ayuda: `${sinMarcar('el área')} Cada viñeta de la primera lista aparece en el sitio como una situación que lleva a la consulta.`,
    },
    grupos: [
      {
        titulo: 'Lo principal',
        campos: [
          campo('titulo', 'Título', {
            ayuda: 'Nombre del área en el menú y en su página. Por ejemplo, Familia.',
          }),
          parrafo('resumen', 'Resumen', {
            largo: LARGO_RESUMEN,
            ayuda: 'Texto corto en la tarjeta del área. Por ejemplo, Alimentos y divorcio.',
          }),
          campo('icono', 'Ícono', {
            tipo: 'opciones',
            opciones: ICONOS,
            ayuda: 'Dibujo que identifica el área.',
          }),
        ],
      },
      {
        titulo: 'Imagen y video',
        campos: [
          imagen('imagen', 'Imagen', 'Se ve en la portada, en la lista y en la página del área.'),
          video('Se muestra junto a la imagen.'),
        ],
      },
    ],
  },
  equipo: {
    nombre: 'Equipo',
    uno: 'persona',
    nuevo: 'Nueva persona',
    genero: 'a',
    ordenable: true,
    cuerpo: { etiqueta: 'Currículum', ayuda: sinMarcar('la persona') },
    grupos: [
      {
        titulo: 'La persona',
        campos: [
          campo('nombre', 'Nombre', {
            ayuda: 'Nombre completo. Por ejemplo, Ana Pérez Soto.',
          }),
          campo('cargo', 'Cargo', { ayuda: 'Se ve bajo el nombre. Por ejemplo, Socia.' }),
          campo('tituloProfesional', 'Título profesional', {
            ayuda: 'Por ejemplo, Abogada.',
          }),
          parrafo('bioBreve', 'Biografía breve', {
            ayuda: 'Una o dos frases de presentación.',
          }),
        ],
      },
      {
        titulo: 'Foto y áreas',
        campos: [
          imagen('foto', 'Foto', 'Sin foto se muestran las iniciales.'),
          campo('areas', 'Áreas en que trabaja', {
            tipo: 'casillas',
            de: 'areas',
            ayuda: 'La persona aparece en la página de cada área que elijas.',
          }),
        ],
      },
    ],
  },
  testimonios: {
    nombre: 'Testimonios',
    uno: 'testimonio',
    nuevo: 'Nuevo testimonio',
    genero: 'o',
    ordenable: true,
    grupos: [
      {
        titulo: 'El testimonio',
        ayuda: 'La portada muestra solo el primero de la lista.',
        campos: [
          campo('autor', 'Quién lo dice', {
            ayuda: 'Nombre que se publica, siempre con autorización escrita. Por ejemplo, J. P.',
          }),
          parrafo('texto', 'Testimonio', {
            ayuda: 'Las palabras de la persona. No prometas resultados.',
          }),
          campo('detalle', 'Detalle', {
            ayuda: 'Se ve junto al nombre. Por ejemplo, Consulta de familia.',
          }),
          campo('fechaAutorizacion', 'Fecha de la autorización escrita', {
            tipo: 'fecha',
            ayuda: 'Registro interno del permiso. No se muestra en el sitio.',
          }),
        ],
      },
    ],
  },
  portada: {
    nombre: 'Portada',
    uno: 'portada',
    nuevo: '',
    genero: 'a',
    unica: true,
    grupos: [
      {
        titulo: 'Inicio del sitio',
        campos: [
          campo('titulo', 'Título principal', { ayuda: 'La frase grande al entrar al sitio.' }),
          parrafo('bajada', 'Texto de presentación', {
            ayuda: 'El párrafo que acompaña al título.',
          }),
          imagen(
            'imagenHero',
            'Imagen de portada',
            'Foto de fondo del inicio. Deja a las personas hacia la derecha, el texto va a la izquierda.',
          ),
          campo('enfoque', 'Punto de interés de la foto', {
            tipo: 'enfoque',
            ayuda: 'Lo que debe quedar a la vista al recortarla. Toca la foto o usa los números.',
          }),
        ],
      },
      {
        titulo: 'Quiénes somos',
        campos: [
          parrafo('nosotros', 'Quiénes somos', {
            ayuda: 'Presentación del estudio en la portada.',
          }),
          campo('valores', 'Valores', {
            tipo: 'lista',
            uno: 'Valor',
            ayuda: 'Palabras destacadas. Por ejemplo, Claridad. Al menos una.',
          }),
          imagen('imagenNosotros', 'Foto de Quiénes somos', 'Acompaña a ese texto.'),
        ],
      },
      {
        titulo: 'Cómo trabajamos',
        campos: [
          campo('pasos', 'Cómo trabajamos', {
            tipo: 'grupos',
            maximo: LARGOS_PASOS.cantidad,
            ayuda: 'Hasta 4 pasos. Si lo dejas vacío se muestran los tres habituales.',
            partes: [
              campo('titulo', 'Nombre del paso', {
                largo: LARGOS_PASOS.titulo,
                ayuda: 'Nombre corto del paso.',
              }),
              parrafo('texto', 'Explicación', {
                largo: LARGOS_PASOS.texto,
                ayuda: 'Qué se hace en este paso.',
              }),
            ],
          }),
          campo('despues', 'Qué pasa después de enviar', {
            tipo: 'lista',
            uno: 'Línea',
            maximo: LARGOS_PASOS.cantidad,
            largo: LARGOS_PASOS.despues,
            ayuda: 'Se ve junto al formulario. Hasta 4 líneas.',
          }),
        ],
      },
      {
        titulo: 'Entrevista',
        ayuda: 'Completa título, texto y enlace, o deja los tres vacíos para ocultarla.',
        campos: [
          campo('entrevista.titulo', 'Título de la entrevista', {
            opcional: true,
            ayuda: 'Titular de la entrevista en la portada.',
          }),
          parrafo('entrevista.texto', 'Texto de la entrevista', {
            opcional: true,
            ayuda: 'Párrafo que acompaña al título.',
          }),
          campo('entrevista.enlace', 'Enlace', {
            opcional: true,
            ayuda: 'A dónde lleva el título. Por ejemplo, /articulos/nombre.',
          }),
          {
            ...imagen('entrevista.imagen', 'Imagen', 'El diseño actual no muestra esta foto.'),
            sinUso: 'Foto guardada que el sitio no usa',
          },
        ],
      },
      {
        titulo: 'Preguntas frecuentes',
        campos: [
          campo('preguntas', 'Preguntas frecuentes', {
            tipo: 'grupos',
            ayuda: 'Se abren una a una en la portada.',
            partes: [
              campo('pregunta', 'Pregunta', { ayuda: 'Como la haría una persona.' }),
              parrafo('respuesta', 'Respuesta', { ayuda: 'Se ve al abrir la pregunta.' }),
            ],
          }),
        ],
      },
    ],
  },
  ajustes: {
    nombre: 'Datos del estudio',
    uno: 'datos del estudio',
    nuevo: '',
    genero: 'o',
    unica: true,
    soloAdministra: true,
    grupos: [
      {
        titulo: 'El estudio',
        campos: [
          campo('nombre', 'Nombre del estudio', {
            ayuda: 'Se ve en el encabezado, en la portada y en el pie.',
          }),
          campo('razonSocial', 'Razón social', { ayuda: 'Nombre legal.' }),
          campo('rut', 'RUT', { ayuda: 'Por ejemplo, 76.123.456-7.' }),
          campo('domicilio', 'Domicilio', { ayuda: 'Dirección que se muestra en el sitio.' }),
          campo('horario', 'Horario de atención', {
            ayuda: 'Por ejemplo, Lunes a viernes, de 9:00 a 18:00.',
          }),
        ],
      },
      {
        titulo: 'Contacto',
        campos: [
          campo('correo', 'Correo', {
            ayuda: 'Si aún no existe, escribe [Por definir].',
          }),
          campo('whatsapp', 'WhatsApp', { ayuda: 'Celular chileno, como +56 9 1234 5678.' }),
          parrafo('mensajeInicial', 'Mensaje inicial de WhatsApp', {
            ayuda: 'Aparece ya escrito cuando alguien abre el chat.',
          }),
          campo('mapa', 'Mapa', {
            ayuda: 'En Google Maps, usa Compartir, Insertar un mapa, y copia solo la dirección.',
          }),
          campo('primeraConsulta.modalidad', 'Primera consulta', {
            tipo: 'opciones',
            opciones: MODALIDADES,
            ayuda: 'Si se anuncia junto a los datos de contacto.',
          }),
          campo('primeraConsulta.valor', 'Valor, si es pagada', {
            opcional: true,
            ayuda: 'Por ejemplo, $30.000.',
          }),
        ],
      },
      {
        titulo: 'Redes sociales',
        campos: [
          campo('redes', 'Redes sociales', {
            tipo: 'grupos',
            ayuda: 'Perfiles públicos del estudio.',
            partes: [
              campo('nombre', 'Nombre', { ayuda: 'Por ejemplo, LinkedIn.' }),
              campo('url', 'Enlace', { ayuda: 'Debe empezar con https.' }),
            ],
          }),
        ],
      },
    ],
  },
};

export const todosLosCampos = (coleccion: Coleccion) =>
  SECCIONES[coleccion].grupos.flatMap((grupo) => grupo.campos);

export function leerValor(datos: Datos, clave: string): unknown {
  return clave
    .split('.')
    .reduce<unknown>((padre, parte) => (padre as Datos | null | undefined)?.[parte], datos);
}

export function ponerValor(datos: Datos, clave: string, valor: unknown) {
  const partes = clave.split('.');
  const ultima = partes.pop()!;
  let padre = datos;
  for (const parte of partes) {
    if (!padre[parte] || typeof padre[parte] !== 'object') padre[parte] = {};
    padre = padre[parte] as Datos;
  }
  padre[ultima] = valor;
}

export function datosIniciales(coleccion: Coleccion, hoy = new Date()): Datos {
  const datos: Datos = {};
  for (const { clave, tipo, opciones } of todosLosCampos(coleccion)) {
    if (tipo === 'casillas' || tipo === 'lista' || tipo === 'grupos') ponerValor(datos, clave, []);
    else if (tipo === 'opciones') ponerValor(datos, clave, opciones![0]!.value);
    else if (tipo === 'enfoque') ponerValor(datos, clave, { x: 50, y: 50 });
    else ponerValor(datos, clave, '');
  }
  if ('fecha' in datos) datos['fecha'] = hoy.toLocaleDateString('en-CA');
  return datos;
}

const conTexto = (valor: unknown): boolean =>
  typeof valor === 'string'
    ? valor.trim() !== ''
    : Object.values((valor ?? {}) as Datos).some(conTexto);

/** Las filas que quedaron en blanco no se guardan. */
export function prepararDatos(coleccion: Coleccion, datos: Datos): Datos {
  const copia = structuredClone(datos);
  for (const { clave, tipo } of todosLosCampos(coleccion)) {
    const valor = leerValor(copia, clave);
    if ((tipo === 'lista' || tipo === 'grupos') && Array.isArray(valor)) {
      ponerValor(copia, clave, valor.filter(conTexto));
    }
  }
  return copia;
}

export const tituloDe = (datos: Datos): string => {
  const titulo = datos['titulo'] ?? datos['nombre'] ?? datos['autor'];
  return typeof titulo === 'string' && titulo.trim() ? titulo : 'Sin título';
};

export const idDe = (clave: string) => `campo-${clave.replace(/\./g, '-')}`;

const campoDe = (coleccion: Coleccion, clave: string) =>
  todosLosCampos(coleccion).find((c) => clave === c.clave || clave.startsWith(`${c.clave}.`));

/** El control al que lleva un problema informado por el servidor. */
export function destinoDeProblema(coleccion: Coleccion, clave: string): string {
  if (!campoDe(coleccion, clave)) {
    const primero = todosLosCampos(coleccion).find((c) => c.clave.startsWith(`${clave}.`));
    return idDe(primero?.clave ?? clave);
  }
  return idDe(clave);
}

export function etiquetaDe(coleccion: Coleccion, clave: string): string {
  if (clave === 'cuerpo') return SECCIONES[coleccion].cuerpo?.etiqueta ?? clave;
  const encontrado = campoDe(coleccion, clave);
  if (!encontrado) {
    const grupo = SECCIONES[coleccion].grupos.find((g) =>
      g.campos.some((c) => c.clave.startsWith(`${clave}.`)),
    );
    return grupo?.titulo ?? clave;
  }
  const [fila, parte] = clave.slice(encontrado.clave.length + 1).split('.');
  if (fila === undefined || fila === '') return encontrado.etiqueta;
  const sub = encontrado.partes?.find((p) => p.clave === parte)?.etiqueta;
  return `${encontrado.etiqueta} ${Number(fila) + 1}${sub ? `, ${sub}` : ''}`;
}
