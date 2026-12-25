// Carga breve contra la vista previa local. Uso: npm run build && node tests/carga.mjs
// Mide este computador con el servidor y el generador a la vez. No dice nada de la capacidad del
// sitio publicado y no debe apuntarse a Cloudflare.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Agent, request } from 'node:http';
import { availableParallelism, cpus } from 'node:os';
import { iniciarVistaPrevia, URL_BASE } from './helpers/servidor.mjs';

// Intensidad y duración de la prueba.
const CONEXIONES = 50;
const SEGUNDOS = 20;

// Consulta de ejemplo que se envía una y otra vez.
const cuerpo = JSON.stringify({
  nombre: 'Persona de prueba',
  correo: 'persona@example.com',
  tipo: 'familia',
  mensaje: 'Consulta de prueba de carga.',
  consentimiento: true,
  turnstileToken: 'pase-simulado',
});
const { hostname, port } = new URL(URL_BASE);
const agent = new Agent({ keepAlive: true, maxSockets: CONEXIONES });

// Envía una solicitud y mide cuánto tarda la respuesta.
const pedir = () =>
  new Promise((listo) => {
    const inicio = performance.now();
    const terminar = (estado) => listo({ estado, ms: performance.now() - inicio });
    const pedido = request(
      {
        hostname,
        port,
        agent,
        method: 'POST',
        path: '/api/contacto',
        timeout: 10_000,
        headers: {
          Origin: URL_BASE,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(cuerpo),
        },
      },
      (respuesta) => respuesta.resume().on('end', () => terminar(respuesta.statusCode)),
    );
    pedido.on('timeout', () => pedido.destroy(new Error('tiempo')));
    pedido.on('error', (error) => terminar(error.message));
    pedido.end(cuerpo);
  });

// El registro del servidor se guarda en memoria para que no llene la pantalla.
const detener = await iniciarVistaPrevia({ salida: [] });
const resultados = [];
const inicio = performance.now();
try {
  const hasta = inicio + SEGUNDOS * 1000;
  await Promise.all(
    Array.from({ length: CONEXIONES }, async () => {
      while (performance.now() < hasta) resultados.push(await pedir());
    }),
  );
} finally {
  agent.destroy();
  detener();
}

// Percentiles (p50, p95, p99) y errores para el informe.
const tiempos = resultados.map((r) => r.ms).sort((a, b) => a - b);
const percentil = (p) => Math.round(tiempos[Math.ceil((p / 100) * tiempos.length) - 1]);
const errores = resultados.filter((r) => r.estado !== 200);
const informe = {
  equipo: `${cpus()[0].model.trim()}, ${availableParallelism()} hilos`,
  conexiones: CONEXIONES,
  segundos: Math.round((performance.now() - inicio) / 1000),
  solicitudes: resultados.length,
  porSegundo: Math.round(resultados.length / SEGUNDOS),
  p50: percentil(50),
  p95: percentil(95),
  p99: percentil(99),
  errores: errores.length,
  tiposDeError: [...new Set(errores.map((r) => r.estado))],
};
mkdirSync('reports/mediciones', { recursive: true });
writeFileSync('reports/mediciones/carga-local.json', JSON.stringify(informe, null, 2));
console.log(informe);
if (errores.length > 0) process.exitCode = 1;
