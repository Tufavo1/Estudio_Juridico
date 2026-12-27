// Matriz completa: cada quien contra cada ruta y método de la tabla.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PERMISOS } from '../../src/lib/panel/permisos';
import { montarPanel } from '../helpers/panel';

const PNG = 'no es una imagen';

// Ruta, método y el permiso que exige. Es el contrato de docs/tecnico/api-panel.md.
const RUTAS: [string, string, keyof typeof PERMISOS][] = [
  ['GET', '/admin', 'ver'],
  ['GET', '/admin/', 'ver'],
  ['GET', '/admin/panel.js', 'ver'],
  ['GET', '/admin/panel.css', 'ver'],
  ['GET', '/api/admin/sesion', 'ver'],
  ['GET', '/api/admin/contenido', 'ver'],
  ['GET', '/api/admin/contenido/areas/familia', 'ver'],
  ['GET', '/api/admin/contenido/areas/familia/historial', 'ver'],
  ['GET', '/api/admin/contenido/areas/familia/historial/1', 'ver'],
  ['POST', '/api/admin/contenido/areas', 'editar'],
  ['PUT', '/api/admin/contenido/areas/familia', 'editar'],
  ['POST', '/api/admin/contenido/areas/familia/estado', 'editar'],
  ['POST', '/api/admin/contenido/areas/familia/duplicar', 'editar'],
  ['POST', '/api/admin/contenido/areas/familia/papelera', 'editar'],
  ['POST', '/api/admin/contenido/areas/familia/restaurar', 'editar'],
  ['DELETE', '/api/admin/contenido/areas/familia', 'administrar'],
  ['POST', '/api/admin/contenido/areas/familia/historial/1/restaurar', 'editar'],
  ['POST', '/api/admin/orden/areas', 'editar'],
  ['PUT', '/api/admin/contenido/ajustes/ajustes', 'administrar'],
  ['POST', '/api/admin/contenido/ajustes/ajustes/estado', 'administrar'],
  ['POST', '/api/admin/contenido/ajustes/ajustes/historial/1/restaurar', 'administrar'],
  ['GET', '/api/admin/cambios', 'ver'],
  ['POST', '/api/admin/cambios/areas/familia/descartar', 'editar'],
  ['POST', '/api/admin/cambios/ajustes/ajustes/descartar', 'administrar'],
  ['POST', '/api/admin/publicar', 'editar'],
  ['GET', '/api/admin/publicacion', 'ver'],
  ['GET', '/api/admin/publicaciones', 'ver'],
  ['GET', '/api/admin/imagenes', 'ver'],
  ['GET', '/api/admin/imagenes/archivo?ruta=panel/x.png', 'ver'],
  ['POST', '/api/admin/imagenes?nombre=x', 'editar'],
  ['POST', '/api/admin/imagenes/miniatura?ruta=panel/x.png', 'editar'],
  ['PATCH', '/api/admin/imagenes', 'editar'],
  ['POST', '/api/admin/imagenes/papelera', 'editar'],
  ['POST', '/api/admin/imagenes/restaurar', 'editar'],
  ['DELETE', '/api/admin/imagenes', 'administrar'],
  ['GET', '/api/admin/usuarios', 'administrar'],
  ['POST', '/api/admin/usuarios', 'administrar'],
  ['PATCH', '/api/admin/usuarios', 'administrar'],
  ['DELETE', '/api/admin/usuarios', 'administrar'],
  ['GET', '/api/admin/actividad', 'administrar'],
  ['GET', '/api/admin/resumen', 'ver'],
  ['GET', '/api/admin/reportes?dias=7', 'ver'],
  ['GET', '/api/admin/reportes/csv?dias=7', 'ver'],
  ['GET', '/api/admin/respaldo', 'administrar'],
  ['GET', '/api/admin/respaldo/entrada/areas/familia', 'administrar'],
  ['GET', '/api/admin/respaldo/imagen?ruta=panel/x.png', 'administrar'],
  ['POST', '/api/admin/respaldo/restaurar/imagen', 'administrar'],
  ['POST', '/api/admin/respaldo/restaurar/entrada', 'administrar'],
];

let panel: Awaited<ReturnType<typeof montarPanel>>;
beforeAll(async () => {
  panel = await montarPanel();
}, 60_000);
afterAll(() => panel?.cerrar());

const opciones = (metodo: string, ruta: string) =>
  ruta.includes('imagenes?nombre') || ruta.includes('miniatura')
    ? { cuerpo: PNG, cabeceras: { 'content-type': 'image/png' } }
    : metodo === 'GET'
      ? {}
      : { json: {} };

const seguro = (cabeceras: Headers) => {
  expect(cabeceras.get('cache-control')).toBe('no-store');
  expect(cabeceras.get('x-robots-tag')).toBe('noindex');
  expect(cabeceras.get('x-content-type-options')).toBe('nosniff');
  expect(cabeceras.get('content-security-policy')).toMatch(/default-src 'none'/);
};

