// Límites, opciones y patrones que comparten el panel y la compilación.

import { z } from 'zod';

// Reglas que comparten los esquemas de Astro y el panel. Solo dependen de zod.

// Marca para un dato que aún no se conoce, y largo máximo del resumen.
export const PENDIENTE = '[Por definir]';
export const LARGO_RESUMEN = 160;

// Listas cortas de la portada: largo máximo de cada texto y lo que se muestra si no se completan.
export const LARGOS_PASOS = { titulo: 40, texto: 120, despues: 90, cantidad: 4 } as const;

export const PASOS = [
  {
    titulo: 'Nos escribes',
    texto: 'Cuéntanos en pocas líneas qué pasó, por el formulario o por WhatsApp.',
  },
  {
    titulo: 'Revisamos los antecedentes',
    texto: 'Leemos las citaciones, resoluciones y documentos que tengas.',
  },
  {
    titulo: 'Te explicamos opciones y riesgos',
    texto: 'En palabras simples, para que decidas con información.',
  },
];

export const DESPUES = [
  'Revisamos tu consulta.',
  'Te contactamos con los datos que dejaste.',
  'Si es una de nuestras materias, coordinamos una reunión.',
];

// Opciones que el panel muestra como listas desplegables.
export const ICONOS = [
  { label: 'Balanza', value: 'scale' },
  { label: 'Familia', value: 'users' },
  { label: 'Escudo', value: 'shield' },
  { label: 'Documento', value: 'file-text' },
] as const;

export const ESTADOS = [
  { label: 'Borrador', value: 'borrador' },
  { label: 'Publicado', value: 'publicado' },
] as const;

export const MODALIDADES = [
  { label: 'No se ofrece', value: 'no' },
  { label: 'Gratis', value: 'gratis' },
  { label: 'Pagada', value: 'pagada' },
] as const;

// Expresiones regulares que validan lo mismo en el panel y al compilar.
const conPendiente = (patron: string) => new RegExp(`^\\[Por definir\\]$|${patron}`);

export const PATRONES = {
  conTexto: /\S/,
  video:
    /^https:\/\/(?:(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)[\w-]{11}(?:[?&]\S*)?|(?:www\.)?vimeo\.com\/\d+(?:\/[\da-fA-F]+)?\/?(?:\?\S*)?)$/,
  correo: conPendiente(z.regexes.email.source),
  whatsapp: conPendiente('^\\s*\\(?(?:\\+?56)?\\)?[\\s().-]*9(?:[\\s().-]*\\d){8}\\s*$'),
  mapa: conPendiente('^https://www\\.google\\.com/maps(?:[/?]\\S*)?$'),
  https: /^https:\/\/[^\s/]+\S*$/,
  enlace: /^(?:\/(?![/\\])\S*|https:\/\/[^\s/]+\S*)$/,
};
