// Pruebas de los metadatos para buscadores.

import { describe, expect, it } from 'vitest';
import {
  datosEstructurados,
  grafoDePagina,
  metadatos,
  repetidos,
  serializarJsonLd,
} from '../../src/lib/seo';

// Sitio y estudio de ejemplo.
const sitio = { url: 'https://sitio.test', nombre: 'Estudio' };
const inicio = metadatos({ descripcion: 'Portada.', ruta: '/' }, sitio);
const contacto = metadatos(
  { titulo: 'Contacto', descripcion: 'Escríbenos.', ruta: '/contacto' },
  sitio,
);

const pendiente = '[Por definir]';
const sinDatos = {
  nombre: 'Estudio',
  razonSocial: pendiente,
  rut: pendiente,
  domicilio: pendiente,
  correo: pendiente,
  whatsapp: pendiente,
  redes: [],
};

// Título, descripción y direcciones.
describe('metadatos', () => {
  it('PU-19 arma título, descripción, canónica y Open Graph', () => {
    expect(contacto).toEqual({
      titulo: 'Contacto | Estudio',
      descripcion: 'Escríbenos.',
      canonica: 'https://sitio.test/contacto',
      openGraph: {
        'og:title': 'Contacto | Estudio',
        'og:description': 'Escríbenos.',
        'og:url': 'https://sitio.test/contacto',
        'og:type': 'website',
        'og:locale': 'es_CL',
        'og:site_name': 'Estudio',
      },
      twitter: { 'twitter:card': 'summary' },
    });
  });

  it('PU-19 la portada usa el nombre del estudio y admite imagen', () => {
    expect(inicio.titulo).toBe('Estudio');
    const conImagen = metadatos({ descripcion: 'x', ruta: '/', imagen: '/a.webp' }, sitio);
    expect(conImagen.openGraph['og:image']).toBe('https://sitio.test/a.webp');
  });

  it('la imagen compartida lleva texto alternativo y tarjeta grande', () => {
    const meta = metadatos(
      { descripcion: 'x', ruta: '/', imagen: '/a.jpg', imagenAlt: 'Una mesa' },
      sitio,
    );
    expect(meta.openGraph['og:image:alt']).toBe('Una mesa');
    expect(meta.twitter).toEqual({ 'twitter:card': 'summary_large_image' });
  });

  it('un artículo se declara como tal, con fecha y autor', () => {
    const meta = metadatos(
      {
        titulo: 'T',
        descripcion: 'x',
        ruta: '/articulos/a',
        articulo: { publicado: new Date('2026-12-01'), autor: 'Ana' },
      },
      sitio,
    );
    expect(meta.openGraph).toMatchObject({
      'og:type': 'article',
      'article:published_time': '2026-12-01',
      'article:author': 'Ana',
    });
  });

  it('el título de la portada suma las materias', () => {
    const meta = metadatos({ descripcion: 'x', ruta: '/', lema: 'Penal y Familia' }, sitio);
    expect(meta.titulo).toBe('Estudio | Penal y Familia');
  });

  it('PU-19 recorta la descripción en una palabra completa, hasta 160 caracteres', () => {
    const { descripcion } = metadatos(
      { descripcion: `  ${'palabra '.repeat(40)}`, ruta: '/' },
      sitio,
    );
    expect(descripcion.length).toBeLessThanOrEqual(160);
    expect(descripcion.endsWith('palabra…')).toBe(true);
  });

  it.each(['//otro.cl', 'https://otro.cl/', 'contacto', '/\\otro.cl'])(
    'PU-19 no acepta "%s" como ruta',
    (ruta) => {
      expect(() => metadatos({ descripcion: 'x', ruta }, sitio)).toThrow('ruta');
    },
  );

  it('PU-19 informa los títulos y descripciones repetidos entre páginas', () => {
    expect(repetidos([inicio, contacto])).toEqual([]);
    expect(repetidos([inicio, contacto, contacto])).toEqual(['Contacto | Estudio', 'Escríbenos.']);
  });
});

