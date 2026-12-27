// Cambios pendientes, descartar, revisar todo, pedir la publicación y saber cuándo quedó en línea.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AREA, HOOK, montarPanel } from '../helpers/panel';

let panel: Awaited<ReturnType<typeof montarPanel>>;
beforeEach(async () => {
  panel = await montarPanel({ DEPLOY_HOOK: HOOK });
}, 60_000);
afterEach(() => panel?.cerrar());

const FAMILIA = '/api/admin/contenido/areas/familia';
const editor = (metodo: string, ruta: string, json?: unknown) =>
  panel.pedir('editor', metodo, ruta, json === undefined ? {} : { json });
const cambios = async () => (await editor('GET', '/api/admin/cambios')).datos.cambios;
const estado = async () => (await editor('GET', '/api/admin/publicacion')).datos;
const version = async () =>
  Number((await panel.consultar('SELECT version FROM sitio'))[0]!['version']);
const llamadasHook = () => panel.red.mock.calls.filter(([destino]) => String(destino) === HOOK);
// La primera publicación incluye los datos del estudio: la pide quien administra.
const pedirPublicar = () => panel.pedir('administrador', 'POST', '/api/admin/publicar');
const publicar = async () => {
  let r = await pedirPublicar();
  while (r.datos.estado === 'revisando') r = await pedirPublicar();
  return r;
};
const enLinea = async () => {
  panel.sitio.version = await version();
  return estado();
};

describe('cambios pendientes', () => {
  it('lista lo que cambió desde la última publicación', async () => {
    expect((await enLinea()).estado).toBe('publicado');
    expect(await cambios()).toEqual([]);
    await editor('PUT', FAMILIA, { revision: 1, datos: AREA, cuerpo: 'Otro texto.' });
    await editor('POST', '/api/admin/contenido/areas', {
      datos: AREA,
      cuerpo: 'Nueva ficticia.',
      estado: 'publicado',
    });
    await editor('POST', '/api/admin/contenido/areas', { datos: { titulo: 'Solo borrador' } });
    expect(await cambios()).toEqual([
      expect.objectContaining({ slug: 'area-ficticia', accion: 'nueva' }),
      expect.objectContaining({ slug: 'familia', accion: 'editada' }),
    ]);
    await editor('POST', `${FAMILIA}/estado`, { revision: 2, estado: 'oculto' });
    expect(await cambios()).toContainEqual(
      expect.objectContaining({ slug: 'familia', accion: 'retirada' }),
    );
  });

  it('descarta los cambios de una entrada y vuelve a lo publicado', async () => {
    await enLinea();
    await editor('PUT', FAMILIA, { revision: 1, datos: AREA, cuerpo: 'Otro texto.' });
    expect(
      (await editor('POST', '/api/admin/cambios/areas/familia/descartar', { revision: 1 })).estado,
    ).toBe(409);
    const r = await editor('POST', '/api/admin/cambios/areas/familia/descartar', { revision: 2 });
    expect(r.estado).toBe(200);
    expect((await editor('GET', FAMILIA)).datos.entrada).toMatchObject({
      cuerpo: 'Texto ficticio.',
      estado: 'publicado',
    });
    expect(await cambios()).toEqual([]);
  });

  it('una entrada nueva se descarta dejándola en borrador', async () => {
    await enLinea();
    const creada = await editor('POST', '/api/admin/contenido/areas', {
      datos: AREA,
      cuerpo: 'Ficticia.',
      estado: 'publicado',
    });
    const { slug } = creada.datos.entrada;
    await editor('POST', `/api/admin/cambios/areas/${slug}/descartar`, { revision: 1 });
    expect((await editor('GET', `/api/admin/contenido/areas/${slug}`)).datos.entrada.estado).toBe(
      'borrador',
    );
  });

  it('sin ninguna publicación no hay a qué volver', async () => {
    const r = await editor('POST', '/api/admin/cambios/areas/familia/descartar', { revision: 1 });
    expect(r.estado).toBe(409);
  });

  it('no borra definitivamente algo que sigue en el sitio', async () => {
    await enLinea();
    await editor('POST', `${FAMILIA}/papelera`, { revision: 1 });
    const borrar = () => panel.pedir('administrador', 'DELETE', FAMILIA, { json: { revision: 2 } });
    expect((await borrar()).datos.mensaje).toMatch(/sigue en el sitio/i);
    await enLinea();
    expect((await borrar()).estado).toBe(200);
  });
});

