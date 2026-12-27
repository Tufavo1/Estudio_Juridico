// Vista previa parecida a la página, armada solo con nodos: lo escrito nunca se vuelve HTML.

import type { Coleccion, Datos } from '../../lib/d1/colecciones';
import { el, type Hijo } from '../dom';
import { fechaCorta } from '../logica/fechas';
import { analizar, type Trozo } from '../logica/markdown';
import type { Formulario } from './formulario';
import { urlImagen } from './selector-imagen';

const enLinea = (trozos: Trozo[]): Hijo[] =>
  trozos.map((t) => {
    if ('texto' in t) return t.texto;
    if ('fuerte' in t) return el('strong', {}, enLinea(t.fuerte));
    if ('enfasis' in t) return el('em', {}, enLinea(t.enfasis));
    return el(
      'a',
      { href: t.enlace, target: '_blank', rel: 'noopener noreferrer' },
      enLinea(t.trozos),
    );
  });

export const texto = (markdown: string): Hijo[] =>
  analizar(markdown).map((bloque) => {
    if (bloque.tipo === 'titulo') {
      return el(bloque.nivel === 2 ? 'h3' : 'h4', {}, enLinea(bloque.trozos));
    }
    if (bloque.tipo === 'lista') {
      const puntos = bloque.puntos.map((p) => el('li', {}, enLinea(p)));
      return el(bloque.ordenada ? 'ol' : 'ul', {}, puntos);
    }
    return el(bloque.tipo === 'cita' ? 'blockquote' : 'p', {}, enLinea(bloque.trozos));
  });

const cadena = (datos: Datos, campo: string) => String(datos[campo] ?? '');
const foto = (ruta: unknown, clase = 'foto') =>
  typeof ruta === 'string' && ruta
    ? el('img', { class: clase, src: urlImagen(ruta), alt: '' })
    : null;

type Armar = (datos: Datos, cuerpo: string, f: Formulario) => Hijo[];
const nombre = (f: Formulario, de: 'areas' | 'equipo', slug: unknown) =>
  f.relaciones[de].find((r) => r.value === slug)?.label ?? '';

const PAGINAS: Record<Coleccion, Armar> = {
  articulos: (d, cuerpo, f) => [
    el('p', { class: 'etiqueta' }, nombre(f, 'areas', d['area'])),
    el('h2', {}, cadena(d, 'titulo')),
    el('p', { class: 'bajada' }, cadena(d, 'resumen')),
    el(
      'p',
      { class: 'ayuda' },
      [fechaCorta(cadena(d, 'fecha')), nombre(f, 'equipo', d['autor'])].filter(Boolean).join(' · '),
    ),
    foto(d['imagen']),
    texto(cuerpo),
  ],
  areas: (d, cuerpo) => [
    el('h2', {}, cadena(d, 'titulo')),
    el('p', { class: 'bajada' }, cadena(d, 'resumen')),
    foto(d['imagen']),
    texto(cuerpo),
  ],
  equipo: (d, cuerpo, f) => [
    foto(d['foto'], 'retrato'),
    el('h2', {}, cadena(d, 'nombre')),
    el('p', { class: 'etiqueta' }, `${cadena(d, 'cargo')} · ${cadena(d, 'tituloProfesional')}`),
    el('p', { class: 'bajada' }, cadena(d, 'bioBreve')),
    el('p', {}, ((d['areas'] as string[]) ?? []).map((a) => nombre(f, 'areas', a)).join(', ')),
    texto(cuerpo),
  ],
  testimonios: (d) => [
    el('blockquote', { class: 'bajada' }, el('p', {}, cadena(d, 'texto'))),
    el('p', {}, `${cadena(d, 'autor')} · ${cadena(d, 'detalle')}`),
  ],
  portada: (d) => {
    const hero = foto(d['imagenHero'], 'hero');
    const punto = d['enfoque'] as { x: number; y: number } | undefined;
    if (hero && punto) hero.style.objectPosition = `${punto.x}% ${punto.y}%`;
    const filas = (campo: string) => (d[campo] as Record<string, string>[] | undefined) ?? [];
    const entrevista = d['entrevista'] as Record<string, string> | undefined;
    return [
      el(
        'div',
        { class: 'hero-caja' },
        hero,
        el('h2', {}, cadena(d, 'titulo')),
        el('p', {}, cadena(d, 'bajada')),
      ),
      el('h3', {}, 'Quiénes somos'),
      foto(d['imagenNosotros']),
      el('p', {}, cadena(d, 'nosotros')),
      el('p', { class: 'etiqueta' }, ((d['valores'] as string[]) ?? []).join(' · ')),
      el('h3', {}, 'Cómo trabajamos'),
      el(
        'ol',
        {},
        filas('pasos').map((p) => el('li', {}, el('strong', {}, p['titulo']), ` ${p['texto']}`)),
      ),
      entrevista?.['titulo']
        ? [el('h3', {}, entrevista['titulo']), el('p', {}, entrevista['texto'])]
        : null,
      el('h3', {}, 'Preguntas frecuentes'),
      filas('preguntas').map((p) => [el('h4', {}, p['pregunta']), el('p', {}, p['respuesta'])]),
    ];
  },
  ajustes: (d) => [
    el('h2', {}, cadena(d, 'nombre')),
    el(
      'dl',
      {},
      (
        [
          ['Domicilio', 'domicilio'],
          ['Correo', 'correo'],
          ['WhatsApp', 'whatsapp'],
          ['Horario', 'horario'],
        ] as const
      ).map(([rotulo, campo]) => [el('dt', {}, rotulo), el('dd', {}, cadena(d, campo))]),
    ),
    el('p', { class: 'ayuda' }, `${cadena(d, 'razonSocial')} · ${cadena(d, 'rut')}`),
  ],
};

export const vistaPrevia = (f: Formulario, cuerpo: string) =>
  el(
    'article',
    { id: 'vista-previa', class: 'previa', tabindex: '-1', 'aria-label': 'Vista previa' },
    el('p', { class: 'ayuda' }, 'Vista aproximada. El sitio puede acomodar el texto distinto.'),
    PAGINAS[f.coleccion](f.datos, cuerpo, f),
  );
