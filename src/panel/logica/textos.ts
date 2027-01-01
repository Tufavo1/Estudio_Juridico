// Palabras que la pantalla usa para estados, roles y actividad.

import { SECCIONES } from './campos';

// Cómo está guardada una entrada. Sirve para filtrar y cuando no se sabe qué muestra el sitio.
export const ESTADOS = {
  publicado: 'En el sitio o por publicar',
  borrador: 'Borrador',
  oculto: 'Oculto',
  papelera: 'Papelera',
} as const;
export type Estado = keyof typeof ESTADOS;

export type Accion = 'nueva' | 'editada' | 'retirada';

/** El único estado que se muestra, según lo guardado y lo que todavía falta publicar. */
export function estadoLegible(estado: Estado, accion: Accion | undefined, genero: 'o' | 'a' = 'o') {
  if (accion === 'retirada') return `${ESTADOS[estado]}, se quita al publicar`;
  if (accion === 'nueva') return `Nuev${genero}, sin publicar`;
  if (accion === 'editada') return 'Cambios sin publicar';
  return estado === 'publicado' ? 'En el sitio' : ESTADOS[estado];
}

/** El mensaje del servidor, sin nombrar al proveedor. El detalle técnico se muestra aparte. */
export const mensajeDePublicacion = ({ estado, mensaje }: { estado: string; mensaje: string }) =>
  estado === 'demorada'
    ? 'La publicación está tardando más de lo normal. Pide a quien administra el sitio que la revise.'
    : mensaje;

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
