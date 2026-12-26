// Pruebas del ejecutor de tareas de la verificación.

import { setTimeout as esperar } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import {
  concurrencia,
  contarPruebas,
  ejecutar,
  enParalelo,
  repartir,
} from '../../scripts/tareas.mjs';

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

// Reparto de los grupos de navegador entre los trabajos de la integración continua.
describe('reparto en partes', () => {
  const lista = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const partes = (n: number, peso?: (nombre: string) => number) =>
    Array.from({ length: n }, (_, i) => repartir(lista, `${i + 1}/${n}`, peso));

  it('entre todas las partes suman la lista completa, sin repetidos ni partes vacías', () => {
    for (const n of [1, 2, 3, 7]) {
      const hechas = partes(n);
      expect(hechas.every((parte) => parte.length > 0)).toBe(true);
      expect(hechas.flat().sort()).toEqual(lista);
    }
  });

  it('equilibra por peso y conserva el orden de la lista', () => {
    const pesos: Record<string, number> = { a: 10, b: 6, c: 5, d: 4, e: 3, f: 1, g: 1 };
    const hechas = partes(2, (nombre) => pesos[nombre]!);
    expect(
      hechas.map((parte) => parte.reduce((suma: number, x: string) => suma + pesos[x]!, 0)),
    ).toEqual([15, 15]);
    for (const parte of hechas) expect(parte).toEqual([...parte].sort());
  });

  it('rechaza una parte que no existe', () => {
    for (const parte of ['0/3', '4/3', 'texto', '1/0', '1.5/3', '', undefined]) {
      expect(() => repartir(lista, parte!)).toThrow(/Parte no válida/);
    }
  });

  it('falla si alguna parte quedaría sin grupos', () => {
    expect(() => repartir(['a', 'b'], '1/3')).toThrow(/sin grupos/);
  });
});
