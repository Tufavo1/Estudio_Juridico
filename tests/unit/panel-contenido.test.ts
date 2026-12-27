// Contenido: listar, editar, versiones, papelera, orden y protección contra lo malicioso.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AREA, montarPanel } from '../helpers/panel';

let panel: Awaited<ReturnType<typeof montarPanel>>;
beforeEach(async () => {
  panel = await montarPanel();
}, 60_000);
afterEach(() => panel?.cerrar());

const BASE = '/api/admin/contenido';
const FAMILIA = `${BASE}/areas/familia`;
const editor = (metodo: string, ruta: string, json?: unknown) =>
  panel.pedir('editor', metodo, ruta, json === undefined ? {} : { json });
const admin = (metodo: string, ruta: string, json?: unknown) =>
  panel.pedir('administrador', metodo, ruta, json === undefined ? {} : { json });
const crear = (datos: object, extra: object = {}) =>
  editor('POST', `${BASE}/areas`, { datos, ...extra });
const leer = async (ruta: string) => (await editor('GET', ruta)).datos.entrada;
const edicion = (cambios: object = {}) => ({
  revision: 1,
  datos: AREA,
  cuerpo: 'Texto nuevo ficticio.',
  ...cambios,
});

describe('listar y leer', () => {
  it('filtra por colección, estado y texto, sin interpretar comodines ni SQL', async () => {
    const buscar = async (consulta: string) =>
      (await editor('GET', `${BASE}?${consulta}`)).datos.entradas.map(
        (e: { slug: string }) => e.slug,
      );
    expect(await buscar('coleccion=areas')).toEqual(['familia']);
    expect(await buscar('buscar=ARTÍCULO-inexistente')).toEqual([]);
    expect(await buscar('buscar=texto+ficticio&coleccion=areas')).toEqual(['familia']);
    expect(await buscar('estado=borrador')).toEqual([]);
    for (const texto of ["' OR 1=1 --", '%', '_', 'titulo', 'x'.repeat(100)]) {
      expect(await buscar(`buscar=${encodeURIComponent(texto)}`), texto).toEqual([]);
    }
    expect((await editor('GET', `${BASE}?coleccion=usuarios`)).estado).toBe(422);
    expect(await panel.consultar('SELECT 1 FROM usuarios')).toHaveLength(5);
  });

  it('entrega la entrada completa y 404 si no existe', async () => {
    expect(await leer(FAMILIA)).toMatchObject({
      slug: 'familia',
      estado: 'publicado',
      revision: 1,
      datos: AREA,
      cuerpo: 'Texto ficticio.',
    });
    expect((await editor('GET', `${BASE}/areas/nada`)).estado).toBe(404);
  });
});

