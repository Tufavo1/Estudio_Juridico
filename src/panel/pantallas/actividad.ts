// Quién hizo qué, de lo más nuevo a lo más antiguo.

import { pedir } from '../api';
import type { Contexto } from '../contexto';
import { boton, el } from '../dom';
import { titulosPorObjeto } from '../titulos';
import { cargando, intentar, vacio } from '../ui';
import { listaActividad, type Actividad } from './resumen';

export async function actividad(c: Contexto) {
  const zona = el('div', { class: 'actividad-lista' }, cargando());
  let lista: Actividad[] = [];
  const titulos = await titulosPorObjeto(true);

  async function cargar() {
    const antes = lista.length ? `?antes=${lista.at(-1)!.id}` : '';
    const r = await pedir<{ actividad: Actividad[] }>(`/api/admin/actividad${antes}`);
    lista = [...lista, ...r.actividad];
    zona.replaceChildren(
      lista.length ? listaActividad(lista, titulos) : vacio('Todavía no hay actividad.'),
      r.actividad.length === 50 ? boton('Ver más', () => intentar(cargar)) : '',
    );
  }

  c.vista.replaceChildren(
    el('h1', {}, 'Actividad'),
    el('p', { class: 'ayuda' }, 'Se guarda durante 12 meses. No incluye el contenido.'),
    zona,
  );
  await cargar();
}
