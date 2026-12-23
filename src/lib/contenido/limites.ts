import { z } from 'zod';

// Reglas que comparten los esquemas de Astro y el panel. Solo dependen de zod.

export const PENDIENTE = '[Por definir]';
export const LARGO_RESUMEN = 160;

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