// Ficha schema.org y escape del JSON.
describe('datos estructurados', () => {
  it('PU-20 omite todo lo que está sin definir', () => {
    expect(datosEstructurados(sinDatos, sitio.url, false)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'LegalService',
      name: 'Estudio',
      url: 'https://sitio.test',
    });
  });

  it('PU-20 no publica el teléfono mientras sea de ejemplo', () => {
    const datos = datosEstructurados(
      { ...sinDatos, whatsapp: '+56 9 0000 0000' },
      sitio.url,
      false,
    );
    expect(datos).not.toHaveProperty('telephone');
  });

  it('PU-20 incluye los datos definidos', () => {
    const datos = datosEstructurados(
      {
        nombre: 'Estudio',
        razonSocial: 'Razón de ejemplo',
        rut: '11.111.111-1',
        domicilio: 'Calle Uno 1',
        correo: 'contacto@example.com',
        whatsapp: '9 1234 5678',
        redes: [{ url: 'https://example.com/estudio' }],
      },
      sitio.url,
      false,
    );
    expect(datos).toMatchObject({
      legalName: 'Razón de ejemplo',
      taxID: '11.111.111-1',
      address: { '@type': 'PostalAddress', streetAddress: 'Calle Uno 1', addressCountry: 'CL' },
      email: 'contacto@example.com',
      telephone: '+56912345678',
      sameAs: ['https://example.com/estudio'],
    });
  });

  it('PU-20 en la maqueta no entrega datos ficticios a los buscadores', () => {
    const datos = datosEstructurados(
      {
        nombre: 'Estudio',
        razonSocial: 'Razón (ficticia)',
        rut: '00.000.000-0 (ficticio)',
        domicilio: 'Calle Ficticia 123',
        correo: 'contacto@example.com',
        whatsapp: '9 1234 5678',
        redes: [{ url: 'https://example.com/estudio' }],
      },
      sitio.url,
      true,
    );
    expect(datos).toEqual({
      '@context': 'https://schema.org',
      '@type': 'LegalService',
      name: 'Estudio',
      url: 'https://sitio.test',
    });
  });

  it('PU-20 no permite cerrar la etiqueta script desde los datos', () => {
    const datos = { name: '</script><!-- <script>alert(1)</script> & \u2028\u2029' };
    const salida = serializarJsonLd(datos);
    expect(salida).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(salida)).toEqual(datos);
  });
});

// Datos de cada página, solo con lo que la página muestra.
describe('datos estructurados de la página', () => {
  const tipos = (pagina: Parameters<typeof grafoDePagina>[0]) =>
    grafoDePagina(pagina, sitio).map((nodo) => nodo['@type']);

  it('la portada declara el sitio, sin migas', () => {
    expect(tipos({ descripcion: 'x', ruta: '/' })).toEqual(['WebSite']);
  });

  it('una página interior suma sus migas tal como se ven', () => {
    const [, migas] = grafoDePagina(
      { titulo: 'Familia', descripcion: 'x', ruta: '/areas/familia' },
      sitio,
    );
    expect(migas).toMatchObject({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { position: 1, name: 'Inicio', item: 'https://sitio.test/' },
        { position: 2, name: 'Áreas', item: 'https://sitio.test/areas' },
        { position: 3, name: 'Familia', item: 'https://sitio.test/areas/familia' },
      ],
    });
  });

  it('las migas de un listado usan el nombre corto de la sección', () => {
    for (const [ruta, nombre] of [
      ['/equipo', 'Equipo'],
      ['/contacto', 'Contacto'],
    ]) {
      const [, migas] = grafoDePagina(
        { titulo: 'Un título largo', descripcion: 'x', ruta: ruta! },
        sitio,
      );
      expect(migas).toMatchObject({ itemListElement: [{ name: 'Inicio' }, { name: nombre }] });
    }
  });

  it('un artículo agrega título, fecha, autor e imagen', () => {
    const pagina = {
      titulo: 'T',
      descripcion: 'x',
      ruta: '/articulos/a',
      imagen: '/a.webp',
      articulo: { publicado: new Date('2026-12-01'), autor: 'Ana' },
    };
    expect(tipos(pagina)).toEqual(['WebSite', 'BreadcrumbList', 'Article']);
    expect(grafoDePagina(pagina, sitio)[2]).toMatchObject({
      headline: 'T',
      datePublished: '2026-12-01',
      author: { '@type': 'Person', name: 'Ana' },
      image: 'https://sitio.test/a.webp',
    });
  });
});
