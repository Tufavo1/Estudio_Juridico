// Publicar es aprobar una versión: lo reservado lo aprueba quien administra, la aprobación no tiene
// carreras y la compilación entrega lo aprobado, no lo que se guardó después.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { leerPublicado } from '../../src/lib/d1/leer';
import { AREA, HOOK, montarPanel, type Quien } from '../helpers/panel';

let panel: Awaited<ReturnType<typeof montarPanel>>;
beforeEach(async () => {
  panel = await montarPanel({ DEPLOY_HOOK: HOOK });
}, 60_000);
afterEach(() => panel?.cerrar());

const FAMILIA = '/api/admin/contenido/areas/familia';
const publicar = async (quien: Quien) => {
  let r = await panel.pedir(quien, 'POST', '/api/admin/publicar');
  while (r.datos.estado === 'revisando') {
    r = await panel.pedir(quien, 'POST', '/api/admin/publicar');
  }
  return r;
};
const version = async () =>
  Number((await panel.consultar('SELECT version FROM sitio'))[0]!['version']);
const estado = async (quien: Quien = 'editor') =>
  (await panel.pedir(quien, 'GET', '/api/admin/publicacion')).datos;
/** La compilación terminó con esa versión. */
const enLinea = async (numero?: number) => {
  panel.sitio.version = numero ?? (await version());
  return estado();
};
const primeraEnLinea = async () => {
  expect((await publicar('administrador')).datos.estado).toBe('publicando');
  await enLinea();
};
const hooks = () => panel.red.mock.calls.filter(([destino]) => String(destino) === HOOK).length;
const solicitudes = () => panel.consultar('SELECT version, estado FROM publicaciones ORDER BY id');
const cambiarAjustes = (horario: string) =>
  panel.consultar(
    "UPDATE contenido SET datos = json_set(datos, '$.horario', ?1) WHERE coleccion = 'ajustes'",
    [horario],
  );
const cambiarFamilia = (texto: string) =>
  panel.consultar("UPDATE contenido SET cuerpo = ?1 WHERE slug = 'familia'", [texto]);

/** Hace algo justo antes de que se ejecute la sentencia que registra la solicitud. */
function antesDeRegistrar(hacer: () => Promise<unknown>) {
  const bd = panel.env.BD!;
  panel.env.BD = {
    batch: (lista) => bd.batch(lista),
    prepare: (texto) => {
      const sentencia = bd.prepare(texto);
      if (!texto.includes('INSERT INTO publicaciones')) return sentencia;
      return {
        ...sentencia,
        bind: (...valores: unknown[]) => {
          const lista = sentencia.bind(...valores);
          return {
            ...lista,
            all: async <F>() => {
              await hacer();
              return lista.all<F>();
            },
          };
        },
      };
    },
  };
}

describe('lo reservado a quien administra', () => {
  const rechazado = async () => {
    const antes = { hooks: hooks(), solicitudes: await solicitudes() };
    const r = await publicar('editor');
    expect(r.estado, r.texto).toBe(403);
    expect(r.datos.mensaje).toMatch(/datos del estudio.*administra/i);
    expect(hooks()).toBe(antes.hooks);
    expect(await solicitudes()).toEqual(antes.solicitudes);
  };

  it('la primera publicación queda para quien administra', async () => {
    await rechazado();
    expect((await estado()).reservados).toBe(true);
    expect((await publicar('administrador')).datos.estado).toBe('publicando');
    expect(hooks()).toBe(1);
  });

  it('con datos del estudio pendientes no publica un editor y sí quien administra', async () => {
    await primeraEnLinea();
    expect((await estado()).reservados).toBe(false);
    await cambiarAjustes('Horario ficticio nuevo');
    expect((await estado()).reservados).toBe(true);
    await rechazado();
    expect((await publicar('administrador')).datos.estado).toBe('publicando');
    expect(hooks()).toBe(2);
  });

  it('ya aprobados, aunque aún no estén en línea, un editor publica lo suyo', async () => {
    await primeraEnLinea();
    await cambiarAjustes('Horario ficticio nuevo');
    await publicar('administrador');
    await cambiarFamilia('Texto ficticio del editor.');
    expect((await estado()).reservados).toBe(false);
    expect((await publicar('editor')).datos.estado).toBe('publicando');
    expect(hooks()).toBe(3);
  });

  it('un cambio en los datos del estudio entre la revisión y el registro no se cuela', async () => {
    await primeraEnLinea();
    await cambiarFamilia('Texto ficticio del editor.');
    antesDeRegistrar(() => cambiarAjustes('Guardado a mitad'));
    const r = await publicar('editor');
    expect(r.estado, r.texto).toBe(403);
    expect(hooks()).toBe(1);
    expect(await solicitudes()).toHaveLength(1);
  });

  it('cualquier cambio entre la revisión y el registro obliga a volver a publicar', async () => {
    await primeraEnLinea();
    await cambiarFamilia('Texto ficticio revisado.');
    antesDeRegistrar(() => cambiarFamilia('Sin revisar.'));
    const r = await publicar('administrador');
    expect(r.estado, r.texto).toBe(409);
    expect(r.datos.mensaje).toBe('El contenido cambió mientras se revisaba. Vuelve a publicar.');
    expect(hooks()).toBe(1);
    expect(await solicitudes()).toHaveLength(1);
  });

  it('dos solicitudes simultáneas llaman una sola vez al servicio', async () => {
    const respuestas = await Promise.all([publicar('administrador'), publicar('administrador')]);
    expect(respuestas.map((r) => r.datos.estado)).toEqual(['publicando', 'publicando']);
    expect(hooks()).toBe(1);
    expect(await solicitudes()).toHaveLength(1);
  });

  it('si el servicio falla la solicitud queda fallida y se puede reintentar', async () => {
    const base = panel.red.getMockImplementation()!;
    let fallar = true;
    panel.red.mockImplementation(async (destino, init) =>
      String(destino) === HOOK && fallar ? new Response('', { status: 500 }) : base(destino, init),
    );
    expect((await publicar('administrador')).estado).toBe(502);
    expect(await solicitudes()).toEqual([{ version: await version(), estado: 'fallida' }]);
    expect((await estado()).estado).toBe('pendiente');
    fallar = false;
    expect((await publicar('administrador')).datos.estado).toBe('publicando');
    expect((await solicitudes()).map((s) => s['estado'])).toEqual(['fallida', 'pedida']);
  });
});

