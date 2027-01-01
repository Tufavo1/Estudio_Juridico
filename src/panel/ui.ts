// Avisos, errores y ventanas de confirmación.

import { boton, el, porId, type Hijo } from './dom';

export function avisar(texto: string, accion?: { texto: string; hacer: () => unknown }) {
  porId('errores').replaceChildren();
  const zona = porId('avisos');
  const cerrar = () => zona.replaceChildren();
  zona.replaceChildren(
    el('p', {}, texto),
    accion
      ? boton(accion.texto, () => {
          cerrar();
          accion.hacer();
        })
      : '',
    boton('Cerrar', cerrar),
  );
}

export function fallar(error: unknown) {
  porId('avisos').replaceChildren();
  // La ventana de sesión terminada ya lo explica.
  if (document.querySelector('dialog[data-sesion]')) return;
  const zona = porId('errores');
  const texto = error instanceof Error ? error.message : 'Algo falló. Intenta de nuevo.';
  zona.replaceChildren(
    el('p', {}, texto),
    boton('Cerrar', () => zona.replaceChildren()),
  );
}

/** Corre una acción y muestra lo que falle. */
export async function intentar(accion: () => Promise<unknown>) {
  try {
    await accion();
  } catch (error) {
    fallar(error);
  }
}

type Boton = { texto: string; valor?: string; clase?: string; hacer?: () => unknown };

let numero = 0;

/**
 * Ventana modal. Devuelve el valor del botón elegido, o nulo si se cierra. Con `palabra`, el botón
 * principal espera a que se escriba.
 */
export function dialogo({
  titulo,
  cuerpo = [],
  botones,
  palabra,
}: {
  titulo: string;
  cuerpo?: Hijo[];
  botones: Boton[];
  palabra?: string;
}): { ventana: HTMLDialogElement; respuesta: Promise<string | null> } {
  numero += 1;
  const id = `dialogo-${numero}`;
  const ventana = el('dialog', { 'aria-labelledby': id });
  const elegir = (valor: string | null) => ventana.close(valor ?? '');
  const lista = botones.map((b) =>
    boton(
      b.texto,
      () => {
        if (b.hacer) b.hacer();
        else elegir(b.valor ?? null);
      },
      { class: b.clase },
    ),
  );
  let confirmacion: Hijo = null;
  if (palabra) {
    const principal = lista[lista.length - 1]!;
    principal.disabled = true;
    confirmacion = el(
      'div',
      { class: 'campo' },
      el('label', { for: 'palabra' }, `Escribe ${palabra} para confirmar`),
      el('input', {
        id: 'palabra',
        autocomplete: 'off',
        oninput: (e: Event) => {
          principal.disabled = (e.target as HTMLInputElement).value.trim() !== palabra;
        },
      }),
    );
  }
  ventana.append(
    el('h2', { id }, titulo),
    ...(cuerpo.filter(Boolean) as (Node | string)[]),
    ...(confirmacion ? [confirmacion as Node] : []),
    el('div', { class: 'acciones' }, lista),
  );
  const origen = document.activeElement as HTMLElement | null;
  const respuesta = new Promise<string | null>((listo) => {
    ventana.addEventListener('close', () => {
      ventana.remove();
      origen?.focus();
      listo(ventana.returnValue || null);
    });
  });
  document.body.append(ventana);
  ventana.showModal();
  return { ventana, respuesta };
}

/** Lo que solo le sirve a quien mantiene el sitio queda plegado. */
export const detalleTecnico = (...contenido: Hijo[]) =>
  el('details', { class: 'detalle' }, el('summary', {}, 'Detalle técnico'), contenido);

export async function confirmar(
  titulo: string,
  texto: string,
  aceptar: string,
  {
    palabra,
    cancelar = 'Cancelar',
    peligro = Boolean(palabra),
    detalle,
    // Cuando aceptar pierde lo escrito, el botón lleno es el de quedarse.
    quedarse = false,
  }: {
    palabra?: string;
    cancelar?: string;
    peligro?: boolean;
    detalle?: string;
    quedarse?: boolean;
  } = {},
) {
  const { respuesta } = dialogo({
    titulo,
    cuerpo: [el('p', {}, texto), detalle ? detalleTecnico(el('p', {}, detalle)) : null],
    palabra,
    botones: [
      { texto: cancelar, clase: quedarse ? 'principal' : undefined },
      { texto: aceptar, valor: 'si', clase: peligro ? 'peligro' : quedarse ? '' : 'principal' },
    ],
  });
  return (await respuesta) === 'si';
}

/** Se ve mientras llegan los datos de una parte de la pantalla. */
export const cargando = () => el('p', { class: 'cargando', role: 'status' }, 'Cargando');

export const vacio = (texto: string, accion?: Hijo) =>
  el('div', { class: 'vacio' }, el('p', {}, texto), accion);
