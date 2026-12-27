// Métricas propias: se cuenta sin identificar a nadie, con topes y por día de Chile.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { contactoEnWorker } from '../../src/lib/contacto/ruta';
import { contar } from '../../src/lib/metricas/contar';
import { diaChile, restarMeses, sumarDias } from '../../src/lib/metricas/dia';
import { crearD1 } from '../helpers/d1.mjs';

const astro = vi.hoisted(() => vi.fn(async () => new Response('astro')));
vi.mock('@astrojs/cloudflare/handler', () => ({ handle: astro }));
const { default: worker } = await import('../../src/worker');

let base: Awaited<ReturnType<typeof crearD1>>;
beforeAll(async () => {
  base = await crearD1();
}, 60_000);
afterAll(() => base.cerrar());
beforeEach(async () => {
  await base.consultar('DELETE FROM metricas');
  await base.consultar('DELETE FROM envios');
});

describe('día de Chile', () => {
  it.each([
    ['en verano, justo antes de medianoche', '2026-01-01T02:59:59Z', '2025-12-31'],
    ['en verano, a medianoche', '2026-01-01T03:00:00Z', '2026-01-01'],
    ['en invierno, antes de medianoche', '2026-07-01T03:59:59Z', '2026-06-30'],
    ['en invierno, a medianoche', '2026-07-01T04:00:00Z', '2026-07-01'],
    ['al atrasar el reloj la hora repetida sigue en el día', '2026-04-05T03:30:00Z', '2026-04-04'],
    ['después del atraso', '2026-04-05T04:00:00Z', '2026-04-05'],
    ['antes de adelantar el reloj', '2026-09-06T03:59:59Z', '2026-09-05'],
    ['al adelantarlo', '2026-09-06T04:00:00Z', '2026-09-06'],
  ])('%s', (_nombre, momento, dia) => {
    expect(diaChile(Date.parse(momento))).toBe(dia);
  });

  it('suma días y resta meses sin depender de la hora', () => {
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(restarMeses('2026-03-31', 13)).toBe('2025-02-28');
    expect(restarMeses('2026-12-25', 13)).toBe('2025-11-25');
  });
});

const ORIGEN = 'https://estudio.example';
const PAGINAS = ['/', '/areas', '/areas/familia', '/articulos/nota', '/404', '/500'];
const env = () => ({
  BD: base.db,
  ASSETS: {
    fetch: async (url: URL) =>
      url.pathname === '/contacto-opciones.json'
        ? Response.json({ tipos: ['familia'], whatsapp: null })
        : new Response(null, { status: PAGINAS.includes(url.pathname) ? 200 : 404 }),
  },
});
const NAVEGADOR = 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0';

async function visita(
  json: unknown,
  cabeceras: Record<string, string> = {},
  { metodo = 'POST', entorno = env() as object } = {},
) {
  const r = await worker.fetch(
    new Request(`${ORIGEN}/api/visita`, {
      method: metodo,
      headers: {
        origin: ORIGEN,
        'user-agent': NAVEGADOR,
        'content-type': 'application/json',
        ...cabeceras,
      },
      body: metodo === 'GET' ? null : typeof json === 'string' ? json : JSON.stringify(json),
    }),
    entorno as never,
    {} as never,
  );
  expect(r.status).toBe(204);
  expect(await r.text()).toBe('');
  expect(r.headers.get('cache-control')).toBe('no-store');
}
const guardado = async () =>
  (await base.consultar('SELECT dia, tipo, clave, cantidad FROM metricas ORDER BY tipo, clave'))
    .filter((f) => f['tipo'] !== 'suceso')
    .map((f) => `${f['tipo']} ${f['clave']} ${f['cantidad']}`.replace('  ', ' '));
const VISITA = { tipo: 'visita', ruta: '/areas/familia' };

