// Artículos: la lectura, la consulta que recuerda el área del texto, el listado donde manda el más
// reciente y los casos de borde con contenido inventado en una copia del proyecto.

import assert from 'node:assert/strict';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By } from 'selenium-webdriver';
import { crearCopia } from '../helpers/copia.mjs';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const FAMILIA = '/articulos/articulo-de-ejemplo-1';
const AREA = encodeURIComponent('Área: Familia');

const abrir = async (driver, ancho, ruta, alto = 900) => {
  await driver.get('about:blank');
  await fijarTamano(driver, ancho, alto);
  await driver.get(URL_BASE + ruta);
  await driver.executeScript(
    "document.documentElement.dataset.animaciones = 'detenidas';" +
      'return document.fonts.ready.then(() => true)',
  );
  await esperar(100);
};

// Caja en la página del primer elemento que cumple cada selector y se ve.
const CAJAS = `return Object.fromEntries(Object.entries(arguments[0]).map(([nombre, s]) => {
  const n = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length);
  if (!n) return [nombre, null];
  const r = n.getBoundingClientRect();
  return [nombre, { x: r.left, derecha: r.right, y: r.top + scrollY, abajo: r.bottom + scrollY,
    ancho: r.width, alto: r.height }];
}));`;
const cajas = (driver, selectores) => driver.executeScript(CAJAS, selectores);

