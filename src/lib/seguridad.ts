// Política de seguridad del sitio: CSP (qué recursos puede cargar el navegador) y encabezados HTTP.

import type { AstroUserConfig } from 'astro';
import { SITIO } from './sitio.ts';

type PoliticaCsp = Extract<NonNullable<NonNullable<AstroUserConfig['security']>['csp']>, object>;

// Únicos sitios de terceros permitidos.
export const ORIGENES = {
  turnstile: 'https://challenges.cloudflare.com',
  youtube: 'https://www.youtube-nocookie.com',
  vimeo: 'https://player.vimeo.com',
  mapa: 'https://www.google.com',
};

/**
 * Parte de la política que Astro pone en una etiqueta meta, con los hashes de sus scripts y
 * estilos. Se entrega a `security.csp`.
 */
export function politicaCsp(): PoliticaCsp {
  const marcos = [ORIGENES.turnstile, ORIGENES.youtube, ORIGENES.vimeo, ORIGENES.mapa];
  return {
    directives: [
      "default-src 'self'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      `frame-src ${marcos.join(' ')}`,
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      'upgrade-insecure-requests',
    ],
    scriptDirective: { resources: ["'self'", ORIGENES.turnstile] },
    styleDirective: { resources: ["'self'"] },
  };
}

/**
 * Caché de lo que sirve public/_headers. `no-transform` impide que Cloudflare modifique las
 * páginas: en la zona del dominio insertaba por su cuenta un script de medición, sin permiso de la
 * visita. Los archivos con huella en el nombre no cambian nunca.
 */
export const CACHE = {
  paginas: 'public, max-age=0, must-revalidate, no-transform',
  conHuella: 'public, max-age=31536000, immutable',
};

/**
 * Encabezados HTTP. La CSP de aquí solo lleva `frame-ancestors`, que no funciona en meta.
 * El navegador aplica ambas políticas, así que no se repiten directivas.
 * Mientras el sitio sea una maqueta, `X-Robots-Tag` pide no indexar también lo que no es HTML
 * (mapa del sitio, JSON). Al publicar se quita de aquí y de public/_headers.
 */
export function encabezadosSeguridad(maqueta: boolean = SITIO.maqueta): Record<string, string> {
  return {
    'Content-Security-Policy': "frame-ancestors 'none'",
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    ...(maqueta ? { 'X-Robots-Tag': 'noindex' } : {}),
  };
}
