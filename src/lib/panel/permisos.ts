// La única tabla de permisos. Lo que no está aquí no se puede hacer.

import type { Coleccion } from '../d1/colecciones';

export type Rol = 'administrador' | 'editor' | 'lector';
export const ROLES: Rol[] = ['administrador', 'editor', 'lector'];

/**
 * ver: resumen, contenido e imágenes.
 * editar: crear, editar, publicar, papelera e imágenes.
 * administrar: borrado definitivo, datos del estudio, usuarios, actividad y respaldo.
 */
export const PERMISOS = {
  ver: ['administrador', 'editor', 'lector'],
  editar: ['administrador', 'editor'],
  administrar: ['administrador'],
} satisfies Record<string, Rol[]> as Record<'ver' | 'editar' | 'administrar', Rol[]>;

export type Permiso = keyof typeof PERMISOS;

/** Colecciones que solo cambia y publica quien administra: los datos del estudio. */
export const RESERVADAS: Coleccion[] = ['ajustes'];

export const puede = (rol: Rol, permiso: Permiso) => PERMISOS[permiso].includes(rol);
