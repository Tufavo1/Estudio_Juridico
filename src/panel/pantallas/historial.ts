// Qué pasó con cada solicitud de publicación. Solo dice lo que el panel sabe: si el sitio ya muestra
// la versión, si el pedido falló o si todavía no hay confirmación.

import { el } from '../dom';
import { fechaHora } from '../logica/fechas';
import { detalleTecnico, vacio } from '../ui';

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
// Lo que se lee a la vista y, plegado, lo que dijo el proveedor.
const MOTIVOS = {
  sin_respuesta: ['El servicio de publicación no respondió.', 'Cloudflare no respondió.'],
  rechazada: [
    'El servicio de publicación rechazó la solicitud.',
    'Cloudflare rechazó la solicitud.',
  ],
} as const;

const detalle = ({ estado, build, reutilizada, motivo }: Solicitud) => [
  // Primero qué hacer. No se sabe si el sitio cambió, así que se pide mirarlo.
  estado === 'fallida'
    ? el('p', {}, 'El pedido no se completó. Mira el sitio y prueba de nuevo.')
    : null,
  motivo ? MOTIVOS[motivo][0] : null,
  reutilizada ? el('span', { class: 'quien' }, 'Ya estaba en cola.') : null,
  build || motivo
    ? detalleTecnico(
        build ? el('p', {}, 'Identificador de compilación ', el('code', {}, build)) : null,
        motivo ? el('p', {}, MOTIVOS[motivo][1]) : null,
      )
    : 'Sin detalle',
];

// En una columna angosta el correo cambia de renglón en la arroba y no a mitad de palabra.
function correo(direccion: string) {
  const [nombre, ...dominio] = direccion.split('@');
  if (!dominio.length) return el('span', { class: 'quien' }, direccion);
  return el('span', { class: 'quien' }, `${nombre}@`, el('wbr'), dominio.join('@'));
}

// Quién pidió va bajo la fecha y llega solo a quien puede ver la actividad.
const COLUMNAS = [
  ['Versión'],
  ['Estado', 'col-estado'],
  ['Pedida', 'col-fecha'],
  ['Terminada', 'col-fecha'],
  ['Detalle'],
];

const celda = (rotulo: string, ...hijos: Parameters<typeof el>[2][]) =>
  el('td', { 'data-rotulo': rotulo }, ...hijos);

// Con solo detalle técnico, en el teléfono el rótulo quedaría sin nada al lado.
const celdaDetalle = (s: Solicitud) =>
  s.build && !s.motivo && !s.reutilizada ? el('td', {}, detalle(s)) : celda('Detalle', detalle(s));

const fila = (s: Solicitud) => {
  const [texto, clase] = ESTADOS[s.estado];
  return el(
    'tr',
    {},
    el('th', { scope: 'row' }, `Versión ${s.version}`),
    celda('Estado', el('span', { class: `insignia${clase}` }, texto)),
    celda('Pedida', fechaHora(s.pedida), s.pedidaPor ? correo(s.pedidaPor) : null),
    celda('Terminada', s.terminada ? fechaHora(s.terminada) : 'Sin dato'),
    celdaDetalle(s),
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
    'Una versión queda En línea solo cuando el sitio la muestra. El panel no sabe si todavía se está preparando o si falló. Si queda Sin confirmar, avisa a quien administra el sitio.',
  ),
  detalleTecnico(el('p', {}, 'Busca el identificador de la compilación en Builds, en Cloudflare.')),
  lista.length ? tabla(lista) : vacio('Todavía no se ha pedido ninguna publicación.'),
];