describe('crear y editar', () => {
  it('crea un borrador incompleto con dirección propia y sin repetirla', async () => {
    const primera = await crear({ titulo: 'Área Nueva' });
    expect(primera.estado).toBe(201);
    expect(primera.datos.entrada).toMatchObject({ slug: 'area-nueva', estado: 'borrador' });
    expect((await crear({ titulo: 'Área Nueva' })).datos.entrada.slug).toBe('area-nueva-2');
    expect((await crear({})).datos.entrada.slug).toBe('entrada');
  });

  it('no publica algo incompleto y dice qué corregir y dónde', async () => {
    const r = await crear({ titulo: 'Sin resumen' }, { estado: 'publicado' });
    expect(r.estado).toBe(422);
    expect(r.datos.problemas).toContainEqual({
      donde: 'areas/sin-resumen',
      campo: 'resumen',
      mensaje: 'Falta completar este campo.',
    });
    expect(r.datos.problemas.map((p: { campo: string }) => p.campo)).toContain('cuerpo');
    expect((await editor('GET', `${BASE}/areas/sin-resumen`)).estado).toBe(404);
  });

  it('no publica promesas de resultados', async () => {
    const r = await editor('PUT', FAMILIA, edicion({ cuerpo: 'Garantizamos ganar tu juicio.' }));
    expect(r.estado).toBe(422);
    expect(r.datos.problemas[0]).toMatchObject({ campo: 'cuerpo' });
    expect((await leer(FAMILIA)).cuerpo).toBe('Texto ficticio.');
  });

  it.each([
    ['un campo desconocido', { datos: { ...AREA, admin: true } }],
    ['datos que no son un objeto', { datos: [1] }],
    ['un texto donde no va', { cuerpo: 42 }],
    ['una imagen fuera de la biblioteca', { datos: { ...AREA, imagen: '../../.env' } }],
    ['una imagen que no existe', { datos: { ...AREA, imagen: 'panel/nada.png' } }],
    ['un estado que no vale', { estado: 'papelera' }],
    ['sin revisión', { revision: undefined }],
  ])('rechaza %s', async (_nombre, cambios) => {
    const r = await editor('PUT', FAMILIA, edicion(cambios));
    expect(r.estado, r.texto).toBe(422);
  });

  it('dos personas editando: la segunda recibe 409 y no pisa', async () => {
    const [uno, dos] = await Promise.all([
      editor('PUT', FAMILIA, edicion({ cuerpo: 'Versión de una.' })),
      admin('PUT', FAMILIA, edicion({ cuerpo: 'Versión de otra.' })),
    ]);
    expect([uno.estado, dos.estado].sort()).toEqual([200, 409]);
    expect([uno, dos].find((r) => r.estado === 409)!.datos.mensaje).toMatch(/otra persona/i);
    expect((await leer(FAMILIA)).revision).toBe(2);
    expect(await panel.consultar('SELECT 1 FROM versiones')).toHaveLength(1);
  });

  it('guarda el código malicioso como texto y la respuesta no se puede ejecutar', async () => {
    const malo = '<script>alert(1)</script>"; DROP TABLE contenido; --';
    const r = await editor('PUT', FAMILIA, edicion({ datos: { ...AREA, titulo: malo } }));
    expect(r.estado).toBe(200);
    const leida = await editor('GET', FAMILIA);
    expect(leida.datos.entrada.datos.titulo).toBe(malo);
    expect(leida.cabeceras.get('content-type')).toBe('application/json');
    expect(leida.cabeceras.get('x-content-type-options')).toBe('nosniff');
  });
});

describe('portada y ajustes', () => {
  it('no se borran, no se ocultan, no se duplican ni se crea otra', async () => {
    for (const ruta of [`${BASE}/ajustes/ajustes`, `${BASE}/portada/portada`]) {
      expect((await admin('POST', `${ruta}/papelera`, { revision: 1 })).estado).toBe(409);
      expect((await admin('DELETE', ruta, { revision: 1 })).estado).toBe(409);
      expect((await admin('POST', `${ruta}/duplicar`, {})).estado).toBe(409);
      expect(
        (await admin('POST', `${ruta}/estado`, { revision: 1, estado: 'oculto' })).estado,
      ).toBe(409);
    }
    expect((await admin('POST', `${BASE}/portada`, { datos: {} })).estado).toBe(409);
    expect((await editor('POST', `${BASE}/ajustes`, { datos: {} })).estado).toBe(403);
  });
});

