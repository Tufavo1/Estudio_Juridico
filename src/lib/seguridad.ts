export const ORIGENES = {
  turnstile: 'https://challenges.cloudflare.com',
  youtube: 'https://www.youtube-nocookie.com',
  vimeo: 'https://player.vimeo.com',
  mapa: 'https://www.google.com',
};

export function politicaCsp(): {
  directives: string[];
  scriptDirective: { resources: string[] };
  styleDirective: { resources: string[] };
} {
  throw new Error('sin implementar');
}

export function encabezadosSeguridad(): Record<string, string> {
  throw new Error('sin implementar');
}
