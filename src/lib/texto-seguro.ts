// Lista cerrada del texto enriquecido. Actúa sobre el resultado ya analizado, así cubre cualquier
// forma de escribir un enlace o de colar HTML.

import { defineHastPlugin } from 'satteri';

// Elementos que Markdown puede producir y que el sitio no admite.
const NO_ADMITIDOS = [
  'h1',
  'h4',
  'h5',
  'h6',
  'pre',
  'code',
  'table',
  'del',
  'sup',
  'section',
  'input',
];
const PROTOCOLOS = ['http:', 'https:', 'mailto:', 'tel:'];
const BASE = 'https://sitio.invalid';

/** Admite rutas del propio sitio, anclas, web, correo y teléfono. */
export function enlaceSeguro(destino: string): boolean {
  const url = URL.parse(destino, BASE);
  if (!url || !PROTOCOLOS.includes(url.protocol)) return false;
  // Una dirección sin protocolo solo vale si se queda en el sitio.
  return /^[a-z]+:/i.test(destino) || (url.origin === BASE && !/^[/\\]{2}|^\/%5c/i.test(destino));
}

export const textoSeguro = defineHastPlugin({
  name: 'texto-seguro',
  raw: (nodo, contexto) => contexto.removeNode(nodo),
  comment: (nodo, contexto) => contexto.removeNode(nodo),
  element: [
    { filter: ['img'], visit: (nodo, contexto) => contexto.removeNode(nodo) },
    {
      filter: ['a'],
      visit: (nodo, contexto) => {
        if (!enlaceSeguro(String(nodo.properties['href'] ?? ''))) {
          contexto.setProperty(nodo, 'href', null);
        }
      },
    },
    {
      filter: NO_ADMITIDOS,
      visit: (nodo, contexto) =>
        contexto.replaceNode(nodo, { type: 'text', value: contexto.textContent(nodo) }),
    },
  ],
});