describe('estado, duplicado, orden, papelera e historial', () => {
  it('oculta, vuelve a publicar y duplica como borrador', async () => {
    expect(
      (await editor('POST', `${FAMILIA}/estado`, { revision: 1, estado: 'oculto' })).estado,
    ).toBe(200);
    expect(
      (await editor('POST', `${FAMILIA}/estado`, { revision: 2, estado: 'publicado' })).estado,
    ).toBe(200);
    const copia = await editor('POST', `${FAMILIA}/duplicar`, {});
    expect(copia.estado).toBe(201);
    expect(copia.datos.entrada).toMatchObject({ slug: 'familia-copia', estado: 'borrador' });
    expect((await leer(`${BASE}/areas/familia-copia`)).datos).toEqual(AREA);
  });

  it('ordena la lista completa y rechaza una lista desactualizada', async () => {
    await crear({ titulo: 'Otra' });
    const ordenar = (slugs: string[]) => editor('POST', '/api/admin/orden/areas', { slugs });
    expect((await ordenar(['otra', 'familia'])).estado).toBe(200);
    expect((await leer(`${BASE}/areas/otra`)).orden).toBe(0);
    expect((await leer(FAMILIA)).orden).toBe(1);
    expect((await ordenar(['familia'])).estado).toBe(409);
    expect((await ordenar(['familia', 'familia'])).estado).toBe(409);
    expect((await editor('POST', '/api/admin/orden/articulos', { slugs: [] })).estado).toBe(404);
  });

  it('papelera, restaurar como borrador y borrado definitivo solo desde la papelera', async () => {
    const creada = `${BASE}/areas/temporal`;
    await crear({ titulo: 'Temporal' });
    expect((await admin('DELETE', creada, { revision: 1 })).estado).toBe(409);
    expect((await editor('POST', `${creada}/papelera`, { revision: 1 })).estado).toBe(200);
    expect((await editor('PUT', creada, edicion({ revision: 2 }))).estado).toBe(409);
    expect((await editor('POST', `${creada}/restaurar`, { revision: 2 })).estado).toBe(200);
    expect((await leer(creada)).estado).toBe('borrador');
    await editor('POST', `${creada}/papelera`, { revision: 3 });
    expect((await editor('DELETE', creada, { revision: 4 })).estado).toBe(403);
    expect((await admin('DELETE', creada, { revision: 4 })).estado).toBe(200);
    expect((await editor('GET', creada)).estado).toBe(404);
    expect(await panel.consultar('SELECT 1 FROM versiones')).toHaveLength(0);
  });

  it('guarda 30 versiones por entrada y restaura una', async () => {
    for (let revision = 1; revision <= 33; revision += 1) {
      const r = await editor('PUT', FAMILIA, edicion({ revision, cuerpo: `Texto ${revision}.` }));
      expect(r.estado).toBe(200);
    }
    const { versiones } = (await editor('GET', `${FAMILIA}/historial`)).datos;
    expect(versiones).toHaveLength(30);
    expect(versiones[0].revision).toBe(33);
    expect((await editor('GET', `${FAMILIA}/historial/10`)).datos.version.cuerpo).toBe('Texto 9.');
    expect((await editor('GET', `${FAMILIA}/historial/1`)).estado).toBe(404);
    const r = await editor('POST', `${FAMILIA}/historial/10/restaurar`, { revision: 34 });
    expect(r.estado).toBe(200);
    expect((await leer(FAMILIA)).cuerpo).toBe('Texto 9.');
  }, 30_000);
});

describe('orden de los artículos', () => {
  it('van del más nuevo al más antiguo, también entre páginas, como en el sitio', async () => {
    // Las direcciones van al revés de las fechas, para que no se ordene por ellas.
    await panel.consultar(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 101)
       INSERT INTO contenido (coleccion, slug, estado, orden, datos, cuerpo)
       SELECT 'articulos', printf('nota-%03d', i), 'borrador', i,
         json_object('titulo', 'Nota ficticia', 'fecha', date('2026-01-01', '+' || i || ' days')), ''
       FROM n`,
    );
    await panel.consultar(
      `INSERT INTO contenido (coleccion, slug, estado, orden, datos, cuerpo)
       VALUES ('articulos', 'sin-fecha', 'borrador', 0, '{"titulo":"Sin fecha"}', '')`,
    );
    const pagina = async (numero: number) =>
      (await editor('GET', `${BASE}?coleccion=articulos&pagina=${numero}`)).datos.entradas.map(
        (e: { slug: string }) => e.slug,
      );
    const primera = await pagina(0);
    expect(primera.slice(0, 3)).toEqual(['nota-101', 'nota-100', 'nota-099']);
    expect(await pagina(1)).toEqual(['nota-001', 'sin-fecha']);
  });
});
