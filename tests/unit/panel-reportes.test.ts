// Resumen, reportes, CSV y fechas del panel.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { diaChile, sumarDias } from '../../src/lib/metricas/dia';
import { CUENTAS, montarPanel } from '../helpers/panel';

let panel: Awaited<ReturnType<typeof montarPanel>>;
beforeEach(async () => {
  panel = await montarPanel();
}, 60_000);
afterEach(() => panel?.cerrar());

const hoy = diaChile();
const medir = (dia: string, tipo: string, clave: string, cantidad: number) =>
  panel.consultar('INSERT INTO metricas VALUES (?1, ?2, ?3, ?4)', [dia, tipo, clave, cantidad]);
const pedir = async (quien: 'administrador' | 'editor' | 'lector', ruta: string) =>
  panel.pedir(quien, 'GET', ruta);
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;

async function datos() {
  await medir(hoy, 'pagina', '/', 5);
  await medir(hoy, 'pagina', '/articulos/nota', 3);
  await medir(hoy, 'visitante', '', 4);
  await medir(hoy, 'whatsapp', '', 2);
  await medir(hoy, 'consulta', 'familia', 1);
  await medir(hoy, 'origen', '=cmd.example', 1);
  await medir(hoy, 'dispositivo', 'movil', 6);
  await medir(hoy, 'suceso', '', 99);
  await medir(sumarDias(hoy, -3), 'pagina', '/', 2);
  await medir(sumarDias(hoy, -8), 'pagina', '/', 7);
}

describe('resumen', () => {
  it('sin mediciones lo dice en vez de inventar', async () => {
    const r = (await pedir('lector', '/api/admin/resumen')).datos;
    expect(r.medicionDesde).toBeNull();
    expect(r.hoy).toEqual({ visitas: 0, consultas: 0 });
    expect(r.contenido).toEqual({ publicado: 3, borrador: 0, oculto: 0, papelera: 0 });
    expect(r.porSeccion).toContainEqual({
      coleccion: 'areas',
      publicado: 1,
      borrador: 0,
      oculto: 0,
    });
    expect(r.porSeccion).toHaveLength(6);
    expect(r.cambios).toBe(3);
    expect(r.actividad).toBeUndefined();
  });

  it('suma hoy y los últimos siete días, y la actividad solo para quien administra', async () => {
    await datos();
    const r = (await pedir('administrador', '/api/admin/resumen')).datos;
    expect(r.medicionDesde).toBe(sumarDias(hoy, -8));
    expect(r.hoy).toEqual({ visitas: 8, consultas: 1 });
    expect(r.semana).toEqual({ visitas: 10, visitantes: 4, consultas: 1, whatsapp: 2 });
    expect(r.actividad.length).toBeGreaterThan(0);
    expect(r.actividad.length).toBeLessThanOrEqual(8);
    expect(r.actividad[0].fecha).toMatch(ISO);
  });
});

