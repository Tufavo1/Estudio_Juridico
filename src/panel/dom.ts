// Crea elementos. Todo texto entra como nodo de texto: nada de lo escrito se interpreta como HTML.

export type Hijo = Node | string | number | null | undefined | false | Hijo[];
type Atributos = Record<string, unknown>;

function llenar(nodo: Element, atributos: Atributos, hijos: Hijo[]) {
  for (const [nombre, valor] of Object.entries(atributos)) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (typeof valor === 'function') {
      nodo.addEventListener(nombre.slice(2), valor as EventListener);
    } else nodo.setAttribute(nombre, valor === true ? '' : String(valor));
  }
  for (const hijo of (hijos as unknown[]).flat(9) as Hijo[]) {
    if (hijo !== null && hijo !== undefined && hijo !== false) {
      nodo.append(typeof hijo === 'object' ? (hijo as Node) : String(hijo));
    }
  }
}

export function el<K extends keyof HTMLElementTagNameMap>(
  etiqueta: K,
  atributos: Atributos = {},
  ...hijos: Hijo[]
): HTMLElementTagNameMap[K] {
  const nodo = document.createElement(etiqueta);
  llenar(nodo, atributos, hijos);
  return nodo;
}

export function svg(etiqueta: string, atributos: Atributos = {}, ...hijos: Hijo[]) {
  const nodo = document.createElementNS('http://www.w3.org/2000/svg', etiqueta);
  llenar(nodo, atributos, hijos);
  return nodo;
}

export const porId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

export function opciones(lista: readonly { value: string; label: string }[], elegida: string) {
  return lista.map(({ value, label }) =>
    el('option', { value, selected: value === elegida }, label),
  );
}

export function boton(texto: string, alPulsar: () => unknown, atributos: Atributos = {}) {
  return el('button', { type: 'button', onclick: alPulsar, ...atributos }, texto);
}
