// Primer vistazo: el estado de la publicación, cuánto hay, las mediciones y qué pasó.

import { ErrorApi, pedir } from '../api';
import { cifra } from '../componentes/graficos';
import type { Contexto } from '../contexto';
import { el } from '../dom';
import { SECCIONES } from '../logica/campos';
import { fechaHora } from '../logica/fechas';
import { sinMediciones } from '../logica/reportes';
import { describirActividad, plural } from '../logica/textos';
import { titulosPorObjeto } from '../titulos';
import { vacio } from '../ui';
import { NO_DISPONIBLE } from './reportes';

type Conteo = { publicado: number; borrador: number; oculto: number; papelera?: number };
export type Actividad = {
  id: number;
  correo: string;
  accion: string;
  objeto: string;
  fecha: string;
};
type Resumen = {
  contenido: Conteo;
  porSeccion: (Conteo & { coleccion: keyof typeof SECCIONES })[];
  cambios: number;
  hoy: { visitas: number; consultas: number };
  semana: { visitas: number; visitantes: number; consultas: number; whatsapp: number };
  medicionDesde: string | null;
  actividad?: Actividad[];
};

export const listaActividad = (actividad: Actividad[], titulos: Map<string, string>) =>
  el(
    'ul',
    { class: 'filas actividad' },
    actividad.map((a) =>
      el(
        'li',
        {},
        el('span', {}, describirActividad({ ...a, titulo: titulos.get(a.objeto) })),
        el('span', { class: 'quien' }, a.correo),
        el('span', { class: 'quien' }, fechaHora(a.fecha)),
      ),
    ),
  );

type Publicacion = { estado: string; mensaje: string };

/** El estado de la publicación con su única acción dentro del resumen. */
function publicacion(c: Contexto, cambios: number, p: Publicacion) {
  const enCurso = !['publicado', 'pendiente'].includes(p.estado);
  return el(
    'section',
    {
      class: `resumen-publicacion${cambios ? ' pendiente' : ''}`,
      'aria-labelledby': 'titulo-publicacion',
    },
    el('h2', { id: 'titulo-publicacion' }, 'Publicación'),
    enCurso ? el('p', {}, p.mensaje) : null,
    el(
      'p',
      {},
      cambios
        ? plural(cambios, 'cambio por publicar', 'cambios por publicar')
        : 'No hay cambios por publicar.',
    ),
    el(
      'a',
      { class: 'boton', href: '#/publicar' },
      cambios && c.puede('editar') ? 'Revisar y publicar' : 'Ver publicación',
    ),
  );
}

const totales = ({ publicado, borrador, oculto, papelera = 0 }: Conteo) =>
  el(
    'section',
    { 'aria-labelledby': 'titulo-totales' },
    el('h2', { id: 'titulo-totales' }, 'Contenido'),
    el(
      'dl',
      { class: 'cifras' },
      cifra('Publicados', publicado),
      cifra('Borradores', borrador),
      cifra('Ocultos', oculto),
      cifra('En la papelera', papelera),
    ),
  );

const mediciones = (r: Resumen) =>
  el(
    'section',
    { 'aria-labelledby': 'titulo-visitas' },
    el('h2', { id: 'titulo-visitas' }, 'Visitas y consultas'),
    sinMediciones(r)
      ? el('p', {}, 'Todavía no hay mediciones.')
      : el(
          'dl',
          { class: 'cifras' },
          cifra('Visitas hoy', r.hoy.visitas),
          cifra('Consultas hoy', r.hoy.consultas),
          cifra('Visitas en 7 días', r.semana.visitas),
          cifra('Consultas en 7 días', r.semana.consultas),
          cifra('Clics en WhatsApp', r.semana.whatsapp),
        ),
  );

const secciones = (r: Resumen) =>
  el(
    'section',
    { 'aria-labelledby': 'titulo-secciones' },
    el('h2', { id: 'titulo-secciones' }, 'Por sección'),
    el(
      'table',
      { class: 'tabla-datos' },
      el('caption', { class: 'para-lectores' }, 'Cuánto contenido hay en cada sección'),
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          ['Sección', 'Publicado', 'Borrador', 'Oculto'].map((t) => el('th', { scope: 'col' }, t)),
        ),
      ),
      el(
        'tbody',
        {},
        r.porSeccion.map((s) =>
          el(
            'tr',
            {},
            el(
              'th',
              { scope: 'row' },
              el(
                'a',
                { href: `#/contenido/${s.coleccion}` },
                SECCIONES[s.coleccion]?.nombre ?? s.coleccion,
              ),
            ),
            [s.publicado, s.borrador, s.oculto].map((n) => el('td', {}, n)),
          ),
        ),
      ),
    ),
  );

export async function resumen(c: Contexto) {
  const accesos: [string, string][] = c.puede('editar')
    ? [
        ['contenido/articulos/nuevo', 'Escribir un artículo'],
        ['imagenes', 'Subir una imagen'],
      ]
    : [
        ['contenido/articulos', 'Ver artículos'],
        ['reportes', 'Ver reportes'],
      ];
  const rapidas = el(
    'ul',
    { class: 'accesos', 'aria-label': 'Accesos rápidos' },
    accesos.map(([ruta, texto], i) =>
      el('li', {}, el('a', { class: i ? 'boton' : 'boton principal', href: `#/${ruta}` }, texto)),
    ),
  );
  const titulo = el('h1', {}, 'Resumen');
  let datos: Resumen;
  try {
    datos = await pedir<Resumen>('/api/admin/resumen');
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.estado !== 404) throw error;
    return c.vista.replaceChildren(titulo, rapidas, vacio(NO_DISPONIBLE));
  }
  const [estado, titulos] = await Promise.all([
    pedir<Publicacion>('/api/admin/publicacion'),
    datos.actividad ? titulosPorObjeto(true) : new Map<string, string>(),
  ]);
  c.vista.replaceChildren(
    titulo,
    el(
      'div',
      { class: 'resumen' },
      publicacion(c, datos.cambios, estado),
      el(
        'div',
        { class: 'resumen-principal' },
        rapidas,
        el(
          'div',
          { class: 'resumen-bloques' },
          el('div', {}, totales(datos.contenido), mediciones(datos)),
          secciones(datos),
        ),
      ),
      datos.actividad
        ? el(
            'section',
            { class: 'resumen-actividad actividad-lista', 'aria-labelledby': 'titulo-actividad' },
            el('h2', { id: 'titulo-actividad' }, 'Última actividad'),
            listaActividad(datos.actividad, titulos),
          )
        : null,
    ),
  );
}
