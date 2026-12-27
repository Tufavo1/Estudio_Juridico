// Palabras que la pantalla usa para estados, roles y actividad.

import { SECCIONES } from './campos';

export const ESTADOS = {
  publicado: 'Publicado',
  borrador: 'Borrador',
  oculto: 'Oculto',
  papelera: 'Papelera',
} as const;
export type Estado = keyof typeof ESTADOS;

export const ROLES = {
  administrador: {
    nombre: 'Administrador',
    explicacion: 'Puede todo, incluidos los usuarios, los datos del estudio y el respaldo.',
  },
  editor: {
    nombre: 'Editor',
    explicacion: 'Puede escribir, publicar y subir imágenes.',
  },
  lector: { nombre: 'Lector', explicacion: 'Puede mirar, sin cambiar nada.' },
} as const;
export type Rol = keyof typeof ROLES;

const ACCIONES: Record<string, string> = {
  ingreso: 'Entró al panel',
  activar: 'Entró por primera vez',
  'restaurar copia': 'Restauró desde un respaldo',
  crear: 'Creó',
  editar: 'Editó',
  papelera: 'Envió a la papelera',
  restaurar: 'Restauró',
  'restaurar versión': 'Recuperó una versión',
  borrar: 'Borró para siempre',
  ordenar: 'Cambió el orden',
  'estado publicado': 'Dejó para publicar',
  'estado oculto': 'Ocultó',
  'estado borrador': 'Pasó a borrador',
  'descartar cambios': 'Descartó cambios',
  publicar: 'Pidió publicar',
  'subir imagen': 'Subió una imagen',
  'describir imagen': 'Describió una imagen',
  'imagen a la papelera': 'Envió una imagen a la papelera',
  'restaurar imagen': 'Restauró una imagen',
  'borrar imagen': 'Borró una imagen',
  'crear usuario': 'Agregó a una persona',
  'cambiar usuario': 'Cambió a una persona',
  'quitar usuario': 'Quitó a una persona',
};

type Anotado = { accion: string; objeto: string; titulo?: string | null };

export function describirActividad({ accion, objeto, titulo }: Anotado) {
  const verbo = ACCIONES[accion] ?? accion;
  if (!objeto) return verbo;
  const [coleccion, slug] = objeto.split('/');
  const seccion = SECCIONES[coleccion as keyof typeof SECCIONES];
  if (seccion) {
    // En portada y datos del estudio basta el nombre de la sección.
    const cual = seccion.unica ? '' : (titulo ?? slug);
    return `${verbo} en ${seccion.nombre}${cual ? `: ${cual}` : ''}`;
  }
  return `${verbo}: ${titulo ?? objeto}`;
}

export const plural = (cantidad: number, uno: string, varios: string) =>
  `${cantidad} ${cantidad === 1 ? uno : varios}`;