describe('POST /api/visita', () => {
  it('cuenta la página, el visitante del día, la procedencia y el dispositivo', async () => {
    await visita({ ...VISITA, nuevo: true, procedencia: 'WWW.Buscador.example', ancho: 390 });
    await visita({ ...VISITA, ancho: 800 });
    await visita({ tipo: 'visita', ruta: '/', ancho: 1440, procedencia: 'estudio.example' });
    await visita({ tipo: 'whatsapp', ruta: '/' });
    expect(await guardado()).toEqual([
      'dispositivo escritorio 1',
      'dispositivo movil 1',
      'dispositivo tableta 1',
      'origen buscador.example 1',
      'pagina / 1',
      'pagina /areas/familia 2',
      'visitante 1',
      'whatsapp 1',
    ]);
    const [fila] = await base.consultar('SELECT dia FROM metricas LIMIT 1');
    expect(fila!['dia']).toBe(diaChile());
    expect(astro).not.toHaveBeenCalled();
  });

  it.each([
    ['una página que no existe', { ...VISITA, ruta: '/inventada' }],
    ['el panel', { ...VISITA, ruta: '/admin' }],
    ['un archivo', { ...VISITA, ruta: '/robots.txt' }],
    ['la página de error', { ...VISITA, ruta: '/404' }],
    ['una dirección con datos', { ...VISITA, ruta: '/areas?correo=a@b.example' }],
    ['un tipo desconocido', { ...VISITA, tipo: 'consulta' }],
    ['algo que no es un objeto', '[1]'],
    ['un JSON roto', '{'],
    ['un cuerpo grande', { ...VISITA, relleno: 'x'.repeat(2000) }],
  ])('no cuenta %s', async (_nombre, json) => {
    await visita(json);
    expect(await guardado()).toEqual([]);
  });

  it.each([
    ['otro origen', { origin: 'https://otro.example' }],
    ['un robot', { 'user-agent': 'Googlebot/2.1' }],
    ['un navegador automático', { 'user-agent': 'Mozilla/5.0 HeadlessChrome/140.0' }],
    ['un programa sin nombre', { 'user-agent': '' }],
    ['un navegador donde se usó el panel', { cookie: 'a=1; sin_medir=1' }],
  ])('no cuenta %s', async (_nombre, cabeceras) => {
    await visita(VISITA, cabeceras);
    expect(await guardado()).toEqual([]);
  });

  it('responde igual con otro método o sin base', async () => {
    await visita(VISITA, {}, { metodo: 'GET' });
    await visita(VISITA, {}, { entorno: { ASSETS: env().ASSETS } });
    expect(await guardado()).toEqual([]);
  });

  it('solo guarda dominios normales', async () => {
    for (const procedencia of [
      'https://buscador.example/?q=persona',
      '192.168.0.1',
      'localhost',
      'a b.example',
      `${'a'.repeat(120)}.example`,
    ]) {
      await visita({ ...VISITA, procedencia });
    }
    expect((await guardado()).filter((f) => f.startsWith('origen'))).toEqual([]);
  });

  it('no guarda ni registra IP, agente ni identificadores', async () => {
    const espia = vi.spyOn(console, 'log');
    const errores = vi.spyOn(console, 'error');
    await visita({ ...VISITA, nuevo: true }, { 'cf-connecting-ip': '203.0.113.9' });
    const todo = JSON.stringify(await base.consultar('SELECT * FROM metricas'));
    expect(todo).not.toMatch(/203\.0\.113|Mozilla|Firefox/);
    expect(espia).not.toHaveBeenCalled();
    expect(errores).not.toHaveBeenCalled();
  });

  it('cada día admite un máximo de sucesos y de valores distintos', async () => {
    for (let i = 0; i < 100; i += 1) await contar(base.db, [['origen', `s${i}.example`]]);
    await contar(base.db, [['origen', 'uno-mas.example']]);
    await contar(base.db, [['origen', 's0.example']]);
    const filas = await guardado();
    expect(filas).toHaveLength(100);
    expect(filas).toContain('origen s0.example 2');
    await base.consultar("UPDATE metricas SET cantidad = 5000 WHERE tipo = 'suceso'");
    await visita(VISITA);
    expect((await guardado()).filter((f) => f.startsWith('pagina'))).toEqual([]);
  }, 30_000);

  it('borra lo que tiene más de 13 meses al primer suceso del día', async () => {
    const viejo = sumarDias(restarMeses(diaChile(), 13), -1);
    const limite = restarMeses(diaChile(), 13);
    await base.consultar(
      "INSERT INTO metricas VALUES (?1, 'pagina', '/', 1), (?2, 'pagina', '/', 1)",
      [viejo, limite],
    );
    await visita(VISITA);
    const dias = (await base.consultar('SELECT DISTINCT dia FROM metricas ORDER BY dia')).map(
      (f) => f['dia'],
    );
    expect(dias).toEqual([limite, diaChile()]);
  });
});

describe('consultas', () => {
  const enviar = (json: object) => {
    const url = new URL(`${ORIGEN}/api/contacto`);
    return contactoEnWorker(
      new Request(url, {
        method: 'POST',
        headers: { origin: ORIGEN, 'content-type': 'application/json' },
        body: JSON.stringify(json),
      }),
      url,
      env() as never,
    );
  };

  it('se cuentan al aceptarse, solo con su materia', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const consulta = {
      nombre: 'Persona Ficticia',
      correo: 'persona@estudio.example',
      tipo: 'familia',
      mensaje: 'Texto reservado de la consulta.',
      consentimiento: true,
      turnstileToken: 'pase-simulado',
    };
    expect((await enviar(consulta)).status).toBe(200);
    await enviar({ ...consulta, nombre: '' });
    await enviar({ ...consulta, sitio_web: 'robot' });
    expect(await guardado()).toEqual(['consulta familia 1']);
    expect(JSON.stringify(await base.consultar('SELECT * FROM metricas'))).not.toMatch(
      /Persona|reservado|estudio\.example/,
    );
  });
});