describe.each(RUTAS)('%s %s', (metodo, ruta, permiso) => {
  it('sin sesión responde 404', async () => {
    expect((await panel.pedir('anonimo', metodo, ruta, opciones(metodo, ruta))).estado).toBe(404);
  });

  it.each(['suspendido', 'extrano'] as const)(
    'una persona %s recibe 403 sin datos',
    async (quien) => {
      const r = await panel.pedir(quien, metodo, ruta, opciones(metodo, ruta));
      expect(r.estado).toBe(403);
      seguro(r.cabeceras);
      expect(r.texto).not.toMatch(/ficticio|@estudio\.example/);
    },
  );

  it.each(['lector', 'editor', 'administrador'] as const)('%s según su permiso', async (rol) => {
    const permitido = PERMISOS[permiso].includes(rol);
    // Lo que modifica se prueba solo con quien no puede, para no cambiar la base entre casos.
    if (permitido && metodo !== 'GET') return;
    const r = await panel.pedir(rol, metodo, ruta, opciones(metodo, ruta));
    if (permitido) expect(r.estado, r.texto).not.toBe(403);
    else expect(r.estado, r.texto).toBe(403);
    seguro(r.cabeceras);
  });
});

describe('lo que no está declarado queda denegado', () => {
  it.each([
    ['GET', '/admin/otra'],
    ['GET', '/ADMIN'],
    ['GET', '/admin/%70anel.js'],
    ['GET', '/api/admin'],
    ['GET', '/api/admin/sesion/'],
    ['GET', '/api/admin/otra'],
    ['GET', '/api/%61dmin/sesion'],
    ['GET', '/api/admin/contenido/usuarios/x'],
    ['GET', '/api/admin/contenido/areas/..%2Fx'],
    ['POST', '/api/admin/siembra'],
  ])('%s %s', async (metodo, ruta) => {
    expect((await panel.pedir('administrador', metodo, ruta)).estado).toBe(404);
    expect((await panel.pedir('anonimo', metodo, ruta)).estado).toBe(404);
  });

  it('un método que la ruta no tiene responde 405', async () => {
    const r = await panel.pedir('administrador', 'PUT', '/api/admin/sesion');
    expect(r.estado).toBe(405);
    expect(r.cabeceras.get('allow')).toBe('GET');
  });
});

describe('pedidos falsificados', () => {
  it.each([
    ['otro origen', { origin: 'https://atacante.example' }],
    ['sin origen', { origin: null }],
    ['desde otro sitio', { 'sec-fetch-site': 'cross-site' }],
    ['del mismo dominio pero otro subdominio', { 'sec-fetch-site': 'same-site' }],
    ['sin Sec-Fetch-Site', { 'sec-fetch-site': null }],
    ['sin la cabecera propia', { 'x-panel': null }],
  ])('rechaza un cambio con %s', async (_nombre, cabeceras) => {
    const r = await panel.pedir('administrador', 'POST', '/api/admin/usuarios', {
      json: { correo: 'nueva@estudio.example', rol: 'editor' },
      cabeceras,
    });
    expect(r.estado).toBe(403);
    const filas = await panel.consultar('SELECT 1 FROM usuarios WHERE correo = ?1', [
      'nueva@estudio.example',
    ]);
    expect(filas).toHaveLength(0);
  });

  it('un formulario simple no sirve: solo JSON', async () => {
    const r = await panel.pedir('administrador', 'POST', '/api/admin/usuarios', {
      cuerpo: 'correo=a@b.example',
      cabeceras: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(r.estado).toBe(415);
  });

  it('rechaza cuerpos gigantes, declarados o no, y JSON mal formado', async () => {
    const gigante = await panel.pedir('editor', 'POST', '/api/admin/contenido/areas', {
      json: { datos: { titulo: 'x'.repeat(400_000) } },
    });
    expect(gigante.estado).toBe(413);
    const declarado = await panel.pedir('editor', 'POST', '/api/admin/contenido/areas', {
      cabeceras: { 'content-length': '99999999' },
    });
    expect(declarado.estado).toBe(413);
    const roto = await panel.pedir('editor', 'POST', '/api/admin/contenido/areas', {
      cuerpo: '{"datos":',
      cabeceras: { 'content-type': 'application/json' },
    });
    expect(roto.estado).toBe(400);
  });

  it('un fallo interno no muestra detalles', async () => {
    const registro: string[] = [];
    const real = console.error;
    console.error = (...partes) => registro.push(partes.join(' '));
    const bueno = panel.env.BD!;
    let usos = 0;
    panel.env.BD = {
      ...bueno,
      prepare: (sql: string) => {
        if (usos++ > 0) throw new Error('SQLITE_ERROR detalle secreto');
        return bueno.prepare(sql);
      },
      batch: (lista: never[]) => bueno.batch(lista),
    };
    const r = await panel.pedir('administrador', 'GET', '/api/admin/contenido');
    panel.env.BD = bueno;
    console.error = real;
    expect(r.estado).toBe(500);
    expect(r.texto).not.toMatch(/SQLITE|secreto/);
    expect(registro.join()).not.toContain('secreto');
  });
});
