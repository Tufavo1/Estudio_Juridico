// Pruebas de la ruta en tableta y escritorio: tres paradas unidas por una línea desde la portada,
// situaciones que llevan al formulario y páginas de área sin huecos.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By, Key } from 'selenium-webdriver';
import { crearCopia } from '../helpers/copia.mjs';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const SITUACION = '/contacto#consulta-familia--pension-de-alimentos';

// Medidas de la portada a 390 px tomadas antes de la ruta de escritorio: izquierda, arriba, ancho y
// alto de cada pieza. Dependen del contenido de ejemplo. El alto total baja con el pie más corto.
const PIEZAS = [
  '#inicio h1',
  '.ruta-situacion .parada',
  '#inicio details[name="situacion"]',
  '#inicio .hero-acciones',
  '.portada-bajada',
  '#equipo .parada',
  '#equipo li',
  '#como h2',
  '#articulos h2',
  '#preguntas h2',
  '#testimonios h2',
  '#testimonios figure',
  '#consulta h2',
  '#consulta .consulta-breve',
];
// El alto incluye «Ingresar» en la línea final del pie, que en el teléfono suma 24 px.
const TELEFONO = {
  chrome: {
    alto: 4334,
    cajas: [
      [20, 222, 335, 110],
      [20, 350, 335, 32],
      [20, 386, 335, 52],
      [20, 556, 335, 44],
      [20, 612, 335, 96],
      [20, 756, 335, 32],
      [20, 857, 335, 109],
      [20, 1302, 335, 59],
      [20, 1850, 170, 30],
      [20, 2725, 335, 30],
      [20, 3029, 335, 30],
      [20, 3082, 335, 133],
      [20, 3263, 335, 65],
      [20, 3340, 335, 164],
    ],
  },
  firefox: {
    alto: 4287,
    cajas: [
      [20, 229, 350, 110],
      [20, 357, 350, 32],
      [20, 393, 350, 52],
      [20, 563, 350, 44],
      [20, 619, 350, 96],
      [20, 763, 350, 34],
      [20, 864, 350, 110],
      [20, 1318, 350, 59],
      [20, 1866, 170, 30],
      [20, 2748, 350, 30],
      [20, 3052, 350, 30],
      [20, 3105, 350, 109],
      [20, 3262, 350, 67],
      [20, 3342, 350, 164],
    ],
  },
};
// Alto de la portada a 1440 antes del cambio. Puede crecer como mucho un 5 %.
const ALTO_ESCRITORIO = 5104;

// Tramos de la línea, círculos y color de fondo de cada sección de la ruta.
const RUTA = `
const fondo = (nodo) => {
  for (; nodo; nodo = nodo.parentElement) {
    const color = getComputedStyle(nodo).backgroundColor;
    if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') return color;
  }
  return 'rgb(255, 255, 255)';
};
const paradas = [...document.querySelectorAll('main .parada')]
  .filter((p) => p.checkVisibility())
  .map((p) => {
    const caja = p.getBoundingClientRect();
    return { numero: p.dataset.parada, titulo: p.textContent.trim(), x: caja.left + 16,
      arriba: caja.top + scrollY, circulo: parseFloat(getComputedStyle(p, '::before').width) };
  });
// En la portada la línea cuelga del bloque de la primera parada y la sección recorta lo que sobra.
const tramos = [...document.querySelectorAll('#inicio, #areas, #areas ~ section')].map((s) => {
  const dueno = s.id === 'inicio' ? s.querySelector('.linea-ruta') : s;
  const linea = getComputedStyle(dueno, '::before'), caja = s.getBoundingClientRect();
  const propia = dueno.getBoundingClientRect();
  const inicio = propia.top + scrollY + parseFloat(linea.top);
  const abajo = caja.bottom + scrollY;
  const fin = inicio + parseFloat(linea.height);
  return { id: s.id, grosor: parseFloat(linea.borderLeftWidth), color: linea.borderLeftColor,
    fondo: fondo(s), x: propia.left + parseFloat(linea.left) + 1, inicio,
    fin: s.id === 'inicio' ? Math.min(fin, abajo) : fin, arriba: caja.top + scrollY, abajo };
});
return { paradas, tramos };`;

