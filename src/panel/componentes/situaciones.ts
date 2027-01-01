// Muestra en vivo las situaciones que el sitio sacará del texto de un área, con la misma función que
// usa la página publicada.

import { nombreDeSituacion } from '../../lib/contacto/contexto';
import { situaciones } from '../../lib/presentacion';
import { el } from '../dom';

export function muestraSituaciones(cuerpo: string) {
  const contenido = el('div');
  const nodo = el(
    'section',
    { id: 'situaciones', class: 'situaciones', 'aria-labelledby': 'titulo-situaciones' },
    el('h3', { id: 'titulo-situaciones' }, 'Situaciones que mostrará el sitio'),
    contenido,
  );
  const actualizar = (texto: string) => {
    const salen = situaciones(texto, Infinity).map(nombreDeSituacion);
    const vinetas = texto.split(/\r?\n/).filter((linea) => /^[-*] +\S/.test(linea)).length;
    contenido.replaceChildren(
      salen.length
        ? el(
            'ul',
            {},
            salen.map((s) => el('li', {}, s)),
          )
        : el('p', { class: 'ayuda' }, 'Sin viñetas no sale ninguna situación.'),
      ...(vinetas > salen.length
        ? [el('p', { class: 'ayuda' }, 'Las viñetas de las listas siguientes no cuentan.')]
        : []),
    );
  };
  actualizar(cuerpo);
  return { nodo, actualizar };
}
