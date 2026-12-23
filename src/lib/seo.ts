import { esNumeroDeEjemplo } from './presentacion';
import { normalizarTelefono } from './whatsapp';

export type Pagina = { titulo?: string; descripcion: string; ruta: string; imagen?: string };
export type Sitio = { url: string; nombre: string };
export type Metadatos = {
  titulo: string;
  descripcion: string;
  canonica: string;
  openGraph: Record<string, string>;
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

const LARGO_DESCRIPCION = 160;

function recortar(texto: string): string {
  const limpio = texto.trim().replace(/\s+/g, ' ');
  if (limpio.length <= LARGO_DESCRIPCION) return limpio;
  const corte = limpio.slice(0, LARGO_DESCRIPCION);
  return `${corte.slice(0, corte.lastIndexOf(' '))}…`;
}

function absoluta(ruta: string, base: string): string {
  if (!/^\/(?![/\\])/.test(ruta)) throw new Error(`La ruta debe ser interna: ${ruta}`);
  return new URL(ruta, base).href;
}

export function metadatos(pagina: Pagina, sitio: Sitio): Metadatos {
  const titulo = pagina.titulo ? `${pagina.titulo} | ${sitio.nombre}` : sitio.nombre;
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
      'og:type': 'website',
      'og:locale': 'es_CL',
      'og:site_name': sitio.nombre,
      ...(pagina.imagen && { 'og:image': absoluta(pagina.imagen, sitio.url) }),
    },
  };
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

const definido = (valor: string) =>
  valor.trim() === '' || valor === '[Por definir]' ? undefined : valor;

export function datosEstructurados(estudio: DatosEstudio, url: string): Record<string, unknown> {
  const domicilio = definido(estudio.domicilio);
  const datos = {
    '@context': 'https://schema.org',
    '@type': 'LegalService',
    name: estudio.nombre,
    url,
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
