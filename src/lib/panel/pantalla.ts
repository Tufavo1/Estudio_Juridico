// La pantalla del panel viaja dentro del Worker, no como archivo público: solo se entrega a quien
// pasó el acceso. Su política no permite nada escrito en la página ni de otros sitios.

import sans400 from '@fontsource/figtree/files/figtree-latin-400-normal.woff2?inline';
import sans600 from '@fontsource/figtree/files/figtree-latin-600-normal.woff2?inline';
import serif600 from '@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff2?inline';
import { codigo, estilo } from 'virtual:pantalla-panel';
import html from '../../panel/panel.html?raw';
import { cabeceras } from './http';
import { urlSalida } from './salida';

export const CSP_PANTALLA = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

export const archivo = (contenido: string, tipo: string, estado = 200) =>
  new Response(contenido, {
    status: estado,
    headers: { ...cabeceras(CSP_PANTALLA), 'Content-Type': `${tipo}; charset=utf-8` },
  });

/** Las mismas letras del sitio. Se guardan dentro del Worker y se decodifican al pedirlas. */
const fuente = (datos: string) => () =>
  new Response(
    Uint8Array.from(atob(datos.slice(datos.indexOf(',') + 1)), (c) => c.charCodeAt(0)),
    { headers: { ...cabeceras(CSP_PANTALLA), 'Content-Type': 'font/woff2' } },
  );

export const ARCHIVOS: Record<string, () => Response> = {
  '/admin': () => archivo(html, 'text/html'),
  '/admin/': () => archivo(html, 'text/html'),
  '/admin/panel.js': () => archivo(codigo, 'text/javascript'),
  '/admin/panel.css': () => archivo(estilo, 'text/css'),
  '/admin/texto.woff2': fuente(sans400),
  '/admin/texto-fuerte.woff2': fuente(sans600),
  '/admin/titulo.woff2': fuente(serif600),
};

const escapar = (texto: string) =>
  texto.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

/** Quien entró por Access pero no tiene cuenta activa. Con la misma identidad y una salida. */
export const sinAcceso = (mensaje: string, origen: string) =>
  archivo(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Sin acceso al panel</title><link rel="stylesheet" href="/admin/acceso.css"></head><body><main class="aviso-acceso"><h1>Sin acceso al panel</h1><p>${escapar(mensaje)}</p><p>Si entraste con otro correo, cierra la sesión y vuelve a entrar con el autorizado.</p><p><a class="boton principal" href="${escapar(urlSalida(origen))}">Cerrar sesión</a></p></main></body></html>`,
    'text/html',
    403,
  );

/**
 * Lo que necesita la página sin acceso para verse como el panel: el estilo y las letras, en
 * direcciones propias. No muestran datos y el resto sigue cerrado.
 */
export const DE_ACCESO: Record<string, () => Response> = {
  '/admin/acceso.css': () =>
    archivo(estilo.replace(/\/admin\/(?=[\w-]+\.woff2)/g, '/admin/acceso-'), 'text/css'),
  '/admin/acceso-texto.woff2': fuente(sans400),
  '/admin/acceso-texto-fuerte.woff2': fuente(sans600),
  '/admin/acceso-titulo.woff2': fuente(serif600),
};
