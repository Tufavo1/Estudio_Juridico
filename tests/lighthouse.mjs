// Lighthouse móvil sobre la compilación. Uso: npm run build && node tests/lighthouse.mjs
// Con `--sin-maqueta` mide una compilación temporal con maqueta en false, para ver el SEO que
// tendrá el sitio publicado. No se envía ningún informe.
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { crearCopia } from './helpers/copia.mjs';
import { prepararPublicacion } from './helpers/publicable.mjs';
import { iniciarVistaPrevia, URL_BASE } from './helpers/servidor.mjs';

// Versión fija de Lighthouse, repeticiones y rutas medidas.
const VERSION = '13.9.1';
const CORRIDAS = 3;
const CATEGORIAS = ['performance', 'accessibility', 'best-practices', 'seo'];
const RUTAS = [
  '/',
  '/areas/familia',
  '/articulos/articulo-de-ejemplo-1',
  '/contacto',
  '/equipo/socio-a',
  '/equipo',
];

// Con la opción indicada se compila una copia como si fuera el sitio publicado.
const sinMaqueta = process.argv.includes('--sin-maqueta');
let copia;
if (sinMaqueta) {
  copia = crearCopia();
  prepararPublicacion(copia);
  copia.compilar();
}

const carpeta = mkdtempSync(join(tmpdir(), 'lighthouse-'));
const detener = await iniciarVistaPrevia(copia && { raiz: copia.raiz });
const mediana = (valores) => [...valores].sort((a, b) => a - b)[Math.floor(valores.length / 2)];

// Ejecuta una medición y extrae puntajes y métricas Web Vitals (LCP, CLS, TBT).
async function medir(ruta) {
  const salida = join(carpeta, 'informe.json');
  await promisify(execFile)('npx', [
    '--yes',
    `lighthouse@${VERSION}`,
    URL_BASE + ruta,
    '--quiet',
    '--no-enable-error-reporting',
    `--only-categories=${CATEGORIAS.join(',')}`,
    '--chrome-flags=--headless=new',
    '--output=json',
    `--output-path=${salida}`,
  ]);
  const informe = JSON.parse(readFileSync(salida, 'utf8'));
  return {
    ...Object.fromEntries(
      CATEGORIAS.map((c) => [c, Math.round(informe.categories[c].score * 100)]),
    ),
    lcp: Math.round(informe.audits['largest-contentful-paint'].numericValue),
    cls: Number(informe.audits['cumulative-layout-shift'].numericValue.toFixed(3)),
    tbt: Math.round(informe.audits['total-blocking-time'].numericValue),
    fallas: CATEGORIAS.flatMap((c) =>
      informe.categories[c].auditRefs
        .filter(({ id, weight }) => weight > 0 && (informe.audits[id].score ?? 1) < 0.9)
        .map(({ id }) => id),
    ),
  };
}

// Se informa la mediana de varias corridas, menos sensible a un valor raro.
const resumen = [];
try {
  for (const ruta of RUTAS) {
    const corridas = [];
    for (let i = 0; i < CORRIDAS; i += 1) corridas.push(await medir(ruta));
    const claves = [...CATEGORIAS, 'lcp', 'cls', 'tbt'];
    resumen.push({
      ruta,
      ...Object.fromEntries(claves.map((k) => [k, mediana(corridas.map((c) => c[k]))])),
      fallas: [...new Set(corridas.flatMap((c) => c.fallas))],
      corridas,
    });
  }
} finally {
  detener();
  copia?.eliminar();
  rmSync(carpeta, { recursive: true, force: true });
}

mkdirSync('reports/mediciones', { recursive: true });
const nombre = sinMaqueta ? 'lighthouse-temporal-sin-maqueta' : 'lighthouse';
writeFileSync(`reports/mediciones/${nombre}.json`, JSON.stringify(resumen, null, 2));
console.log(
  `Lighthouse ${VERSION}, móvil, mediana de ${CORRIDAS}. Chrome ${execFileSync('google-chrome', ['--version'], { encoding: 'utf8' }).trim()}.`,
);
const columnas = ['ruta', ...CATEGORIAS, 'lcp', 'cls', 'tbt'];
console.table(resumen, columnas);
for (const { ruta, fallas } of resumen) if (fallas.length) console.log(ruta, fallas.join(', '));
