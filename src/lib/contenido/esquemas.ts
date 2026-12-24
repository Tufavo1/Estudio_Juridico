import { z } from 'zod';
import { analizarVideo } from '../video';
import { normalizarTelefono } from '../whatsapp';
import { ESTADOS, ICONOS, LARGO_RESUMEN, MODALIDADES, PATRONES, PENDIENTE } from './limites';

// El identificador sale del nombre del archivo y el texto largo es el cuerpo de la entrada.
// Ambos los entrega Astro, por eso no hay campos `slug`, `contenido` ni `curriculum`.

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

const video = opcional(
  texto.regex(PATRONES.video).refine((v) => analizarVideo(v) !== null, 'Usa YouTube o Vimeo.'),
);
// El YAML entrega las fechas como Date o como texto, según si van entre comillas.
const fecha = z.union([z.date(), z.iso.date().transform((v) => new Date(v))]);
const enlaceHttps = texto.regex(PATRONES.https, 'Usa un enlace https.');

// Las imágenes se reciben como parámetro: Astro entrega su propio esquema, `image()`.

export const crearEsquemaArea = <I extends z.ZodType>(imagen: I) =>
  z.object({
    titulo: texto,
    icono: z.enum(valores(ICONOS)),
    resumen: texto.max(LARGO_RESUMEN),
    imagen,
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
    const faltan = ['titulo', 'texto', 'imagen', 'enlace'].filter((c) => estaVacio(valor[c]));
    if (faltan.length > 0) {
      contexto.addIssue({
        code: 'custom',
        message: `La entrevista está incompleta: falta ${faltan.join(', ')}. Completa los cuatro campos o deja todos vacíos.`,
      });
    }
  });

export const crearEsquemaPortada = <I extends z.ZodType>(imagen: I) =>
  z.object({
    titulo: texto,
    bajada: texto,
    // Fotografía opcional de la portada. Sin ella se muestra la composición tipográfica.
    imagenHero: opcional(imagen),
    nosotros: texto,
    valores: z.array(texto).min(1),
    entrevista: opcional(
      entrevistaCompleta.pipe(
        z.object({
          titulo: texto,
          texto,
          imagen,
          enlace: texto.regex(PATRONES.enlace, 'Usa una ruta del sitio o un enlace https.'),
        }),
      ),
    ),
    preguntas: z.array(z.object({ pregunta: texto, respuesta: texto })),
  });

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
