// Revisar lo que cambió, descartar, publicar con avance, llevar cada error a su campo y seguir lo
// que pasa con cada solicitud.

import type { Coleccion } from '../../lib/d1/colecciones';
import { RESERVADAS } from '../../lib/panel/permisos';
import { ErrorApi, pedir, type Problema } from '../api';
import type { Contexto } from '../contexto';
import { boton, el } from '../dom';
import { etiquetaDe, SECCIONES } from '../logica/campos';
import { mensajeDePublicacion } from '../logica/textos';
import { avisar, cargando, confirmar, detalleTecnico, intentar, vacio } from '../ui';
import { historial, type Solicitud } from './historial';

type Cambio = {
  coleccion: Coleccion;
  slug: string;
  titulo: string;
  revision: number;
  accion: 'nueva' | 'editada' | 'retirada';
};
type Estado = {
  estado: string;
  mensaje: string;
  faltan?: number;
  reservados?: boolean;
  revertida?: boolean;
};

const ACCIONES = { nueva: 'Nuevo', editada: 'Editado', retirada: 'Se quita del sitio' };

const rutaDe = (coleccion: Coleccion, slug?: string) =>
  SECCIONES[coleccion].unica || !slug ? `contenido/${coleccion}` : `contenido/${coleccion}/${slug}`;

