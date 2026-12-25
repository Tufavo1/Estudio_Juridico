// Pruebas de las preferencias de accesibilidad y del script que las aplica antes del primer
// pintado.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLAVE, normalizar, serializar } from '../../src/lib/accesibilidad';

const script = readFileSync('public/preferencias-accesibilidad.js', 'utf8');

/** Ejecuta el script de `public/` contra un documento y un almacenamiento de mentira. */
function aplicar(guardado: string | null | 'falla') {
  const dataset: Record<string, string> = {};
  const lecturas: string[] = [];
  const almacen = {
    getItem(clave: string) {
      lecturas.push(clave);
      if (guardado === 'falla') throw new Error('sin acceso');
      return guardado;
    },
  };
  new Function('document', 'localStorage', script)({ documentElement: { dataset } }, almacen);
  return { dataset, lecturas };
}

// Lectura, guardado y coincidencia con el script público.
describe('preferencias de accesibilidad', () => {
  it('guarda todo bajo una sola clave', () => {
    expect(CLAVE).toBe('preferencias-accesibilidad');
    expect(script).toContain(`'${CLAVE}'`);
  });

  it('ignora lo que no es válido y lo que es igual al valor por defecto', () => {
    expect(normalizar(null)).toEqual({});
    expect(normalizar('no es json')).toEqual({});
    expect(normalizar('[1,2]')).toEqual({});
    expect(normalizar('{"texto":"999","contraste":"bajo","otra":"x"}')).toEqual({});
    expect(normalizar('{"texto":"100"}')).toEqual({});
    expect(normalizar('{"texto":"150","contraste":"alto","foco":"fuerte"}')).toEqual({
      texto: '150',
      contraste: 'alto',
      foco: 'fuerte',
    });
  });

  it('no guarda nada cuando todo está en sus valores por defecto', () => {
    expect(serializar({})).toBeNull();
    expect(serializar({ texto: '125', subrayado: 'enlaces' })).toBe(
      '{"texto":"125","subrayado":"enlaces"}',
    );
  });

  it('el script de public/ aplica las mismas reglas que la biblioteca', () => {
    const casos = [
      '{"texto":"175","contraste":"alto","espaciado":"lectura","subrayado":"enlaces","animaciones":"detenidas","foco":"fuerte"}',
      '{"texto":"100"}',
      '{"texto":"999","foco":"fuerte"}',
      '{"contraste":"bajo"}',
      'basura',
      '[]',
      '',
      null,
    ];
    for (const caso of casos) {
      expect(aplicar(caso).dataset).toEqual(normalizar(caso));
    }
  });

  it('el script no falla si el almacenamiento no está disponible', () => {
    expect(aplicar('falla').dataset).toEqual({});
  });

  it('el script solo lee la clave de preferencias', () => {
    expect(aplicar('{}').lecturas).toEqual([CLAVE]);
  });
});