describe('publicar', () => {
  it('revisa por partes, pide la publicación una vez y avisa cuándo quedó en línea', async () => {
    for (let i = 0; i < 7; i += 1) {
      await panel.consultar(
        `INSERT INTO contenido (coleccion, slug, estado, datos, cuerpo)
         VALUES ('areas', ?1, 'publicado', ?2, 'Texto ficticio.')`,
        [`extra-${i}`, JSON.stringify(AREA)],
      );
    }
    const primera = await pedirPublicar();
    expect(primera.estado).toBe(202);
    expect(primera.datos).toMatchObject({ estado: 'revisando' });
    expect(primera.datos.faltan).toBeGreaterThan(0);
    expect(llamadasHook()).toHaveLength(0);
    const r = await publicar();
    expect(r.datos.estado).toBe('publicando');
    expect((await publicar()).datos.estado).toBe('publicando');
    expect(llamadasHook()).toHaveLength(1);
    expect(llamadasHook()[0]![1]!.method).toBe('POST');
    expect((await estado()).estado).toBe('publicando');
    expect((await enLinea()).estado).toBe('publicado');
    expect(await cambios()).toEqual([]);
    expect((await publicar()).datos.estado).toBe('publicado');
  });

  it('avisa si tarda demasiado', async () => {
    await publicar();
    await panel.consultar("UPDATE publicaciones SET pedida = datetime('now', '-20 minutes')");
    expect((await estado()).estado).toBe('demorada');
  });

  it('no llama a la publicación si algo publicado no vale, y dice dónde', async () => {
    await panel.consultar(
      "UPDATE contenido SET datos = json_remove(datos, '$.resumen') WHERE slug = 'familia'",
    );
    const r = await publicar();
    expect(r.estado).toBe(422);
    expect(r.datos.problemas).toContainEqual(
      expect.objectContaining({ donde: 'areas/familia', campo: 'resumen' }),
    );
    expect(llamadasHook()).toHaveLength(0);
  });

  it('exige que quede al menos un área publicada', async () => {
    await editor('POST', `${FAMILIA}/estado`, { revision: 1, estado: 'oculto' });
    const r = await publicar();
    expect(r.estado).toBe(422);
    expect(r.texto).toContain('área');
  });

  /** Publica un artículo de un área y una persona, con el texto dado. */
  async function conArticulo(cuerpo: string) {
    const crear = (coleccion: string, datos: object, texto: string) =>
      editor('POST', `/api/admin/contenido/${coleccion}`, {
        datos,
        cuerpo: texto,
        estado: 'publicado',
      });
    await crear('areas', { ...AREA, titulo: 'Penal' }, 'Texto ficticio.');
    await crear(
      'equipo',
      {
        nombre: 'Persona Ficticia',
        tituloProfesional: 'Abogada',
        cargo: 'Socia',
        bioBreve: 'Ficticia.',
        areas: ['penal'],
      },
      'Texto ficticio.',
    );
    const r = await crear(
      'articulos',
      {
        titulo: 'Nota ficticia',
        fecha: '2026-01-02',
        autor: 'persona-ficticia',
        area: 'penal',
        resumen: 'Resumen ficticio.',
        imagen: 'panel/x.png',
      },
      cuerpo,
    );
    expect(r.estado, r.texto).toBe(201);
  }
  const ocultar = (ruta: string) =>
    editor('POST', `/api/admin/contenido/${ruta}/estado`, { revision: 1, estado: 'oculto' });

  describe('referencias entre entradas', () => {
    beforeEach(async () => {
      await panel.consultar("INSERT INTO imagenes (ruta) VALUES ('panel/x.png')");
    });

    it('ocultar el área y la autora de un artículo no impide publicar', async () => {
      await conArticulo('Texto ficticio.');
      await ocultar('areas/penal');
      await ocultar('equipo/persona-ficticia');
      expect((await publicar()).datos.estado).toBe('publicando');
    });

    it.each([
      ['en el texto', 'Mira [el área](/areas/penal#plazos).'],
      ['como referencia', 'Mira [el área][a].\n\n[a]: /areas/penal'],
    ])('un enlace %s a una página oculta se avisa con el artículo', async (_n, cuerpo) => {
      await conArticulo(cuerpo);
      await ocultar('areas/penal');
      const r = await publicar();
      expect(r.estado).toBe(422);
      expect(r.datos.problemas).toEqual([
        {
          donde: 'articulos/nota-ficticia',
          campo: 'cuerpo',
          mensaje: 'Enlaza a /areas/penal, que no está publicada. Cambia o quita el enlace.',
        },
      ]);
      expect(llamadasHook()).toHaveLength(0);
    });

    it('el enlace de la entrevista de la portada también se revisa', async () => {
      await panel.consultar(
        "UPDATE contenido SET datos = json_set(datos, '$.entrevista', json(?1)) WHERE slug = 'portada'",
        [JSON.stringify({ titulo: 'T', texto: 'T', enlace: '/articulos/no-hay' })],
      );
      const r = await publicar();
      expect(r.datos.problemas).toContainEqual(
        expect.objectContaining({ donde: 'portada/portada', campo: 'entrevista.enlace' }),
      );
    });
  });

  it('sin la publicación activada guarda igual y lo explica', async () => {
    delete panel.env.DEPLOY_HOOK;
    const r = await publicar();
    expect(r.datos.estado).toBe('sin_activar');
    expect(r.datos.mensaje).toMatch(/guardados/);
    expect((await estado()).estado).toBe('sin_activar');
  });

  it.each([
    ['responde con error', async () => new Response(HOOK, { status: 500 })],
    [
      'no responde',
      async () => {
        throw new Error(HOOK);
      },
    ],
  ])('si el servicio %s, la dirección secreta no aparece en ninguna parte', async (_n, falla) => {
    const escrito: string[] = [];
    const espias = (['log', 'error', 'warn', 'info'] as const).map((nivel) =>
      vi.spyOn(console, nivel).mockImplementation((...partes) => {
        escrito.push(partes.join(' '));
      }),
    );
    const base = panel.red.getMockImplementation()!;
    panel.red.mockImplementation(async (destino, init) =>
      String(destino) === HOOK ? falla() : base(destino, init),
    );
    const respuestas = [
      await publicar(),
      await editor('GET', '/api/admin/publicacion'),
      await editor('GET', '/api/admin/cambios'),
      await editor('GET', '/api/admin/sesion'),
      await panel.pedir('administrador', 'GET', '/api/admin/actividad'),
    ];
    espias.forEach((espia) => espia.mockRestore());
    expect(respuestas[0]!.estado).toBe(502);
    for (const r of respuestas) expect(r.texto).not.toContain('clave-muy-secreta');
    expect(escrito.join()).not.toContain('clave-muy-secreta');
  });
});
