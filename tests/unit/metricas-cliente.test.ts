// El sitio solo avisa una visita o un clic cuando la persona permitió medir.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serializar } from '../../src/lib/consentimiento';
import { avisarWhatsapp, CLAVE_DIA, medirVisita, olvidar } from '../../src/lib/metricas/cliente';
import { diaChile } from '../../src/lib/metricas/dia';

const guardado = new Map<string, string>();
const beacon = vi.fn<(destino: string, cuerpo: Blob) => boolean>(() => true);
const red = vi.fn<typeof fetch>(async () => new Response(null));
const permitir = (analisis: boolean) =>
  guardado.set('consentimiento-cookies', serializar({ analisis, externo: false }, new Date()));
const enviados = () =>
  Promise.all(beacon.mock.calls.map(async ([, cuerpo]) => JSON.parse(await cuerpo.text())));

beforeEach(() => {
  guardado.clear();
  beacon.mockClear();
  red.mockClear();
  vi.stubGlobal('localStorage', {
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => guardado.set(clave, valor),
    removeItem: (clave: string) => guardado.delete(clave),
  });
  vi.stubGlobal('navigator', { sendBeacon: beacon });
  vi.stubGlobal('location', { pathname: '/areas', host: 'estudio.example' });
  vi.stubGlobal('document', { referrer: 'https://buscador.example/busqueda?q=secreto' });
  vi.stubGlobal('innerWidth', 390);
  vi.stubGlobal('fetch', red);
});
afterEach(() => vi.unstubAllGlobals());

describe('medición en el navegador', () => {
  it('sin permiso no envía ni guarda nada', () => {
    for (const analisis of [undefined, false]) {
      if (analisis === false) permitir(false);
      medirVisita();
      avisarWhatsapp();
    }
    expect(beacon).not.toHaveBeenCalled();
    expect(red).not.toHaveBeenCalled();
    expect(guardado.has(CLAVE_DIA)).toBe(false);
  });

  it('envía solo el dominio de procedencia y marca el día, sin identificador', async () => {
    permitir(true);
    medirVisita();
    medirVisita();
    expect(await enviados()).toEqual([
      { tipo: 'visita', ruta: '/areas', procedencia: 'buscador.example', ancho: 390, nuevo: true },
      { tipo: 'visita', ruta: '/areas', procedencia: 'buscador.example', ancho: 390, nuevo: false },
    ]);
    expect(guardado.get(CLAVE_DIA)).toBe(diaChile());
    expect(beacon.mock.calls[0]![0]).toBe('/api/visita');
    olvidar();
    expect(guardado.has(CLAVE_DIA)).toBe(false);
  });

  it('sin sendBeacon usa fetch que sobrevive al cambio de página, y un fallo no se nota', async () => {
    permitir(true);
    vi.stubGlobal('navigator', {});
    red.mockRejectedValueOnce(new Error('sin red'));
    avisarWhatsapp();
    expect(red).toHaveBeenCalledWith(
      '/api/visita',
      expect.objectContaining({ method: 'POST', keepalive: true }),
    );
  });
});
