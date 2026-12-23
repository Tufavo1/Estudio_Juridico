import { describe, expect, it } from 'vitest';
import { datosEstructurados, metadatos, repetidos, serializarJsonLd } from '../../src/lib/seo';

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
    });
  });

  it('PU-19 la portada usa el nombre del estudio y admite imagen', () => {
    expect(inicio.titulo).toBe('Estudio');
    const conImagen = metadatos({ descripcion: 'x', ruta: '/', imagen: '/a.webp' }, sitio);
    expect(conImagen.openGraph['og:image']).toBe('https://sitio.test/a.webp');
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

describe('datos estructurados', () => {
  it('PU-20 omite todo lo que está sin definir', () => {
    expect(datosEstructurados(sinDatos, sitio.url)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'LegalService',
      name: 'Estudio',
      url: 'https://sitio.test',
    });
  });

  it('PU-20 no publica el teléfono mientras sea de ejemplo', () => {
    const datos = datosEstructurados({ ...sinDatos, whatsapp: '+56 9 0000 0000' }, sitio.url);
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

  it('PU-20 no permite cerrar la etiqueta script desde los datos', () => {
    const datos = { name: '</script><!-- <script>alert(1)</script> & \u2028\u2029' };
    const salida = serializarJsonLd(datos);
    expect(salida).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(salida)).toEqual(datos);
  });
});
