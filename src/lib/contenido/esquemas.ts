import { z } from 'zod';
import { ORIGENES } from '../seguridad';
import { analizarVideo } from '../video';
import { normalizarTelefono } from '../whatsapp';

// El identificador sale del nombre del archivo y el texto largo es el cuerpo de la entrada.
// Ambos los entrega Astro, por eso no hay campos `slug`, `contenido` ni `curriculum`.

const PENDIENTE = z.literal('[Por definir]');
const texto = z.string().trim().min(1);
const orden = z.number().int().min(0);

/** El panel guarda como vacío o nulo lo que no se completa. */
const estaVacio = (valor: unknown): boolean =>
  valor === undefined ||
  valor === null ||
  valor === '' ||
  (typeof valor === 'object' && !(valor instanceof Date) && Object.values(valor).every(estaVacio));

const opcional = <T extends z.ZodType>(esquema: T) =>
  z.preprocess((valor) => (estaVacio(valor) ? undefined : valor), esquema.optional());

const esHttps = (valor: string) => URL.parse(valor)?.protocol === 'https:';
const video = opcional(
  texto.refine((v) => analizarVideo(v) !== null, 'Usa un enlace de YouTube o Vimeo.'),
);
// El YAML entrega las fechas como Date o como texto, según si van entre comillas.
const fecha = z.union([z.date(), z.iso.date().transform((v) => new Date(v))]);

export const esquemaArea = z.object({
  titulo: texto,
  icono: texto,
  resumen: texto.max(160),
  imagen: texto,
  video,
  orden,
  publicada: z.boolean(),
});

export const esquemaAbogado = z.object({
  nombre: texto,
  tituloProfesional: texto,
  cargo: texto,
  foto: opcional(texto),
  bioBreve: texto,
  areas: z.array(texto),
  orden,
  visible: z.boolean(),
});

export const esquemaArticulo = z.object({
  titulo: texto,
  fecha,
  autor: texto,
  area: texto,
  resumen: texto,
  imagen: texto,
  video,
  estado: z.enum(['borrador', 'publicado']),
});

export const esquemaTestimonio = z.object({
  autor: texto,
  detalle: texto,
  texto,
  fechaAutorizacion: fecha,
  orden,
  visible: z.boolean(),
});

const enlace = texto.refine(
  (v) => /^\/(?![/\\])/.test(v) || esHttps(v),
  'Usa una ruta del sitio o un enlace https.',
);

export const esquemaPortada = z.object({
  titulo: texto,
  bajada: texto,
  nosotros: texto,
  valores: z.array(texto).min(1),
  entrevista: opcional(z.object({ titulo: texto, texto, imagen: texto, enlace })),
  preguntas: z.array(z.object({ pregunta: texto, respuesta: texto })),
});

const mapa = texto.refine((v) => {
  const url = URL.parse(v);
  return url?.origin === ORIGENES.mapa && url.pathname.startsWith('/maps');
}, 'Usa el enlace para insertar de Google Maps.');

export const esquemaAjustes = z.object({
  nombre: texto,
  razonSocial: texto,
  rut: texto,
  domicilio: texto,
  correo: z.union([PENDIENTE, z.email()]),
  whatsapp: z.union([PENDIENTE, texto.refine((v) => normalizarTelefono(v) !== null)]),
  mensajeInicial: texto,
  horario: texto,
  mapa: z.union([PENDIENTE, mapa]),
  primeraConsulta: opcional(
    z
      .object({ modalidad: z.enum(['gratis', 'pagada']), valor: opcional(texto) })
      .refine((c) => c.modalidad === 'gratis' || c.valor !== undefined, {
        path: ['valor'],
        message: 'Indica el valor de la consulta.',
      }),
  ),
  redes: z.array(z.object({ nombre: texto, url: texto.refine(esHttps, 'Usa un enlace https.') })),
});
