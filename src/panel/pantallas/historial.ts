// Qué pasó con cada solicitud de publicación. Solo dice lo que el panel sabe: si el sitio ya muestra
// la versión, si el pedido falló o si todavía no hay confirmación.

import { el } from '../dom';
import { fechaHora } from '../logica/fechas';
import { vacio } from '../ui';

export type Solicitud = {
  version: number;
  estado: keyof typeof ESTADOS;
  pedida: string;
  terminada: string | null;
  build?: string;
  reutilizada?: boolean;
  motivo?: keyof typeof MOTIVOS;
  pedidaPor?: string | null;
};

const ESTADOS = {
  pedida: ['Pedida', ''],
  publicada: ['En línea', ' publicado'],
  fallida: ['No se pudo pedir', ' suspendido'],
  sin_confirmar: ['Sin confirmar', ' pendiente'],
} as const;
const MOTIVOS = {
  sin_respuesta: 'Cloudflare no respondió.',
  rechazada: 'Cloudflare rechazó la solicitud.',
};

const compilacion = ({ build, reutilizada, motivo }: Solicitud) => [
  build ? el('code', {}, build) : null,
  reutilizada ? el('span', { class: 'quien' }, 'Ya estaba en cola.') : null,
  motivo ? MOTIVOS[motivo] : null,
  !build && !motivo ? 'Sin identificador' : null,
];

// Quién pidió va bajo la fecha y llega solo a quien puede ver la actividad.
const COLUMNAS = [
  ['Versión'],
  ['Estado', 'col-estado'],
  ['Pedida', 'col-fecha'],
  ['Terminada', 'col-fecha'],
  ['Compilación'],
];

const celda = (rotulo: string, ...hijos: Parameters<typeof el>[2][]) =>
  el('td', { 'data-rotulo': rotulo }, ...hijos);

const fila = (s: Solicitud) => {
  const [texto, clase] = ESTADOS[s.estado];
  return el(
    'tr',
    {},
    el('th', { scope: 'row' }, `Versión ${s.version}`),
    celda('Estado', el('span', { class: `insignia${clase}` }, texto)),
    celda(
      'Pedida',
      fechaHora(s.pedida),
      s.pedidaPor ? el('span', { class: 'quien' }, s.pedidaPor) : null,
    ),
    celda('Terminada', s.terminada ? fechaHora(s.terminada) : 'Sin dato'),
    celda('Compilación', compilacion(s)),
  );
};

const tabla = (lista: Solicitud[]) =>
  el(
    'table',
    { class: 'tabla', 'data-historial': true },
    el('caption', { class: 'para-lectores' }, 'Últimas publicaciones'),
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        COLUMNAS.map(([texto, clase]) => el('th', { scope: 'col', class: clase }, texto!)),
      ),
    ),
    el('tbody', {}, lista.map(fila)),
  );

export const historial = (lista: Solicitud[]) => [
  el('h2', {}, 'Últimas publicaciones'),
  el(
    'p',
    { class: 'ayuda' },
    'Una versión queda En línea solo cuando el sitio la muestra. El panel no sabe si la compilación sigue o falló. Si queda Sin confirmar, busca su identificador en Builds, en Cloudflare.',
  ),
  lista.length ? tabla(lista) : vacio('Todavía no se ha pedido ninguna publicación.'),
];
