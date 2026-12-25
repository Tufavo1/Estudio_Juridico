// Pruebas del detector de promesas de resultados.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { detectarFrasesProhibidas } from '../../src/lib/etica';

// Frases que deben y no deben detectarse.
describe('detectarFrasesProhibidas', () => {
  it.each([
    'Resultado garantizado',
    'ÉXITO GARANTIZADO',
    'Garantizamos su libertad',
    'Le garantizo la absolución',
    'Podemos garantizar un buen resultado',
    'Con garantía de éxito',
    'Defensa 100% efectiva',
    'Cien por ciento de confianza',
    '95 % de éxito en tribunales',
    'Nuestra tasa de éxito es alta',
    'Ganamos tu juicio',
    'ganamos   su\ncaso',
    'Ganaremos la causa',
    'Éxito asegurado',
    'Aseguramos el triunfo',
    'No lo dude, resultado garantizado',
    'Sin duda garantizamos el resultado',
    'No dude que garantizamos su libertad',
    'No lo dudes y confía en un éxito asegurado',
    'No espere más porque con nosotros su éxito está garantizado',
  ])('PU-23 detecta "%s"', (texto) => {
    expect(detectarFrasesProhibidas(texto)).not.toEqual([]);
  });

  it.each([
    'No se garantizan resultados',
    'NO GARANTIZAMOS RESULTADOS.',
    'Ningún resultado está garantizado',
    'No es posible garantizar el resultado de un juicio',
    'El resultado no está\ngarantizado',
    'Sin garantía de éxito',
    'La Constitución garantiza el derecho a defensa',
    'Son derechos garantizados por la ley',
    'Audiencia ante el Juzgado de Garantía',
    'Su seguro asegurado',
    'Ganamos experiencia en cada causa',
    'Lorem ipsum dolor sit amet',
    '',
  ])('PU-23 no marca "%s"', (texto) => {
    expect(detectarFrasesProhibidas(texto)).toEqual([]);
  });

  it('PU-23 informa la frase encontrada', () => {
    expect(detectarFrasesProhibidas('Ganamos tu juicio')).toEqual(['ganamos tu juicio']);
  });
});

// Revisa todo el contenido del repositorio.
describe('contenido publicado', () => {
  const archivos = readdirSync('src/content', { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && !/\.(jpe?g|png|webp)$/i.test(e.name))
    .map((e) => join(e.parentPath, e.name));

  it('PU-23 hay contenido que revisar', () => {
    expect(archivos).not.toEqual([]);
  });

  it.each(archivos)('PU-23 %s no tiene frases prohibidas', (archivo) => {
    expect(detectarFrasesProhibidas(readFileSync(archivo, 'utf8'))).toEqual([]);
  });
});
