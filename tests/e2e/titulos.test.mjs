// Pruebas de los títulos de todas las páginas compiladas: un H1, niveles sin saltos, ninguno vacío,
// pestaña y descripción propias, y el currículum de cada perfil bajo su título.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { paginasHtml, rutasDelSitio } from '../helpers/compilado.mjs';

const H1 = {
  'areas.html': 'Áreas de práctica',
  'equipo.html': 'Equipo de abogados',
  'articulos.html': 'Artículos legales',
  'contacto.html': 'Agenda tu consulta con un abogado',
};
const MIGAS = {
  'areas.html': 'Áreas',
  'equipo.html': 'Equipo',
  'articulos.html': 'Artículos',
  'contacto.html': 'Contacto',
};
const paginas = paginasHtml();

const titulos = (html) =>
  [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map(([, nivel, interior]) => ({
    nivel: Number(nivel),
    texto: interior
      .replace(/<[^>]*>/g, '')
      .replace(/&(nbsp|#160|#xA0);/gi, ' ')
      .trim(),
  }));
const uno = (html, patron, archivo) => {
  const hallados = [...html.matchAll(patron)];
  assert.equal(hallados.length, 1, `${archivo}: ${patron}`);
  return hallados[0][1];
};

describe('Títulos de las páginas publicadas', () => {
  it('se revisan todas las rutas, también las de error y la de ingreso', () => {
    const archivos = paginas.map((p) => p.archivo);
    for (const ruta of rutasDelSitio()) {
      const archivo = ruta === '/' ? 'index.html' : `${ruta.slice(1)}.html`;
      assert.ok(archivos.includes(archivo), archivo);
    }
    for (const archivo of ['404.html', '500.html', 'ingresar.html']) {
      assert.ok(archivos.includes(archivo), archivo);
    }
  });

  it('cada página tiene un H1, no salta niveles y no deja títulos vacíos', () => {
    for (const { archivo, html } of paginas) {
      const lista = titulos(html);
      assert.equal(lista.filter((t) => t.nivel === 1).length, 1, archivo);
      assert.equal(lista[0].nivel, 1, archivo);
      lista.forEach(({ nivel, texto }, i) => {
        assert.ok(texto, `${archivo}: un h${nivel} vacío`);
        if (i > 0) assert.ok(nivel - lista[i - 1].nivel <= 1, `${archivo}: salto en «${texto}»`);
      });
    }
  });

  it('los listados y Contacto dicen qué ofrecen, con las migas cortas', () => {
    for (const [archivo, esperado] of Object.entries(H1)) {
      const { html } = paginas.find((p) => p.archivo === archivo);
      assert.equal(titulos(html)[0].texto, esperado, archivo);
      assert.equal(uno(html, /<span aria-current="page">([^<]*)</g, archivo), MIGAS[archivo]);
      assert.ok(uno(html, /<title>([^<]*)<\/title>/g, archivo).startsWith(`${esperado} | `));
    }
  });

  it('el título de pestaña y la descripción son únicos y ninguna pide indexarse', () => {
    const vistos = { titulo: new Map(), descripcion: new Map() };
    const patrones = {
      titulo: /<title>([^<]*)<\/title>/g,
      descripcion: /<meta name="description" content="([^"]*)"/g,
    };
    for (const { archivo, html } of paginas) {
      for (const [dato, patron] of Object.entries(patrones)) {
        const valor = uno(html, patron, archivo);
        assert.ok(valor.trim(), `${archivo}: ${dato} vacío`);
        assert.equal(vistos[dato].get(valor), undefined, `${archivo}: ${dato} repetido`);
        vistos[dato].set(valor, archivo);
      }
      assert.match(html, /<meta name="robots" content="noindex"/, archivo);
    }
  });

  it('en cada perfil los títulos del currículum son H3 bajo el H2 «Currículum»', () => {
    const perfiles = paginas.filter((p) => p.archivo.startsWith('equipo/'));
    assert.ok(perfiles.length >= 2);
    for (const { archivo, html } of perfiles) {
      const seccion = uno(html, /<section id="curriculum"[^>]*>([\s\S]*?)<\/section>/g, archivo);
      const [principal, ...resto] = titulos(seccion);
      assert.deepEqual(principal, { nivel: 2, texto: 'Currículum' }, archivo);
      assert.ok(resto.length > 0, archivo);
      assert.deepEqual(
        resto.map((t) => t.nivel),
        resto.map(() => 3),
        archivo,
      );
    }
  });
});
