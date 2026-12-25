// Levanta y detiene los servidores de prueba.

import { spawn } from 'node:child_process';
import { setTimeout as esperar } from 'node:timers/promises';

// `npm run verificar` da puertos distintos a cada grupo de pruebas que corre a la vez.
// Puertos propios, para no chocar con el servidor de desarrollo habitual.
const PUERTO = Number(process.env.PUERTO_PRUEBAS ?? 4329);
export const URL_BASE = `http://127.0.0.1:${PUERTO}`;
export const URL_DESARROLLO = `http://127.0.0.1:${PUERTO + 1}`;

// Comprueba si ya hay un servidor contestando.
const responde = (url) =>
  fetch(url).then(
    (respuesta) => respuesta.ok,
    () => false,
  );

// Con `salida` se junta lo que el servidor escribe, para revisar sus registros.
async function iniciar(comando, base, { salida, raiz = process.cwd() } = {}) {
  if (await responde(base)) {
    throw new Error(`${base} ya está ocupado. No se probará un servidor ajeno.`);
  }

  const { port } = new URL(base);
  const proceso = spawn(
    process.execPath,
    // Sin --ignore-lock Astro admite un solo servidor por proyecto, y los grupos corren a la vez.
    [
      'node_modules/astro/bin/astro.mjs',
      comando,
      '--host',
      '127.0.0.1',
      '--port',
      port,
      '--ignore-lock',
    ],
    {
      cwd: raiz,
      stdio: ['ignore', salida ? 'pipe' : 'ignore', salida ? 'pipe' : 'inherit'],
      // Las variables impiden que Astro se pase a segundo plano y quede sin dueño.
      env: { ...process.env, ASTRO_PREVIEW_BACKGROUND: '1', ASTRO_DEV_BACKGROUND: '1' },
    },
  );
  for (const canal of [proceso.stdout, proceso.stderr]) {
    canal?.on('data', (parte) => salida.push(String(parte)));
  }
  const detener = () => proceso.kill();

  for (let intento = 0; intento < 150; intento += 1) {
    if (proceso.exitCode !== null) break;
    if (await responde(base)) return detener;
    await esperar(200);
  }
  detener();
  throw new Error(`\`astro ${comando}\` no respondió en ${base}.`);
}

/** Sirve la última compilación en el runtime de Workers. Requiere `npm run build`. */
/** Con `raiz` sirve una copia del proyecto en vez del repositorio. */
export const iniciarVistaPrevia = (opciones) => iniciar('preview', URL_BASE, opciones);

export async function iniciarDesarrollo(opciones) {
  const detener = await iniciar('dev', URL_DESARROLLO, opciones);
  // La primera visita hace que Vite prepare dependencias y recargue.
  for (const ruta of ['/muestra', '/keystatic']) await fetch(URL_DESARROLLO + ruta);
  await esperar(1500);
  return detener;
}
