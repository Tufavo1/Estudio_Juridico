// Gráficos propios en SVG. Cada uno va con su tabla, para no depender del dibujo ni del color.

import { el, svg } from '../dom';
import { fechaCorta } from '../logica/fechas';
import { enNumero, escala, nombreDeClave } from '../logica/reportes';

// `nombre` es lo que se muestra cuando la clave es una dirección o un código.
export type Cantidad = { clave: string; cantidad: number; nombre?: string };

export function barrasPorDia(dias: { dia: string; visitas: number }[]) {
  const tope = escala(Math.max(0, ...dias.map((d) => d.visitas)));
  const alto = 200;
  const y = (valor: number) => alto - (valor / tope) * (alto - 12);
  const total = dias.reduce((suma, d) => suma + d.visitas, 0);
  // La medida del dibujo es la de la pantalla, así las cifras del eje no se estiran ni encogen.
  const dibujo = (ancho: number) => {
    // El margen del eje crece con la cifra mayor y con el tamaño de la letra, para no cortarla.
    const letra = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const margen = Math.max(40, enNumero(tope).length * letra * 0.55 + 10);
    const paso = (ancho - margen) / Math.max(1, dias.length);
    return svg(
      'svg',
      {
        viewBox: `0 0 ${ancho} ${alto + 4}`,
        role: 'img',
        'aria-label': `Visitas por día: ${enNumero(total)} en total. El detalle está en la tabla.`,
      },
      [0, tope / 2, tope].flatMap((valor) => [
        svg('line', { class: 'eje', x1: margen, x2: ancho, y1: y(valor), y2: y(valor) }),
        svg('text', { x: margen - 6, y: y(valor) + 4, 'text-anchor': 'end' }, enNumero(valor)),
      ]),
      dias.map((d, i) =>
        svg(
          'rect',
          {
            class: 'barra-dato',
            x: margen + i * paso + paso * 0.15,
            y: y(d.visitas),
            width: paso * 0.7,
            height: alto - y(d.visitas),
          },
          svg('title', {}, `${fechaCorta(d.dia)}: ${d.visitas}`),
        ),
      ),
    );
  };
  let actual = Math.max(280, document.getElementById('principal')!.clientWidth - 32);
  const lienzo = el('div', { class: 'lienzo' }, dibujo(actual));
  new ResizeObserver(([entrada]) => {
    const ancho = Math.round(entrada!.contentRect.width);
    if (!ancho || ancho === actual) return;
    actual = ancho;
    lienzo.replaceChildren(dibujo(ancho));
  }).observe(lienzo);
  return el(
    'div',
    { class: 'grafico' },
    lienzo,
    el(
      'p',
      { class: 'ayuda extremos' },
      el('span', {}, fechaCorta(dias[0]?.dia ?? '')),
      el('span', {}, fechaCorta(dias.at(-1)?.dia ?? '')),
    ),
  );
}

/** Lista ordenada como tabla, con una barra proporcional junto a cada cifra. */
export function ranking(titulo: string, columna: string, datos: Cantidad[]) {
  const tope = Math.max(1, ...datos.map((d) => d.cantidad));
  return el(
    'section',
    { class: 'ranking' },
    el('h2', {}, titulo),
    datos.length
      ? el(
          'table',
          {},
          el('caption', { class: 'para-lectores' }, titulo),
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              el('th', { scope: 'col' }, columna),
              el('th', { scope: 'col' }, 'Cantidad'),
            ),
          ),
          el(
            'tbody',
            {},
            datos.map((d) =>
              el(
                'tr',
                {},
                el(
                  'th',
                  { scope: 'row' },
                  el('span', { class: 'nombre' }, d.nombre ?? nombreDeClave(d.clave)),
                  d.nombre && d.nombre !== d.clave && d.clave.startsWith('/')
                    ? el('span', { class: 'quien' }, d.clave)
                    : null,
                  svg(
                    'svg',
                    { viewBox: '0 0 100 4', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
                    svg('rect', {
                      class: 'barra-dato',
                      width: (d.cantidad / tope) * 100,
                      height: 4,
                    }),
                  ),
                ),
                el('td', {}, enNumero(d.cantidad)),
              ),
            ),
          ),
        )
      : el('p', { class: 'ayuda' }, 'Sin datos en este período.'),
  );
}

export const cifra = (rotulo: string, valor: string | number, nota = '') =>
  el(
    'div',
    { class: 'cifra' },
    el('dt', {}, rotulo),
    el('dd', {}, typeof valor === 'number' ? enNumero(valor) : valor),
    nota ? el('dd', { class: 'nota-cifra' }, nota) : null,
  );
