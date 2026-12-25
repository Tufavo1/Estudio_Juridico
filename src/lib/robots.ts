// Genera el archivo robots.txt, que indica a los rastreadores qué pueden leer.

/**
 * Contenido de robots.txt. Los rastreadores de IA se bloquean por decisión del Estudio; los
 * buscadores normales (Googlebot, Bingbot, Applebot...) siguen bajo `User-agent: *`.
 * Cada nombre es el que publica su proveedor. Se omiten los que no tienen documentación oficial
 * (anthropic-ai, Bytespider, cohere-ai). Para volver a permitir uno, basta quitarlo de aquí.
 */
export const GRUPOS_BLOQUEADOS = [
  {
    motivo: 'Recolectan contenido para entrenar modelos de IA.',
    agentes: [
      'GPTBot',
      'Google-Extended',
      'CCBot',
      'ClaudeBot',
      'Applebot-Extended',
      'Meta-ExternalAgent',
      'Amazonbot',
      'Coherebot',
      'Diffbot',
    ],
  },
  {
    motivo: 'Buscadores y asistentes de IA, y lecturas pedidas por una persona.',
    agentes: [
      'OAI-SearchBot',
      'ChatGPT-User',
      'Claude-SearchBot',
      'Claude-User',
      'PerplexityBot',
      'Perplexity-User',
    ],
  },
];

/**
 * Se permite rastrear aun en la maqueta: un buscador bloqueado no alcanza a leer el noindex.
 * No se nombran rutas internas, porque anunciarlas las revelaría.
 */
export function generarRobots(urlSitio: string): string {
  const bloques = GRUPOS_BLOQUEADOS.map(
    ({ motivo, agentes }) =>
      `# ${motivo}\n${agentes.map((a) => `User-agent: ${a}`).join('\n')}\nDisallow: /\n`,
  );
  return ['User-agent: *\nAllow: /\n', ...bloques, `Sitemap: ${urlSitio}/sitemap-index.xml\n`].join(
    '\n',
  );
}
