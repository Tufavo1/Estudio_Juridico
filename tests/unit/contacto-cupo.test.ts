// Tope general de envíos para cuidar la cuota de correo: 20 por hora y 80 por día, sin IP.

import { SITIO } from '../../src/lib/sitio';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { contactoEnWorker } from '../../src/lib/contacto/ruta';
import { tomarCupo } from '../../src/lib/contacto/cupo';
import { crearD1 } from '../helpers/d1.mjs';

let base: Awaited<ReturnType<typeof crearD1>>;
beforeAll(async () => {
  base = await crearD1();
}, 60_000);
afterAll(() => base.cerrar());
beforeEach(() => base.consultar('DELETE FROM envios'));

const contar = async () => (await base.consultar('SELECT COUNT(*) AS n FROM envios'))[0]!['n'];
const INICIO = Date.UTC(2026, 0, 10, 12);
const HORA = 3_600_000;

// La clave pública se fija al compilar, y aquí se cambia a mano.
const publica = vi.hoisted(() => ({ clave: '' }));
vi.mock('../../src/lib/contacto/clave-sitio', () => ({
  get CLAVE_SITIO() {
    return publica.clave;
  },
}));

describe('cupo de envíos', () => {
  it('deja 20 por hora y vuelve a dejar cuando pasa', async () => {
    for (let i = 0; i < 20; i += 1) expect(await tomarCupo(base.db, INICIO + i)).toBe(true);
    expect(await tomarCupo(base.db, INICIO + 1000)).toBe(false);
    expect(await contar()).toBe(20);
    expect(await tomarCupo(base.db, INICIO + HORA + 1000)).toBe(true);
  });

  it('deja 80 por día y borra lo de hace más de 24 horas', async () => {
    for (let hora = 0; hora < 4; hora += 1) {
      for (let i = 0; i < 20; i += 1) await tomarCupo(base.db, INICIO + hora * 2 * HORA);
    }
    expect(await tomarCupo(base.db, INICIO + 10 * HORA)).toBe(false);
    expect(await tomarCupo(base.db, INICIO + 24 * HORA + 1000)).toBe(true);
    expect(await contar()).toBe(61);
  });

  it('cuenta de forma atómica', async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 35 }, () => tomarCupo(base.db, INICIO)),
    );
    expect(respuestas.filter(Boolean)).toHaveLength(20);
  });
});

const CONSULTA = {
  nombre: 'Persona Ficticia',
  correo: 'persona@estudio.example',
  tipo: 'familia',
  mensaje: 'Consulta ficticia para probar el cupo.',
  consentimiento: true,
  turnstileToken: 'pase-simulado',
};
const ASSETS = {
  fetch: async () => Response.json({ tipos: ['familia'], whatsapp: 'https://wa.me/56900000000' }),
};
const enviar = (bd: unknown, json: object = CONSULTA) => {
  const url = new URL('https://estudio.example/api/contacto');
  const solicitud = new Request(url, {
    method: 'POST',
    headers: { origin: url.origin, 'content-type': 'application/json' },
    body: JSON.stringify(json),
  });
  return contactoEnWorker(solicitud, url, { ASSETS, ...(!!bd && { BD: bd }) } as never);
};

describe('el formulario con el cupo', () => {
  beforeAll(() => vi.spyOn(console, 'log').mockImplementation(() => {}));

  it('al pasar el tope responde 429, lo explica y ofrece WhatsApp', async () => {
    for (let i = 0; i < 20; i += 1) expect((await enviar(base.db)).status).toBe(200);
    const r = await enviar(base.db);
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({
      ok: false,
      errores: { general: expect.stringMatching(/WhatsApp/) },
      whatsapp: 'https://wa.me/56900000000',
    });
  });

  it('solo cuentan las consultas válidas y verificadas', async () => {
    await enviar(base.db, { ...CONSULTA, nombre: '' });
    await enviar(base.db, { ...CONSULTA, turnstileToken: 'falso' });
    await enviar(base.db, { ...CONSULTA, sitio_web: 'robot' });
    expect(await contar()).toBe(0);
  });

  it('sin base, o si la base falla, el contacto sigue como hoy', async () => {
    const rota = {
      prepare: () => {
        throw new Error('sin tabla');
      },
    };
    for (const bd of [undefined, rota]) expect((await enviar(bd)).status).toBe(200);
  });

  it('con el correo real no llama a Resend una vez agotado', async () => {
    // El correo real exige Turnstile, así que la verificación falsa aprueba y se cuenta aparte.
    publica.clave = 'clave-publica-falsa';
    const resend = vi.fn(async () => Response.json({ id: 'x' }));
    const { hostname } = new URL(SITIO.url);
    vi.stubGlobal('fetch', async (direccion: string) =>
      String(direccion).includes('/siteverify')
        ? Response.json({ success: true, hostname, action: 'contacto' })
        : resend(),
    );
    await base.consultar(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 20)
       INSERT INTO envios SELECT unixepoch() FROM n`,
    );
    const url = new URL('https://estudio.example/api/contacto');
    const r = await contactoEnWorker(
      new Request(url, {
        method: 'POST',
        headers: { origin: url.origin, 'content-type': 'application/json' },
        body: JSON.stringify(CONSULTA),
      }),
      url,
      {
        ASSETS,
        BD: base.db,
        RESEND_API_KEY: 'x',
        CORREO_DESTINO: 'd@estudio.example',
        TURNSTILE_SECRETO: 'secreto-falso-de-turnstile',
      } as never,
    );
    vi.unstubAllGlobals();
    publica.clave = '';
    expect(r.status).toBe(429);
    expect(resend).not.toHaveBeenCalled();
  });
});