// Textos, imágenes y campos que la línea no debe tocar.
const CRUCES = `
const x = arguments[0], cruces = [];
let desde = -Infinity;
const revisar = (caja, que) => {
  // En la portada la línea nace en el primer círculo, así que la foto de más arriba no la cruza.
  if (caja.bottom > desde && caja.width > 1 && caja.height > 1 && caja.left < x + 4 && caja.right > x - 4) cruces.push(que);
};
for (const seccion of document.querySelectorAll('#inicio, #areas, #areas ~ section')) {
  desde = seccion.id === 'inicio'
    ? seccion.querySelector('.linea-ruta').getBoundingClientRect().top : -Infinity;
  const textos = document.createTreeWalker(seccion, NodeFilter.SHOW_TEXT);
  for (let n = textos.nextNode(); n; n = textos.nextNode()) {
    if (!n.textContent.trim() || !n.parentElement.checkVisibility()) continue;
    const rango = document.createRange();
    rango.selectNodeContents(n);
    for (const caja of rango.getClientRects()) revisar(caja, n.textContent.trim().slice(0, 30));
  }
  for (const n of seccion.querySelectorAll('img, iframe, input, select, textarea, summary'))
    if (n.checkVisibility()) revisar(n.getBoundingClientRect(), n.tagName);
}
return cruces;`;

// Borde izquierdo de cada sección: el menor entre su título y su contenido, porque en algunas van
// lado a lado.
const BORDES = `
return [...document.querySelectorAll('#areas, #areas ~ section')].map((s) => {
  const rango = document.createRange();
  rango.selectNodeContents(s.querySelector('h2'));
  const contenido = s.querySelector('.areas, .equipo, .foto-columna, .articulos-portada, ' +
    '.preguntas-lista, figure, .consulta-detalle');
  return Math.round(Math.min(rango.getBoundingClientRect().left,
    contenido.getBoundingClientRect().left));
});`;

