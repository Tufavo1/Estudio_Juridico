// Elegir una imagen de la biblioteca, o subir una nueva, sin salir del formulario.

import { pedir } from '../api';
import { el } from '../dom';
import { dialogo, intentar } from '../ui';
import { subidor } from './subir-imagen';

export type Imagen = {
  ruta: string;
  alt: string;
  ancho: number;
  alto: number;
  bytes: number;
  miniatura: boolean;
  papelera: boolean;
  usos: string[];
};

export const urlImagen = (ruta: string, miniatura = false) =>
  `/api/admin/imagenes/archivo?ruta=${encodeURIComponent(ruta)}${miniatura ? '&miniatura=1' : ''}`;

type Biblioteca = { imagenes: Imagen[]; titulos: Record<string, string> };

export const listarBiblioteca = () => pedir<Biblioteca>('/api/admin/imagenes');
export const listarImagenes = async () => (await listarBiblioteca()).imagenes;

export async function elegirImagen(): Promise<string | null> {
  const lista = el('ul', { class: 'galeria' });
  const { ventana, respuesta } = dialogo({
    titulo: 'Elegir imagen',
    cuerpo: [
      lista,
      el(
        'details',
        {},
        el('summary', {}, 'Subir una nueva'),
        subidor({ archivo: 'archivo-selector', alt: 'alt-selector' }, (ruta) =>
          ventana.close(ruta),
        ),
      ),
    ],
    botones: [{ texto: 'Cancelar' }],
  });
  ventana.classList.add('amplia');
  await intentar(async () => {
    // Las apartadas en la papelera no se pueden elegir.
    const imagenes = (await listarImagenes()).filter((imagen) => !imagen.papelera);
    lista.replaceChildren(
      ...imagenes.map((imagen) =>
        el(
          'li',
          {},
          el(
            'button',
            {
              type: 'button',
              'data-ruta': imagen.ruta,
              onclick: () => ventana.close(imagen.ruta),
            },
            el('img', {
              src: urlImagen(imagen.ruta, true),
              alt: imagen.alt || imagen.ruta,
              loading: 'lazy',
            }),
          ),
        ),
      ),
    );
    if (!imagenes.length) lista.replaceWith(el('p', {}, 'Todavía no hay imágenes.'));
  });
  return respuesta;
}
