// La página de un área como primera parada de la ruta: título y foto alineados, las situaciones como
// lista principal, la línea en el margen y el contexto que llega a la consulta desde cada entrada.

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

const SLUG = 'consulta-familia--pension-de-alimentos';
const AREA = '/areas/familia';

const abrir = async (driver, ancho, ruta, alto = 900) => {
  // Sin pasar por una página vacía, cambiar solo el fragmento no recarga.
  await driver.get('about:blank');
  await fijarTamano(driver, ancho, alto);
  await driver.get(URL_BASE + ruta);
  await driver.executeScript('return document.fonts.ready.then(() => true)');
};

// Distancia entre las migas y el título, y entre los topes del título y la foto.
const CABECERA = `const c = (s) => document.querySelector(s)?.getBoundingClientRect();
  const migas = c('main nav[aria-label="Migas de pan"]'), h1 = c('main h1'), foto = c('main .cabecera-foto');
  return { hueco: h1.top - migas.bottom, desfase: foto ? foto.top - h1.top : null };`;

// Círculos, línea y lo que la línea pueda tocar entre el título y la consulta.
const RUTA = `const h1 = document.querySelector('main h1');
  const titulo = document.querySelector('#consulta h2');
  const tramo = (n, seudo) => {
    const e = getComputedStyle(n, seudo), c = n.getBoundingClientRect();
    return { x: c.left + parseFloat(e.left) + 1, grosor: parseFloat(e.borderLeftWidth),
      desde: c.top + scrollY + parseFloat(e.top), alto: parseFloat(e.height), dibuja: e.content !== 'none' };
  };
  const circulo = (n) => {
    const e = getComputedStyle(n, '::before'), c = n.getBoundingClientRect();
    return { numero: n.dataset.parada, ancho: e.display === 'none' ? 0 : parseFloat(e.width),
      derecha: c.left + parseFloat(e.width), centro: c.left + parseFloat(e.width) / 2 };
  };
  const rango = document.createRange(); rango.selectNodeContents(h1);
  const linea = tramo(document.querySelector('.area-rejilla'), '::before');
  const cruces = [];
  for (const raiz of document.querySelectorAll('.area-ruta, #consulta')) {
    const textos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = textos.nextNode(); n; n = textos.nextNode()) {
      if (!n.textContent.trim() || !n.parentElement.checkVisibility()) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects())
        if (b.width > 1 && b.left < linea.x + 4 && b.right > linea.x - 4 && b.bottom > linea.desde)
          cruces.push(n.textContent.trim().slice(0, 30));
    }
    for (const n of raiz.querySelectorAll('img, input, select, textarea')) {
      const b = n.getBoundingClientRect();
      if (n.checkVisibility() && b.left < linea.x + 4 && b.right > linea.x - 4 && b.bottom > linea.desde)
        cruces.push(n.tagName);
    }
  }
  // Al lado del texto el punto lo dibuja la rejilla, y en una columna el título de las personas.
  const dibujados = [['.area-rejilla', '::after'], ['#abogados > h2', '::before']]
    .map(([selector, seudo]) => getComputedStyle(document.querySelector(selector), seudo))
    .filter((e) => e.content !== 'none' && e.display !== 'none');
  return { uno: circulo(h1), tres: circulo(titulo), linea, cruces,
    texto: rango.getBoundingClientRect().left,
    finArea: document.querySelector('.area-ruta').getBoundingClientRect().bottom + scrollY,
    consulta: tramo(document.querySelector('#consulta'), '::before'),
    consultaArriba: document.querySelector('#consulta').getBoundingClientRect().top + scrollY,
    puntos: dibujados.length };`;

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Página de área en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const pulsar = async (selector, teclado) => {
      const nodo = await driver.findElement(By.css(selector));
      await js("arguments[0].scrollIntoView({ block: 'center', behavior: 'instant' })", nodo);
      if (teclado) await nodo.sendKeys(Key.ENTER);
      else await nodo.click();
    };
    const llega = async (destino, caso) => {
      await driver.wait(
        async () => (await driver.getCurrentUrl()) === URL_BASE + destino,
        5000,
        `${caso}: no llegó a ${destino}`,
      );
      await driver.wait(
        () => js("return document.querySelector('#campo-tipo')?.value === 'familia'"),
        5000,
        `${caso}: el formulario no recibió el área`,
      );
    };

    it('el título y la foto parten arriba, en el área y en el artículo', async () => {
      for (const ancho of [1024, 1440, 2560]) {
        for (const ruta of [AREA, '/areas/penal', '/articulos/articulo-de-ejemplo-1']) {
          await abrir(driver, ancho, ruta);
          const { desfase } = await js(CABECERA);
          assert.ok(Math.abs(desfase) <= 8, `${ancho} ${ruta}: ${desfase}`);
        }
      }
    });

    it('las situaciones son filas a lo ancho de la columna, con señal y 56 px', async () => {
      for (const ancho of [390, 1440]) {
        await abrir(driver, ancho, AREA);
        const filas = await js(`const texto = document.querySelector('.area-texto');
          return [...texto.querySelectorAll('.enlace-situacion')].map((a) => {
            const c = a.getBoundingClientRect(), lista = a.closest('ul');
            return { alto: c.height, parte: c.width / texto.getBoundingClientRect().width,
              senal: !!a.querySelector('svg[aria-hidden="true"], [aria-hidden="true"] svg'),
              vineta: getComputedStyle(lista).listStyleType,
              filete: parseFloat(getComputedStyle(a.closest('li')).borderTopWidth) }; });`);
        assert.equal(filas.length, 3);
        for (const f of filas) {
          assert.ok(
            f.alto >= 56 && f.parte >= 0.99 && f.senal && f.vineta === 'none' && f.filete >= 1,
            `${ancho} ${JSON.stringify(f)}`,
          );
        }
      }
    });

    it('a 1440 la primera situación se ve sin desplazarse', async () => {
      await abrir(driver, 1440, AREA);
      const fin = await js(
        "return document.querySelector('.area-texto .enlace-situacion').getBoundingClientRect().bottom",
      );
      assert.ok(fin <= 900, `${fin}`);
    });

    it('desde 40 rem la ruta va del 1 del título al 3 de la consulta, sin cruzar nada', async () => {
      for (const ancho of [768, 1440]) {
        await abrir(driver, ancho, AREA);
        const m = await js(RUTA);
        const caso = `${ancho} ${JSON.stringify(m)}`;
        assert.deepEqual([m.uno.numero, m.tres.numero], ['1', '3'], caso);
        assert.ok(m.uno.ancho >= 32 && m.uno.derecha < m.texto, caso);
        assert.ok(Math.abs(m.uno.centro - m.tres.centro) <= 1, caso);
        assert.ok(m.linea.dibuja && m.linea.grosor === 2, caso);
        assert.ok(Math.abs(m.linea.x - m.uno.centro) <= 1, caso);
        assert.ok(m.linea.desde + m.linea.alto >= m.finArea - 1, caso);
        assert.ok(m.consulta.dibuja && Math.abs(m.consulta.x - m.uno.centro) <= 1, caso);
        assert.ok(Math.abs(m.consulta.desde - m.consultaArriba) <= 1, caso);
        // Con las personas en su columna el punto parecía cerrar las situaciones y se quitó.
        assert.equal(m.puntos, ancho < 960 ? 1 : 0, caso);
        assert.deepEqual(m.cruces, [], caso);
      }
    });

    it('en el teléfono el título queda en el eje, sin círculo ni línea', async () => {
      await abrir(driver, 390, AREA, 844);
      const m = await js(RUTA);
      assert.equal(m.uno.ancho, 0);
      assert.equal(m.linea.dibuja, false);
      assert.equal(m.consulta.dibuja, false);
    });

    it('el área elegida llega a la consulta desde cada entrada, con clic y con teclado', async () => {
      const directa = `/contacto#${SLUG}`;
      for (const teclado of [false, true]) {
        const con = teclado ? 'con teclado' : 'con clic';

        await abrir(driver, 1440, '/');
        await pulsar('#inicio details[data-area="familia"] > summary', teclado);
        await pulsar(`#inicio details[data-area="familia"] a[href="${directa}"]`, teclado);
        await llega(directa, `portada ${con}`);

        await abrir(driver, 1440, '/areas');
        await pulsar(`.bloques-area a[href="${directa}"]`, teclado);
        await llega(directa, `listado ${con}`);

        await abrir(driver, 1440, AREA);
        await pulsar(`.area-texto a[href="#${SLUG}"]`, teclado);
        await llega(`${AREA}#${SLUG}`, `área ${con}`);

        await abrir(driver, 1440, '/equipo');
        await pulsar('header .areas-boton', teclado);
        await pulsar(`#submenu-areas a[href="${AREA}"]`, teclado);
        await llega(AREA, `menú ${con}`);

        await abrir(driver, 1440, AREA);
        await pulsar('header .menu-accion a', teclado);
        await llega(`${AREA}#formulario`, `encabezado ${con}`);

        await abrir(driver, 390, AREA, 844);
        await driver.wait(() => js("return document.body.hasAttribute('data-barra')"), 5000);
        const barra = await driver.findElement(By.css('#barra-accion .barra-agenda a'));
        if (teclado) await barra.sendKeys(Key.ENTER);
        else await barra.click();
        await llega(`${AREA}#formulario`, `barra ${con}`);
      }
    });
  });
}

