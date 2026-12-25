// Pruebas del ejecutor de tareas de la verificación.

import { setTimeout as esperar } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { concurrencia, contarPruebas, ejecutar, enParalelo } from '../../scripts/tareas.mjs';

// Tarea que corre un trozo de código con Node.
const node = (codigo: string) => ({
  nombre: codigo,
  comando: process.execPath,
  args: ['-e', codigo],
});

// Paralelismo, resultados y cierre de procesos.
describe('tareas de la verificación', () => {
  it('limita la concurrencia según el equipo', () => {
    expect([1, 2, 4, 8, 16, 64].map(concurrencia)).toEqual([1, 1, 2, 4, 4, 4]);
  });

  it('corre todas sin pasar el límite y entrega un puesto distinto a las simultáneas', async () => {
    const enUso = new Set<number>();
    let maximo = 0;
    const hechas = await enParalelo([1, 2, 3, 4, 5], 2, async (tarea: number, puesto: number) => {
      expect(enUso.has(puesto)).toBe(false);
      enUso.add(puesto);
      maximo = Math.max(maximo, enUso.size);
      await esperar(5);
      enUso.delete(puesto);
      return tarea * 10;
    });
    expect(hechas).toEqual([10, 20, 30, 40, 50]);
    expect(maximo).toBe(2);
  });

  it('informa el resultado y la salida de cada proceso', async () => {
    const bien = await ejecutar(node("console.log('hola')"));
    expect([bien.ok, bien.salida.trim()]).toEqual([true, 'hola']);
    const mal = await ejecutar(node("console.error('roto'); process.exit(3)"));
    expect([mal.ok, mal.salida.trim()]).toEqual([false, 'roto']);
  });

  it('no deja vivos los procesos que abre una tarea', async () => {
    const { salida } = await ejecutar(
      node(
        "const h = require('child_process').spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore' }); h.unref(); console.log(h.pid)",
      ),
    );
    await esperar(200);
    expect(() => process.kill(Number(salida), 0)).toThrow();
  });

  it('cuenta las pruebas del resumen de node', () => {
    expect(contarPruebas('# tests 12\n# pass 11\n')).toBe(12);
    expect(contarPruebas('sin resumen')).toBe(0);
  });
});
