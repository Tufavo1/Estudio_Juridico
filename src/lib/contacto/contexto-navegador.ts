// Aplica en el navegador el contexto elegido: llena el formulario y pone el área en los enlaces.
// Del fragmento solo se busca su destino en la página, nada se inserta ni se guarda.

import {
  enlaceConContexto,
  identificadorDeContexto,
  maximoEscrito,
  type Contexto,
} from './contexto';

const DESTINOS = '#formulario > [data-area]';

/** Pone el contexto en todos los enlaces a WhatsApp de la página. */
function actualizarWhatsapp(contexto: Contexto) {
  for (const enlace of document.querySelectorAll<HTMLAnchorElement>('a[href^="https://wa.me/"]')) {
    enlace.href = enlaceConContexto(enlace.href, contexto);
  }
}

/**
 * Aplica el contexto al llegar con uno conocido y sigue el área que se elija. La situación no se
 * escribe en el mensaje: se muestra aparte y solo se antepone al enviar.
 */
export function conectarFormulario(formulario: HTMLFormElement) {
  const seccion = formulario.closest<HTMLElement>('#formulario')!;
  const tipo = formulario.elements.namedItem('tipo') as HTMLSelectElement;
  const mensaje = formulario.elements.namedItem('mensaje') as HTMLTextAreaElement;
  const anuncio = seccion.querySelector<HTMLElement>('[role="status"]')!;
  const destinos = [...seccion.querySelectorAll<HTMLElement>(':scope > [data-area]')];
  let situacion = '';
  // El destino que se está mostrando. Aunque se oculte, conserva su lugar.
  let actual: HTMLElement | null = null;

  // «Otra consulta» y la opción vacía no son un área.
  const area = () =>
    tipo.value && tipo.value !== 'otra' ? tipo.selectedOptions[0]?.text.trim() : undefined;
  // El aviso de cambio actualiza el contador y retira errores, como si lo hiciera la persona.
  const avisar = (control: Element, evento: string) =>
    control.dispatchEvent(new Event(evento, { bubbles: true }));
  const destinoActual = () => {
    const destino = document.getElementById(location.hash.slice(1));
    return destino?.matches(DESTINOS) ? destino : null;
  };
  const soloArea = (id: string) =>
    destinos.find((d) => d.dataset['area'] === id && !d.dataset['situacion']) ?? null;

  function fijar(nueva: string) {
    situacion = nueva;
    mensaje.maxLength = maximoEscrito(situacion);
    avisar(mensaje, 'input');
  }

  function pintar(visible: HTMLElement | null, oculto: HTMLElement | null = null) {
    for (const destino of destinos) {
      destino.toggleAttribute('data-actual', destino === visible || destino === oculto);
      destino.toggleAttribute('data-distinto', destino === oculto);
    }
    actual = oculto ?? visible;
  }

  // Un área distinta quita la situación. Al volver a la de la llegada se anuncia solo el área.
  function seguirArea() {
    if (actual) {
      const propia = soloArea(actual.dataset['area']!);
      if (tipo.value !== actual.dataset['area']) {
        if (situacion) fijar('');
        pintar(null, actual);
      } else if (!situacion && actual.dataset['situacion']) {
        pintar(propia, actual);
      } else {
        pintar(actual);
      }
    }
    actualizarWhatsapp({ area: area(), situacion });
  }

  function recibir() {
    const destino = destinoActual();
    if (!destino) {
      // Volver atrás deja la dirección sin fragmento. Otras anclas no cambian lo elegido.
      if (!location.hash && actual) {
        pintar(null);
        if (situacion) fijar('');
        actualizarWhatsapp({ area: area() });
      }
      return;
    }
    const { area: elegida = '', situacion: nueva = '' } = destino.dataset;
    const volver = destino.hasAttribute('data-quitado');
    destino.removeAttribute('data-quitado');
    actual = null;
    tipo.value = elegida;
    avisar(tipo, 'change');
    const cabe = mensaje.value.length <= maximoEscrito(nueva);
    fijar(cabe ? nueva : '');
    // Si no cabe queda solo el área, y el resumen no anuncia lo que no se enviará.
    if (cabe) pintar(destino);
    else pintar(null, destino);
    // Tras quitarla, el navegador no encontraba dónde bajar.
    if (volver) destino.scrollIntoView();
    actualizarWhatsapp({ area: area(), situacion });
  }

  function quitar(destino: HTMLElement) {
    destino.setAttribute('data-quitado', '');
    history.replaceState(history.state, '', location.pathname + location.search);
    fijar('');
    pintar(soloArea(destino.dataset['area']!));
    actualizarWhatsapp({ area: area() });
    anuncio.textContent = 'Situación quitada.';
    mensaje.focus();
  }

  for (const destino of destinos) {
    destino.querySelector('[data-quitar]')?.addEventListener('click', () => quitar(destino));
  }
  tipo.addEventListener('change', seguirArea);
  // El aviso de reinicio llega antes de que los campos cambien.
  formulario.addEventListener('reset', () =>
    setTimeout(() => {
      fijar('');
      pintar(null, actual);
      actualizarWhatsapp({ area: area() });
    }),
  );
  addEventListener('hashchange', () => {
    anuncio.textContent = '';
    recibir();
  });
  // Pulsar otra vez la misma situación no cambia el fragmento, así que se aplica al pulsarla.
  document.addEventListener('click', (evento) => {
    const enlace = (evento.target as Element).closest('a');
    if (enlace?.getAttribute('href') === location.hash) recibir();
  });
  recibir();
  // Desde aquí manda lo que marca el sitio y no solo el destino de la dirección.
  seccion.dataset['listo'] = '';

  return { situacion: () => situacion };
}

/** En la portada, los botones principales y la barra llevan el área que esté abierta. */
export function conectarRuta() {
  const filas = document.querySelectorAll<HTMLDetailsElement>('details[name="situacion"]');
  const principales = '#inicio .hero-acciones a, #barra-accion a';
  const botones = [...document.querySelectorAll<HTMLAnchorElement>(principales)].map((enlace) => ({
    enlace,
    original: enlace.getAttribute('href')!,
  }));

  function actualizar() {
    const abierta = [...filas].find((fila) => fila.open);
    for (const { enlace, original } of botones) {
      let destino = original;
      if (abierta && original.startsWith('https://wa.me/')) {
        destino = enlaceConContexto(original, { area: abierta.dataset['titulo'] });
      } else if (abierta) {
        destino = `/contacto#${identificadorDeContexto(abierta.dataset['area']!)}`;
      }
      enlace.setAttribute('href', destino);
    }
  }

  for (const fila of filas) fila.addEventListener('toggle', actualizar);
  actualizar();
}