// Destinos de todo lo que invita a consultar en la página abierta.
const CONSULTAS = `const de = (s) => [...document.querySelectorAll(s)].map((a) => a.getAttribute('href'));
return { cierre: de('#accion a[href*="/contacto"]'), menu: de('.menu-accion a'),
  barra: de('.barra-agenda a'),
  whatsapp: de('#accion a[href^="https://wa.me"], .menu-whatsapp a, .barra-whatsapp') };`;

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Artículos en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);

    it('un artículo de Familia abre la consulta con Familia desde cada acceso', async () => {
      for (const ancho of [390, 1440]) {
        await abrir(driver, ancho, FAMILIA);
        const m = await js(CONSULTAS);
        const destino = '/contacto#consulta-familia';
        assert.deepEqual([m.cierre, m.menu, m.barra], [[destino], [destino], [destino]]);
        assert.equal(m.whatsapp.length, 3);
        for (const enlace of m.whatsapp) assert.ok(enlace.includes(AREA), enlace);
      }
      const cierre = await driver.findElement(By.css('#accion a[href*="/contacto"]'));
      await js("arguments[0].scrollIntoView({ block: 'center', behavior: 'instant' })", cierre);
      await cierre.click();
      await driver.wait(
        () => js("return document.querySelector('#campo-tipo')?.value === 'familia'"),
        5000,
        'Contacto no quedó con Familia elegida',
      );
    });

    it('en el teléfono la ruta del artículo muestra solo los niveles superiores', async () => {
      const medir = () =>
        js(`const n = document.querySelector('main nav[aria-label="Migas de pan"]');
          const actual = n.querySelector('[aria-current="page"]');
          const caja = actual.closest('li').getBoundingClientRect();
          return { ancho: caja.width, recorte: getComputedStyle(actual.closest('li')).clipPath,
            texto: actual.textContent.trim(),
            expuesto: actual.checkVisibility() };`);
      for (const ancho of [320, 390, 639]) {
        await abrir(driver, ancho, FAMILIA);
        const m = await medir();
        // Recortado entero: no se ve, pero conserva su tamaño y nada se corta ni se angosta.
        assert.equal(m.recorte, 'inset(50%)', `${ancho} ${JSON.stringify(m)}`);
        assert.ok(m.expuesto && m.texto.length > 10, JSON.stringify(m));
      }
      await abrir(driver, 768, FAMILIA);
      const visible = await medir();
      assert.ok(visible.recorte === 'none' && visible.ancho > 100, JSON.stringify(visible));
    });

    it('el área va sobre el título, sin mayúsculas, y la lectura sigue a la cabecera', async () => {
      await abrir(driver, 1440, FAMILIA);
      const m = await cajas(driver, {
        area: '.articulo-area',
        h1: 'main h1',
        datos: '.datos-articulo',
        texto: '.lectura > :first-child > :first-child, .lectura > p:first-child',
        foto: '.cabecera-foto',
      });
      const caso = JSON.stringify(m);
      assert.ok(m.area.abajo <= m.h1.y && m.area.alto >= 44, caso);
      assert.equal(
        await js("return getComputedStyle(document.querySelector('.articulo-area')).textTransform"),
        'none',
      );
      assert.ok(Math.abs(m.foto.y - m.h1.y) <= 16, caso);
      assert.ok(m.texto.y - m.datos.abajo <= 64, `aire bajo la cabecera ${caso}`);
      assert.ok(m.foto.x >= m.texto.derecha, caso);
    });

    it('cada dato del artículo tiene su lugar, sin puntos medios', async () => {
      for (const ruta of [FAMILIA, '/articulos']) {
        await abrir(driver, 1440, ruta);
        const textos = await js(
          "return [...document.querySelectorAll('.datos-articulo')].map((n) => n.innerText)",
        );
        assert.ok(textos.length > 0, ruta);
        for (const texto of textos) assert.doesNotMatch(texto, /·/);
      }
    });

    it('bajo el índice va el autor si hay alto, y si no queda tras el texto', async () => {
      await abrir(driver, 1440, FAMILIA);
      let m = await cajas(driver, {
        indice: '.indice-fijo',
        lado: '.autor-lado',
        pie: '.autor-pie',
      });
      assert.ok(m.lado && !m.pie && m.lado.y >= m.indice.abajo, JSON.stringify(m));
      assert.ok(Math.abs(m.lado.x - m.indice.x) <= 1, JSON.stringify(m));
      for (const [ancho, alto] of [
        [1280, 700],
        [390, 844],
      ]) {
        await abrir(driver, ancho, FAMILIA, alto);
        m = await cajas(driver, { lado: '.autor-lado', pie: '.autor-pie', texto: '.lectura' });
        assert.ok(!m.lado && m.pie && m.pie.y >= m.texto.abajo, `${ancho} ${JSON.stringify(m)}`);
      }
    });

    it('a 2560 el autor y la consulta usan una tercera zona', async () => {
      await abrir(driver, 2560, FAMILIA, 1440);
      const m = await cajas(driver, {
        foto: '.cabecera-foto',
        indice: '.indice-fijo',
        autor: '.autor-lado',
        consulta: '.articulo-consulta a',
        main: 'main h1',
      });
      const caso = JSON.stringify(m);
      assert.ok(m.autor && m.consulta, caso);
      assert.ok(m.autor.x >= m.foto.derecha && m.consulta.x >= m.foto.derecha, caso);
      assert.ok(2560 - m.autor.derecha < 700, caso);
      assert.equal(
        await js("return document.querySelector('.articulo-consulta a').getAttribute('href')"),
        '/contacto#consulta-familia',
      );
    });

    it('el índice marca el apartado que se está leyendo sin correr el texto', async () => {
      await abrir(driver, 1440, FAMILIA);
      const ancho = () =>
        js("return [...document.querySelectorAll('.indice-fijo a')].map((a) => a.offsetWidth)");
      const antes = await ancho();
      for (const i of [1, 2, 0]) {
        await js(
          `const h = document.querySelectorAll('.lectura h2')[arguments[0]];
           scrollTo({ top: h.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' });`,
          i,
        );
        await driver.wait(
          () =>
            js(
              `const a = [...document.querySelectorAll('.indice-fijo a')];
               return a.filter((e) => e.getAttribute('aria-current') === 'location').length === 1 &&
                 a[arguments[0]].getAttribute('aria-current') === 'location';`,
              i,
            ),
          5000,
          `no se marcó el apartado ${i}`,
        );
      }
      assert.deepEqual(await ancho(), antes);
    });

    it('en el listado manda el más reciente y los demás son filas con la foto a la derecha', async () => {
      for (const ancho of [1440, 2560]) {
        await abrir(driver, ancho, '/articulos');
        const m = await cajas(driver, {
          titulo: 'main h1',
          principal: '.articulo-principal',
          fotoPrincipal: '.articulo-principal .foto-marco',
          fila: '.articulo-fila',
          texto: '.articulo-fila .articulo-texto',
          foto: '.articulo-fila .foto-marco',
        });
        const caso = `${ancho} ${JSON.stringify(m)}`;
        assert.ok(Math.abs(m.principal.x - m.titulo.x) <= 1, caso);
        assert.ok(m.fila.x >= m.principal.derecha, caso);
        assert.ok(m.foto.x >= m.texto.derecha && m.foto.ancho < m.fotoPrincipal.ancho / 2, caso);
      }
      await abrir(driver, 390, '/articulos', 844);
      const m = await cajas(driver, {
        texto: '.articulo-fila h2',
        foto: '.articulo-fila .foto-marco',
        fotoPrincipal: '.articulo-principal .foto-marco',
      });
      assert.ok(m.foto.x >= m.texto.derecha && m.foto.ancho <= 100, JSON.stringify(m));
      assert.ok(m.fotoPrincipal.ancho >= 300, JSON.stringify(m));
    });

    it('anterior, siguiente y para seguir leyendo son las mismas filas, sin repetir', async () => {
      await abrir(driver, 1440, FAMILIA);
      const enlaces = await js(`return [...document.querySelectorAll(
        '.articulo-vecinos .articulo-fila a, #relacionados .articulo-fila a')]
        .map((a) => a.getAttribute('href'));`);
      assert.deepEqual([...enlaces].sort(), [
        '/articulos/articulo-de-ejemplo-2',
        '/articulos/articulo-de-ejemplo-3',
      ]);
      assert.match(await driver.findElement(By.css('.articulo-vecinos')).getText(), /^Anterior\n/);
    });

    it('la portada usa la misma jerarquía en Para informarte', async () => {
      for (const ancho of [768, 1440, 2560]) {
        await abrir(driver, ancho, '/');
        const filas =
          await js(`return [...document.querySelectorAll('#articulos .articulos-otros article')]
          .map((a) => Math.round(a.getBoundingClientRect().left));`);
        assert.ok(filas.length >= 2 && new Set(filas).size === 1, `${ancho}: ${filas}`);
        const m = await cajas(driver, {
          principal: '#articulos .articulos-portada > article',
          texto: '#articulos .articulos-otros h3',
          foto: '#articulos .articulos-otros .foto-marco',
        });
        assert.ok(m.foto && m.foto.x >= m.texto.derecha, `${ancho} ${JSON.stringify(m)}`);
        assert.ok(filas[0] >= m.principal.derecha, `${ancho} ${JSON.stringify(m)}`);
      }
    });

    it('a 1440 el retrato del perfil y sus artículos llegan al margen', async () => {
      await abrir(driver, 1440, '/equipo/socio-a');
      const m = await cajas(driver, {
        rejilla: '.perfil-rejilla',
        retrato: '.perfil-retrato',
        escritos: '#escritos',
      });
      const fin = await js(`const r = document.querySelector('.perfil-rejilla');
        return r.getBoundingClientRect().right;`);
      const caso = `${fin} ${JSON.stringify(m)}`;
      assert.ok(Math.abs(m.retrato.derecha - fin) <= 1 && m.retrato.ancho <= 449, caso);
      assert.ok(Math.abs(m.escritos.derecha - fin) <= 1 && m.escritos.y >= m.retrato.abajo, caso);
    });
  });
}