// Alto de cada enlace y aire entre el final de un texto y el comienzo del siguiente.
const SEPARACION = `return [...document.querySelectorAll(arguments[0])]
  .filter((lista) => lista.checkVisibility()).map((lista) => {
    const cajas = [...lista.querySelectorAll('.enlace-situacion')].map((a) => {
      const r = document.createRange(); r.selectNodeContents(a);
      const lineas = [...r.getClientRects()];
      return { alto: a.getBoundingClientRect().height,
        arriba: Math.min(...lineas.map((l) => l.top)),
        abajo: Math.max(...lineas.map((l) => l.bottom)),
        lineas: new Set(lineas.map((l) => Math.round(l.top))).size };
    });
    return { altos: cajas.map((c) => c.alto), lineas: cajas.map((c) => c.lineas),
      aire: cajas.slice(1).map((c, i) => c.arriba - cajas[i].abajo) };
  });`;

// Columnas de cada fila de área y lo que mide la foto frente a lo que la acompaña.
const FILAS_DE_AREA = `return [...document.querySelectorAll(arguments[0])].map((f) => {
  const c = (s) => f.querySelector(s).getBoundingClientRect();
  const foto = c('.foto-marco'), texto = c('.fila-area-texto'), lista = c('ul'), enlace = c('.area-enlace');
  return { fila: f.getBoundingClientRect().width, foto: foto.width, alto: foto.height,
    proporcion: foto.width / foto.height, contenido: Math.max(lista.bottom, enlace.bottom) - texto.top,
    apiladas: Math.abs(lista.left - texto.left) <= 1 && lista.top >= texto.bottom - 1,
    medida: texto.width, hueco: foto.left - Math.max(lista.right, texto.right) };
});`;

