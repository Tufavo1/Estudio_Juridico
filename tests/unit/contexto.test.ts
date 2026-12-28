// Pruebas del contexto que viaja entre páginas: área y situación hasta el formulario y WhatsApp.

import { describe, expect, it } from 'vitest';
import {
  enlaceConContexto,
  identificadorDeContexto,
  mensajeConContexto,
  mensajeDelFormulario,
  nombreDeSituacion,
} from '../../src/lib/contacto/contexto';
import { enlazarSituaciones } from '../../src/lib/contacto/enlazar-situaciones';

const BASE = 'Hola, quiero hacer una consulta.';

describe('identificadorDeContexto', () => {
  it('junta área y situación con doble guion', () => {
    expect(identificadorDeContexto('familia', 'Pensión de alimentos.')).toBe(
      'consulta-familia--pension-de-alimentos',
    );
  });

  it('sin situación deja solo el área', () => {
    expect(identificadorDeContexto('familia')).toBe('consulta-familia');
  });

  it('no confunde un área con otra que empieza igual', () => {
    expect(identificadorDeContexto('penal', 'Económico')).not.toBe(
      identificadorDeContexto('penal-economico'),
    );
  });

  it('los signos raros no llegan al identificador', () => {
    expect(identificadorDeContexto('familia', '<b>"Hijos" & más</b>')).toBe(
      'consulta-familia--b-hijos-mas-b',
    );
  });
});

describe('nombreDeSituacion', () => {
  it('quita el punto final y los espacios, y conserva el resto', () => {
    expect(nombreDeSituacion(' Cuidado "personal" & relación, etc. ')).toBe(
      'Cuidado "personal" & relación, etc',
    );
  });
});

describe('mensajeConContexto', () => {
  const contexto = { area: 'Familia', situacion: 'Pensión de alimentos' };
  const completo = `${BASE}\nÁrea: Familia\nSituación: Pensión de alimentos`;

  it('agrega área y situación en líneas aparte', () => {
    expect(mensajeConContexto(BASE, contexto)).toBe(completo);
  });

  it('aplicado dos veces no duplica', () => {
    expect(mensajeConContexto(completo, contexto)).toBe(completo);
  });

  it('al cambiar de área sale la situación anterior', () => {
    expect(mensajeConContexto(completo, { area: 'Penal' })).toBe(`${BASE}\nÁrea: Penal`);
  });

  it('sin área vuelve al mensaje base', () => {
    expect(mensajeConContexto(completo, {})).toBe(BASE);
  });

  it('conserva un mensaje base de varias líneas con signos raros', () => {
    const base = 'Hola & "buenas" <tardes>\nSoy de Ñuñoa';
    const con = mensajeConContexto(base, contexto);
    expect(con.startsWith(`${base}\nÁrea: Familia`)).toBe(true);
    expect(mensajeConContexto(con, {})).toBe(base);
  });
});

describe('enlaceConContexto', () => {
  it('cambia solo el texto y lo codifica', () => {
    const enlace = enlaceConContexto(`https://wa.me/56900000000?text=${encodeURIComponent(BASE)}`, {
      area: 'Familia',
      situacion: 'Hijos & "visitas" #1',
    });
    const url = new URL(enlace);
    expect(url.origin + url.pathname).toBe('https://wa.me/56900000000');
    expect([...url.searchParams.keys()]).toEqual(['text']);
    expect(url.searchParams.get('text')).toBe(
      `${BASE}\nÁrea: Familia\nSituación: Hijos & "visitas" #1`,
    );
    expect(enlace).not.toContain('+');
  });
});

describe('mensajeDelFormulario', () => {
  const conocidas = ['Pensión de alimentos', 'Divorcio y sus efectos'];
  const poner = (mensaje: string, situacion = 'Pensión de alimentos') =>
    mensajeDelFormulario(mensaje, situacion, conocidas);

  it('en un mensaje vacío deja la situación y una línea para escribir', () => {
    expect(poner('')).toBe('Pensión de alimentos\n');
  });

  it('conserva lo escrito debajo de la situación', () => {
    expect(poner('Necesito <ayuda> & "orientación"\nGracias')).toBe(
      'Pensión de alimentos\nNecesito <ayuda> & "orientación"\nGracias',
    );
  });

  it('reemplaza otra situación conocida de la primera línea', () => {
    expect(poner('Divorcio y sus efectos\nTengo dos hijos')).toBe(
      'Pensión de alimentos\nTengo dos hijos',
    );
  });

  it('no duplica la misma situación', () => {
    expect(poner(poner('Tengo dos hijos'))).toBe('Pensión de alimentos\nTengo dos hijos');
  });

  it('no reemplaza una línea que solo se parece a una situación', () => {
    expect(poner('Divorcio y sus efectos en mis hijos')).toBe(
      'Pensión de alimentos\nDivorcio y sus efectos en mis hijos',
    );
  });

  it('llega hasta 1000 caracteres y, si no cabe, deja el mensaje como estaba', () => {
    const cabeza = 'Pensión de alimentos\n'.length;
    const justo = 'a'.repeat(1000 - cabeza);
    expect(poner(justo)).toHaveLength(1000);
    expect(poner(`${justo}a`)).toBe(`${justo}a`);
  });
});

describe('enlazarSituaciones', () => {
  const destinos = new Map([
    ['Pensión de alimentos', 'consulta-familia--pension-de-alimentos'],
    ['Deudas & "cobros" <urgentes>', 'consulta-civil--deudas'],
  ]);

  it('enlaza el elemento cuyo texto completo es una situación', () => {
    expect(enlazarSituaciones('<ul>\n<li>Pensión de alimentos.</li>\n</ul>', destinos)).toBe(
      '<ul>\n<li><a href="#consulta-familia--pension-de-alimentos" class="enlace-situacion">Pensión de alimentos.</a></li>\n</ul>',
    );
  });

  it('reconoce el texto con signos escritos como entidades, sin decodificarlos en la página', () => {
    const texto = 'Deudas &#x26; &quot;cobros&quot; &lt;urgentes&#62;';
    expect(enlazarSituaciones(`<li>${texto}</li>`, destinos)).toBe(
      `<li><a href="#consulta-civil--deudas" class="enlace-situacion">${texto}</a></li>`,
    );
  });

  it('deja como texto lo que tiene otro marcado o no coincide', () => {
    for (const html of [
      '<li><strong>Pensión de alimentos</strong></li>',
      '<li>Pensión de alimentos <em>urgente</em></li>',
      '<li>Pensión de alimentos y más.</li>',
      '<p>Pensión de alimentos.</p>',
    ]) {
      expect(enlazarSituaciones(html, destinos)).toBe(html);
    }
  });
});
