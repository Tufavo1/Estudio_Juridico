// Utilidades para ejecutar tareas en paralelo durante la verificación.

import { spawn } from 'node:child_process';

/** La mitad de los hilos, con un tope: cada grupo abre un servidor y navegadores. */
export const concurrencia = (hilos) => Math.max(1, Math.min(4, Math.floor(hilos / 2)));

export const contarPruebas = (salida) => Number(/^# tests (\d+)$/m.exec(salida)?.[1] ?? 0);

/** Corre las tareas con un máximo simultáneo. Cada una recibe un puesto libre, desde 0. */
export async function enParalelo(tareas, limite, correr) {
  const resultados = [];
  let siguiente = 0;
  const puesto = async (numero) => {
    while (siguiente < tareas.length) {
      const i = siguiente++;
      resultados[i] = await correr(tareas[i], numero);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limite, tareas.length) }, (_, n) => puesto(n)));
  return resultados;
}

/**
 * Devuelve la parte `i/N` de una lista. Cada elemento, del más pesado al más liviano, va a la parte
 * con menos carga. Así las partes duran parecido y conservan el orden de la lista.
 *
 * @param {string[]} lista
 * @param {string} parte Por ejemplo, "2/3".
 * @param {(elemento: string) => number} [peso]
 * @returns {string[]}
 */
export function repartir(lista, parte, peso = () => 1) {
  const [, numero, total] = (/^(\d+)\/(\d+)$/.exec(parte) ?? []).map(Number);
  if (!(numero >= 1 && numero <= total)) {
    throw new Error(`Parte no válida: "${parte}". Se espera i/N, con i entre 1 y N.`);
  }
  if (lista.length < total) {
    throw new Error(`Hay ${lista.length} grupos para ${total} partes: alguna quedaría sin grupos.`);
  }
  const partes = Array.from({ length: total }, () => ({ carga: 0, elementos: new Set() }));
  for (const elemento of [...lista].sort((a, b) => peso(b) - peso(a))) {
    const libre = partes.reduce((menor, otra) => (otra.carga < menor.carga ? otra : menor));
    libre.carga += peso(elemento);
    libre.elementos.add(elemento);
  }
  return lista.filter((elemento) => partes[numero - 1].elementos.has(elemento));
}

const activos = new Set();

// Cada tarea encabeza su propio grupo de procesos, así se cierran también sus hijos.
const cerrarGrupo = (pid) => {
  try {
    process.kill(-pid, 'SIGKILL');
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
};

export const detenerTodo = () => activos.forEach(cerrarGrupo);

/** Lanza un comando y devuelve si terminó bien, su salida y cuánto tardó. */
export function ejecutar({ nombre, comando, args, env = {} }) {
  const inicio = performance.now();
  return new Promise((listo) => {
    const proceso = spawn(comando, args, {
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...env },
    });
    let salida = '';
    const juntar = (parte) => (salida += parte);
    proceso.stdout.on('data', juntar);
    proceso.stderr.on('data', juntar);
    const terminar = (ok) => {
      activos.delete(proceso.pid);
      listo({ nombre, ok, salida, segundos: (performance.now() - inicio) / 1000 });
    };
    proceso.on('error', (error) => {
      salida += error.message;
      terminar(false);
    });
    // Lo que la tarea haya dejado abierto se cierra antes de esperar sus salidas.
    proceso.on('exit', () => cerrarGrupo(proceso.pid));
    proceso.on('close', (codigo) => terminar(codigo === 0));
    if (proceso.pid) activos.add(proceso.pid);
  });
}