const contraste = (a, b) => {
  const luz = (color) => {
    const [r, g, z] = color
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map((v) => v / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * z;
  };
  const [claro, oscuro] = [luz(a), luz(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
};

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

const preparar = async (driver, ancho, ruta, alto = 900) => {
  await fijarTamano(driver, ancho, alto);
  await driver.get(URL_BASE + ruta);
  // Las secciones se miden en su sitio, sin la aparición al desplazarse.
  await driver.executeScript(
    "document.documentElement.dataset.animaciones = 'detenidas';" +
      'return document.fonts.ready.then(() => true)',
  );
  // Un cuadro más para que la barra de acción termine de mostrarse.
  await esperar(100);
};

// Pulsa donde está el elemento, así gana lo que la persona tocaría de verdad.
const tocar = async (driver, selector) => {
  const nodo = await driver.findElement(By.css(selector));
  await driver.executeScript(
    "arguments[0].scrollIntoView({ block: 'center', behavior: 'instant' })",
    nodo,
  );
  await driver.actions().move({ origin: nodo }).click().perform();
};

for (const navegador of NAVEGADORES) {
  describe(`Ruta en tableta y escritorio en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const llegaA = (destino) =>
      driver.wait(
        async () => (await driver.getCurrentUrl()) === URL_BASE + destino,
        5000,
        `no llegó a ${destino}`,
      );

    it('a 768 y 1440 hay tres paradas en orden unidas por una línea que no cruza nada', async () => {
      for (const ancho of [768, 1440]) {
        await preparar(driver, ancho, '/');
        const { paradas, tramos } = await js(RUTA);
        assert.deepEqual(
          paradas.map((p) => [p.numero, p.titulo, p.circulo]),
          [
            ['1', '¿Qué te está pasando?', 32],
            ['2', 'Quién te atiende', 32],
            ['3', 'Conversemos sobre tu caso', 32],
          ],
          String(ancho),
        );
        const [{ x }] = paradas;
        for (const p of paradas) assert.ok(Math.abs(p.x - x) <= 1, `${ancho}: ${p.x} y ${x}`);
        for (const [i, t] of tramos.entries()) {
          const caso = `${ancho} ${JSON.stringify(t)}`;
          assert.equal(t.grosor, 2, caso);
          assert.ok(Math.abs(t.x - x) <= 1, caso);
          assert.ok(contraste(t.color, t.fondo) >= 3, caso);
          if (i > 0) assert.ok(Math.abs(t.inicio - t.arriba) <= 1, caso);
          if (i < tramos.length - 1) assert.ok(Math.abs(t.fin - t.abajo) <= 1, caso);
        }
        // Empieza dentro del primer círculo y termina dentro del último.
        const enCirculo = (y, parada) => y >= parada.arriba && y <= parada.arriba + 40;
        assert.ok(enCirculo(tramos[0].inicio, paradas[0]), `${ancho} inicio`);
        assert.ok(enCirculo(tramos.at(-1).fin, paradas[2]), `${ancho} final`);
        assert.equal(tramos[0].id, 'inicio');
        assert.equal(tramos.at(-1).id, 'consulta');
        assert.deepEqual(await js(CRUCES, x), [], String(ancho));
      }
    });

    it('títulos y contenido comparten un borde en cada ancho', async () => {
      for (const ancho of [768, 1024, 1440, 1920]) {
        await preparar(driver, ancho, '/');
        const bordes = await js(BORDES);
        assert.ok(Math.max(...bordes) - Math.min(...bordes) <= 2, `${ancho}: ${bordes}`);
      }
    });

    it('a 1440 una situación lleva a Contacto y el resto de la tarjeta al área', async () => {
      for (const [ruta, lista] of [
        ['/', '#areas'],
        ['/areas', '.bloques-area'],
      ]) {
        await preparar(driver, 1440, ruta);
        await tocar(driver, `${lista} a[href="${SITUACION}"]`);
        await llegaA(SITUACION);
        await driver.wait(
          () =>
            js(`return document.querySelector('#campo-tipo').value === 'familia' &&
              document.querySelector('#formulario [data-actual] [data-resumen]')?.textContent
                .includes('Pensión de alimentos') === true`),
          5000,
          'Contacto no recibió el área y la situación',
        );
        await preparar(driver, 1440, ruta);
        const tarjeta = `${lista} article:has(a[href="${SITUACION}"])`;
        await tocar(driver, `${tarjeta} :is(h2, h3) + p`);
        await llegaA('/areas/familia');
      }
    });

    it('con teclado se llega a cada situación y el foco se ve', async () => {
      for (const [ruta, lista] of [
        ['/', '#areas'],
        ['/areas', '.bloques-area'],
      ]) {
        await preparar(driver, 1440, ruta);
        const situaciones = await js(
          `return [...document.querySelectorAll(arguments[0] + ' a[href^="/contacto#consulta-"]')]
            .map((a) => a.getAttribute('href'));`,
          lista,
        );
        assert.ok(situaciones.length >= 9, `${ruta}: ${situaciones.length}`);
        const vistas = new Set();
        for (let i = 0; i < 60 && vistas.size < situaciones.length; i += 1) {
          await driver.actions().sendKeys(Key.TAB).perform();
          // Firefox no desplaza lo que ya se ve en parte, así que se mira la última línea del enlace,
          // que no debe quedar tapada.
          const foco = await js(`const a = document.activeElement, c = a.getBoundingClientRect();
            return { destino: a.getAttribute('href'), marca: getComputedStyle(a).outlineStyle,
              alFrente: a.contains(document.elementFromPoint(c.left + 4, c.bottom - 8)) };`);
          if (!situaciones.includes(foco.destino)) continue;
          assert.notEqual(foco.marca, 'none', foco.destino);
          assert.equal(foco.alFrente, true, foco.destino);
          vistas.add(foco.destino);
        }
        assert.equal(vistas.size, situaciones.length, ruta);
      }
    });

    it('cada situación mide 44 px, sin desborde ni errores de accesibilidad', async () => {
      for (const ancho of [768, 1024, 1440, 1920, 2560]) {
        for (const ruta of ['/', '/areas', '/areas/familia']) {
          await preparar(driver, ancho, ruta);
          assert.equal((await medirDesborde(driver)).sobra, 0, `${ancho} ${ruta}`);
          if (ruta === '/areas/familia') continue;
          const cortas = await js(
            `return [...document.querySelectorAll('.tarjeta-foto a[href^="/contacto#"]')]
              .filter((a) => a.getBoundingClientRect().height < 44).map((a) => a.textContent);`,
          );
          assert.deepEqual(cortas, [], `${ancho} ${ruta}`);
          if (ancho === 768 || ancho === 1440) {
            assert.deepEqual(await revisarAccesibilidad(driver), [], `${ancho} ${ruta}`);
          }
        }
      }
    });

    it('a 1440 la portada crece poco y el testimonio se separa de las preguntas', async () => {
      await preparar(driver, 1440, '/');
      const m = await js(`const fondo = (s) =>
          getComputedStyle(document.querySelector(s)).backgroundColor;
        return { alto: document.documentElement.scrollHeight,
          preguntas: fondo('#preguntas'), testimonios: fondo('#testimonios') };`);
      assert.ok(m.alto <= ALTO_ESCRITORIO * 1.05, `${m.alto} px`);
      assert.notEqual(m.testimonios, m.preguntas);
    });

    it('sin video las otras áreas usan todo el ancho', async () => {
      await preparar(driver, 1440, '/areas/familia');
      const [lista, pagina] =
        await js(`const pagina = document.querySelector('#mas-del-area > div');
        const estilo = getComputedStyle(pagina);
        return [document.querySelector('#mas-del-area ul').getBoundingClientRect().width,
          pagina.getBoundingClientRect().width - parseFloat(estilo.paddingLeft) -
            parseFloat(estilo.paddingRight)];`);
      assert.ok(Math.abs(lista - pagina) <= 2, `${lista} de ${pagina}`);
    });

    it('a 390 la portada queda como estaba', async () => {
      await preparar(driver, 390, '/', 844);
      const m = await js(
        `return { alto: document.documentElement.scrollHeight,
          cajas: arguments[0].map((s) => {
            const c = document.querySelector(s).getBoundingClientRect();
            return [c.left, c.top + scrollY, c.width, c.height].map(Math.round);
          }) };`,
        PIEZAS,
      );
      const antes = TELEFONO[navegador];
      assert.ok(Math.abs(m.alto - antes.alto) <= 1, `alto ${m.alto}`);
      for (const [i, caja] of m.cajas.entries()) {
        assert.ok(
          caja.every((valor, j) => Math.abs(valor - antes.cajas[i][j]) <= 1),
          `${PIEZAS[i]}: ${caja} y antes ${antes.cajas[i]}`,
        );
      }
    });
  });

  describe(`Ruta sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true });
    });
    after(() => driver?.quit());

    it('a 1440 se ven las paradas y la situación lleva al formulario', async () => {
      await fijarTamano(driver, 1440, 900);
      await driver.get(URL_BASE);
      const { paradas, tramos } = await driver.executeScript(RUTA);
      assert.equal(paradas.length, 3);
      assert.ok(tramos.every((t) => t.grosor === 2));
      await tocar(driver, `#areas a[href="${SITUACION}"]`);
      await driver.wait(async () => (await driver.getCurrentUrl()) === URL_BASE + SITUACION, 5000);
    });
  });
}

