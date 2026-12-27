// Lo que cada pantalla recibe.

import type { Permiso, Rol } from '../lib/panel/permisos';
import type { Problema } from './api';

export type Usuario = { correo: string; nombre: string; rol: Rol };

export type Contexto = {
  usuario: Usuario;
  puede: (permiso: Permiso) => boolean;
  // Donde se dibuja la pantalla.
  vista: HTMLElement;
  partes: string[];
  consulta: URLSearchParams;
  // Cambios sin guardar: mientras responda verdadero, salir pide confirmación.
  cuidar: (sucio: () => boolean) => void;
  ir: (ruta: string) => void;
  // Vuelve a dibujar en la dirección indicada, sin preguntar.
  reemplazar: (ruta: string) => Promise<void>;
  refrescarBarra: () => void;
  // Avisa cuando una publicación en curso cambia de estado, mientras la pantalla esté abierta.
  alCambiarPublicacion: (avisar: (mensaje: string) => unknown) => void;
  // Problemas que la pantalla de publicación deja para el formulario.
  pendientes: Problema[];
  alSalir: (limpiar: () => void) => void;
};