describe('reportes', () => {
  it('compara con el período anterior, con todos los días y las listas', async () => {
    await datos();
    const r = (await pedir('lector', '/api/admin/reportes?dias=7')).datos;
    expect(r).toMatchObject({ desde: sumarDias(hoy, -6), hasta: hoy });
    expect(r.actual).toEqual({ visitas: 10, visitantes: 4, consultas: 1, whatsapp: 2 });
    expect(r.anterior).toEqual({ visitas: 7, visitantes: 0, consultas: 0, whatsapp: 0 });
    expect(r.porDia).toHaveLength(7);
    expect(r.porDia[6]).toEqual({ dia: hoy, visitas: 8, visitantes: 4, consultas: 1, whatsapp: 2 });
    expect(r.porDia[0]).toMatchObject({ visitas: 0 });
    expect(r.paginas).toEqual([
      { clave: '/', cantidad: 7 },
      { clave: '/articulos/nota', cantidad: 3 },
    ]);
    expect(r.articulos).toEqual([{ clave: '/articulos/nota', cantidad: 3 }]);
    expect(r.procedencia).toEqual([{ clave: '=cmd.example', cantidad: 1 }]);
    expect(r.dispositivos).toEqual([{ clave: 'movil', cantidad: 6 }]);
    expect(r.materias).toEqual([{ clave: 'familia', cantidad: 1 }]);
    expect(r.publicaciones.publicadas).toBe(3);
    expect(r.publicaciones.porSeccion).toContainEqual({ clave: 'areas', cantidad: 1 });
    expect(r.ingresos).toBeUndefined();
  });

  it('cuenta los días distintos de ingreso, en hora de Chile', async () => {
    // Dos ingresos el mismo día de Chile y uno del día anterior.
    for (const fecha of ['now', 'now', '-1 day']) {
      await panel.consultar(
        "INSERT INTO actividad (correo, accion, fecha) VALUES (?1, 'ingreso', datetime('now', ?2))",
        [CUENTAS.editor, fecha === 'now' ? '+0 seconds' : fecha],
      );
    }
    const r = (await pedir('administrador', '/api/admin/reportes?dias=30')).datos;
    expect(r.porDia).toHaveLength(30);
    expect(r.ingresos).toContainEqual({ correo: CUENTAS.editor, nombre: '', dias: 2 });
  });

  it('anota el ingreso una vez por día de Chile', async () => {
    await pedir('editor', '/api/admin/sesion');
    await panel.consultar(
      "UPDATE usuarios SET ultimo_ingreso = datetime('now', '-1 day') WHERE correo = ?1",
      [CUENTAS.editor],
    );
    await pedir('editor', '/api/admin/sesion');
    await pedir('editor', '/api/admin/sesion');
    const filas = await panel.consultar(
      "SELECT 1 FROM actividad WHERE correo = ?1 AND accion = 'ingreso'",
      [CUENTAS.editor],
    );
    expect(filas).toHaveLength(2);
  });

  it.each(['', '?dias=0', '?dias=365', '?dias=7abc'])('rechaza el período %s', async (consulta) => {
    expect((await pedir('lector', `/api/admin/reportes${consulta}`)).estado).toBe(422);
  });

  it('descarga un CSV que una planilla no puede ejecutar', async () => {
    await datos();
    await medir(hoy, 'origen', '+1,"x".example', 1);
    const r = await pedir('lector', '/api/admin/reportes/csv?dias=7');
    expect(r.estado).toBe(200);
    expect(r.cabeceras.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(r.cabeceras.get('content-disposition')).toBe(
      `attachment; filename="reporte-${sumarDias(hoy, -6)}-${hoy}.csv"`,
    );
    expect(r.cabeceras.get('cache-control')).toBe('no-store');
    expect(r.texto).toContain('"Día","Visitas","Visitantes","Consultas","WhatsApp"');
    expect(r.texto).toContain(`"${hoy}","8","4","1","2"`);
    expect(r.texto).toContain(`"Procedencia","'=cmd.example","1"`);
    expect(r.texto).toContain(`"Procedencia","'+1,""x"".example","1"`);
    expect(r.texto).not.toMatch(/(^|,)"[=+@]/m);
  });
});

describe('fechas y medición del equipo', () => {
  it('entrega las fechas en ISO 8601 UTC', async () => {
    await panel.pedir('editor', 'POST', '/api/admin/contenido/areas/familia/estado', {
      json: { revision: 1, estado: 'oculto' },
    });
    const lista = (await pedir('administrador', '/api/admin/contenido?coleccion=areas')).datos;
    expect(lista.entradas[0].actualizado).toMatch(ISO);
    const historial = await pedir('editor', '/api/admin/contenido/areas/familia/historial');
    expect(historial.datos.versiones[0].creado).toMatch(ISO);
    const usuarios = (await pedir('administrador', '/api/admin/usuarios')).datos.usuarios;
    expect(usuarios[0].creado).toMatch(ISO);
    const actividad = (await pedir('administrador', '/api/admin/actividad')).datos.actividad;
    expect(actividad[0].fecha).toMatch(ISO);
  });

  it('marca el navegador que usa el panel para no contarlo', async () => {
    const r = await pedir('lector', '/api/admin/sesion');
    expect(r.cabeceras.get('set-cookie')).toBe(
      'sin_medir=1; Path=/api/visita; Max-Age=34560000; HttpOnly; Secure; SameSite=Strict',
    );
    const otra = await panel.pedir('extrano', 'GET', '/api/admin/sesion');
    expect(otra.cabeceras.get('set-cookie')).toBeNull();
  });
});
