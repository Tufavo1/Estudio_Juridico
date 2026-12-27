// Resumen, reportes y su descarga en CSV. Se suma en la base, para no gastar CPU en el Worker.

import { diaChile, sumarDias } from '../metricas/dia';
import { filas, iso, una, type Base, type Fila } from './base';
import { cabeceras, Rechazo, responder } from './http';
import { puede } from './permisos';
import { cambiosPendientes, type EntornoPublicacion } from './publicacion';
import type { Usuario } from './usuarios';

const SECCIONES = ['areas', 'equipo', 'articulos', 'testimonios', 'portada', 'ajustes'];
const MEDIDAS = {
  pagina: 'visitas',
  visitante: 'visitantes',
  consulta: 'consultas',
  whatsapp: 'whatsapp',
} as const;
type Totales = Record<(typeof MEDIDAS)[keyof typeof MEDIDAS], number>;

const porDiaYTipo = (bd: Base, desde: string, hasta: string) =>
  filas(
    bd,
    `SELECT dia, tipo, SUM(cantidad) AS n FROM metricas
     WHERE dia BETWEEN ?1 AND ?2 AND tipo IN ('pagina', 'visitante', 'consulta', 'whatsapp')
     GROUP BY dia, tipo`,
    desde,
    hasta,
  );

function sumar(lista: Fila[], vale: (dia: string) => boolean): Totales {
  const totales = { visitas: 0, visitantes: 0, consultas: 0, whatsapp: 0 };
  for (const fila of lista) {
    if (vale(String(fila['dia']))) {
      totales[MEDIDAS[fila['tipo'] as keyof typeof MEDIDAS]] += Number(fila['n']);
    }
  }
  return totales;
}

/** Primer día medido, o nulo si todavía no hay mediciones. */
async function medicionDesde(bd: Base) {
  const fila = await una(bd, "SELECT MIN(dia) AS dia FROM metricas WHERE tipo <> 'suceso'");
  return (fila!['dia'] as string | null) ?? null;
}

export async function resumen(bd: Base, env: EntornoPublicacion, origen: URL, usuario: Usuario) {
  const cambios = (await cambiosPendientes(bd, env, origen)).length;
  const conteo = await filas(
    bd,
    'SELECT coleccion, estado, COUNT(*) AS n FROM contenido GROUP BY coleccion, estado',
  );
  const contar = (estado: string, coleccion?: string) =>
    conteo
      .filter((f) => f['estado'] === estado && (!coleccion || f['coleccion'] === coleccion))
      .reduce((total, f) => total + Number(f['n']), 0);
  const hoy = diaChile();
  const semana = await porDiaYTipo(bd, sumarDias(hoy, -6), hoy);
  const { visitas, consultas } = sumar(semana, (dia) => dia === hoy);
  return responder(200, {
    contenido: {
      publicado: contar('publicado'),
      borrador: contar('borrador'),
      oculto: contar('oculto'),
      papelera: contar('papelera'),
    },
    porSeccion: SECCIONES.map((coleccion) => ({
      coleccion,
      publicado: contar('publicado', coleccion),
      borrador: contar('borrador', coleccion),
      oculto: contar('oculto', coleccion),
    })),
    cambios,
    hoy: { visitas, consultas },
    semana: sumar(semana, () => true),
    medicionDesde: await medicionDesde(bd),
    ...(puede(usuario.rol, 'administrar') && {
      actividad: await filas(
        bd,
        `SELECT id, correo, accion, objeto, ${iso('fecha')} AS fecha FROM actividad
         ORDER BY id DESC LIMIT 8`,
      ),
    }),
  });
}

// Los 20 primeros de cada lista. Los artículos salen de las mismas páginas vistas.
const LISTAS = `SELECT lista, clave, cantidad FROM (
  SELECT lista, clave, cantidad,
    ROW_NUMBER() OVER (PARTITION BY lista ORDER BY cantidad DESC, clave) AS puesto
  FROM (
    SELECT tipo AS lista, clave, SUM(cantidad) AS cantidad FROM metricas
    WHERE dia BETWEEN ?1 AND ?2 AND tipo IN ('pagina', 'origen', 'dispositivo', 'consulta')
    GROUP BY tipo, clave
    UNION ALL
    SELECT 'articulo', clave, SUM(cantidad) FROM metricas
    WHERE dia BETWEEN ?1 AND ?2 AND tipo = 'pagina' AND instr(clave, '/articulos/') = 1
    GROUP BY clave))
  WHERE puesto <= 20 ORDER BY lista, puesto`;

