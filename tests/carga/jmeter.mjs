// Carga con JMeter contra la vista previa local. Uso:
// npm run build && JMETER_HOME=/ruta/apache-jmeter node tests/carga/jmeter.mjs [-Jhilos=600 ...]
// Mide este computador, con el servidor y el generador a la vez. No dice nada de la capacidad del
// sitio en Cloudflare.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, cpus } from 'node:os';
import { join } from 'node:path';

// Puerto propio y archivo de resultados.
const PUERTO = 4451;
const RESULTADOS = 'reports/jmeter.jtl';

const instalacion = process.env.JMETER_HOME;
if (!instalacion) throw new Error('Falta JMETER_HOME, la carpeta donde está instalado JMeter.');

// El ayudante lee el puerto al cargarse.
process.env.PUERTO_PRUEBAS = String(PUERTO);
const { iniciarVistaPrevia } = await import('../helpers/servidor.mjs');

/** Campos de una línea CSV, con comillas dobles para los que llevan comas. */
// Lee cada línea del CSV que escribe JMeter.
const campos = (linea) =>
  [...linea.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(([, v]) =>
    v.replace(/^"|"$/g, '').replaceAll('""', '"'),
  );

// Levanta la vista previa y ejecuta el plan de JMeter sin interfaz.
mkdirSync('reports/mediciones', { recursive: true });
rmSync(RESULTADOS, { force: true });
// El registro del servidor se guarda en memoria para que no llene la pantalla.
const salida = [];
const detener = await iniciarVistaPrevia({ salida });
let codigo;
try {
  codigo = await new Promise((listo, fallo) => {
    spawn(
      join(instalacion, 'bin', 'jmeter'),
      [
        '-n',
        '-t',
        'tests/carga/plan.jmx',
        '-l',
        RESULTADOS,
        '-j',
        'reports/jmeter.log',
        `-Jpuerto=${PUERTO}`,
        ...process.argv.slice(2),
      ],
      { stdio: 'inherit' },
    )
      .on('error', fallo)
      .on('close', listo);
  });
} finally {
  detener();
}

// Una fila por línea: los mensajes de fallo de este plan no llevan saltos.
// Resume los resultados: solicitudes, percentiles y errores.
const [cabecera, ...filas] = readFileSync(RESULTADOS, 'utf8').trim().split('\n').map(campos);
const columna = (nombre) => cabecera.indexOf(nombre);
const muestras = filas
  .filter((f) => f.length >= cabecera.length)
  .map((f) => ({
    inicio: Number(f[columna('timeStamp')]),
    ms: Number(f[columna('elapsed')]),
    paso: f[columna('label')],
    codigo: f[columna('responseCode')],
    bien: f[columna('success')] === 'true',
  }));

const tiempos = muestras.map((m) => m.ms).sort((a, b) => a - b);
const percentil = (p) => tiempos[Math.ceil((p / 100) * tiempos.length) - 1];
const desde = muestras.reduce((min, m) => Math.min(min, m.inicio), Infinity);
const hasta = muestras.reduce((max, m) => Math.max(max, m.inicio + m.ms), 0);
const errores = muestras.filter((m) => !m.bien);
const tipos = {};
for (const { paso, codigo: estado } of errores) {
  tipos[`${paso}: ${estado}`] = (tipos[`${paso}: ${estado}`] ?? 0) + 1;
}
const informe = {
  equipo: `${cpus()[0].model.trim()}, ${availableParallelism()} hilos`,
  opciones: process.argv.slice(2),
  solicitudes: muestras.length,
  segundos: Math.round((hasta - desde) / 1000),
  porSegundo: Math.round(muestras.length / ((hasta - desde) / 1000)),
  p50: percentil(50),
  p95: percentil(95),
  p99: percentil(99),
  errores: errores.length,
  tiposDeError: tipos,
};
writeFileSync('reports/mediciones/jmeter.json', JSON.stringify(informe, null, 2));
console.log(informe);
if (codigo !== 0 || muestras.length === 0 || errores.length > 0) process.exitCode = 1;
