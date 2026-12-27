// Biblioteca de imágenes: subir, describir, ver dónde se usa y apartar las que sobran. En la
// papelera se recuperan y solo quien administra las borra para siempre.

import { pedir } from '../api';
import { listarBiblioteca, urlImagen, type Imagen } from '../componentes/selector-imagen';
import { subidor } from '../componentes/subir-imagen';
import type { Contexto } from '../contexto';
import { boton, el } from '../dom';
import { SECCIONES } from '../logica/campos';
import { enNumero } from '../logica/reportes';
import { avisar, confirmar, intentar, vacio } from '../ui';

const lugar = (uso: string, titulos: Record<string, string>) => {
  const [coleccion, slug] = uso.split('/') as [keyof typeof SECCIONES, string];
  const seccion = SECCIONES[coleccion];
  if (!seccion) return uso;
  return seccion.unica ? seccion.nombre : `${seccion.nombre}: ${titulos[uso] ?? slug}`;
};

export async function imagenes(c: Contexto) {
  const editar = c.puede('editar');
  const administrar = c.puede('administrar');
  const galeria = el('div', { 'data-lista-biblioteca': true });
  const papelera = el('div', { 'data-lista-papelera': true });
  let titulos: Record<string, string> = {};

  const mostrar = (donde: HTMLElement, lista: Imagen[], sinNada: string) =>
    donde.replaceChildren(
      lista.length
        ? el(
            'ul',
            { class: 'biblioteca' },
            lista.map((imagen) => ficha(imagen)),
          )
        : vacio(sinNada),
    );

  async function cargar() {
    const { imagenes: lista, titulos: nombres } = await listarBiblioteca();
    titulos = nombres;
    mostrar(
      galeria,
      lista.filter((imagen) => !imagen.papelera),
      'Todavía no hay imágenes. Sube la primera.',
    );
    mostrar(
      papelera,
      lista.filter((imagen) => imagen.papelera),
      'La papelera está vacía.',
    );
  }

  const nombreDe = (imagen: Imagen) => imagen.alt || imagen.ruta.split('/').pop()!;

  /** Pide el cambio, vuelve a leer la lista y avisa. */
  const hacer = (metodo: 'POST' | 'DELETE', ruta: string, imagen: Imagen, aviso: string) =>
    intentar(async () => {
      await pedir(ruta, { metodo, json: { ruta: imagen.ruta } });
      await cargar();
      avisar(aviso);
    });

  function accionesDe(imagen: Imagen, alt: HTMLInputElement) {
    const nombre = nombreDe(imagen);
    if (imagen.papelera) {
      return [
        boton(
          'Restaurar',
          () => hacer('POST', '/api/admin/imagenes/restaurar', imagen, 'Imagen restaurada.'),
          { 'data-restaurar': true, 'aria-label': `Restaurar ${nombre}` },
        ),
        administrar
          ? boton(
              'Borrar para siempre',
              async () => {
                const si = await confirmar(
                  'Borrar imagen',
                  `Se borra ${nombre} y no se puede recuperar.`,
                  'Borrar para siempre',
                  { peligro: true },
                );
                if (si) await hacer('DELETE', '/api/admin/imagenes', imagen, 'Imagen borrada.');
              },
              {
                'data-borrar': true,
                class: 'peligro',
                'aria-label': `Borrar para siempre ${nombre}`,
              },
            )
          : null,
      ];
    }
    return [
      boton(
        'Guardar descripción',
        () =>
          intentar(async () => {
            await pedir('/api/admin/imagenes', {
              metodo: 'PATCH',
              json: { ruta: imagen.ruta, alt: alt.value },
            });
            imagen.alt = alt.value;
            avisar('Descripción guardada.');
          }),
        { 'data-guardar': true },
      ),
      imagen.usos.length
        ? null
        : boton(
            'Enviar a la papelera',
            () =>
              hacer(
                'POST',
                '/api/admin/imagenes/papelera',
                imagen,
                'Imagen enviada a la papelera.',
              ),
            {
              'data-apartar': true,
              class: 'discreto',
              'aria-label': `Enviar ${nombre} a la papelera`,
            },
          ),
    ];
  }

  let numero = 0;
  function ficha(imagen: Imagen) {
    const id = `alt-${(numero += 1)}`;
    const alt = el('input', {
      id,
      type: 'text',
      maxlength: '300',
      readonly: !editar || imagen.papelera,
    });
    alt.value = imagen.alt;
    return el(
      'li',
      { 'data-ruta': imagen.ruta },
      el('img', { src: urlImagen(imagen.ruta, true), alt: imagen.alt, loading: 'lazy' }),
      el(
        'p',
        { class: 'ayuda' },
        `${imagen.ancho} × ${imagen.alto}, ${enNumero(imagen.bytes / 1024)} KB`,
      ),
      el('div', { class: 'campo' }, el('label', { for: id }, 'Descripción'), alt),
      el(
        'p',
        { class: 'usos' },
        imagen.usos.length
          ? `Usada en ${[...new Set(imagen.usos.map((u) => lugar(u, titulos)))].join(', ')}`
          : 'No se usa en ninguna parte',
      ),
      editar ? el('div', { class: 'acciones menores' }, accionesDe(imagen, alt)) : null,
    );
  }

  c.vista.replaceChildren(
    el('h1', {}, 'Imágenes'),
    editar
      ? el(
          'section',
          { 'aria-labelledby': 'titulo-subir', class: 'grupo-campos' },
          el('h2', { id: 'titulo-subir' }, 'Subir una imagen'),
          subidor({ archivo: 'archivo', alt: 'alt-nuevo' }, cargar),
        )
      : '',
    el('h2', {}, 'Biblioteca'),
    galeria,
    el('h2', {}, 'Papelera'),
    papelera,
  );
  await cargar();
}