for (const navegador of NAVEGADORES) {
  describe(`Listados de áreas en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);

    it('los enlaces de situaciones guardan la misma separación con una o dos líneas', async () => {
      let dobles = 0;
      for (const [ruta, anchos] of [
        ['/areas', [320, 390, 1024, 1440]],
        ['/', [768, 1024, 1440]],
      ]) {
        for (const ancho of anchos) {
          await abrir(driver, ancho, ruta);
          for (const lista of await js(SEPARACION, '.fila-area > ul')) {
            const caso = `${ancho} ${ruta} ${JSON.stringify(lista)}`;
            dobles += lista.lineas.filter((n) => n > 1).length;
            assert.ok(
              lista.altos.every((alto) => alto >= 43.5),
              caso,
            );
            assert.ok(Math.min(...lista.aire) >= 12, caso);
            assert.ok(Math.max(...lista.aire) - Math.min(...lista.aire) <= 3, caso);
          }
        }
      }
      assert.ok(dobles > 0, 'ningún enlace de dos líneas, la prueba no mide nada');
    });

    it('entre 60 y 75 rem el listado apila texto y situaciones junto a la foto', async () => {
      for (const ancho of [1024, 1100, 1199]) {
        await abrir(driver, ancho, '/areas');
        for (const f of await js(FILAS_DE_AREA, '.bloque-area')) {
          const caso = `${ancho} ${JSON.stringify(f)}`;
          assert.ok(f.apiladas && f.medida >= 380 && f.foto / f.fila >= 0.3, caso);
        }
      }
      await abrir(driver, 1280, '/areas');
      for (const f of await js(FILAS_DE_AREA, '.bloque-area')) {
        assert.ok(!f.apiladas, JSON.stringify(f));
      }
    });

    it('a 2560 la foto no deja un vacío grande bajo el texto', async () => {
      for (const [ruta, filas] of [
        ['/areas', '.bloque-area'],
        ['/', '#areas .fila-area'],
      ]) {
        await abrir(driver, 2560, ruta, 1440);
        for (const f of await js(FILAS_DE_AREA, filas)) {
          const caso = `${ruta} ${JSON.stringify(f)}`;
          assert.ok(f.alto - f.contenido <= 180, caso);
          assert.ok(f.foto / f.fila >= 0.3 && f.proporcion < 2.4 && f.hueco <= 80, caso);
        }
      }
    });

    it('en la página del área los artículos y las otras áreas terminan en el mismo borde', async () => {
      for (const ancho of [1440, 1920, 2560]) {
        await abrir(driver, ancho, AREA);
        const [articulos, otras] = await js(
          `return ['#relacionados article', '#mas-del-area nav ul > li:last-child']
            .map((s) => document.querySelector(s).getBoundingClientRect().right);`,
        );
        assert.ok(Math.abs(articulos - otras) <= 1, `${ancho}: ${articulos} y ${otras}`);
      }
    });
  });
}

describe('Área con contenido extremo', () => {
  const TITULO = 'Recursos de protección y reclamaciones administrativas largas';
  const LARGA =
    'Reclamaciones por decisiones de organismos públicos que afectan a una persona o su familia';
  let copia;
  let driver;
  let detenerCopia;

  before(async () => {
    copia = crearCopia();
    const escribir = (area, cambiar) => {
      const ruta = copia.ruta(`src/content/areas/${area}.md`);
      writeFileSync(ruta, cambiar(readFileSync(ruta, 'utf8')));
    };
    const partes = (texto) => texto.split(/^---\r?\n/m);
    const lista = (n) => Array.from({ length: n }, (_, i) => `- Situación ${i + 1}.`).join('\n');
    // Penal: título de 60 caracteres, una sola situación muy larga, sin foto y sin personas.
    escribir('penal', (texto) => {
      const [, datos] = partes(texto);
      const cabeza = datos
        .replace(/^titulo: .*$/m, `titulo: ${TITULO}`)
        .replace(/^imagen: .*\r?\n/m, '');
      return `---\n${cabeza}---\nTexto.\n\n- ${LARGA}.\n`;
    });
    // Penal económico: sin lista de situaciones.
    escribir('penal-economico', (texto) => `---\n${partes(texto)[1]}---\nSolo un párrafo.\n`);
    // Familia: nueve situaciones y cuatro personas.
    escribir('familia', (texto) => `---\n${partes(texto)[1]}---\nTexto.\n\n${lista(9)}\n`);
    const equipo = copia.ruta('src/content/equipo');
    const modelo = readFileSync(`${equipo}/socia-b.md`, 'utf8');
    for (const archivo of readdirSync(equipo)) {
      const ruta = `${equipo}/${archivo}`;
      writeFileSync(
        ruta,
        readFileSync(ruta, 'utf8').replace(/^areas:\r?\n(?: +- .+\r?\n)+/m, 'areas: []\n'),
      );
    }
    for (let i = 1; i <= 4; i += 1) {
      writeFileSync(
        `${equipo}/persona-${i}.md`,
        modelo
          .replace(/^nombre: .*$/m, `nombre: Persona de Ejemplo ${i}`)
          .replace(/^areas:\r?\n(?: +- .+\r?\n)+/m, 'areas:\n  - familia\n')
          .replace(/^orden: .*$/m, `orden: ${10 + i}`),
      );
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

  const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);

  it('entra sin desborde ni problemas de accesibilidad en cada ancho', async () => {
    for (const area of ['penal', 'penal-economico', 'familia']) {
      for (const ancho of [320, 390, 768, 1024, 1440, 2560]) {
        await abrir(driver, ancho, `/areas/${area}`);
        assert.equal((await medirDesborde(driver)).sobra, 0, `${ancho} ${area}`);
        if (ancho === 390 || ancho === 1440) {
          assert.deepEqual(await revisarAccesibilidad(driver), [], `${ancho} ${area}`);
        }
      }
    }
  });

  it('las migas quedan a la misma distancia del título con foto y sin ella', async () => {
    for (const ancho of [390, 768, 1440]) {
      const huecos = [];
      for (const area of ['familia', 'penal']) {
        await abrir(driver, ancho, `/areas/${area}`);
        huecos.push((await js(CABECERA)).hueco);
      }
      assert.ok(Math.abs(huecos[0] - huecos[1]) <= 1, `${ancho}: ${huecos}`);
    }
  });

  it('una y nueve situaciones se ven enteras como filas', async () => {
    for (const [area, cuantas] of [
      ['penal', 1],
      ['familia', 9],
    ]) {
      await abrir(driver, 320, `/areas/${area}`);
      const altos = await js(`return [...document.querySelectorAll('.area-texto .enlace-situacion')]
        .map((a) => a.getBoundingClientRect().height);`);
      assert.equal(altos.length, cuantas, area);
      assert.ok(
        altos.every((alto) => alto >= 56),
        `${area}: ${altos}`,
      );
    }
  });

  it('sin lista de situaciones queda un acceso a la consulta con el área elegida', async () => {
    await abrir(driver, 1440, '/areas/penal-economico');
    const acceso = await driver.findElement(By.css('main a[href="#consulta-penal-economico"]'));
    assert.ok(await acceso.isDisplayed());
    await acceso.click();
    await driver.wait(
      () => js("return document.querySelector('#campo-tipo').value === 'penal-economico'"),
      5000,
    );
  });

  it('cuatro personas se reparten la segunda columna y ninguna deja la sección', async () => {
    await abrir(driver, 1920, '/areas/familia');
    assert.equal(await js("return document.querySelectorAll('#abogados li').length"), 4);
    const columnas = await js(`return new Set([...document.querySelectorAll('#abogados li')]
      .map((li) => Math.round(li.getBoundingClientRect().left))).size;`);
    assert.equal(columnas, 2);
    await abrir(driver, 1440, '/areas/penal');
    assert.equal(await js("return document.querySelectorAll('#abogados').length"), 0);
  });
});
