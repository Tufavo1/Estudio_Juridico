// Índice de un formulario largo: queda al lado en el computador y plegado en el teléfono.

import { boton, el } from '../dom';

export function indice(titulos: string[]) {
  const lista = el('ul', { id: 'indice-secciones' });
  const abrir = boton('Secciones', () => fijar(!nodo.hasAttribute('data-abierto')), {
    'aria-controls': 'indice-secciones',
    'aria-expanded': 'false',
  });
  const nodo = el(
    'nav',
    { class: 'indice', 'aria-label': 'Secciones del formulario' },
    abrir,
    lista,
  );
  function fijar(abierto: boolean) {
    nodo.toggleAttribute('data-abierto', abierto);
    abrir.setAttribute('aria-expanded', String(abierto));
  }
  // La parte # de la dirección elige la pantalla, así que el enlace no la cambia: mueve el foco.
  function ir(evento: Event, i: number) {
    evento.preventDefault();
    fijar(false);
    const destino = document.getElementById(`titulo-grupo-${i}`)!;
    destino.tabIndex = -1;
    destino.focus({ preventScroll: true });
    destino.scrollIntoView({ block: 'start' });
  }
  lista.append(
    ...titulos.map((titulo, i) =>
      el(
        'li',
        {},
        el('a', { href: `#titulo-grupo-${i}`, onclick: (e: Event) => ir(e, i) }, titulo),
      ),
    ),
  );
  nodo.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !nodo.hasAttribute('data-abierto')) return;
    fijar(false);
    abrir.focus();
  });
  return nodo;
}