describe('Área sin personas publicadas', () => {
  let copia;
  let driver;
  let detenerCopia;
  before(async () => {
    copia = crearCopia();
    const carpeta = copia.ruta('src/content/equipo');
    for (const archivo of readdirSync(carpeta)) {
      const ruta = `${carpeta}/${archivo}`;
      writeFileSync(
        ruta,
        readFileSync(ruta, 'utf8').replace(/^areas:\r?\n(?: +- .+\r?\n)+/m, 'areas: []\n'),
      );
    }
    // Dos textos sin las dos partes de siempre: uno sin subtítulo y otro que parte con él.
    const textos = {
      penal: 'Primero.\n\nSegundo.\n\nTercero.\n',
      'penal-economico': '## Subtítulo\n\nPrimero.\n\nSegundo.\n',
    };
    for (const [area, texto] of Object.entries(textos)) {
      const ruta = copia.ruta(`src/content/areas/${area}.md`);
      const [, datos] = readFileSync(ruta, 'utf8').split(/^---\r?\n/m);
      writeFileSync(ruta, `---\n${datos}---\n${texto}`);
    }
    copia.compilar();
    detener?.();
    detener = null;
    await esperar(500);
    detenerCopia = await iniciarVistaPrevia({ raiz: copia.raiz });
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(async () => {
    await driver?.quit();
    detenerCopia?.();
    copia?.eliminar();
  });

  it('en escritorio el texto reparte el ancho y no deja una columna vacía', async () => {
    for (const ancho of [1280, 1440, 1920]) {
      await preparar(driver, ancho, '/areas/familia');
      const m = await driver.executeScript(`
        const pagina = document.querySelector('.area-texto').parentElement;
        const caja = pagina.getBoundingClientRect(), estilo = getComputedStyle(pagina);
        const textos = [...pagina.querySelectorAll('.area-texto :is(p, ul)')]
          .map((n) => n.getBoundingClientRect());
        return { personas: document.querySelectorAll('#abogados').length,
          izquierda: caja.left + parseFloat(estilo.paddingLeft),
          derecha: caja.right - parseFloat(estilo.paddingRight),
          desde: Math.min(...textos.map((c) => c.left)),
          hasta: Math.max(...textos.map((c) => c.right)),
          ancho: Math.max(...textos.map((c) => c.width)),
          columnas: [...pagina.querySelectorAll('.area-texto > div')]
            .map((n) => n.getBoundingClientRect().toJSON()) };`);
      assert.equal(m.personas, 0);
      assert.ok(m.desde - m.izquierda <= 2, JSON.stringify(m));
      // Las dos columnas llenan el ancho mientras la línea se lee bien. Más allá se detienen y la
      // segunda sigue junto a la primera, a 4 o 6 rem.
      assert.equal(m.columnas.length, 2, JSON.stringify(m));
      const [primera, segunda] = m.columnas;
      const hueco = segunda.left - primera.right;
      assert.ok(hueco >= 63 && hueco <= 97, `${ancho}: hueco de ${hueco}`);
      assert.ok(Math.abs(primera.width - segunda.width) <= 2, JSON.stringify(m));
      if (ancho <= 1440) assert.ok(m.derecha - m.hasta <= 2, JSON.stringify(m));
      else assert.ok(segunda.width >= 600, `${ancho}: columnas de ${segunda.width}`);
      assert.ok(m.ancho <= 720, `${ancho}: líneas de ${m.ancho}`);
      assert.equal((await medirDesborde(driver)).sobra, 0);
      assert.deepEqual(await revisarAccesibilidad(driver), []);
    }
    await preparar(driver, 390, '/areas/familia');
    assert.equal((await medirDesborde(driver)).sobra, 0);
  });

  it('un texto sin subtítulo, o que empieza por uno, se lee en una sola columna', async () => {
    for (const area of ['penal', 'penal-economico']) {
      await preparar(driver, 1440, `/areas/${area}`);
      const bordes = await driver.executeScript(`
        return [...document.querySelectorAll('.area-sola :is(p, h2)')]
          .map((n) => Math.round(n.getBoundingClientRect().left));`);
      assert.ok(bordes.length >= 3, area);
      assert.equal(new Set(bordes).size, 1, `${area}: ${bordes}`);
    }
  });
});
