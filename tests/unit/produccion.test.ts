// Seguro que impide publicar el sitio real con datos de ejemplo.

import { describe, expect, it } from 'vitest';
import { faltaClaveSitio, marcasDeEjemplo, problemasDePublicacion } from '../../src/lib/produccion';

const limpio = { ruta: 'src/content/ajustes/index.yaml', texto: 'nombre: Estudio Pérez' };
const conNoindex = '/*\n  X-Robots-Tag: noindex\n';
const sinNoindex = '/*\n  X-Content-Type-Options: nosniff\n';

describe('marcas de ejemplo', () => {
  it.each([
    'Abogada (perfil ficticio)',
    'Calle Ficticia 123',
    'correo: contacto@example.com',
    'Última actualización: [Por definir]',
    'rut: 00.000.000-0',
    'nombre: Tomás Ejemplo Rivas',
    'Texto de ejemplo, no es un testimonio real.',
  ])('reconoce «%s»', (texto) => {
    expect(marcasDeEjemplo(texto).length).toBeGreaterThan(0);
  });

  it('no marca el uso corriente de «por ejemplo»', () => {
    expect(marcasDeEjemplo('Escribe lo que pasó, por ejemplo una citación.')).toEqual([]);
  });
});

describe('clave de sitio de Turnstile', () => {
  it('en Workers Builds es obligatoria, porque sin ella el formulario no envía', () => {
    expect(faltaClaveSitio({ WORKERS_CI: '1' })).toMatch(/PUBLIC_TURNSTILE_CLAVE_SITIO/);
    expect(faltaClaveSitio({ WORKERS_CI: '1', PUBLIC_TURNSTILE_CLAVE_SITIO: 'x' })).toBeNull();
    expect(faltaClaveSitio({})).toBeNull();
  });
});

describe('publicación', () => {
  it('la maqueta puede llevar marcas si pide no indexar', () => {
    const archivos = [{ ruta: 'a.md', texto: 'ficticio' }];
    expect(problemasDePublicacion({ maqueta: true, cabeceras: conNoindex, archivos })).toEqual([]);
  });

  it('el sitio real enumera cada archivo con marcas', () => {
    const archivos = [limpio, { ruta: 'src/content/equipo/a.md', texto: 'Ana Ejemplo' }];
    const problemas = problemasDePublicacion({
      maqueta: false,
      cabeceras: sinNoindex,
      archivos,
    });
    expect(problemas).toEqual(['src/content/equipo/a.md: Ejemplo']);
  });

  it('no lee lo que está sin publicar', () => {
    const archivos = [
      { ruta: 'src/content/areas/a.md', texto: '---\npublicada: false\n---\nficticio' },
      { ruta: 'src/content/equipo/b.md', texto: '---\nvisible: false\n---\nficticio' },
      { ruta: 'src/content/articulos/c.md', texto: "---\nestado: 'borrador'\n---\nficticio" },
    ];
    expect(problemasDePublicacion({ maqueta: false, cabeceras: sinNoindex, archivos })).toEqual([]);
  });

  it.each([
    [true, sinNoindex],
    [false, conNoindex],
  ])('con maqueta %s las cabeceras deben coincidir', (maqueta, cabeceras) => {
    const problemas = problemasDePublicacion({ maqueta, cabeceras, archivos: [limpio] });
    expect(problemas.join()).toContain('X-Robots-Tag');
  });
});