describe('la compilación entrega la versión aprobada', () => {
  const compilar = async () => {
    const copia = await leerPublicado(panel.consultar);
    const de = (slug: string) => copia.entradas.find((e) => e.slug === slug);
    return { ...copia, de, slugs: copia.entradas.map((e) => e.slug).sort() };
  };
  const agregar = (slug: string, estadoEntrada: string) =>
    panel.consultar(
      `INSERT INTO contenido (coleccion, slug, estado, datos, cuerpo)
       VALUES ('areas', ?1, ?2, ?3, 'Texto ficticio.')`,
      [slug, estadoEntrada, JSON.stringify(AREA)],
    );

  it('sin ninguna aprobación lee el estado actual, que compila el propietario', async () => {
    await agregar('borrador', 'borrador');
    await cambiarFamilia('Estado actual.');
    const copia = await compilar();
    expect(copia.version).toBe(await version());
    expect(copia.de('familia')!.cuerpo).toBe('Estado actual.');
    expect(copia.slugs).not.toContain('borrador');
  });

  it('lo guardado después de aprobar no sale', async () => {
    await agregar('aprobada', 'publicado');
    await publicar('administrador');
    const aprobada = await version();
    await cambiarFamilia('Guardado después.');
    await cambiarAjustes('Guardado después');
    await agregar('posterior', 'publicado');
    await agregar('borrador', 'borrador');
    await panel.consultar("UPDATE contenido SET estado = 'oculto' WHERE slug = 'aprobada'");
    const copia = await compilar();
    expect(copia.version).toBe(aprobada);
    expect(copia.slugs).toEqual(['ajustes', 'aprobada', 'familia', 'portada']);
    expect(copia.de('familia')!.cuerpo).toBe('Texto ficticio.');
    expect(copia.de('ajustes')!.datos['horario']).toBe('Lunes a viernes');
  });

  it('una compilación sin nueva aprobación no saca los pendientes', async () => {
    await primeraEnLinea();
    const aprobada = await version();
    await cambiarFamilia('Pendiente.');
    await agregar('nueva', 'publicado');
    const copia = await compilar();
    expect(copia.version).toBe(aprobada);
    expect(copia.de('familia')!.cuerpo).toBe('Texto ficticio.');
    expect(copia.slugs).not.toContain('nueva');
  });

  it('solo consulta, así basta una clave de lectura', async () => {
    await primeraEnLinea();
    const hechas: string[] = [];
    await leerPublicado((texto, parametros) => {
      hechas.push(texto);
      return panel.consultar(texto, parametros?.map(String));
    });
    for (const texto of hechas) expect(texto.trimStart()).toMatch(/^SELECT /);
  });

  it('no se borra una entrada que la versión aprobada y pendiente todavía usa', async () => {
    await primeraEnLinea();
    await agregar('aprobada', 'publicado');
    await publicar('administrador');
    const ruta = '/api/admin/contenido/areas/aprobada';
    await panel.pedir('editor', 'POST', `${ruta}/papelera`, { json: { revision: 1 } });
    const borrar = () => panel.pedir('administrador', 'DELETE', ruta, { json: { revision: 2 } });
    const r = await borrar();
    expect(r.estado, r.texto).toBe(409);
    expect((await compilar()).slugs).toContain('aprobada');
    // Aprobado y puesto en línea el retiro, ya se puede.
    await publicar('editor');
    await enLinea();
    expect((await borrar()).estado).toBe(200);
  });

  it('un editor no logra cambiar los datos del estudio ni sus copias', async () => {
    const ajustes = '/api/admin/contenido/ajustes/ajustes';
    for (const [metodo, ruta] of [
      ['PUT', ajustes],
      ['DELETE', ajustes],
      ['POST', `${ajustes}/estado`],
      ['POST', `${ajustes}/duplicar`],
      ['POST', `${ajustes}/papelera`],
      ['POST', `${ajustes}/restaurar`],
      ['POST', `${ajustes}/historial/1/restaurar`],
      ['POST', '/api/admin/orden/ajustes'],
      ['POST', '/api/admin/cambios/ajustes/ajustes/descartar'],
      ['POST', '/api/admin/respaldo/restaurar/entrada'],
    ] as const) {
      const r = await panel.pedir('editor', metodo, ruta, { json: { revision: 1 } });
      expect(r.estado, `${metodo} ${ruta}`).toBe(403);
    }
    expect((await panel.pedir('editor', 'GET', FAMILIA)).estado).toBe(200);
  });
});
