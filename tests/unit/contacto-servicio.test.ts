// Pruebas de cómo se arma el servicio según el modo del sitio.

import { describe, expect, it, vi } from 'vitest';
import {
  crearAdaptadoresSimulados,
  PASE_SIMULADO,
} from '../../src/lib/contacto/adaptadores-simulados';
import { atenderContacto, noEncontrado, type Servicio } from '../../src/lib/contacto/servicio';

const valida = {
  nombre: 'Persona de prueba',
  correo: 'persona@example.com',
  tipo: 'familia',
  mensaje: 'Consulta de prueba para el servicio.',
  consentimiento: true,
  turnstileToken: PASE_SIMULADO,
};

// Solicitud y configuración de ejemplo.
const solicitud = (cambios: Record<string, unknown> = {}) =>
  new Request('https://sitio.test/api/contacto', {
    method: 'POST',
    headers: { origin: 'https://sitio.test', 'content-type': 'application/json' },
    body: JSON.stringify({ ...valida, ...cambios }),
  });

const servicio = (cambios: Partial<Servicio> = {}): Servicio => ({
  maqueta: true,
  leerOpciones: async () => ({ tipos: ['familia'], whatsapp: 'https://wa.me/56900000000' }),
  registrar: vi.fn(),
  ...cambios,
});

// Solo existen en la maqueta.
describe('adaptadores simulados', () => {
  it('RF-21 solo existen en modo maqueta', () => {
    expect(crearAdaptadoresSimulados(false)).toBeNull();
    expect(crearAdaptadoresSimulados(true)).not.toBeNull();
  });

  it('PU-09 el verificador simulado acepta solo su pase', async () => {
    const { verificarTurnstile } = crearAdaptadoresSimulados(true)!;
    const senal = new AbortController().signal;
    expect(await verificarTurnstile(PASE_SIMULADO, senal)).toBe(true);
    expect(await verificarTurnstile('otro', senal)).toBe(false);
  });

  it('RNF-16 el envío simulado no usa la red ni la consola', async () => {
    const red = vi.spyOn(globalThis, 'fetch');
    const consola = vi.spyOn(console, 'log');
    const { enviarCorreo } = crearAdaptadoresSimulados(true)!;
    await enviarCorreo({ nombre: 'x', tipo: 'otra', mensaje: 'y' }, new AbortController().signal);
    expect(red).not.toHaveBeenCalled();
    expect(consola).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

// Comportamiento completo y fallos al leer las opciones.
describe('servicio en el sitio', () => {
  it('RF-21 en la maqueta responde 200 a una consulta válida', async () => {
    expect((await atenderContacto(solicitud(), servicio())).status).toBe(200);
  });

  it('PA-07 responde 403 ante un pase distinto', async () => {
    const respuesta = await atenderContacto(solicitud({ turnstileToken: 'x' }), servicio());
    expect(respuesta.status).toBe(403);
  });

  it('usa como tipos las áreas publicadas y otra', async () => {
    expect((await atenderContacto(solicitud({ tipo: 'otra' }), servicio())).status).toBe(200);
    expect((await atenderContacto(solicitud({ tipo: 'penal' }), servicio())).status).toBe(400);
  });

  it('RF-21 fuera de la maqueta y sin adaptador real responde 502', async () => {
    const respuesta = await atenderContacto(solicitud(), servicio({ maqueta: false }));
    expect(respuesta.status).toBe(502);
    expect(await respuesta.json()).toMatchObject({ ok: false });
  });

  it('PU-12 si no puede leer las opciones responde 502 sin detalles', async () => {
    const leerOpciones = () => Promise.reject(new Error('detalle interno'));
    const respuesta = await atenderContacto(solicitud(), servicio({ leerOpciones }));
    expect(respuesta.status).toBe(502);
    expect(await respuesta.text()).not.toContain('detalle interno');
  });

  it('una ruta desconocida de la API responde 404 con encabezados', () => {
    const respuesta = noEncontrado();
    expect(respuesta.status).toBe(404);
    expect(respuesta.headers.get('x-content-type-options')).toBe('nosniff');
    expect(respuesta.headers.get('cache-control')).toBe('no-store');
  });
});
