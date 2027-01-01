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

  // Las descripciones solo viven en esta vista hasta que se guardan.
  const borradores = new Map<string, string>();
  const estrecha = matchMedia('(max-width: 47.99rem)');
  const normalizar = (texto: string) =>
    texto
      .trim()
      .toLocaleLowerCase('es')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  // Cada colección conserva su filtro y su página cuando se actualizan los datos.
  function prepararLista(donde: HTMLElement, id: string, titulo: string, sinNada: string) {
    const buscar = el('input', { type: 'search', id });
    const estado = el('p', { role: 'status', class: 'ayuda', tabindex: '-1' });
    const filas = el('div');
    let lista: Imagen[] = [];
    let pagina = 1;
    // El primer archivo de la página sigue visible al rotar el dispositivo.
    let porPagina = estrecha.matches ? 4 : 12;
    function ajustar() {
      const inicio = (pagina - 1) * porPagina;
      porPagina = estrecha.matches ? 4 : 12;
      pagina = Math.floor(inicio / porPagina) + 1;
      mostrar();
    }
    estrecha.addEventListener('change', ajustar);
    c.alSalir(() => estrecha.removeEventListener('change', ajustar));

    // Se puede avanzar desde el pie sin recorrer de nuevo todas las fichas.
    function navegacion(pie: boolean) {
      const anterior = boton('Anterior', () => ir(-1), { class: 'discreto' });
      const siguiente = boton('Siguiente', () => ir(1), { class: 'discreto' });
      const grupo = el('div', { class: 'acciones menores', 'data-pie': pie }, anterior, siguiente);
      return { grupo, anterior, siguiente };
    }
    const arriba = navegacion(false);
    const abajo = navegacion(true);
    const campo = el('div', { class: 'campo' }, el('label', { for: id }, titulo), buscar);
    donde.append(campo, estado, arriba.grupo, filas, abajo.grupo);
    buscar.addEventListener('input', () => {
      pagina = 1;
      mostrar();
    });

    function ir(paso: number) {
      pagina += paso;
      mostrar();
      estado.focus();
    }

    function mostrar() {
      const termino = normalizar(buscar.value);
      const visibles = lista.filter(({ ruta, alt }) =>
        normalizar(ruta + ' ' + alt).includes(termino),
      );
      const total = Math.max(1, Math.ceil(visibles.length / porPagina));
      pagina = Math.min(pagina, total);
      const inicio = (pagina - 1) * porPagina;
      campo.hidden = !lista.length;
      for (const { grupo, anterior, siguiente } of [arriba, abajo]) {
        grupo.hidden = total === 1;
        anterior.disabled = pagina === 1;
        siguiente.disabled = pagina === total;
      }
      if (!visibles.length) {
        estado.textContent = lista.length
          ? 'No hay coincidencias. Prueba con otro nombre o descripción.'
          : '';
        filas.replaceChildren(...(lista.length ? [] : [vacio(sinNada)]));
        return;
      }
      const cantidad = visibles.length === 1 ? '1 resultado' : `${visibles.length} resultados`;
      estado.textContent = `${cantidad} · Página ${pagina} de ${total}`;
      filas.replaceChildren(
        el('ul', { class: 'biblioteca' }, visibles.slice(inicio, inicio + porPagina).map(ficha)),
      );
    }
    return (imagenes: Imagen[]) => {
      lista = imagenes;
      mostrar();
    };
  }

  const mostrarGaleria = prepararLista(
    galeria,
    'buscar-imagen',
    'Buscar por archivo o descripción',
    'Todavía no hay imágenes. Sube la primera.',
  );
  const mostrarPapelera = prepararLista(
    papelera,
    'buscar-apartada',
    'Buscar en la papelera',
    'La papelera está vacía.',
  );

  async function cargar() {
    const { imagenes: lista, titulos: nombres } = await listarBiblioteca();
    titulos = nombres;
    mostrarGaleria(lista.filter((imagen) => !imagen.papelera));
    mostrarPapelera(lista.filter((imagen) => imagen.papelera));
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
            const descripcion = alt.value;
            await pedir('/api/admin/imagenes', {
              metodo: 'PATCH',
              json: { ruta: imagen.ruta, alt: descripcion },
            });
            imagen.alt = descripcion.trim();
            if (borradores.get(imagen.ruta) === descripcion) borradores.delete(imagen.ruta);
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
              'aria-label': `Enviar a la papelera: ${nombre}`,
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
    alt.value = imagen.papelera ? imagen.alt : (borradores.get(imagen.ruta) ?? imagen.alt);
    alt.addEventListener('input', () => borradores.set(imagen.ruta, alt.value));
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

  // Se dibuja todo junto: si la lista llegara después, correría lo que está bajo ella.
  await cargar();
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
}
