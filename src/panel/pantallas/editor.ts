// Editar una entrada: formulario, texto, vista previa, historial y guardado con revisión.

import type { Coleccion, Datos } from '../../lib/d1/colecciones';
import { ErrorApi, pedir } from '../api';
import { editorTexto } from '../componentes/editor-texto';
import {
  dibujarGrupos,
  enfocar,
  mostrarProblemas,
  type Formulario,
} from '../componentes/formulario';
import { insignia, leerCambios, leerConfirmada, type Cambio } from '../componentes/estado';
import { indice } from '../componentes/indice';
import { muestraSituaciones } from '../componentes/situaciones';
import { vistaPrevia } from '../componentes/vista-previa';
import type { Contexto } from '../contexto';
import { boton, el } from '../dom';
import {
  datosIniciales,
  destinoDeProblema,
  prepararDatos,
  SECCIONES,
  tituloDe,
} from '../logica/campos';
import { cambiosEntre, lineas } from '../logica/diferencias';
import { fechaHora } from '../logica/fechas';
import type { Estado } from '../logica/textos';
import { avisar, confirmar, dialogo, fallar, intentar, vacio } from '../ui';

type Entrada = {
  slug: string;
  estado: Estado;
  revision: number;
  datos: Datos;
  cuerpo: string;
};
type Lista = { entradas: { slug: string; titulo: string }[] };

const listar = async (coleccion: string) =>
  (await pedir<Lista>(`/api/admin/contenido?coleccion=${coleccion}`)).entradas;

