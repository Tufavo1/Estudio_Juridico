import { spawn } from 'node:child_process';
import { setTimeout as esperar } from 'node:timers/promises';

const PUERTO = 4329;
export const URL_BASE = `http://127.0.0.1:${PUERTO}`;

const responde = () =>
  fetch(URL_BASE).then(
    (respuesta) => respuesta.ok,
    () => false,
  );

/** Levanta `astro preview` sobre la última compilación y devuelve cómo detenerlo. */
export async function iniciarVistaPrevia() {
  if (await responde()) {
    throw new Error(`El puerto ${PUERTO} ya está ocupado. No se probará un servidor ajeno.`);
  }

  const proceso = spawn(
    process.execPath,
    ['node_modules/astro/bin/astro.mjs', 'preview', '--host', '127.0.0.1', '--port', `${PUERTO}`],
    // La variable impide que Astro se pase a segundo plano y quede sin dueño.
    { stdio: 'inherit', env: { ...process.env, ASTRO_PREVIEW_BACKGROUND: '1' } },
  );
  const detener = () => proceso.kill();

  for (let intento = 0; intento < 100; intento += 1) {
    if (proceso.exitCode !== null) break;
    if (await responde()) return detener;
    await esperar(200);
  }
  detener();
  throw new Error('La vista previa no respondió. Ejecutar antes `npm run build`.');
}
