// Integración de Astro que detiene la compilación si el sitio no se puede publicar como está.

import { readdirSync, readFileSync } from 'node:fs';
import { raizContenido } from '../lib/origen';
import { faltaClaveSitio, problemasDePublicacion } from '../lib/produccion';
import { SITIO } from '../lib/sitio';

// Textos legales escritos en las páginas, además de todo el contenido del panel.
const LEGALES = ['src/pages/privacidad.astro', 'src/pages/aviso-legal.astro'];

// Se revisa lo que ve el visitante, sin el código ni los comentarios de las páginas.
const visible = (ruta, texto) =>
  ruta.endsWith('.astro')
    ? texto.replace(/^---[\s\S]*?\n---/, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    : texto;

/** @returns {import('astro').AstroIntegration} */
export default function seguroProduccion() {
  return {
    name: 'seguro-de-produccion',
    hooks: {
      'astro:build:start': () => {
        const contenido = readdirSync(`${raizContenido()}/content`, {
          recursive: true,
          withFileTypes: true,
        })
          .filter((e) => e.isFile() && /\.(md|ya?ml)$/.test(e.name))
          .map((e) => `${e.parentPath}/${e.name}`);
        const problemas = problemasDePublicacion({
          maqueta: SITIO.maqueta,
          cabeceras: readFileSync('public/_headers', 'utf8'),
          archivos: [...contenido, ...LEGALES].map((ruta) => ({
            ruta,
            texto: visible(ruta, readFileSync(ruta, 'utf8')),
          })),
        });
        const sinClave = faltaClaveSitio(process.env);
        if (sinClave) problemas.push(sinClave);
        if (problemas.length === 0) return;
        throw new Error(`No se puede publicar:\n- ${problemas.join('\n- ')}`);
      },
    },
  };
}
