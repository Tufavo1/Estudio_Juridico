// Colecciones de contenido de Astro: de qué archivos se lee cada una y con qué esquema se valida.

import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { exigirCuerpo } from './lib/contenido/cuerpo';
import { raizContenido } from './lib/origen';
import {
  crearEsquemaAbogado,
  crearEsquemaArea,
  crearEsquemaArticulo,
  crearEsquemaPortada,
  esquemaAjustes,
  esquemaTestimonio,
} from './lib/contenido/esquemas';

// El identificador es el nombre del archivo, igual que en el panel.
const archivos = (carpeta: string, extension: 'md' | 'yaml') =>
  glob({
    base: `./${raizContenido()}/content/${carpeta}`,
    pattern: `*.${extension}`,
    generateId: ({ entry }) => entry.replace(/\.\w+$/, ''),
  });

// Las entradas publicadas deben tener texto y todas cumplir su esquema, o la compilación falla.
export const collections = {
  areas: defineCollection({
    loader: exigirCuerpo(archivos('areas', 'md'), (d) => d['publicada'] === true),
    schema: ({ image }) => crearEsquemaArea(image()),
  }),
  equipo: defineCollection({
    loader: exigirCuerpo(archivos('equipo', 'md'), (d) => d['visible'] === true),
    schema: ({ image }) => crearEsquemaAbogado(image()),
  }),
  articulos: defineCollection({
    loader: exigirCuerpo(archivos('articulos', 'md'), (d) => d['estado'] === 'publicado'),
    schema: ({ image }) => crearEsquemaArticulo(image()),
  }),
  testimonios: defineCollection({
    loader: archivos('testimonios', 'yaml'),
    schema: esquemaTestimonio,
  }),
  portada: defineCollection({
    loader: archivos('portada', 'yaml'),
    schema: ({ image }) => crearEsquemaPortada(image()),
  }),
  ajustes: defineCollection({ loader: archivos('ajustes', 'yaml'), schema: esquemaAjustes }),
};
