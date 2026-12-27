// Editor de texto y vista previa: se entiende el Markdown sin convertirlo nunca en HTML.

import { describe, expect, it } from 'vitest';
import {
  alternarCita,
  alternarCursiva,
  alternarNegrita,
  alternarLista,
  alternarTitulo,
  analizar,
  enlaceSeguro,
  insertarEnlace,
} from '../../src/panel/logica/markdown';

describe('lectura', () => {
  it('separa títulos, párrafos y listas', () => {
    const bloques = analizar('## Uno\n\nHola\nmundo\n\n- a\n- b\n\n1. c\n\n### Dos\n> cita');
    expect(bloques.map((b) => b.tipo)).toEqual([
      'titulo',
      'parrafo',
      'lista',
      'lista',
      'titulo',
      'cita',
    ]);
    expect(bloques[2]).toMatchObject({
      ordenada: false,
      puntos: [[{ texto: 'a' }], [{ texto: 'b' }]],
    });
    expect(bloques[3]).toMatchObject({ ordenada: true });
    expect(bloques[4]).toMatchObject({ nivel: 3 });
  });

  it('reconoce negrita, cursiva y enlaces', () => {
    const [parrafo] = analizar('Es **muy** *claro* y [aquí](/contacto).');
    expect(parrafo).toMatchObject({
      trozos: [
        { texto: 'Es ' },
        { fuerte: [{ texto: 'muy' }] },
        { texto: ' ' },
        { enfasis: [{ texto: 'claro' }] },
        { texto: ' y ' },
        { enlace: '/contacto', trozos: [{ texto: 'aquí' }] },
        { texto: '.' },
      ],
    });
  });

  it('el HTML y los enlaces peligrosos quedan como texto', () => {
    const [a, b] = analizar('<img src=x onerror=alert(1)>\n\n[malo](javascript:alert(1))');
    expect(a).toEqual({ tipo: 'parrafo', trozos: [{ texto: '<img src=x onerror=alert(1)>' }] });
    expect(JSON.stringify(b)).not.toContain('"enlace"');
  });

  it('respeta las barras de escape', () => {
    expect(analizar('\\*no\\*')[0]).toMatchObject({ trozos: [{ texto: '*no*' }] });
  });

  it.each([
    ['https://a.cl', true],
    ['/areas', true],
    ['mailto:a@estudio.example', true],
    ['tel:+56911111111', true],
    ['javascript:alert(1)', false],
    ['data:text/html,x', false],
    ['//otro.example', false],
    ['/\\otro.example', false],
  ])('enlace %s', (destino, vale) => {
    expect(enlaceSeguro(destino)).toBe(vale);
  });
});

describe('barra de formato', () => {
  it('pone y quita negrita en lo seleccionado', () => {
    const puesto = alternarNegrita('hola mundo', 5, 10);
    expect(puesto).toEqual({ texto: 'hola **mundo**', inicio: 7, fin: 12 });
    expect(alternarNegrita(puesto.texto, 7, 12).texto).toBe('hola mundo');
  });

  it('sin selección deja un ejemplo marcado para escribir encima', () => {
    const r = alternarNegrita('', 0, 0);
    expect(r.texto.slice(r.inicio, r.fin)).toBe('texto en negrita');
  });

  it('pone y quita cursiva sin comerse la negrita', () => {
    const puesto = alternarCursiva('hola mundo', 5, 10);
    expect(puesto).toEqual({ texto: 'hola *mundo*', inicio: 6, fin: 11 });
    expect(alternarCursiva(puesto.texto, 6, 11).texto).toBe('hola mundo');
    expect(alternarCursiva('**uno**', 2, 5).texto).toBe('***uno***');
    expect(alternarCursiva('***uno***', 3, 6).texto).toBe('**uno**');
    const vacio = alternarCursiva('', 0, 0);
    expect(vacio.texto.slice(vacio.inicio, vacio.fin)).toBe('texto en cursiva');
  });

  it('convierte las líneas en cita y las devuelve', () => {
    const puesto = alternarCita('uno\ndos', 0, 7);
    expect(puesto.texto).toBe('> uno\n> dos');
    expect(alternarCita(puesto.texto, puesto.inicio, puesto.fin).texto).toBe('uno\ndos');
  });

  it('convierte la línea en título y la devuelve', () => {
    const puesto = alternarTitulo('uno\ndos', 5, 5, 2);
    expect(puesto.texto).toBe('uno\n## dos');
    expect(alternarTitulo(puesto.texto, 7, 7, 2).texto).toBe('uno\ndos');
    expect(alternarTitulo(puesto.texto, 7, 7, 3).texto).toBe('uno\n### dos');
  });

  it('arma listas con las líneas elegidas', () => {
    expect(alternarLista('a\nb', 0, 3, false).texto).toBe('- a\n- b');
    expect(alternarLista('a\nb', 0, 3, true).texto).toBe('1. a\n2. b');
    expect(alternarLista('- a\n- b', 0, 7, false).texto).toBe('a\nb');
  });

  it('inserta un enlace con el texto elegido', () => {
    expect(insertarEnlace('ver aquí', 4, 8, '/contacto').texto).toBe('ver [aquí](/contacto)');
  });
});
