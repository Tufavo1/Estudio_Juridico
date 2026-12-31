// Aplica en el navegador el contexto elegido: llena el formulario y pone el área en los enlaces.
// Del fragmento solo se busca su destino en la página, nada se inserta ni se guarda.

import {
  enlaceConContexto,
  identificadorDeContexto,
  mensajeDelFormulario,
  type Contexto,
} from './contexto';

const DESTINOS = '#formulario > [data-area]';

/** Pone el contexto en todos los enlaces a WhatsApp de la página. */
function actualizarWhatsapp(contexto: Contexto) {
  for (const enlace of document.querySelectorAll<HTMLAnchorElement>('a[href^="https://wa.me/"]')) {
    enlace.href = enlaceConContexto(enlace.href, contexto);
  }
}

/** Llena el formulario al llegar con un contexto conocido y sigue el área que se elija. */
export function conectarFormulario(formulario: HTMLFormElement) {
  const tipo = formulario.elements.namedItem('tipo') as HTMLSelectElement;
  const mensaje = formulario.elements.namedItem('mensaje') as HTMLTextAreaElement;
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

  // WhatsApp sigue al campo, y el resumen de la consulta se oculta mientras diga otra área.
  function seguirArea() {
    actualizarWhatsapp({ area: area() });
    const destino = destinoActual();
    destino?.toggleAttribute('data-distinto', destino.dataset['area'] !== tipo.value);
  }

  function recibir() {
    const destino = destinoActual();
    if (!destino) return;
    const { area: elegida = '', situacion = '' } = destino.dataset;
    tipo.value = elegida;
    avisar(tipo, 'change');
    if (!situacion) return;
    const conocidas = [...document.querySelectorAll<HTMLElement>(DESTINOS)]
      .map((otro) => otro.dataset['situacion'] ?? '')
      .filter(Boolean);
    const nuevo = mensajeDelFormulario(mensaje.value, situacion, conocidas, mensaje.maxLength);
    // Si no cabe queda solo el área, y el resumen no anuncia lo que el mensaje no dice.
    if (nuevo === null) {
      destino.toggleAttribute('data-distinto', true);
      return;
    }
    if (nuevo !== mensaje.value) {
      mensaje.value = nuevo;
      avisar(mensaje, 'input');
    }
    actualizarWhatsapp({ area: area(), situacion });
  }

  tipo.addEventListener('change', seguirArea);
  // El aviso de reinicio llega antes de que los campos cambien.
  formulario.addEventListener('reset', () =>
    setTimeout(() => {
      seguirArea();
      destinoActual()?.toggleAttribute('data-distinto', true);
    }),
  );
  addEventListener('hashchange', recibir);
  // Pulsar otra vez la misma situación no cambia el fragmento, así que se aplica al pulsarla.
  document.addEventListener('click', (evento) => {
    const enlace = (evento.target as Element).closest('a');
    if (enlace?.getAttribute('href') === location.hash) recibir();
  });
  recibir();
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
