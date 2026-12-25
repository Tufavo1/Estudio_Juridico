import { describe, expect, it } from 'vitest';
import {
  esquemaAbogado,
  esquemaAjustes,
  esquemaArea,
  esquemaArticulo,
  esquemaPortada,
  esquemaTestimonio,
} from '../../src/lib/contenido/esquemas';

const area = {
  titulo: 'Área de ejemplo',
  icono: 'scale',
  resumen: 'Lorem ipsum.',
  imagen: '/imagenes/area.webp',
  orden: 1,
  publicada: true,
};
const abogado = {
  nombre: 'Socio A',
  tituloProfesional: '[Por definir]',
  cargo: 'Socio',
  bioBreve: 'Lorem ipsum.',
  areas: ['area-de-ejemplo'],
  orden: 1,
  visible: true,
};
const articulo = {
  titulo: 'Artículo de ejemplo',
  fecha: '2026-12-01',
  autor: 'socio-a',
  area: 'area-de-ejemplo',
  resumen: 'Lorem ipsum.',
  imagen: '/imagenes/articulo.webp',
  estado: 'publicado',
};
const testimonio = {
  autor: 'Persona A',
  detalle: 'Lorem',
  texto: 'Lorem ipsum.',
  fechaAutorizacion: new Date('2026-12-01'),
  orden: 1,
  visible: false,
};
const portada = {
  titulo: 'Estudio',
  bajada: 'Lorem ipsum.',
  nosotros: 'Lorem ipsum.',
  valores: ['Lorem'],
  preguntas: [{ pregunta: '¿Lorem?', respuesta: 'Ipsum.' }],
};
const entrevista = {
  titulo: 'Entrevista',
  texto: 'Lorem ipsum.',
  imagen: '/imagenes/entrevista.webp',
  enlace: '/articulos/entrevista',
};
const sinDefinir = '[Por definir]';
const ajustes = {
  nombre: 'Estudio',
  razonSocial: sinDefinir,
  rut: sinDefinir,
  domicilio: sinDefinir,
  correo: sinDefinir,
  whatsapp: sinDefinir,
  mensajeInicial: 'Hola, quisiera hacer una consulta.',
  horario: sinDefinir,
  mapa: sinDefinir,
  redes: [],
};

const casos = [
  ['área', esquemaArea, area],
  ['abogado', esquemaAbogado, abogado],
  ['artículo', esquemaArticulo, articulo],
  ['testimonio', esquemaTestimonio, testimonio],
  ['portada', esquemaPortada, portada],
  ['ajustes', esquemaAjustes, ajustes],
] as const;

