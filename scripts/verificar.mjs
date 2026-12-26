// Verificación completa. Uso: npm run verificar
// Con argumentos corre solo una porción, y así la integración continua la reparte en trabajos:
//   codigo         revisiones de código y pruebas unitarias
//   navegador i/N  compila y corre la parte i de las N en que se dividen las pruebas en navegador
//   e2e            solo las pruebas en navegador, sobre la compilación existente
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  concurrencia,
  contarPruebas,
  detenerTodo,
  ejecutar,
  enParalelo,
  repartir,
} from './tareas.mjs';

// Cuántas tareas corren a la vez y desde qué puerto.
const LIMITE = concurrencia(availableParallelism());
const PRIMER_PUERTO = 4329;
// Segundos que tarda cada archivo largo en la integración continua, de mayor a menor. Sirven para
// correr primero los más largos y repartirlos parejo. Los que no figuran se agregan solos al final.
const LARGAS = {
  rediseno: 226,
  'pantalla-publicacion': 143,
  paginas: 92,
  limites: 88,
  formulario: 73,
  'origen-d1': 66,
  muestra: 61,
  'pantalla-layout': 59,
  'referencias-d1': 53,
  'pantalla-accesibilidad': 52,
  paleta: 50,
  indexacion: 47,
  'error-servidor': 46,
  accesibilidad: 45,
  'panel-a-sitio': 44,
  preferencias: 42,
  avif: 41,
  panel: 40,
  'pantalla-ux': 37,
  turnstile: 31,
  'pantalla-navegacion': 31,
};
// Peso supuesto para un archivo que no figura en la lista.
const CORTA = 20;

// Con `npm run`, npm informa dónde está su script y se ejecuta con el mismo Node. Así no depende
// de `npm.cmd`, que en Windows no se puede lanzar sin shell.
const npmCli = process.env.npm_execpath;
// Describe la ejecución de un script de package.json.
const npm = (script) => ({
  nombre: script,
  comando: npmCli ? process.execPath : 'npm',
  args: [...(npmCli ? [npmCli] : []), 'run', '--silent', script],
});

// Un archivo de pruebas en navegador es un grupo. Quedan ordenados por duración.
const peso = (nombre) => LARGAS[nombre] ?? CORTA;
const archivos = readdirSync('tests/e2e')
  .filter((archivo) => archivo.endsWith('.test.mjs'))
  .map((archivo) => archivo.replace('.test.mjs', ''))
  .sort((a, b) => peso(b) - peso(a));
const grupo = (nombre) => ({
  nombre: `e2e ${nombre}`,
  comando: process.execPath,
  args: ['--test', '--test-reporter=tap', `tests/e2e/${nombre}.test.mjs`],
});

// Etapas: revisiones de código, compilación y pruebas sobre lo compilado.
const codigo = ['format:check', 'lint', 'check', 'test:coverage', 'secretos', 'auditoria'].map(npm);
// Las pruebas del servicio van una sola vez, en la última parte.
const navegadorEnParte = (parte) => {
  const nombres = repartir(archivos, parte, peso);
  const [numero, total] = parte.split('/');
  const api = numero === total ? [npm('test:api')] : [];
  return [[npm('build')], [...nombres.map(grupo), ...api]];
};
const [modo, parte] = process.argv.slice(2);
const modos = {
  todo: () => [codigo, ...navegadorEnParte('1/1')],
  codigo: () => [codigo],
  navegador: () => navegadorEnParte(parte),
  e2e: () => [archivos.map(grupo)],
};
if (!Object.hasOwn(modos, modo ?? 'todo')) {
  throw new Error(`Argumento no válido: "${modo}". Se admite codigo, navegador i/N o e2e.`);
}
const etapas = modos[modo ?? 'todo']();

// Las pruebas trabajan en una carpeta temporal propia, que se borra al salir aunque se interrumpan.
const temporal = mkdtempSync(join(tmpdir(), 'verificar-'));
const limpiar = () => {
  detenerTodo();
  rmSync(temporal, { recursive: true, force: true, maxRetries: 3 });
};
for (const [senal, codigo] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
]) {
  process.on(senal, () => {
    limpiar();
    process.exit(codigo);
  });
}

/** De lo que salió bien basta el resumen. De lo que falló se muestra todo. */
function resumen({ nombre, ok, salida }) {
  if (!ok) return salida.trimEnd();
  const utiles =
    {
      'test:coverage': /Test Files|Tests |Statements|Branches|Functions|Lines /,
      check: /^- \d+/,
      secretos: /Revisados|claves/,
      auditoria: /vulnerabilities|Auditoría/,
      'test:api': /requests │|assertions │/,
    }[nombre] ?? /^# (tests|pass|fail) /;
  return salida
    .split('\n')
    .filter((linea) => utiles.test(linea))
    .join('\n');
}

// Ejecuta las etapas y se detiene en la primera que falle.
const inicio = performance.now();
let navegador = 0;
const fallidas = [];
try {
  for (const etapa of etapas) {
    const hechas = await enParalelo(etapa, LIMITE, async (tarea, puesto) => {
      // Cada puesto usa dos puertos, uno para la vista previa y otro para el desarrollo.
      const env = { PUERTO_PRUEBAS: String(PRIMER_PUERTO + puesto * 2), TMPDIR: temporal };
      const hecha = await ejecutar({ ...tarea, env });
      console.log(
        `\n== ${hecha.nombre}: ${hecha.ok ? 'correcto' : 'FALLÓ'} (${hecha.segundos.toFixed(1)} s)`,
      );
      console.log(resumen(hecha));
      return hecha;
    });
    for (const hecha of hechas) {
      if (hecha.nombre.startsWith('e2e ')) navegador += contarPruebas(hecha.salida);
      if (!hecha.ok) fallidas.push(hecha.nombre);
    }
    if (fallidas.length > 0) break;
  }
} finally {
  limpiar();
}

// Resumen final y código de salida para la integración continua.
console.log(`\nPruebas en navegador: ${navegador}. Simultáneas: ${LIMITE}.`);
console.log(`Total: ${((performance.now() - inicio) / 1000).toFixed(1)} s.`);
console.log(fallidas.length ? `FALLÓ: ${fallidas.join(', ')}` : 'Todo correcto.');
process.exitCode = fallidas.length ? 1 : 0;
