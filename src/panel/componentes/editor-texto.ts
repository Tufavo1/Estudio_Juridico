// Editor de texto sobre Markdown, con una barra que se recorre con flechas y atajos de teclado.

import { el, boton } from '../dom';
import {
  alternarCita,
  alternarCursiva,
  alternarLista,
  alternarNegrita,
  alternarTitulo,
  enlaceSeguro,
  insertarEnlace,
  type Edicion,
} from '../logica/markdown';
import { dialogo } from '../ui';

export function editorTexto({
  etiqueta,
  ayuda,
  valor,
  lectura,
  alCambiar,
  renglones = 18,
}: {
  etiqueta: string;
  ayuda: string;
  valor: string;
  lectura: boolean;
  alCambiar: (valor: string) => void;
  renglones?: number;
}) {
  const area = el('textarea', {
    id: 'campo-cuerpo',
    rows: renglones,
    readonly: lectura,
    'aria-describedby': 'campo-cuerpo-ayuda',
  });
  area.value = valor;
  area.addEventListener('input', () => alCambiar(area.value));

  const aplicar = (cambio: (t: string, i: number, f: number) => Edicion) => {
    const { texto, inicio, fin } = cambio(area.value, area.selectionStart, area.selectionEnd);
    area.value = texto;
    area.focus();
    area.setSelectionRange(inicio, fin);
    alCambiar(texto);
  };

  async function enlace() {
    const { selectionStart: inicio, selectionEnd: fin } = area;
    const entrada = el('input', { id: 'direccion-enlace', type: 'text', inputmode: 'url' });
    const error = el('p', { class: 'error-campo', role: 'alert' });
    const { ventana, respuesta } = dialogo({
      titulo: 'Agregar un enlace',
      cuerpo: [
        el(
          'div',
          { class: 'campo' },
          el('label', { for: 'direccion-enlace' }, 'Dirección del enlace'),
          el('p', { class: 'ayuda' }, 'Por ejemplo, /contacto o https://www.ejemplo.cl'),
          entrada,
          error,
        ),
      ],
      botones: [
        { texto: 'Cancelar' },
        {
          texto: 'Agregar',
          clase: 'principal',
          hacer: () => {
            const destino = entrada.value.trim();
            if (destino && enlaceSeguro(destino)) ventana.close(destino);
            else error.textContent = 'Escribe una dirección que empiece con https o con /';
          },
        },
      ],
    });
    const destino = await respuesta;
    if (destino) aplicar((t) => insertarEnlace(t, inicio, fin, destino));
  }

  const acciones: [string, () => unknown, string?][] = [
    ['Título', () => aplicar((t, i, f) => alternarTitulo(t, i, f, 2))],
    ['Subtítulo', () => aplicar((t, i, f) => alternarTitulo(t, i, f, 3))],
    ['Negrita', () => aplicar(alternarNegrita), 'Control+B'],
    ['Cursiva', () => aplicar(alternarCursiva), 'Control+I'],
    ['Lista', () => aplicar((t, i, f) => alternarLista(t, i, f, false))],
    ['Lista numerada', () => aplicar((t, i, f) => alternarLista(t, i, f, true))],
    ['Cita', () => aplicar(alternarCita)],
    ['Enlace', enlace, 'Control+K'],
  ];
  const botones = acciones.map(([texto, hacer, atajo], i) =>
    boton(texto, hacer, {
      tabindex: i === 0 ? '0' : '-1',
      'aria-keyshortcuts': atajo,
      title: atajo,
    }),
  );
  const barra = el(
    'div',
    { role: 'toolbar', 'aria-label': 'Formato del texto', 'aria-controls': 'campo-cuerpo' },
    botones,
  );
  barra.addEventListener('keydown', (e) => {
    const actual = botones.indexOf(e.target as HTMLButtonElement);
    const salto = { ArrowRight: 1, ArrowLeft: -1, Home: -actual, End: botones.length - 1 - actual }[
      e.key
    ];
    if (salto === undefined || actual < 0) return;
    e.preventDefault();
    const destino = botones[(actual + salto + botones.length) % botones.length]!;
    botones.forEach((b) => (b.tabIndex = -1));
    destino.tabIndex = 0;
    destino.focus();
  });
  area.addEventListener('keydown', (e) => {
    if (lectura || !(e.ctrlKey || e.metaKey)) return;
    const tecla = e.key.toLowerCase();
    if (!['b', 'i', 'k'].includes(tecla)) return;
    e.preventDefault();
    if (tecla === 'b') aplicar(alternarNegrita);
    else if (tecla === 'i') aplicar(alternarCursiva);
    else void enlace();
  });

  return el(
    'div',
    { class: 'campo editor-texto' },
    el('label', { for: 'campo-cuerpo' }, etiqueta),
    el('p', { class: 'ayuda', id: 'campo-cuerpo-ayuda' }, ayuda),
    lectura ? null : barra,
    area,
  );
}