describe('esquemas de contenido', () => {
  it.each(casos)('PU-24 acepta una entrada completa de %s', (_nombre, esquema, entrada) => {
    expect(esquema.safeParse(entrada).error).toBeUndefined();
  });

  it.each(casos)('PU-24 %s rechaza cada campo obligatorio ausente', (_nombre, esquema, entrada) => {
    for (const campo of Object.keys(entrada)) {
      const incompleta: Record<string, unknown> = { ...entrada };
      delete incompleta[campo];
      expect(esquema.safeParse(incompleta).success, campo).toBe(false);
    }
  });

  it.each([
    ['resumen de 161 caracteres', esquemaArea, { ...area, resumen: 'a'.repeat(161) }],
    ['título en blanco', esquemaArea, { ...area, titulo: '   ' }],
    ['orden con decimales', esquemaArea, { ...area, orden: 1.5 }],
    ['orden negativo', esquemaArea, { ...area, orden: -1 }],
    ['publicada como texto', esquemaArea, { ...area, publicada: 'false' }],
    ['video de otro sitio', esquemaArea, { ...area, video: 'https://otro.cl/v' }],
    ['estado desconocido', esquemaArticulo, { ...articulo, estado: 'listo' }],
    ['fecha inexistente', esquemaArticulo, { ...articulo, fecha: '2026-02-30' }],
    ['fecha vacía', esquemaArticulo, { ...articulo, fecha: null }],
    ['entrevista a medias', esquemaPortada, { ...portada, entrevista: { titulo: 'x' } }],
    [
      'enlace con javascript',
      esquemaPortada,
      { ...portada, entrevista: { ...entrevista, enlace: 'javascript:alert(1)' } },
    ],
    [
      'enlace sin protocolo a otro sitio',
      esquemaPortada,
      { ...portada, entrevista: { ...entrevista, enlace: '//otro.cl' } },
    ],
    ['correo mal escrito', esquemaAjustes, { ...ajustes, correo: 'correo' }],
    ['WhatsApp mal escrito', esquemaAjustes, { ...ajustes, whatsapp: '123' }],
    ['mapa de otro sitio', esquemaAjustes, { ...ajustes, mapa: 'https://otro.cl/maps' }],
    ['red sin https', esquemaAjustes, { ...ajustes, redes: [{ nombre: 'x', url: 'http://x.cl' }] }],
    [
      'consulta pagada sin valor',
      esquemaAjustes,
      { ...ajustes, primeraConsulta: { modalidad: 'pagada' } },
    ],
  ])('PU-24 rechaza %s', (_caso, esquema, entrada) => {
    expect(esquema.safeParse(entrada).success).toBe(false);
  });

  it('PU-24 trata como ausentes los campos opcionales vacíos que guarda el panel', () => {
    expect(esquemaAbogado.parse({ ...abogado, foto: null }).foto).toBeUndefined();
    expect(esquemaArea.parse({ ...area, video: '' }).video).toBeUndefined();
    const vacia = { titulo: '', texto: '', imagen: null, enlace: '' };
    expect(esquemaPortada.parse({ ...portada, entrevista: vacia }).entrevista).toBeUndefined();
    const sinConsulta = { ...ajustes, primeraConsulta: { modalidad: '', valor: '' } };
    expect(esquemaAjustes.parse(sinConsulta).primeraConsulta).toBeUndefined();
  });

  it('la imagen de portada es opcional: vacía no se muestra y con ruta se conserva', () => {
    expect(esquemaPortada.parse({ ...portada, imagenHero: null }).imagenHero).toBeUndefined();
    expect(esquemaPortada.parse({ ...portada, imagenHero: '' }).imagenHero).toBeUndefined();
    expect(esquemaPortada.parse(portada).imagenHero).toBeUndefined();
    const conImagen = esquemaPortada.parse({ ...portada, imagenHero: '/imagenes/hero.webp' });
    expect(conImagen.imagenHero).toBe('/imagenes/hero.webp');
  });

  it('explica qué falta en una entrevista a medias', () => {
    const aMedias = { titulo: 'Entrevista', texto: '', imagen: null, enlace: '' };
    const { error } = esquemaPortada.safeParse({ ...portada, entrevista: aMedias });
    expect(error?.issues.map((i) => i.message)).toEqual([
      'La entrevista está incompleta: falta texto, imagen, enlace. Completa los cuatro campos o deja todos vacíos.',
    ]);
  });

  it('PU-24 acepta datos reales en lugar de los pendientes', () => {
    const completos = {
      ...ajustes,
      correo: 'contacto@example.com',
      whatsapp: '+56 9 1234 5678',
      mapa: 'https://www.google.com/maps/embed?pb=1',
      primeraConsulta: { modalidad: 'gratis' },
    };
    expect(esquemaAjustes.safeParse(completos).error).toBeUndefined();
    expect(esquemaPortada.safeParse({ ...portada, entrevista }).error).toBeUndefined();
  });

  it('PU-24 convierte la fecha escrita en una fecha', () => {
    expect((esquemaArticulo.parse(articulo) as { fecha: Date }).fecha).toEqual(
      new Date('2026-12-01'),
    );
  });
});
