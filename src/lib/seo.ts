// Metadatos para buscadores (SEO) y datos estructurados del Estudio.

import { esNumeroDeEjemplo } from './presentacion';
import { normalizarTelefono } from './whatsapp';

/** Datos de una página y del sitio de los que salen los metadatos. */
export type Pagina = {
  titulo?: string;
  // Acompaña al nombre del Estudio en el título de la portada.
  lema?: string;
  descripcion: string;
  ruta: string;
  imagen?: string;
  imagenAlt?: string;
  // Solo en los artículos.
  articulo?: { publicado: Date; autor?: string | undefined };
};
export type Sitio = { url: string; nombre: string };
export type Metadatos = {
  titulo: string;
  descripcion: string;
  canonica: string;
  openGraph: Record<string, string>;
  twitter: Record<string, string>;
};
export type DatosEstudio = {
  nombre: string;
  razonSocial: string;
  rut: string;
  domicilio: string;
  correo: string;
  whatsapp: string;
  redes: { url: string }[];
};

// Los buscadores cortan las descripciones largas, así que se recortan por palabra.
const LARGO_DESCRIPCION = 160;

function recortar(texto: string): string {
  const limpio = texto.trim().replace(/\s+/g, ' ');
  if (limpio.length <= LARGO_DESCRIPCION) return limpio;
  const corte = limpio.slice(0, LARGO_DESCRIPCION);
  return `${corte.slice(0, corte.lastIndexOf(' '))}…`;
}

// Convierte una ruta interna en dirección completa y rechaza direcciones externas.
function absoluta(ruta: string, base: string): string {
  if (!/^\/(?![/\\])/.test(ruta)) throw new Error(`La ruta debe ser interna: ${ruta}`);
  return new URL(ruta, base).href;
}

/** Título, descripción, dirección canónica y etiquetas Open Graph de una página. */
export function metadatos(pagina: Pagina, sitio: Sitio): Metadatos {
  const titulo = pagina.titulo
    ? `${pagina.titulo} | ${sitio.nombre}`
    : [sitio.nombre, pagina.lema].filter(Boolean).join(' | ');
  const descripcion = recortar(pagina.descripcion);
  const canonica = absoluta(pagina.ruta, sitio.url);
  return {
    titulo,
    descripcion,
    canonica,
    openGraph: {
      'og:title': titulo,
      'og:description': descripcion,
      'og:url': canonica,
      'og:type': pagina.articulo ? 'article' : 'website',
      'og:locale': 'es_CL',
      'og:site_name': sitio.nombre,
      ...(pagina.imagen && { 'og:image': absoluta(pagina.imagen, sitio.url) }),
      ...(pagina.imagen && pagina.imagenAlt && { 'og:image:alt': pagina.imagenAlt }),
      ...(pagina.articulo && { 'article:published_time': dia(pagina.articulo.publicado) }),
      ...(pagina.articulo?.autor && { 'article:author': pagina.articulo.autor }),
    },
    // Las demás etiquetas de la tarjeta se toman de Open Graph.
    twitter: { 'twitter:card': pagina.imagen ? 'summary_large_image' : 'summary' },
  };
}

const dia = (fecha: Date) => fecha.toISOString().slice(0, 10);

// Nombres de las secciones tal como aparecen en las migas de pan.
const SECCIONES: Record<string, string> = {
  areas: 'Áreas',
  equipo: 'Equipo',
  articulos: 'Artículos',
  contacto: 'Contacto',
};

/** Nodos schema.org propios de la página: el sitio, sus migas y, si lo es, el artículo. */
export function grafoDePagina(pagina: Pagina, sitio: Sitio): Record<string, unknown>[] {
  const nodos: Record<string, unknown>[] = [
    { '@type': 'WebSite', name: sitio.nombre, url: sitio.url, inLanguage: 'es-CL' },
  ];
  if (pagina.ruta === '/' || !pagina.titulo) return nodos;
  const [seccion, detalle] = pagina.ruta.split('/').filter(Boolean);
  const pasos = [
    ['Inicio', '/'],
    ...(detalle && SECCIONES[seccion!] ? [[SECCIONES[seccion!]!, `/${seccion}`]] : []),
    // Un listado o Contacto se nombran con su nombre corto y no con su título.
    [(!detalle && SECCIONES[seccion!]) || pagina.titulo, pagina.ruta],
  ];
  nodos.push({
    '@type': 'BreadcrumbList',
    itemListElement: pasos.map(([nombre, ruta], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: nombre,
      item: absoluta(ruta!, sitio.url),
    })),
  });
  if (pagina.articulo) {
    const { publicado, autor } = pagina.articulo;
    nodos.push({
      '@type': 'Article',
      headline: pagina.titulo,
      datePublished: dia(publicado),
      ...(autor && { author: { '@type': 'Person', name: autor } }),
      ...(pagina.imagen && { image: absoluta(pagina.imagen, sitio.url) }),
      publisher: { '@type': 'Organization', name: sitio.nombre },
      mainEntityOfPage: absoluta(pagina.ruta, sitio.url),
    });
  }
  return nodos;
}

/** Títulos y descripciones que aparecen en más de una página. */
export function repetidos(paginas: Metadatos[]): string[] {
  const duplicados = (valores: string[]) => valores.filter((v, i) => valores.indexOf(v) !== i);
  return [
    ...new Set([
      ...duplicados(paginas.map((p) => p.titulo)),
      ...duplicados(paginas.map((p) => p.descripcion)),
    ]),
  ];
}

// Un dato pendiente no se publica.
const definido = (valor: string) =>
  valor.trim() === '' || valor === '[Por definir]' ? undefined : valor;

/** Ficha schema.org del Estudio, que los buscadores usan para entender la página. */
export function datosEstructurados(
  estudio: DatosEstudio,
  url: string,
  maqueta: boolean,
): Record<string, unknown> {
  const base = {
    '@context': 'https://schema.org',
    '@type': 'LegalService',
    name: estudio.nombre,
    url,
  };
  // Los datos de la maqueta son ficticios y no se entregan a los buscadores como reales.
  if (maqueta) return base;
  const domicilio = definido(estudio.domicilio);
  const datos = {
    ...base,
    legalName: definido(estudio.razonSocial),
    taxID: definido(estudio.rut),
    address: domicilio && {
      '@type': 'PostalAddress',
      streetAddress: domicilio,
      addressCountry: 'CL',
    },
    email: definido(estudio.correo),
    // El número de ejemplo no se entrega a los buscadores como si fuera del estudio.
    telephone: esNumeroDeEjemplo(estudio.whatsapp)
      ? undefined
      : (normalizarTelefono(estudio.whatsapp) ?? undefined),
    sameAs: estudio.redes.length > 0 ? estudio.redes.map((red) => red.url) : undefined,
  };
  return Object.fromEntries(Object.entries(datos).filter(([, valor]) => valor !== undefined));
}

/** JSON para `<script type="application/ld+json">` sin caracteres que puedan cerrarlo. */
export function serializarJsonLd(datos: unknown): string {
  return JSON.stringify(datos).replace(
    /[<>&\u2028\u2029]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}
