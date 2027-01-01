// Lista de una sección: buscar, filtrar, ordenar, publicar u ocultar, duplicar y papelera.

import type { Coleccion } from '../../lib/d1/colecciones';
import { pedir } from '../api';
import { insignia, leerCambios, leerConfirmada, type Cambio } from '../componentes/estado';
import { listarImagenes, type Imagen } from '../componentes/selector-imagen';
import type { Contexto } from '../contexto';
import { boton, el, opciones } from '../dom';
import { SECCIONES } from '../logica/campos';
import { fechaHora } from '../logica/fechas';
import { mover } from '../logica/orden';
import { ESTADOS, type Estado } from '../logica/textos';
import { avisar, cargando, confirmar, intentar, vacio } from '../ui';

type Fila = {
  slug: string;
  titulo: string;
  estado: Estado;
  revision: number;
  actualizado: string;
  actualizadoPor: string | null;
};

export async function lista(c: Contexto) {
  const coleccion = c.partes[1] as Coleccion;
  const seccion = SECCIONES[coleccion];
  if (!seccion) return c.reemplazar('resumen');
  const base = `/api/admin/contenido/${coleccion}`;
  const editar = c.puede('editar');

  let buscar = '';
  let estado = '';
  let pagina = 0;
  let filas: Fila[] = [];
  let hayMas = false;
  let cambios: Cambio[] = [];
  let enSitio = false;
  let abierta = '';
  let turno = 0;

  const resultado = el('div', {}, cargando());

  const cambiarEstado = (slug: string, revision: number, nuevo: Estado) =>
    pedir<{ entrada: { revision: number } }>(`${base}/${slug}/estado`, {
      metodo: 'POST',
      json: { revision, estado: nuevo },
    });
  const accion = (slug: string, ruta: string, json: object = {}) =>
    pedir<{ entrada: { slug: string; revision: number } }>(`${base}/${slug}/${ruta}`, {
      metodo: 'POST',
      json,
    });

  async function hacer(
    mensaje: string,
    tarea: () => Promise<unknown>,
    deshacer?: () => Promise<unknown>,
  ) {
    await intentar(async () => {
      try {
        await tarea();
      } catch (error) {
        // Si otra persona cambió algo, la lista se pone al día para poder reintentar.
        await cargar();
        throw error;
      }
      abierta = '';
      await cargar();
      c.refrescarBarra();
      avisar(
        mensaje,
        deshacer && {
          texto: 'Deshacer',
          hacer: () => hacer('Listo, quedó como antes.', deshacer),
        },
      );
    });
  }

  const enviarAPapelera = (fila: Fila) => {
    let revision = 0;
    return hacer(
      'Enviado a la papelera.',
      async () =>
        (revision = (await accion(fila.slug, 'papelera', { revision: fila.revision })).entrada
          .revision),
      async () => {
        const vuelta = await accion(fila.slug, 'restaurar', { revision });
        if (fila.estado !== 'borrador') {
          await cambiarEstado(fila.slug, vuelta.entrada.revision, fila.estado);
        }
      },
    );
  };

  async function borrar(fila: Fila) {
    const si = await confirmar(
      `Borrar ${fila.titulo}`,
      'Se borra junto con su historial y no se puede recuperar.',
      'Borrar para siempre',
      { palabra: 'BORRAR' },
    );
    if (!si) return;
    let imagen: Imagen | undefined;
    await hacer('Borrado para siempre.', async () => {
      const { entrada } = await pedir<{ entrada: { datos: Record<string, unknown> } }>(
        `${base}/${fila.slug}`,
      );
      await pedir(`${base}/${fila.slug}`, { metodo: 'DELETE', json: { revision: fila.revision } });
      const ruta = entrada.datos['imagen'] ?? entrada.datos['foto'];
      imagen = (await listarImagenes()).find((i) => i.ruta === ruta && !i.usos.length);
    });
    if (imagen) await ofrecerBorrar(imagen);
  }

  /** La imagen de lo borrado, si nadie más la usa. */
  async function ofrecerBorrar({ ruta, alt }: Imagen) {
    const si = await confirmar(
      'La imagen ya no se usa',
      `¿Quieres borrar también para siempre la imagen${alt ? ` "${alt}"` : ''}?`,
      'Borrar imagen',
      { cancelar: 'Conservarla', peligro: true },
    );
    if (!si) return;
    await intentar(async () => {
      // El borrado definitivo solo se acepta desde la papelera.
      await pedir('/api/admin/imagenes/papelera', { metodo: 'POST', json: { ruta } });
      await pedir('/api/admin/imagenes', { metodo: 'DELETE', json: { ruta } });
      avisar('Imagen borrada.');
    });
  }

  function accionesDe(fila: Fila) {
    if (fila.estado === 'papelera') {
      return [
        boton('Restaurar', () =>
          hacer('Restaurado como borrador.', () =>
            accion(fila.slug, 'restaurar', { revision: fila.revision }),
          ),
        ),
        c.puede('administrar')
          ? boton('Borrar para siempre', () => borrar(fila), { class: 'peligro' })
          : null,
      ];
    }
    return [
      fila.estado === 'publicado'
        ? boton('Ocultar', () =>
            hacer('Oculto. El sitio cambia cuando publiques.', () =>
              cambiarEstado(fila.slug, fila.revision, 'oculto'),
            ),
          )
        : boton('Dejar para publicar', () =>
            hacer('Listo. Se verá en el sitio cuando publiques.', () =>
              cambiarEstado(fila.slug, fila.revision, 'publicado'),
            ),
          ),
      boton('Duplicar', () =>
        hacer('Se creó una copia en borrador.', () => accion(fila.slug, 'duplicar')),
      ),
      boton('Enviar a la papelera', () => enviarAPapelera(fila)),
    ];
  }

  const ordenable = () => seccion.ordenable && editar && !buscar && !estado && !hayMas;

  async function ordenar(desde: number, hasta: number) {
    const nuevas = mover(filas, desde, hasta);
    if (nuevas === filas) return;
    const slug = filas[desde]!.slug;
    await intentar(async () => {
      await pedir(`/api/admin/orden/${coleccion}`, {
        metodo: 'POST',
        json: { slugs: nuevas.map((f) => f.slug) },
      });
      await cargar();
      c.refrescarBarra();
      avisar('Orden guardado. El sitio cambia cuando publiques.');
      const fila = resultado.querySelector(`tr[data-slug="${CSS.escape(slug)}"]`);
      const direccion = hasta < desde ? -1 : 1;
      (
        fila?.querySelector<HTMLButtonElement>(
          `button[data-mover="${direccion}"]:not(:disabled)`,
        ) ?? fila?.querySelector<HTMLButtonElement>('button[data-mover]:not(:disabled)')
      )?.focus();
    });
  }

  let arrastrada = -1;
  function filaDe(fila: Fila, i: number) {
    const mueve = ordenable();
    const flecha = (direccion: -1 | 1) =>
      boton(direccion < 0 ? '↑' : '↓', () => ordenar(i, i + direccion), {
        'data-mover': direccion,
        'aria-label': `${direccion < 0 ? 'Subir' : 'Bajar'} ${fila.titulo}`,
        disabled: i + direccion < 0 || i + direccion >= filas.length,
      });
    const grupo = el(
      'div',
      { class: 'acciones menores', hidden: abierta !== fila.slug },
      accionesDe(fila),
    );
    const abrir = boton(
      'Acciones',
      () => {
        const abre = grupo.hidden;
        resultado.querySelectorAll<HTMLElement>('td .menores').forEach((g) => (g.hidden = true));
        resultado
          .querySelectorAll('button[aria-expanded]')
          .forEach((b) => b.setAttribute('aria-expanded', 'false'));
        grupo.hidden = !abre;
        abrir.setAttribute('aria-expanded', String(abre));
        abierta = abre ? fila.slug : '';
      },
      { 'aria-expanded': 'false', 'aria-label': `Acciones de ${fila.titulo}` },
    );
    return el(
      'tr',
      {
        'data-slug': fila.slug,
        draggable: mueve ? 'true' : undefined,
        ondragstart: (e: DragEvent) => {
          arrastrada = i;
          e.dataTransfer?.setData('text/plain', fila.slug);
        },
        ondragover: (e: DragEvent) => mueve && arrastrada >= 0 && e.preventDefault(),
        ondrop: (e: DragEvent) => {
          e.preventDefault();
          if (arrastrada >= 0) void ordenar(arrastrada, i);
          arrastrada = -1;
        },
      },
      el(
        'th',
        { scope: 'row' },
        el('a', { href: `#/contenido/${coleccion}/${fila.slug}` }, fila.titulo),
      ),
      el(
        'td',
        { 'data-rotulo': 'Estado' },
        insignia(
          fila.estado,
          cambios,
          { coleccion, slug: fila.slug, genero: seccion.genero },
          enSitio,
        ),
      ),
      el(
        'td',
        { 'data-rotulo': 'Última edición', class: 'fecha' },
        fechaHora(fila.actualizado),
        fila.actualizadoPor ? el('span', { class: 'quien' }, fila.actualizadoPor) : null,
      ),
      seccion.ordenable && editar
        ? el(
            'td',
            { 'data-rotulo': 'Orden' },
            mueve
              ? el('div', { class: 'flechas' }, flecha(-1), flecha(1))
              : 'Quita el filtro para ordenar',
          )
        : null,
      editar ? el('td', { class: 'col-acciones' }, abrir, grupo) : null,
    );
  }

  function dibujar() {
    if (!filas.length) {
      resultado.replaceChildren(
        vacio(
          buscar || estado
            ? 'No encontramos nada con esa búsqueda.'
            : `Todavía no hay contenido en ${seccion.nombre}.`,
        ),
      );
      return;
    }
    const columnas = [
      ['Título'],
      ['Estado', 'col-estado'],
      ['Última edición', 'col-fecha'],
      ...(seccion.ordenable && editar ? [['Orden', 'col-orden']] : []),
      ...(editar ? [['Acciones', 'col-acciones']] : []),
    ];
    resultado.replaceChildren(
      el(
        'table',
        { class: 'tabla' },
        el('caption', { class: 'para-lectores' }, seccion.nombre),
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            columnas.map(([t, clase]) => el('th', { scope: 'col', class: clase }, t)),
          ),
        ),
        el('tbody', {}, filas.map(filaDe)),
      ),
      hayMas
        ? boton('Ver más', () =>
            intentar(async () => {
              pagina += 1;
              await cargar(true);
            }),
          )
        : '',
    );
  }

  async function cargar(seguir = false) {
    const mio = ++turno;
    if (!seguir) pagina = 0;
    const consulta = new URLSearchParams({ coleccion, buscar, pagina: String(pagina) });
    if (estado) consulta.set('estado', estado);
    const [r, pendientes, confirmado] = await Promise.all([
      pedir<{ entradas: Fila[]; hayMas: boolean }>(`/api/admin/contenido?${consulta}`),
      leerCambios(),
      leerConfirmada(),
    ]);
    if (mio !== turno) return;
    filas = seguir ? [...filas, ...r.entradas] : r.entradas;
    hayMas = r.hayMas;
    cambios = pendientes;
    enSitio = confirmado;
    dibujar();
  }

  let espera: ReturnType<typeof setTimeout>;
  c.alSalir(() => clearTimeout(espera));
  c.vista.replaceChildren(
    el(
      'div',
      { class: 'titulo-pantalla' },
      el('h1', {}, seccion.nombre),
      editar
        ? el(
            'a',
            { class: 'boton principal', href: `#/contenido/${coleccion}/nuevo` },
            seccion.nuevo,
          )
        : null,
    ),
    el(
      'div',
      { class: 'filtros', role: 'search' },
      el(
        'div',
        { class: 'campo' },
        el('label', { for: 'buscar' }, 'Buscar'),
        el('input', {
          id: 'buscar',
          type: 'search',
          maxlength: '100',
          oninput: (e: Event) => {
            clearTimeout(espera);
            const valor = (e.target as HTMLInputElement).value.trim();
            espera = setTimeout(() => {
              buscar = valor;
              void intentar(() => cargar());
            }, 250);
          },
        }),
      ),
      el(
        'div',
        { class: 'campo' },
        el('label', { for: 'filtro-estado' }, 'Estado'),
        el(
          'select',
          {
            id: 'filtro-estado',
            onchange: (e: Event) => {
              estado = (e.target as HTMLSelectElement).value;
              void intentar(() => cargar());
            },
          },
          opciones(
            [
              { value: '', label: 'Todos' },
              ...Object.entries(ESTADOS).map(([value, label]) => ({ value, label })),
            ],
            '',
          ),
        ),
      ),
    ),
    resultado,
  );
  await cargar();
}