export async function editor(c: Contexto) {
  const coleccion = c.partes[1] as Coleccion;
  const seccion = SECCIONES[coleccion];
  if (!seccion) return c.reemplazar('resumen');
  const volver = el('a', { class: 'volver', href: `#/contenido/${coleccion}` }, seccion.nombre);
  const slug = seccion.unica ? (await listar(coleccion))[0]?.slug : c.partes[2];
  const nueva = slug === 'nuevo';
  const base = `/api/admin/contenido/${coleccion}`;
  if (!slug || (nueva && !c.puede('editar'))) {
    c.vista.replaceChildren(el('h1', {}, seccion.nombre), vacio('No hay nada que mostrar aquí.'));
    return;
  }
  // Sin la lista de cambios la insignia dice solo cómo está guardada.
  const pendientes = () => leerCambios().catch((): Cambio[] | null => null);
  let cambios: Cambio[] | null;
  const [entrada, areas, equipo, iniciales, enSitio] = await Promise.all([
    nueva
      ? ({
          slug: '',
          estado: 'borrador',
          revision: 0,
          datos: datosIniciales(coleccion),
          cuerpo: '',
        } as Entrada)
      : pedir<{ entrada: Entrada }>(`${base}/${slug}`).then((r) => r.entrada),
    listar('areas'),
    listar('equipo'),
    pendientes(),
    leerConfirmada(),
  ]);
  cambios = iniciales;

  const enPapelera = entrada.estado === 'papelera';
  const lectura = enPapelera || !c.puede(seccion.soloAdministra ? 'administrar' : 'editar');
  const relaciones = {
    areas: areas.map((a) => ({ value: a.slug, label: a.titulo })),
    equipo: equipo.map((p) => ({ value: p.slug, label: p.titulo })),
  };
  const formulario: Formulario = {
    coleccion,
    datos: structuredClone(entrada.datos),
    lectura,
    relaciones,
  };
  let cuerpo = entrada.cuerpo;
  const foto = () => JSON.stringify([prepararDatos(coleccion, formulario.datos), cuerpo]);
  let limpia = foto();
  if (!lectura) c.cuidar(() => foto() !== limpia);

  const recargar = async (mensaje?: string) => {
    limpia = foto();
    await c.reemplazar(`contenido/${coleccion}${seccion.unica ? '' : `/${entrada.slug}`}`);
    if (mensaje) avisar(mensaje);
  };

  // Una entrada nueva se vuelve a dibujar, así que su línea también se deja como guardada.
  const guardadoEnPantalla = () => {
    // La vista anterior ya no está en la página, así que se busca en el documento.
    const linea = document.querySelector('.estado-guardado');
    linea?.setAttribute('aria-live', 'off');
    if (linea) linea.textContent = `Guardado. ${NOTA}`;
  };

  async function conflicto() {
    const { respuesta } = dialogo({
      titulo: 'Otra persona guardó antes que tú',
      cuerpo: [
        el(
          'p',
          {},
          'Lo que escribiste sigue en pantalla. Cópialo antes de ver la versión guardada, porque esa reemplaza lo que ves.',
        ),
      ],
      botones: [
        {
          texto: 'Copiar lo escrito',
          hacer: () =>
            navigator.clipboard
              .writeText(comoTexto())
              .then(() => avisar('Copiado. Ya puedes pegarlo donde quieras.'))
              .catch(() => fallar(new Error('No se pudo copiar. Selecciona el texto y cópialo.'))),
        },
        { texto: 'Seguir aquí' },
        { texto: 'Ver la versión guardada', valor: 'ver', clase: 'principal' },
      ],
    });
    if ((await respuesta) === 'ver') await recargar();
  }

  const comoTexto = () =>
    [
      ...[
        ...c.vista.querySelectorAll<HTMLInputElement>('form input[type=text], form textarea'),
      ].map((campo) => `${campo.labels?.[0]?.textContent ?? ''}\n${campo.value}`),
    ].join('\n\n');

  const NOTA = 'El sitio cambia cuando usas Publicar.';
  const estadoGuardado = el('p', { class: 'ayuda estado-guardado', role: 'status' });
  let guardada = false;
  let restaurar: (() => void) | undefined;
  /** Dice si hay algo sin guardar. Solo se reescribe al cambiar, para no repetir el anuncio. */
  function marcar() {
    const sucia = foto() !== limpia;
    if (sucia) restaurar?.();
    const texto = sucia
      ? 'Sin guardar. Guardar no publica.'
      : guardada
        ? `Guardado. ${NOTA}`
        : `Guardar no publica. ${NOTA}`;
    // Lo guardado lo anuncia el aviso, así que la línea no lo repite en voz.
    estadoGuardado.setAttribute('aria-live', guardada && !sucia ? 'off' : 'polite');
    if (estadoGuardado.textContent !== texto) estadoGuardado.textContent = texto;
    estadoGuardado.toggleAttribute('data-sucia', sucia);
  }

  /** Cambia el texto de un botón sin que cambie de tamaño y devuelve cómo dejarlo como estaba. */
  function rotular(destino: HTMLButtonElement, texto: string, medida: DOMRect) {
    const antes = destino.textContent!;
    destino.style.width = `${medida.width}px`;
    destino.style.height = `${medida.height}px`;
    destino.textContent = texto;
    return () => {
      destino.style.width = destino.style.height = '';
      destino.textContent = antes;
    };
  }

  async function guardar(estado: Estado, puesto: number) {
    restaurar?.();
    const pulsado = acciones.querySelectorAll('button')[puesto]!;
    // Al desactivarse o redibujarse, el botón pierde el foco del teclado.
    const conFoco = document.activeElement === pulsado;
    const medida = pulsado.getBoundingClientRect();
    const volverRotulo = rotular(pulsado, 'Guardando…', medida);
    pulsado.setAttribute('aria-busy', 'true');
    /** El botón confirma unos segundos, o hasta que se vuelva a escribir. */
    const darPorGuardado = () => {
      const destino =
        document.querySelectorAll<HTMLButtonElement>('.acciones-editor button')[puesto];
      if (!destino) return;
      const deshacer = rotular(destino, 'Guardado', medida);
      const reloj = setTimeout(() => restaurar?.(), 2500);
      restaurar = () => {
        clearTimeout(reloj);
        restaurar = undefined;
        deshacer();
      };
    };
    const datos = prepararDatos(coleccion, formulario.datos);
    // Solo esto quedará guardado. Lo que se escriba mientras responde sigue pendiente.
    const enviada = foto();
    // Una entrada nueva se vuelve a dibujar al guardarla, así que mientras tanto no se escribe.
    form.inert = nueva;
    c.vista
      .querySelectorAll<HTMLButtonElement>('.acciones-editor button')
      .forEach((b) => (b.disabled = true));
    try {
      const r = nueva
        ? await pedir<{ entrada: Entrada }>(base, {
            metodo: 'POST',
            json: { datos, cuerpo, estado },
          })
        : await pedir<{ entrada: Entrada }>(`${base}/${entrada.slug}`, {
            metodo: 'PUT',
            json: { revision: entrada.revision, datos, cuerpo, estado },
          });
      Object.assign(entrada, {
        slug: r.entrada.slug,
        estado: r.entrada.estado,
        revision: r.entrada.revision,
      });
      const mensaje = {
        publicado: 'Guardado. El sitio cambia cuando publiques.',
        borrador: 'Guardado como borrador. No se ve en el sitio.',
        oculto: 'Guardado y oculto. Dejará de verse cuando publiques.',
        papelera: 'Guardado.',
      }[entrada.estado];
      // Quien ya salió no vuelve al editor ni ve marcada la entrada que abrió después.
      if (!c.vista.isConnected) {
        avisar(mensaje);
        return c.refrescarBarra();
      }
      limpia = enviada;
      guardada = true;
      if (nueva) {
        await recargar();
        guardadoEnPantalla();
        avisar(mensaje);
        return darPorGuardado();
      }
      cambios = await pendientes();
      c.vista.querySelector('#resumen-errores')?.remove();
      c.vista.querySelectorAll('.error-campo').forEach((n) => n.remove());
      c.vista.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
      c.vista.querySelector('#historial')?.remove();
      dibujarCabecera();
      darPorGuardado();
      marcar();
      avisar(mensaje);
      c.refrescarBarra();
    } catch (error) {
      volverRotulo();
      pulsado.removeAttribute('aria-busy');
      form.inert = false;
      if (!c.vista.isConnected) return fallar(error);
      if (error instanceof ErrorApi && error.estado === 409 && /guardó antes/.test(error.message)) {
        await conflicto();
      } else if (error instanceof ErrorApi && error.problemas.length) {
        mostrarProblemas(c.vista, coleccion, error.problemas, error.message);
      } else fallar(error);
    } finally {
      c.vista
        .querySelectorAll<HTMLButtonElement>('.acciones-editor button')
        .forEach((b) => (b.disabled = false));
      // Una entrada nueva ya está dibujada de nuevo, así que el botón se busca en el documento.
      if (conFoco && document.activeElement === document.body) {
        const botones = document.querySelectorAll<HTMLButtonElement>('.acciones-editor button');
        botones[puesto]?.focus({ preventScroll: true });
      }
    }
  }

  const cabecera = el('div', { class: 'titulo-pantalla' });
  const acciones = el('div', { class: 'acciones-editor acciones' });
  function dibujarCabecera() {
    const titulo = seccion.unica
      ? seccion.nombre
      : entrada.revision
        ? tituloDe(formulario.datos)
        : seccion.nuevo;
    cabecera.replaceChildren(
      ...(seccion.unica ? [] : [volver]),
      el('h1', { tabindex: '-1' }, titulo),
      entrada.revision
        ? insignia(
            entrada.estado,
            cambios,
            { coleccion, slug: entrada.slug, genero: seccion.genero },
            enSitio,
            'p',
          )
        : '',
    );
    if (lectura) return;
    const estado = entrada.estado;
    acciones.replaceChildren(
      boton(
        estado === 'borrador' ? 'Guardar borrador' : 'Guardar cambios',
        () => guardar(estado, 0),
        { class: 'principal' },
      ),
      ...(seccion.unica
        ? []
        : [
            estado === 'publicado'
              ? boton('Guardar y ocultar', () => guardar('oculto', 1))
              : boton('Guardar y dejar listo para publicar', () => guardar('publicado', 1)),
          ]),
      estadoGuardado,
    );
  }
  dibujarCabecera();
  marcar();

  const situaciones = coleccion === 'areas' ? muestraSituaciones(cuerpo) : null;
  const form = el(
    'form',
    { novalidate: true, onsubmit: (e: Event) => e.preventDefault() },
    dibujarGrupos(formulario),
    seccion.cuerpo
      ? el(
          'section',
          { class: 'grupo-campos', 'aria-label': seccion.cuerpo.etiqueta },
          editorTexto({
            ...seccion.cuerpo,
            // Más bajo donde hay una muestra debajo, para que se vea mientras se escribe.
            ...(situaciones && { renglones: 12 }),
            valor: cuerpo,
            lectura,
            alCambiar: (valor) => {
              cuerpo = valor;
              situaciones?.actualizar(valor);
              marcar();
              // Los botones y atajos de formato cambian el texto sin avisar al formulario.
              actualizar();
            },
          }),
          situaciones?.nodo,
        )
      : null,
    lectura ? null : acciones,
  );

  // Solo los formularios largos llevan índice.
  const secciones = seccion.grupos.length >= 4 ? indice(seccion.grupos.map((g) => g.titulo)) : null;

  // La previa ocupa su propio sitio. Con la pantalla angosta se alterna con el formulario.
  const previa = el('div');
  const verPrevia = boton('Vista previa', () => {
    const viendo = form.hidden;
    form.hidden = !viendo;
    if (secciones) secciones.hidden = !viendo;
    verPrevia.textContent = viendo ? 'Vista previa' : 'Volver a editar';
    previa.replaceChildren(...(viendo ? [] : [vistaPrevia(formulario, cuerpo)]));
    if (!viendo) previa.querySelector<HTMLElement>('#vista-previa')!.focus();
  });

  // Con sitio de sobra la previa va al lado y sigue lo que se escribe. Se mide el espacio en letras,
  // así el texto ampliado vuelve al botón.
  const principal = c.vista.parentElement!;
  const cabeAlLado = () =>
    principal.clientWidth / parseFloat(getComputedStyle(document.documentElement).fontSize) >=
    (secciones ? 80 : 66);
  let alLado = false;
  let espera: ReturnType<typeof setTimeout>;
  let dibujada = '';
  function dibujarPrevia() {
    dibujada = foto();
    previa.replaceChildren(vistaPrevia(formulario, cuerpo));
  }
  // Se espera una pausa breve y solo se redibuja si los datos cambiaron.
  function actualizar() {
    clearTimeout(espera);
    if (!alLado) return;
    espera = setTimeout(() => {
      if (foto() !== dibujada) dibujarPrevia();
    }, 250);
  }
  // Quitar, mover, elegir imagen o marcar el enfoque cambian datos sin pasar por input ni change.
  for (const suceso of ['input', 'change', 'click', 'cambio-imagen']) {
    form.addEventListener(suceso, actualizar);
    form.addEventListener(suceso, marcar);
  }

  // Al cruzar el ancho no se toca el formulario, así que lo escrito se conserva.
  function acomodar() {
    const lado = (alLado = cabeAlLado());
    clearTimeout(espera);
    c.vista.toggleAttribute('data-lado', lado);
    form.hidden = false;
    if (secciones) secciones.hidden = false;
    verPrevia.hidden = lado;
    verPrevia.textContent = 'Vista previa';
    // La columna tiene desplazamiento propio y por eso debe poder recibir el foco del teclado.
    previa.className = lado ? 'previa-lado' : '';
    for (const [nombre, valor] of [
      ['tabindex', '0'],
      ['role', 'region'],
      ['aria-label', 'Vista previa al lado'],
    ] as const) {
      if (lado) previa.setAttribute(nombre, valor);
      else previa.removeAttribute(nombre);
    }
    if (lado) dibujarPrevia();
    else previa.replaceChildren();
  }
  const vigia = new ResizeObserver(() => cabeAlLado() !== alLado && acomodar());
  vigia.observe(principal);
  c.alSalir(() => {
    vigia.disconnect();
    clearTimeout(espera);
  });
  acomodar();

  const historia = el('div');
  async function historial() {
    if (historia.firstChild) return historia.replaceChildren();
    const { versiones } = await pedir<{
      versiones: { revision: number; creado: string; creadoPor: string | null; estado: Estado }[];
    }>(`${base}/${entrada.slug}/historial`);
    const comparacion = el('div', { id: 'comparacion', tabindex: '-1' });
    historia.replaceChildren(
      el(
        'section',
        { id: 'historial', 'aria-labelledby': 'titulo-historial' },
        el('h2', { id: 'titulo-historial' }, 'Historial'),
        versiones.length
          ? el(
              'ul',
              { class: 'filas' },
              versiones.map((v) =>
                el(
                  'li',
                  {},
                  el('span', {}, `${fechaHora(v.creado)} · ${v.creadoPor ?? 'Contenido inicial'}`),
                  boton('Ver', () => intentar(() => comparar(v.revision, comparacion)), {
                    'data-revision': v.revision,
                    'aria-label': `Ver la versión del ${fechaHora(v.creado)}, número ${v.revision}`,
                  }),
                ),
              ),
            )
          : el('p', {}, 'Todavía no hay versiones anteriores.'),
        comparacion,
      ),
    );
  }

  async function comparar(revision: number, zona: HTMLElement) {
    const { version } = await pedir<{ version: { datos: Datos; cuerpo: string } }>(
      `${base}/${entrada.slug}/historial/${revision}`,
    );
    const cambios = cambiosEntre(coleccion, version, { datos: formulario.datos, cuerpo });
    zona.replaceChildren(
      el('h3', {}, `Versión ${revision} comparada con lo actual`),
      cambios.length
        ? el(
            'dl',
            {},
            cambios.map(({ campo, antes, ahora }) => [
              el('dt', {}, campo),
              el(
                'dd',
                {},
                lineas(antes, ahora)
                  .filter((l) => l.texto.trim())
                  .map((l) =>
                    el(
                      'p',
                      { class: `linea ${l.tipo}` },
                      el(
                        'span',
                        { class: 'marca-linea' },
                        { igual: '', quitada: 'En esa versión: ', agregada: 'Ahora: ' }[l.tipo],
                      ),
                      l.texto,
                    ),
                  ),
              ),
            ]),
          )
        : el('p', {}, 'Es igual a lo que ves.'),
      lectura || !cambios.length
        ? ''
        : boton('Recuperar esta versión', async () => {
            const pendiente = foto() !== limpia ? ' Lo que no guardaste se pierde.' : '';
            const si = await confirmar(
              'Recuperar esta versión',
              `El texto y los datos vuelven a como estaban.${pendiente}`,
              'Recuperar',
            );
            if (!si) return;
            await intentar(async () => {
              await pedir(`${base}/${entrada.slug}/historial/${revision}/restaurar`, {
                metodo: 'POST',
                json: { revision: entrada.revision },
              });
              await recargar('Se recuperó la versión.');
            });
          }),
    );
    zona.focus();
  }

  c.vista.replaceChildren(
    cabecera,
    enPapelera
      ? el('p', { class: 'nota' }, 'Está en la papelera. Restáurala desde la lista para editarla.')
      : lectura
        ? el('p', { class: 'nota' }, 'Puedes mirar, pero tu rol no permite cambiar esto.')
        : '',
    el(
      'div',
      { class: 'vistas-editor' },
      verPrevia,
      entrada.revision ? boton('Historial', () => intentar(historial)) : null,
    ),
    historia,
    el(
      'div',
      { class: secciones ? 'editor-cuerpo con-indice' : 'editor-cuerpo' },
      secciones,
      form,
      previa,
    ),
  );

  // Lo que dejó la pantalla de publicación.
  const suyos = c.pendientes.splice(0).filter((p) => p.donde === `${coleccion}/${entrada.slug}`);
  const campo = c.consulta.get('campo');
  if (suyos.length)
    mostrarProblemas(c.vista, coleccion, suyos, 'Falta corregir algo antes de publicar.');
  if (campo) setTimeout(() => enfocar(destinoDeProblema(coleccion, campo)));
}