// Casos que el contenido de ejemplo no tiene, en una copia: muchos artículos, textos largos, doce
// apartados, un área sin publicar y listas de uno, dos y tres.
describe('Artículos con otro contenido', () => {
  const TITULO =
    'Qué revisar antes de firmar un acuerdo de pensión de alimentos y cuidado personal en un caso ficticio y largo escrito solo para prueba';
  const RESUMEN = 'Resumen ficticio de prueba con varias frases seguidas. '.repeat(6).trim();
  const APARTADOS = Array.from(
    { length: 12 },
    (_, i) =>
      `## Apartado ficticio número ${i + 1} con un nombre algo largo\n\n` +
      'Texto de ejemplo que solo sirve para la prueba. '.repeat(12),
  ).join('\n\n');
  const ANCHOS = [320, 390, 768, 1024, 1440, 2560];
  let copia;
  let driver;
  let detenerCopia;
  let archivo;
  let extras;

  const servir = async () => {
    detenerCopia?.();
    await esperar(500);
    copia.compilar();
    detenerCopia = await iniciarVistaPrevia({ raiz: copia.raiz });
  };

  before(async () => {
    copia = crearCopia();
    archivo = (id) => copia.ruta(`src/content/articulos/${id}.md`);
    const modelo = readFileSync(archivo('articulo-de-ejemplo-1'), 'utf8');
    const variante = (fecha, cambios = (t) => t) =>
      cambios(modelo.replace(/^fecha: .*$/m, `fecha: ${fecha}`));
    const casos = {
      'caso-largo': variante('2026-12-28', (t) =>
        t
          .replace(/^titulo: .*$/m, `titulo: ${TITULO}`)
          .replace(/^resumen: >-\r?\n(?: {2}.*\r?\n)+/m, `resumen: ${RESUMEN}\n`),
      ),
      'caso-apartados': variante('2026-12-27', (t) =>
        t.replace(/^(---\r?\n[\s\S]*?\r?\n---\r?\n)[\s\S]*$/, `$1${APARTADOS}\n`),
      ),
      'caso-sin-area': variante('2026-12-26', (t) =>
        t.replace(/^area: .*$/m, 'area: area-no-publicada'),
      ),
    };
    for (let i = 4; i <= 9; i += 1) casos[`caso-${i}`] = variante(`2026-11-0${i}`);
    extras = Object.keys(casos);
    for (const [id, texto] of Object.entries(casos)) writeFileSync(archivo(id), texto);
    detener?.();
    detener = null;
    await servir();
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(async () => {
    await driver?.quit();
    detenerCopia?.();
    copia?.eliminar();
  });

  const sinDesborde = async (ruta) => {
    for (const ancho of ANCHOS) {
      await abrir(driver, ancho, ruta);
      assert.equal((await medirDesborde(driver)).sobra, 0, `${ruta} a ${ancho}`);
    }
  };

  it('con doce artículos, título de 120 caracteres y resumen largo no hay desborde', async () => {
    assert.ok(TITULO.length >= 120);
    await abrir(driver, 1440, '/articulos');
    assert.equal(
      await driver.executeScript(
        "return document.querySelectorAll('.lista-articulos article').length",
      ),
      12,
    );
    await sinDesborde('/articulos');
    await sinDesborde('/articulos/caso-largo');
    await sinDesborde('/');
  });

  it('con más de cuatro, el destacado usa todo el ancho y los demás van en dos columnas', async () => {
    for (const ancho of [960, 1440, 2560]) {
      await abrir(driver, ancho, '/articulos');
      const m = await cajas(driver, {
        lista: '.lista-articulos',
        principal: '.articulo-principal',
        foto: '.articulo-principal .foto-marco',
        texto: '.articulo-principal .articulo-texto',
      });
      const filas = await driver.executeScript(`
        return [...document.querySelectorAll('.lista-articulos .articulo-fila')].slice(0, 2)
          .map((a) => { const r = a.getBoundingClientRect(); return { x: r.left, derecha: r.right,
            y: r.top + scrollY }; });`);
      const caso = `${ancho} ${JSON.stringify([m, filas])}`;
      assert.ok(Math.abs(m.principal.ancho - m.lista.ancho) <= 1, caso);
      assert.ok(m.texto.x >= m.foto.derecha, caso);
      assert.ok(filas[0].y >= m.principal.abajo && Math.abs(filas[0].y - filas[1].y) <= 1, caso);
      assert.ok(filas[1].x >= filas[0].derecha, caso);
    }
  });

  it('con doce apartados y 700 px de alto el índice no tapa el texto ni se corta', async () => {
    for (const ancho of [1024, 1440, 2560]) {
      await abrir(driver, ancho, '/articulos/caso-apartados', 700);
      const m = await driver.executeScript(`
        const h = document.querySelectorAll('.lectura h2')[5];
        scrollTo({ top: h.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' });
        const i = document.querySelector('.indice-fijo'), r = i.getBoundingClientRect();
        const texto = document.querySelector('.lectura').getBoundingClientRect();
        i.scrollTop = i.scrollHeight;
        const ultimo = [...i.querySelectorAll('a')].at(-1).getBoundingClientRect();
        return { arriba: r.top, abajo: r.bottom, x: r.left, texto: texto.right,
          ultimo: ultimo.bottom, alto: innerHeight, cuantos: i.querySelectorAll('a').length };`);
      const caso = `${ancho} ${JSON.stringify(m)}`;
      assert.equal(m.cuantos, 12, caso);
      assert.ok(m.x >= m.texto, caso);
      assert.ok(m.arriba >= 60 && m.abajo <= m.alto && m.ultimo <= m.abajo + 1, caso);
    }
  });

  it('un artículo sin área publicada consulta sin área', async () => {
    await abrir(driver, 1440, '/articulos/caso-sin-area');
    const m = await driver.executeScript(CONSULTAS);
    const destino = '/contacto#formulario';
    assert.deepEqual([m.cierre, m.menu, m.barra], [[destino], [destino], [destino]]);
    for (const enlace of m.whatsapp) assert.ok(!enlace.includes('%C3%81rea'), enlace);
    assert.equal(
      await driver.executeScript("return document.querySelector('.articulo-area')"),
      null,
    );
  });

  it('con tres, dos y un artículo la jerarquía se mantiene', async () => {
    const quitar = (...ids) => ids.forEach((id) => rmSync(archivo(id)));
    const pasos = [
      [3, () => quitar(...extras)],
      [2, () => quitar('articulo-de-ejemplo-3')],
      [1, () => quitar('articulo-de-ejemplo-2')],
    ];
    for (const [cuantos, preparar] of pasos) {
      preparar();
      await servir();
      await sinDesborde('/articulos');
      await abrir(driver, 1440, '/articulos');
      const m = await cajas(driver, {
        principal: '.articulo-principal',
        foto: '.articulo-principal .foto-marco',
        texto: '.articulo-principal .articulo-texto',
        fila: '.articulo-fila',
      });
      const caso = `${cuantos} ${JSON.stringify(m)}`;
      assert.equal(!!m.fila, cuantos > 1, caso);
      if (cuantos === 1) {
        assert.ok(m.texto.x >= m.foto.derecha && m.principal.ancho >= 1200, caso);
      } else {
        assert.ok(m.fila.x >= m.principal.derecha, caso);
      }
    }
  });
});