/** Días distintos de Chile en que entró cada persona. */
async function ingresos(bd: Base, desde: string) {
  // Agrupado por hora: el cambio de día en Chile siempre cae en una hora exacta.
  const horas = await filas(
    bd,
    `SELECT a.correo, COALESCE(u.nombre, '') AS nombre, substr(a.fecha, 1, 13) AS hora
     FROM actividad a LEFT JOIN usuarios u ON u.correo = a.correo
     WHERE a.accion = 'ingreso' AND a.fecha >= ?1 GROUP BY a.correo, hora`,
    desde,
  );
  const dias = new Map<string, string>();
  const personas = new Map<string, { nombre: string; dias: Set<string> }>();
  for (const fila of horas) {
    const hora = String(fila['hora']);
    const dia = dias.get(hora) ?? diaChile(Date.parse(`${hora.replace(' ', 'T')}:00:00Z`));
    dias.set(hora, dia);
    if (dia < desde) continue;
    const correo = String(fila['correo']);
    const persona = personas.get(correo) ?? { nombre: String(fila['nombre']), dias: new Set() };
    personas.set(correo, persona);
    persona.dias.add(dia);
  }
  return [...personas].map(([correo, { nombre, dias }]) => ({ correo, nombre, dias: dias.size }));
}

/** Entradas publicadas que se crearon o cambiaron dentro del período. */
async function publicaciones(bd: Base, desde: string) {
  const cambiadas = await filas(
    bd,
    `SELECT coleccion, ${iso('actualizado')} AS fecha FROM contenido
     WHERE estado = 'publicado' AND actualizado >= ?1`,
    desde,
  );
  const dentro = cambiadas.filter((f) => diaChile(Date.parse(String(f['fecha']))) >= desde);
  return {
    publicadas: dentro.length,
    porSeccion: SECCIONES.map((clave) => ({
      clave,
      cantidad: dentro.filter((f) => f['coleccion'] === clave).length,
    })).filter((seccion) => seccion.cantidad > 0),
  };
}

async function calcular(bd: Base, consulta: URLSearchParams) {
  const texto = consulta.get('dias');
  if (!['7', '30', '90'].includes(texto ?? '')) {
    throw new Rechazo(422, 'Elige 7, 30 o 90 días.');
  }
  const dias = Number(texto);
  const hasta = diaChile();
  const desde = sumarDias(hasta, 1 - dias);
  const lista = await porDiaYTipo(bd, sumarDias(desde, -dias), hasta);
  const tops = await filas(bd, LISTAS, desde, hasta);
  const top = (nombre: string) =>
    tops
      .filter((f) => f['lista'] === nombre)
      .map((f) => ({ clave: String(f['clave']), cantidad: Number(f['cantidad']) }));
  const porFecha = Map.groupBy(lista, (f) => String(f['dia']));
  return {
    desde,
    hasta,
    medicionDesde: await medicionDesde(bd),
    actual: sumar(lista, (dia) => dia >= desde),
    anterior: sumar(lista, (dia) => dia < desde),
    porDia: Array.from({ length: dias }, (_, i) => {
      const dia = sumarDias(desde, i);
      return { dia, ...sumar(porFecha.get(dia) ?? [], () => true) };
    }),
    paginas: top('pagina'),
    articulos: top('articulo'),
    procedencia: top('origen'),
    dispositivos: top('dispositivo'),
    materias: top('consulta'),
    publicaciones: await publicaciones(bd, desde),
  };
}

export async function reportes(bd: Base, consulta: URLSearchParams, usuario: Usuario) {
  const datos = await calcular(bd, consulta);
  return responder(200, {
    ...datos,
    ...(puede(usuario.rol, 'administrar') && { ingresos: await ingresos(bd, datos.desde) }),
  });
}

/** Entre comillas, y sin dejar que una planilla lo lea como fórmula. */
const celda = (valor: string | number) => {
  const texto = String(valor);
  return `"${(/^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto).replace(/"/g, '""')}"`;
};

export async function descargarCsv(bd: Base, consulta: URLSearchParams) {
  const d = await calcular(bd, consulta);
  const listas = [
    ['Página', d.paginas],
    ['Artículo', d.articulos],
    ['Procedencia', d.procedencia],
    ['Dispositivo', d.dispositivos],
    ['Materia', d.materias],
  ] as const;
  const tabla = [
    ['Día', 'Visitas', 'Visitantes', 'Consultas', 'WhatsApp'],
    ...d.porDia.map((f) => [f.dia, f.visitas, f.visitantes, f.consultas, f.whatsapp]),
    [],
    ['Lista', 'Dato', 'Cantidad'],
    ...listas.flatMap(([nombre, filas]) => filas.map((f) => [nombre, f.clave, f.cantidad])),
  ];
  // La marca inicial hace que Excel lea bien las tildes.
  return new Response(`\uFEFF${tabla.map((fila) => fila.map(celda).join(',')).join('\r\n')}\r\n`, {
    headers: {
      ...cabeceras(),
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="reporte-${d.desde}-${d.hasta}.csv"`,
    },
  });
}
