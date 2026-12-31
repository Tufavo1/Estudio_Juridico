// Ordena los niveles de los títulos escritos en el panel, así la página no salta niveles sea cual
// sea el que se haya usado al escribir.

/** Reparte los niveles desde el mínimo según qué título queda dentro de cuál. */
export function nivelar(originales: number[], minimo: number, maximo = 6): number[] {
  const abiertos: number[] = [];
  return originales.map((original) => {
    while (abiertos.length > 0 && abiertos.at(-1)! >= original) abiertos.pop();
    abiertos.push(original);
    return Math.min(minimo + abiertos.length - 1, maximo);
  });
}

const TITULO = /<h([1-6])(\s[^>]*)?>([\s\S]*?)<\/h\1>/g;

// Una imagen cuenta como contenido. Las demás marcas y los espacios no.
const estaVacio = (interior: string) =>
  !interior.replace(/<(?!img\b)[^>]*>|&(nbsp|#160|#xa0);/gi, '').trim();

/** Cambia el nivel de cada título del texto compilado, con sus atributos, y quita los vacíos. */
export function nivelarTitulos(html: string, minimo: number, maximo?: number): string {
  const originales = [...html.matchAll(TITULO)]
    .filter(([, , , interior]) => !estaVacio(interior!))
    .map(([, nivel]) => Number(nivel));
  const niveles = nivelar(originales, minimo, maximo);
  let siguiente = 0;
  return html.replace(TITULO, (_, __, atributos = '', interior: string) => {
    if (estaVacio(interior)) return '';
    const nivel = niveles[siguiente++];
    return `<h${nivel}${atributos}>${interior}</h${nivel}>`;
  });
}
