// CPU de las rutas más pesadas del panel, con el Worker compilado y una base local. Uso: npm run
// build && node tests/cpu-panel.mjs [repeticiones]
// Mide este computador. Sirve para comparar rutas y cambios, no reemplaza las métricas de
// Cloudflare. El plan gratuito permite 10 ms de CPU por solicitud.

import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, cpus, loadavg, tmpdir } from 'node:os';
import { join } from 'node:path';
import { Miniflare } from 'miniflare';
import sharp from 'sharp';
import { opciones, prepararBase, token } from './helpers/panel-compilado.mjs';

const EN_FRIO = Number(process.argv[2] ?? 40);
const EN_CALIENTE = 100;
const PREVIAS = 30;

/** Imagen ficticia de ruido con un peso cercano al pedido. */
async function imagen(bytes) {
  let [bajo, alto] = [1, 100];
  let mejor;
  const crudo = Buffer.from(Array.from({ length: 900 * 600 * 3 }, () => Math.random() * 255));
  while (bajo <= alto) {
    const calidad = Math.floor((bajo + alto) / 2);
    const archivo = await sharp(crudo, { raw: { width: 900, height: 600, channels: 3 } })
      .jpeg({ quality: calidad })
      .toBuffer();
    if (archivo.length <= bytes) {
      mejor = archivo;
      bajo = calidad + 1;
    } else alto = calidad - 1;
  }
  return mejor;
}

const grande = await imagen(400 * 1024);
const huella = createHash('sha256').update(grande).digest('hex').slice(0, 16);
const json = (metodo, cuerpo) => ({
  method: metodo,
  body: JSON.stringify(cuerpo),
  headers: { 'Content-Type': 'application/json' },
});

const CASOS = {
  Sesión: ['/api/admin/sesion'],
  Resumen: ['/api/admin/resumen'],
  'Lista de artículos': ['/api/admin/contenido?coleccion=articulos'],
  'Cambios sin publicar': ['/api/admin/cambios'],
  'Biblioteca de imágenes': ['/api/admin/imagenes'],
  'Publicar, revisar un grupo': ['/api/admin/publicar', json('POST', {})],
  [`Subir ${Math.round(grande.length / 1024)} KB`]: [
    '/api/admin/imagenes?nombre=ficticia&alt=ficticia',
    { method: 'POST', body: grande, headers: { 'Content-Type': 'image/jpeg' } },
  ],
  [`Restaurar ${Math.round(grande.length / 1024)} KB`]: [
    '/api/admin/respaldo/restaurar/imagen',
    json('POST', {
      ruta: `panel/ficticia-${huella}.jpg`,
      alt: 'Imagen ficticia',
      archivos: [{ datos: grande.toString('base64') }],
    }),
  ],
};

/** Conecta el perfilador de workerd. */
async function perfilador(mf) {
  const base = await mf.getInspectorURL();
  const lista = await (await fetch(new URL('/json', base.href.replace('ws', 'http')))).json();
  const socket = new WebSocket(lista[0].webSocketDebuggerUrl);
  await new Promise((listo, falla) => {
    socket.onopen = listo;
    socket.onerror = () => falla(new Error('No se pudo abrir el perfilador.'));
  });
  let siguiente = 0;
  const espera = new Map();
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    const pendiente = espera.get(id);
    if (error) pendiente?.falla(new Error(error.message));
    else pendiente?.listo(result);
  };
  const enviar = (method, params = {}) =>
    new Promise((listo, falla) => {
      espera.set(++siguiente, { listo, falla });
      socket.send(JSON.stringify({ id: siguiente, method, params }));
    });
  await enviar('Profiler.enable');
  await enviar('Profiler.setSamplingInterval', { interval: 100 });
  return { enviar, cerrar: () => socket.close() };
}

/** Milisegundos de trabajo del Worker entre el inicio y el fin del perfil. */
function activos({ nodes, samples, timeDeltas }) {
  const inactivos = new Set(
    nodes
      .filter((n) => ['(idle)', '(program)', '(root)'].includes(n.callFrame.functionName))
      .map((n) => n.id),
  );
  // La espera se junta en un solo intervalo largo, así que cada muestra activa vale lo normal.
  const orden = timeDeltas.filter((d) => d > 0).sort((a, b) => a - b);
  const paso = orden[Math.floor(orden.length / 2)] ?? 0;
  return (samples.filter((id) => !inactivos.has(id)).length * paso) / 1000;
}

const resumen = (valores) => {
  const orden = [...valores].sort((a, b) => a - b);
  const en = (parte) => orden[Math.min(orden.length - 1, Math.ceil(orden.length * parte) - 1)];
  return [en(0.5), en(0.95), en(0.99)].map((v) => v.toFixed(1));
};

/** Una solicitud medida. Falla si la respuesta no es correcta, para no medir un error. */
async function medir(mf, perfil, [ruta, pedido = {}]) {
  await perfil.enviar('Profiler.start');
  const inicio = performance.now();
  const respuesta = await mf.dispatchFetch(`https://estudio.example${ruta}`, {
    ...pedido,
    headers: {
      'cf-access-jwt-assertion': token(),
      Origin: 'https://estudio.example',
      'X-Panel': '1',
      'Sec-Fetch-Site': 'same-origin',
      ...pedido.headers,
    },
  });
  const cuerpo = await respuesta.text();
  const espera = performance.now() - inicio;
  const { profile } = await perfil.enviar('Profiler.stop');
  if (!respuesta.ok) throw new Error(`${ruta}: ${respuesta.status} ${cuerpo.slice(0, 200)}`);
  return { cpu: activos(profile), espera };
}

console.log(
  `${cpus()[0].model}, ${availableParallelism()} hilos, carga ${loadavg()[0].toFixed(1)}`,
);
const filas = {};
for (const [nombre, caso] of Object.entries(CASOS)) {
  const carpeta = mkdtempSync(join(tmpdir(), 'cpu-'));
  try {
    const frio = [];
    const caliente = [];
    for (let i = 0; i < EN_FRIO; i++) {
      const mf = new Miniflare(opciones(carpeta, { inspectorPort: 0 }));
      try {
        await prepararBase(mf, { migrada: i > 0 });
        const perfil = await perfilador(mf);
        frio.push(await medir(mf, perfil, caso));
        if (i === EN_FRIO - 1) {
          for (let j = 0; j < PREVIAS; j++) await medir(mf, perfil, caso);
          for (let j = 0; j < EN_CALIENTE; j++) caliente.push(await medir(mf, perfil, caso));
        }
        perfil.cerrar();
      } finally {
        await mf.dispose();
      }
    }
    const [m, p95, p99] = resumen(frio.map((x) => x.cpu));
    const [cm, c95, c99] = resumen(caliente.map((x) => x.cpu));
    const [em, e95, e99] = resumen(caliente.map((x) => x.espera));
    filas[nombre] = {
      'frío mediana': m,
      'frío p95': p95,
      'frío p99': p99,
      'caliente mediana': cm,
      'caliente p95': c95,
      'caliente p99': c99,
      'latencia mediana': em,
      'latencia p95': e95,
      'latencia p99': e99,
    };
  } finally {
    rmSync(carpeta, { recursive: true, force: true, maxRetries: 3 });
  }
}
console.table(filas);
