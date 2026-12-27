// Quién eres en el panel y cómo salir.

import type { Contexto } from '../contexto';
import { el } from '../dom';
import { ROLES } from '../logica/textos';
import { enlaceSalida } from '../marco';

export async function cuenta(c: Contexto) {
  const { nombre, correo, rol } = c.usuario;
  c.vista.replaceChildren(
    el('h1', {}, 'Cuenta'),
    el(
      'dl',
      { class: 'datos' },
      el('dt', {}, 'Nombre'),
      el('dd', {}, nombre || 'Sin nombre'),
      el('dt', {}, 'Correo'),
      el('dd', {}, correo),
      el('dt', {}, 'Rol'),
      el('dd', {}, `${ROLES[rol].nombre}. ${ROLES[rol].explicacion}`),
    ),
    // Cierra la sesión de Cloudflare Access y vuelve a la página de ingreso.
    el('p', {}, enlaceSalida('boton principal')),
  );
}
