// Pruebas del texto enriquecido: solo pasa la lista cerrada de formatos y de enlaces.

import { satteri } from '@astrojs/markdown-satteri';
import { describe, expect, it } from 'vitest';
import { textoSeguro } from '../../src/lib/texto-seguro';

const motor = await satteri({ hastPlugins: [textoSeguro] }).createRenderer({
  syntaxHighlight: false,
});
const convertir = async (texto: string) => (await motor.render(texto)).code;

describe('texto enriquecido', () => {
  it('conserva títulos, negrita, cursiva, listas, citas y enlaces seguros', async () => {
    const html = await convertir(
      '## Título\n\n**a** _b_\n\n- uno\n\n> cita\n\n[web](https://estudio.example) [aquí](/contacto) [correo](mailto:a@estudio.example)',
    );
    for (const parte of [
      '<h2',
      '<strong>a</strong>',
      '<em>b</em>',
      '<li>uno</li>',
      '<blockquote',
    ]) {
      expect(html).toContain(parte);
    }
    expect(html).toContain('href="https://estudio.example"');
    expect(html).toContain('href="/contacto"');
    expect(html).toContain('href="mailto:a@estudio.example"');
  });

  it.each([
    '<script>alert(1)</script>',
    'hola <img src=x onerror=alert(1)>',
    '<iframe src="https://malo.example"></iframe>',
    '<form action="https://malo.example"><input></form>',
    '<a href="javascript:alert(1)">x</a>',
    '<style>body{display:none}</style>',
    '<!-- nota interna -->',
    '[x](javascript:alert(1))',
    '[x](JaVaScRiPt:alert(1))',
    '[x](java&#115;cript:alert(1))',
    '[x](data:text/html;base64,PHNjcmlwdD4=)',
    '[x](vbscript:msgbox)',
    '[x](//malo.example)',
    '[x](/\\malo.example)',
    '[x][r]\n\n[r]: javascript:alert(1)',
    '<javascript:alert(1)>',
    '![x](https://malo.example/rastreo.gif)',
  ])('limpia %s', async (texto) => {
    const html = await convertir(texto);
    expect(html).not.toMatch(/<(script|img|iframe|form|input|style)/i);
    expect(html).not.toMatch(/href="\s*(javascript|data|vbscript):/i);
    expect(html).not.toMatch(/href="(\/\/|\/\\|\/%5c)/i);
    expect(html).not.toMatch(/onerror|<!--/i);
  });

  it('lo que no está en la lista queda como texto simple', async () => {
    const html = await convertir('# Uno\n\n```\nx < y\n```\n\n| a |\n|---|\n| b |');
    expect(html).not.toMatch(/<(h1|pre|code|table)/);
    expect(html).toContain('Uno');
    expect(html).toMatch(/x &(lt|#x3C); y/);
  });
});