export async function publicar(c: Contexto) {
  const avance = el('p', { role: 'status', class: 'avance' });
  const errores = el('div');
  const situacion = el('div');
  const lista = el('div', {}, cargando());
  const solicitudes = el('div');
  let cambios: Cambio[] = [];
  let revertida = false;

  const puedeCon = (coleccion: Coleccion) =>
    c.puede(RESERVADAS.includes(coleccion) ? 'administrar' : 'editar');
  // Hay algo reservado y esta persona no puede publicarlo. El servidor lo comprueba igual.
  let bloqueado = false;

  async function cargar() {
    const [r, estado, { publicaciones }] = await Promise.all([
      pedir<{ cambios: Cambio[] }>('/api/admin/cambios'),
      pedir<Estado>('/api/admin/publicacion'),
      pedir<{ publicaciones: Solicitud[] }>('/api/admin/publicaciones'),
    ]);
    cambios = r.cambios;
    revertida = Boolean(estado.revertida);
    solicitudes.replaceChildren(...historial(publicaciones));
    // Sin activar no se puede publicar: queda solo la revisión, sin destacarla.
    const activada = estado.estado !== 'sin_activar';
    const accion = revertida ? 'Volver a publicar' : 'Publicar ahora';
    enviar.textContent = activada ? accion : 'Revisar el contenido';
    enviar.classList.toggle('principal', activada);
    bloqueado = (Boolean(estado.reservados) || revertida) && !c.puede('administrar');
    enviar.disabled = bloqueado;
    // No se esconde bajo el foco de quien lo acaba de usar.
    enviar.hidden = !cambios.length && !revertida && document.activeElement !== enviar;
    situacion.replaceChildren(
      el('p', { class: 'bajada' }, mensajeDePublicacion(estado)),
      estado.estado === 'demorada' ? detalleTecnico(estado.mensaje) : '',
      estado.estado === 'sin_activar'
        ? el(
            'p',
            { class: 'nota' },
            'Falta un paso de instalación que hace quien montó el sitio. Puedes seguir editando y guardando, nada se pierde.',
          )
        : '',
      bloqueado && c.puede('editar')
        ? el(
            'p',
            { class: 'nota' },
            revertida
              ? 'Volver atrás pudo ser a propósito, así que solo quien administra puede volver a publicar.'
              : 'Hay cambios en los datos del estudio que debe publicar quien administra. Cuando los publique podrás publicar lo tuyo.',
          )
        : '',
    );
    dibujar();
  }

  async function descartar(cambio: Cambio) {
    const si = await confirmar(
      `Descartar cambios de ${cambio.titulo}`,
      cambio.accion === 'nueva'
        ? 'Vuelve a borrador y no se publicará.'
        : 'Vuelve a como está en el sitio. Puedes recuperar lo descartado desde el historial.',
      'Descartar',
    );
    if (!si) return;
    await intentar(async () => {
      await pedir(`/api/admin/cambios/${cambio.coleccion}/${cambio.slug}/descartar`, {
        metodo: 'POST',
        json: { revision: cambio.revision },
      });
      await cargar();
      c.refrescarBarra();
      avisar('Se descartaron los cambios.');
    });
  }

  function dibujar() {
    if (!cambios.length) {
      lista.replaceChildren(vacio('No hay cambios por publicar.'));
      return;
    }
    lista.replaceChildren(
      el(
        'table',
        { class: 'tabla' },
        el('caption', { class: 'para-lectores' }, 'Cambios sin publicar'),
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            [
              ['Qué'],
              ['Sección', 'col-seccion'],
              ['Cambio', 'col-estado'],
              ['Opciones', 'col-acciones'],
            ].map(([t, clase]) => el('th', { scope: 'col', class: clase }, t)),
          ),
        ),
        el(
          'tbody',
          {},
          cambios.map((cambio) =>
            el(
              'tr',
              { 'data-cambio': `${cambio.coleccion}/${cambio.slug}` },
              el(
                'th',
                { scope: 'row' },
                el('a', { href: `#/${rutaDe(cambio.coleccion, cambio.slug)}` }, cambio.titulo),
              ),
              el('td', { 'data-rotulo': 'Sección' }, SECCIONES[cambio.coleccion].nombre),
              el('td', { 'data-rotulo': 'Cambio' }, ACCIONES[cambio.accion]),
              el(
                'td',
                { class: 'col-acciones' },
                puedeCon(cambio.coleccion)
                  ? boton('Descartar', () => descartar(cambio), {
                      'data-descartar': true,
                      'aria-label': `Descartar cambios de ${cambio.titulo}`,
                    })
                  : null,
              ),
            ),
          ),
        ),
      ),
    );
  }

  function mostrar(problemas: Problema[], mensaje: string) {
    c.pendientes.splice(0, c.pendientes.length, ...problemas);
    const resumen = el(
      'div',
      {
        id: 'resumen-errores',
        class: 'errores',
        tabindex: '-1',
        role: 'group',
        'aria-labelledby': 'titulo-errores',
      },
      el('h2', { id: 'titulo-errores' }, mensaje),
      el(
        'ul',
        {},
        problemas.map((problema) => {
          const [coleccion, slug] = problema.donde.split('/') as [Coleccion, string?];
          const titulo = cambios.find((x) => x.coleccion === coleccion && x.slug === slug)?.titulo;
          const donde = [SECCIONES[coleccion]?.nombre ?? coleccion, titulo ?? slug]
            .filter(Boolean)
            .join(', ');
          const consulta = slug ? `?campo=${encodeURIComponent(problema.campo)}` : '';
          return el(
            'li',
            {},
            el(
              'a',
              { href: `#/${rutaDe(coleccion, slug)}${consulta}` },
              slug
                ? `${donde}. ${etiquetaDe(coleccion, problema.campo)}: ${problema.mensaje}`
                : `${donde}. ${problema.mensaje}`,
            ),
          );
        }),
      ),
    );
    errores.replaceChildren(resumen);
    resumen.focus();
  }

  /** Publicar sobre una versión anterior deshace esa vuelta atrás: se pregunta antes. */
  const confirmarVuelta = () =>
    confirmar(
      'Volver a publicar',
      `El sitio muestra una versión anterior, quizá porque alguien la recuperó a propósito. Se preparará otra vez con el contenido aprobado y la versión vigente del sitio.${
        cambios.length ? ' También saldrán los cambios sin publicar.' : ''
      }`,
      'Volver a publicar',
      {
        detalle:
          'La versión anterior se recupera en Cloudflare. Al volver a publicar se compila el código actual de la rama principal.',
      },
    );

  const enviar = boton(
    'Publicar ahora',
    async () => {
      if (revertida && !(await confirmarVuelta())) return;
      enviar.disabled = true;
      errores.replaceChildren();
      await intentar(async () => {
        try {
          let r: Estado & { codigo: number };
          do {
            r = await pedir<Estado>('/api/admin/publicar', { metodo: 'POST' });
            avance.textContent =
              r.codigo === 202
                ? `Revisando el contenido. Faltan ${r.faltan}.`
                : mensajeDePublicacion(r);
          } while (r.codigo === 202);
          await cargar();
          c.refrescarBarra();
        } catch (error) {
          avance.textContent = '';
          // Algo cambió desde que se cargó la pantalla: se vuelve a mirar.
          if (error instanceof ErrorApi && [403, 409].includes(error.estado)) await cargar();
          if (!(error instanceof ErrorApi) || !error.problemas.length) throw error;
          mostrar(error.problemas, error.message);
        }
      });
      enviar.disabled = bloqueado;
    },
    { 'data-publicar': true },
  );

  c.vista.replaceChildren(
    el('h1', {}, 'Publicar'),
    situacion,
    errores,
    avance,
    c.puede('editar') ? el('div', { class: 'acciones' }, enviar) : '',
    el('h2', {}, 'Cambios sin publicar'),
    lista,
    solicitudes,
  );
  // Cuando se confirma o deja de esperarse, la pantalla se pone al día y lo anuncia.
  c.alCambiarPublicacion((mensaje) =>
    intentar(async () => {
      await cargar();
      avance.textContent = mensaje;
    }),
  );
  await cargar();
}
