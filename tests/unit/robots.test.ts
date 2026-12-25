// Pruebas de robots.txt.

import { describe, expect, it } from 'vitest';
import { GRUPOS_BLOQUEADOS, generarRobots } from '../../src/lib/robots';

const url = 'https://sitio.test';
const texto = generarRobots(url);

// Interpreta el archivo como lo hace un rastreador: grupos de User-agent con sus reglas.
// Separa el archivo por agente con sus reglas.
function grupos(contenido: string) {
  const resultado: { agentes: string[]; reglas: string[] }[] = [];
  let actual: { agentes: string[]; reglas: string[] } | undefined;
  let tomandoAgentes = false;
  for (const linea of contenido.split('\n')) {
    const [campo, ...resto] = linea.split(':');
    const valor = resto.join(':').trim();
    if (campo === undefined || linea.trim() === '' || linea.startsWith('#')) {
      tomandoAgentes = false;
      continue;
    }
    if (campo.toLowerCase() === 'user-agent') {
      if (!tomandoAgentes || !actual) {
        actual = { agentes: [], reglas: [] };
        resultado.push(actual);
      }
      actual.agentes.push(valor);
      tomandoAgentes = true;
    } else if (campo.toLowerCase() === 'sitemap') {
      // Es independiente de los grupos.
      tomandoAgentes = false;
    } else {
      tomandoAgentes = false;
      actual?.reglas.push(`${campo}: ${valor}`);
    }
  }
  return resultado;
}

const entrenamiento = [
  'GPTBot',
  'Google-Extended',
  'CCBot',
  'ClaudeBot',
  'Applebot-Extended',
  'Meta-ExternalAgent',
  'Amazonbot',
  'Coherebot',
  'Diffbot',
];
const asistentes = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
];

// Qué rastreadores se bloquean y cuáles no.
describe('robots.txt', () => {
  it('RNF-04 cada rastreador de entrenamiento y de asistentes de IA queda bloqueado por completo', () => {
    const g = grupos(texto);
    for (const agente of [...entrenamiento, ...asistentes]) {
      const grupo = g.find((x) => x.agentes.includes(agente));
      expect(grupo, agente).toBeDefined();
      expect(grupo?.reglas, agente).toEqual(['Disallow: /']);
    }
  });

  it('RNF-04 los buscadores normales siguen con el grupo general que lo permite todo', () => {
    const g = grupos(texto);
    const general = g.find((x) => x.agentes.includes('*'));
    expect(general?.agentes).toEqual(['*']);
    expect(general?.reglas).toEqual(['Allow: /']);
    for (const buscador of ['Googlebot', 'Bingbot', 'Applebot', 'DuckDuckBot']) {
      expect(
        g.some((x) => x.agentes.map((a) => a.toLowerCase()).includes(buscador.toLowerCase())),
        buscador,
      ).toBe(false);
    }
  });

  it('RNF-04 el mapa del sitio lleva URL absoluta y no se anuncian rutas internas', () => {
    expect(texto).toMatch(/^Sitemap: https:\/\/sitio\.test\/sitemap-index\.xml$/m);
    expect(texto).not.toMatch(/keystatic|\/api|muestra/i);
    expect(texto.endsWith('\n')).toBe(true);
  });

  it('RNF-04 el formato es válido: sin duplicados, sin líneas ajenas y cada grupo con su regla', () => {
    const lineas = texto.split('\n').filter((l) => l.trim() !== '' && !l.startsWith('#'));
    for (const linea of lineas) {
      expect(linea, linea).toMatch(/^(User-agent|Allow|Disallow|Sitemap): \S+$/);
    }
    const agentes = lineas.filter((l) => l.startsWith('User-agent:'));
    expect(new Set(agentes).size).toBe(agentes.length);
    for (const g of grupos(texto)) expect(g.reglas.length, g.agentes.join()).toBeGreaterThan(0);
  });

  it('RNF-04 la lista de agentes bloqueados no repite nombres y cada grupo se explica', () => {
    const todos = GRUPOS_BLOQUEADOS.flatMap((g) => g.agentes);
    expect(new Set(todos).size).toBe(todos.length);
    for (const g of GRUPOS_BLOQUEADOS) expect(g.motivo.length).toBeGreaterThan(10);
  });
});
