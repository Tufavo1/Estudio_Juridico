// Revisa los archivos versionados y todo el historial. Uso: npm run secretos
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { buscarSecretos } from './secretos.mjs';

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
// Trae sumas de integridad y no puede llevar claves propias.
const EXCLUIDOS = ['package-lock.json'];

const hallazgos = [];
// Un archivo borrado sin confirmar sigue en el índice: no tiene contenido y el historial se revisa abajo.
const archivos = git('ls-files', '-z')
  .split('\0')
  .filter((ruta) => ruta && !EXCLUIDOS.includes(ruta) && existsSync(ruta));
for (const ruta of archivos) {
  if (/(^|\/)\.(env|dev\.vars)(\.|$)/.test(ruta)) hallazgos.push(`${ruta}: archivo de claves`);
  for (const { linea, tipo } of buscarSecretos(readFileSync(ruta, 'utf8'))) {
    hallazgos.push(`${ruta}:${linea}: ${tipo}`);
  }
}

const historial = git(
  'log',
  '--all',
  '-p',
  '--no-color',
  '--',
  '.',
  ...EXCLUIDOS.map((ruta) => `:(exclude)${ruta}`),
);
for (const { linea, tipo } of buscarSecretos(historial)) {
  hallazgos.push(`historial, línea ${linea} de git log -p: ${tipo}`);
}

const commits = git('rev-list', '--all', '--count').trim();
console.log(`Revisados ${archivos.length} archivos y ${commits} commits.`);
if (hallazgos.length > 0) {
  console.error(hallazgos.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Sin claves detectadas.');
}
