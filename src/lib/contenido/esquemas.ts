// Esquemas de validación (zod) de cada colección de contenido.

import { z } from 'zod';
import { analizarVideo } from '../video';
import { normalizarTelefono } from '../whatsapp';
import {
  DESPUES,
  ESTADOS,
  ICONOS,
  LARGO_RESUMEN,
  LARGOS_PASOS,
  MODALIDADES,
  PASOS,
  PATRONES,
  PENDIENTE,
} from './limites';

// El identificador sale del nombre del archivo y el texto largo es el cuerpo de la entrada.
// Ambos los entrega Astro, por eso no hay campos `slug`, `contenido` ni `curriculum`.

// Reglas básicas que comparten las colecciones.
const texto = z.string().trim().min(1);
const orden = z.number().int().min(0);
const valores = <T extends string>(opciones: readonly { value: T }[]) =>
  opciones.map((opcion) => opcion.value) as [T, ...T[]];

/** El panel guarda como vacío o nulo lo que no se completa. */
const estaVacio = (valor: unknown): boolean =>
  valor === undefined ||
  valor === null ||
  (typeof valor === 'string' && valor.trim() === '') ||
  (typeof valor === 'object' && !(valor instanceof Date) && Object.values(valor).every(estaVacio));

const opcional = <T extends z.ZodType>(esquema: T) =>
  z.preprocess((valor) => (estaVacio(valor) ? undefined : valor), esquema.optional());

// Video opcional, fechas y enlaces seguros.
const video = opcional(
  texto.regex(PATRONES.video).refine((v) => analizarVideo(v) !== null, 'Usa YouTube o Vimeo.'),
);
// El YAML entrega las fechas como Date o como texto, según si van entre comillas.
const fecha = z.union([z.date(), z.iso.date().transform((v) => new Date(v))]);
const enlaceHttps = texto.regex(PATRONES.https, 'Usa un enlace https.');

// Las imágenes se reciben como parámetro: Astro entrega su propio esquema, `image()`.

// Esquema de cada colección: campos obligatorios y su formato.
export const crearEsquemaArea = <I extends z.ZodType>(imagen: I) =>
  z.object({
    titulo: texto,
    icono: z.enum(valores(ICONOS)),
    resumen: texto.max(LARGO_RESUMEN),
    imagen: opcional(imagen),
    video,
    orden,
    publicada: z.boolean(),
  });

export const crearEsquemaAbogado = <I extends z.ZodType>(imagen: I) =>
  z.object({
    nombre: texto,
    tituloProfesional: texto,
    cargo: texto,
    foto: opcional(imagen),
    bioBreve: texto,
    areas: z.array(texto),
    orden,
    visible: z.boolean(),
  });

export const crearEsquemaArticulo = <I extends z.ZodType>(imagen: I) =>
  z.object({
    titulo: texto,
    fecha,
    autor: texto,
    area: texto,
    resumen: texto,
    imagen,
    video,
    estado: z.enum(valores(ESTADOS)),
  });

// Los testimonios exigen la fecha de la autorización escrita.
export const esquemaTestimonio = z.object({
  autor: texto,
  detalle: texto,
  texto,
  fechaAutorizacion: fecha,
  orden,
  visible: z.boolean(),
});

/** Sin esta revisión el aviso sería una lista de errores de tipo, uno por campo. */
const entrevistaCompleta = z
  .looseObject({})
  .superRefine((valor: Record<string, unknown>, contexto) => {
    const faltan = ['titulo', 'texto', 'enlace'].filter((c) => estaVacio(valor[c]));
    if (faltan.length > 0) {
      contexto.addIssue({
        code: 'custom',
        message: `La entrevista está incompleta: falta ${faltan.join(', ')}. Completa título, texto y enlace, o deja todo vacío.`,
      });
    }
  });

/** Una lista que el panel deja vacía toma sus valores por defecto. */
const lista = <T extends z.ZodType>(elemento: T, inicial: z.output<T>[]) =>
  z.preprocess(
    (valor) => (Array.isArray(valor) && valor.length === 0 ? undefined : valor),
    z.array(elemento).max(LARGOS_PASOS.cantidad).default(inicial),
  );
const porcentaje = z.number().int().min(0).max(100).default(50);

/** Esquema de los textos de la portada. */
export const crearEsquemaPortada = <I extends z.ZodType>(imagen: I) =>
  z.object({
    titulo: texto,
    bajada: texto,
    // Fotografía opcional de la portada. Sin ella se muestra la composición tipográfica.
    imagenHero: opcional(imagen),
    // Punto de la foto que se conserva al recortarla, en porcentaje desde arriba y la izquierda.
    enfoque: z.object({ x: porcentaje, y: porcentaje }).default({ x: 50, y: 50 }),
    imagenNosotros: opcional(imagen),
    pasos: lista(
      z.object({
        titulo: texto.max(LARGOS_PASOS.titulo),
        texto: texto.max(LARGOS_PASOS.texto),
      }),
      PASOS,
    ),
    despues: lista(texto.max(LARGOS_PASOS.despues), DESPUES),
    nosotros: texto,
    valores: z.array(texto).min(1),
    entrevista: opcional(
      entrevistaCompleta.pipe(
        z.object({
          titulo: texto,
          texto,
          imagen: opcional(imagen),
          enlace: texto.regex(PATRONES.enlace, 'Usa una ruta del sitio o un enlace https.'),
        }),
      ),
    ),
    preguntas: z.array(z.object({ pregunta: texto, respuesta: texto })),
  });

/** Esquema de los datos del Estudio: correo, WhatsApp, mapa, primera consulta y redes. */
export const esquemaAjustes = z.object({
  nombre: texto,
  razonSocial: texto,
  rut: texto,
  domicilio: texto,
  correo: texto.regex(PATRONES.correo, 'Escribe un correo válido.'),
  whatsapp: texto
    .regex(PATRONES.whatsapp)
    .refine((v) => v === PENDIENTE || normalizarTelefono(v) !== null),
  mensajeInicial: texto,
  horario: texto,
  mapa: texto.regex(PATRONES.mapa, 'Usa el enlace para insertar de Google Maps.'),
  primeraConsulta: z.preprocess(
    (valor) =>
      estaVacio(valor) || (valor as { modalidad?: unknown }).modalidad === 'no' ? undefined : valor,
    z
      .object({ modalidad: z.enum(valores(MODALIDADES)), valor: opcional(texto) })
      .refine((c) => c.modalidad !== 'pagada' || c.valor !== undefined, {
        path: ['valor'],
        message: 'Indica el valor de la consulta.',
      })
      .optional(),
  ),
  redes: z.array(z.object({ nombre: texto, url: enlaceHttps })),
});

// Versiones con la ruta de la imagen como texto, para las pruebas y para quien no usa Astro.
export const esquemaArea = crearEsquemaArea(texto);
export const esquemaAbogado = crearEsquemaAbogado(texto);
export const esquemaArticulo = crearEsquemaArticulo(texto);
export const esquemaPortada = crearEsquemaPortada(texto);
