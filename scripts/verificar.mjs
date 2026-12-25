// Verificación completa. Uso: npm run verificar
// Con `e2e` como argumento corre solo las pruebas en navegador, sobre la compilación existente.
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { concurrencia, contarPruebas, detenerTodo, ejecutar, enParalelo } from './tareas.mjs';

// Cuántas tareas corren a la vez y desde qué puerto.
const LIMITE = concurrencia(availableParallelism());
const PRIMER_PUERTO = 4329;
// Van primero las más largas, para que no queden solas al final. Las demás se agregan solas.
const LARGAS = ['limites', 'formulario', 'paginas', 'accesibilidad', 'contenido-invalido', 'panel'];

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

// Con `npm run`, npm informa dónde está su script y se ejecuta con el mismo Node. Así no depende
// de `npm.cmd`, que en Windows no se puede lanzar sin shell.
const npmCli = process.env.npm_execpath;
// Describe la ejecución de un script de package.json.
const npm = (script) => ({
  nombre: script,
  comando: npmCli ? process.execPath : 'npm',
  args: [...(npmCli ? [npmCli] : []), 'run', '--silent', script],
});

// Un grupo por cada archivo de pruebas en navegador, ordenado por duración.
const pruebas = readdirSync('tests/e2e')
  .filter((archivo) => archivo.endsWith('.test.mjs'))
  .map((archivo) => archivo.replace('.test.mjs', ''));
const posicion = (nombre) => (LARGAS.indexOf(nombre) + 1 || LARGAS.length + 1) - 1;
const grupos = pruebas
  .sort((a, b) => posicion(a) - posicion(b))
  .map((nombre) => ({
    nombre: `e2e ${nombre}`,
    comando: process.execPath,
    args: ['--test', '--test-reporter=tap', `tests/e2e/${nombre}.test.mjs`],
  }));

// Etapas: revisiones de código, compilación y pruebas sobre lo compilado.
const soloNavegador = process.argv[2] === 'e2e';
const etapas = soloNavegador
  ? [grupos]
  : [
      ['format:check', 'lint', 'check', 'test:coverage', 'secretos', 'auditoria'].map(npm),
      [npm('build')],
      [...grupos, npm('test:api')],
    ];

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
