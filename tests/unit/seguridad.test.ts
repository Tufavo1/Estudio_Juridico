// Pruebas de la política de contenido y de los encabezados.

import { describe, expect, it } from 'vitest';
import { encabezadosSeguridad, politicaCsp } from '../../src/lib/seguridad';

// Encabezados HTTP.
describe('encabezados de seguridad', () => {
  it('PU-21 arma los encabezados HTTP esperados', () => {
    expect(encabezadosSeguridad()).toEqual({
      'Content-Security-Policy': "frame-ancestors 'none'",
      'Strict-Transport-Security': 'max-age=31536000',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
      'X-Robots-Tag': 'noindex',
    });
  });

  it('RNF-04 X-Robots-Tag solo existe mientras el sitio sea una maqueta', () => {
    expect(encabezadosSeguridad(true)['X-Robots-Tag']).toBe('noindex');
    expect(encabezadosSeguridad(false)).not.toHaveProperty('X-Robots-Tag');
  });

  it('PU-21 la política de la página permite solo los orígenes previstos', () => {
    expect(politicaCsp()).toEqual({
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        'frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://player.vimeo.com https://www.google.com',
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        'upgrade-insecure-requests',
      ],
      scriptDirective: { resources: ["'self'", 'https://challenges.cloudflare.com'] },
      styleDirective: { resources: ["'self'"] },
    });
  });

  it('PU-21 no usa unsafe-inline, unsafe-eval ni comodines', () => {
    expect(JSON.stringify(politicaCsp())).not.toMatch(/unsafe|\*/);
  });

  it('PU-21 deja frame-ancestors solo en el encabezado, porque en meta no funciona', () => {
    expect(JSON.stringify(politicaCsp())).not.toContain('frame-ancestors');
  });
});
