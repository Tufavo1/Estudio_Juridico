// El equipo como segunda parada de la ruta: las filas de /equipo, la cabecera del perfil y la
// consulta que se abre desde él sin volver a explicar el área.

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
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

const PERFIL = '/equipo/socio-a';

const abrir = async (driver, ancho, ruta, alto = 900) => {
  await driver.get('about:blank');
  await fijarTamano(driver, ancho, alto);
  await driver.get(URL_BASE + ruta);
  await driver.executeScript('return document.fonts.ready.then(() => true)');
};

// Cajas de cada fila del equipo, en la página.
const FILAS = `return [...document.querySelectorAll('.filas-equipo > article')].map((a) => {
  const c = (s) => a.querySelector(s)?.getBoundingClientRect();
  const caja = a.getBoundingClientRect(), foto = c('.retrato'), texto = c('.fila-texto');
  const nombre = a.querySelector('h2');
  return { x: caja.left, y: caja.top + scrollY, ancho: caja.width, alto: caja.height,
    derecha: caja.right, foto: foto.width, altoFoto: foto.height, finFoto: foto.right,
    texto: texto.left, anchoTexto: texto.width, areas: c('.fila-areas')?.left,
    abajoAreas: c('.fila-areas')?.top, finAreas: c('.fila-areas')?.right, finTexto: texto.bottom,
    letra: parseFloat(getComputedStyle(nombre).fontSize),
    cargo: a.querySelector('.persona-cargo').textContent.trim() };
});`;

// Círculo de la cabecera, tramos de línea, puntos de cada persona y texto o fotos que se crucen.
const RUTA = `const h1 = document.querySelector('main h1');
  const circulo = getComputedStyle(h1, '::before'), c = h1.getBoundingClientRect();
  const uno = { numero: h1.dataset.parada,
    ancho: circulo.display === 'none' || circulo.content === 'none' ? 0 : parseFloat(circulo.width),
    centro: c.left + parseFloat(circulo.width) / 2 };
  const trazo = (n, seudo) => {
    const e = getComputedStyle(n, seudo), r = n.getBoundingClientRect();
    return e.content !== 'none' && e.display !== 'none' && parseFloat(e.borderLeftWidth) === 2
      ? r.left + parseFloat(e.left) + 1 : null;
  };
  const cabecera = document.querySelector('.equipo-cabecera');
  const filas = [...document.querySelectorAll('.filas-equipo > article')];
  const puntos = filas.map((a) => {
    const e = getComputedStyle(a, '::after');
    if (e.content === 'none' || e.display === 'none') return null;
    return { centro: a.getBoundingClientRect().left + parseFloat(e.left) + parseFloat(e.width) / 2,
      hueco: e.backgroundColor === 'rgb(255, 255, 255)' && parseFloat(e.borderTopWidth) === 2 };
  });
  const texto = document.createRange(); texto.selectNodeContents(h1);
  const margen = uno.centro + 8;
  const cruces = [...document.querySelectorAll('.filas-equipo :is(h2, p, a, img)')]
    .filter((n) => { const r = n.getBoundingClientRect();
      return r.width > 1 && r.left < margen && r.right > uno.centro - 8; })
    .map((n) => n.textContent.trim().slice(0, 20) || n.tagName);
  return { uno, texto: texto.getClientRects()[0].left, puntos, cruces,
    cabecera: cabecera ? trazo(cabecera, '::before') : null,
    lineas: filas.map((a) => trazo(a, '::before')) };`;

// Piezas de la cabecera de un perfil.
const PERFIL_CAJAS = `const c = (s) => {
  const r = document.querySelector(s)?.getBoundingClientRect();
  return r && { x: r.left, y: r.top + scrollY, ancho: r.width, alto: r.height, derecha: r.right,
    abajo: r.bottom + scrollY };
};
return { h1: c('main h1'), bajada: c('main .bajada-cabecera'), retrato: c('.perfil-retrato'),
  areas: c('#areas-del-perfil'), presentacion: c('.perfil-presentacion'), curriculum: c('#curriculum'),
  escritos: c('#escritos') };`;

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Equipo y perfil en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);

    it('a 1440 cada persona tiene un retrato grande, nombre destacado y cargo en una línea', async () => {
      await abrir(driver, 1440, '/equipo');
      for (const f of await js(FILAS)) {
        const caso = JSON.stringify(f);
        assert.ok(f.foto >= 310 && f.foto <= 330 && f.letra >= 32, caso);
        assert.match(f.cargo, /^Soci[oa]\. Abogad[oa] \(perfil ficticio\)$/);
        assert.ok(f.areas >= f.texto + f.anchoTexto && Math.abs(f.finAreas - f.derecha) <= 1, caso);
      }
    });

    it('desde 40 rem el círculo 2 y la línea unen a cada persona con un punto hueco', async () => {
      for (const ancho of [768, 1440]) {
        await abrir(driver, ancho, '/equipo');
        const m = await js(RUTA);
        const caso = `${ancho} ${JSON.stringify(m)}`;
        assert.equal(m.uno.numero, '2', caso);
        assert.ok(m.uno.ancho >= 32 && m.uno.centro < m.texto, caso);
        for (const x of [m.cabecera, ...m.lineas]) {
          assert.ok(x !== null && Math.abs(x - m.uno.centro) <= 1, caso);
        }
        for (const p of m.puntos) {
          assert.ok(p?.hueco && Math.abs(p.centro - m.uno.centro) <= 1, caso);
        }
        assert.deepEqual(m.cruces, [], caso);
      }
      await abrir(driver, 390, '/equipo', 844);
      const chico = await js(RUTA);
      assert.equal(chico.uno.ancho, 0);
      assert.deepEqual(
        [chico.cabecera, ...chico.lineas, ...chico.puntos],
        [null, null, null, null, null],
      );
    });

    it('a 2560, de a dos, la línea marca la primera columna y termina en su punto', async () => {
      await abrir(driver, 2560, '/equipo', 1440);
      const m = await js(RUTA);
      assert.ok(m.puntos[0] && m.puntos[1] === null && m.lineas[1] === null, JSON.stringify(m));
      const [alto, fila] = await js(`const a = document.querySelector('.filas-equipo > article');
        return [parseFloat(getComputedStyle(a, '::before').height), a.offsetHeight];`);
      assert.ok(alto < fila / 2, `${alto} de ${fila}`);
    });

    it('a 1440 y 2560 el retrato del perfil parte con el título en la segunda columna', async () => {
      for (const ancho of [1440, 2560]) {
        await abrir(driver, ancho, PERFIL, 1440);
        const m = await js(PERFIL_CAJAS);
        const caso = `${ancho} ${JSON.stringify(m)}`;
        assert.ok(Math.abs(m.retrato.y - m.h1.y) <= 8 && m.retrato.ancho >= 400, caso);
        assert.ok(m.retrato.x >= m.bajada.derecha, caso);
        assert.ok(m.areas.y >= m.bajada.abajo && m.areas.abajo <= m.curriculum.y, caso);
        assert.ok(Math.abs(m.areas.x - m.h1.x) <= 1, caso);
        if (ancho === 2560) {
          assert.ok(
            m.escritos.x >= m.retrato.derecha && Math.abs(m.escritos.y - m.h1.y) <= 8,
            caso,
          );
        }
      }
    });

    it('a 768 el retrato y la presentación van lado a lado, sin vacío', async () => {
      await abrir(driver, 768, PERFIL, 1024);
      const m = await js(PERFIL_CAJAS);
      const caso = JSON.stringify(m);
      assert.ok(m.retrato.x >= m.presentacion.derecha && m.retrato.x >= m.h1.derecha, caso);
      assert.ok(m.retrato.y < m.presentacion.y && m.retrato.abajo > m.presentacion.y, caso);
      const hueco = m.curriculum.y - Math.max(m.retrato.abajo, m.presentacion.abajo);
      assert.ok(hueco >= 0 && hueco <= 64, `${hueco} ${caso}`);
    });

    it('en el teléfono el retrato va tras el nombre y no pasa de media pantalla', async () => {
      for (const [ancho, alto] of [
        [320, 568],
        [390, 844],
      ]) {
        await abrir(driver, ancho, PERFIL, alto);
        const m = await js(PERFIL_CAJAS);
        const caso = `${ancho} ${JSON.stringify(m)}`;
        assert.ok(m.retrato.y >= m.bajada.abajo && m.retrato.abajo <= m.areas.y, caso);
        assert.ok(m.retrato.alto <= alto / 2 + 1 && m.retrato.ancho >= 160, caso);
      }
    });

    it('con dos áreas la consulta deja elegir cada una y el formulario la recibe', async () => {
      for (const teclado of [false, true]) {
        await abrir(driver, 1440, PERFIL);
        assert.match(
          await driver.findElement(By.css('.consulta-areas')).getText(),
          /^Sobre qué quieres consultar/,
        );
        for (const [area, titulo] of [
          ['penal', 'Penal'],
          ['penal-economico', 'Penal económico'],
          ['penal', 'Penal'],
        ]) {
          const enlace = await driver.findElement(
            By.css(`.consulta-areas a[href="#consulta-${area}"]`),
          );
          await js("arguments[0].scrollIntoView({ block: 'center', behavior: 'instant' })", enlace);
          if (teclado) await enlace.sendKeys(Key.ENTER);
          else await enlace.click();
          await driver.wait(
            () => js("return document.querySelector('#campo-tipo').value === arguments[0]", area),
            5000,
            `el formulario no recibió ${area}`,
          );
          const resumen = await driver.findElement(By.id(`consulta-${area}`));
          assert.equal(await resumen.getText(), `Tu consulta: ${titulo}.`);
        }
      }
      for (const ancho of [320, 390, 1440]) {
        await abrir(driver, ancho, PERFIL);
        assert.equal((await medirDesborde(driver)).sobra, 0, String(ancho));
        const altos = await js(`return [...document.querySelectorAll('.consulta-areas a')]
          .map((a) => a.getBoundingClientRect().height);`);
        assert.ok(
          altos.every((alto) => alto >= 43.5),
          `${ancho}: ${altos}`,
        );
      }
    });
  });
}

describe('Equipo con contenido extremo', () => {
  const NOMBRE = 'Maximiliano Alejandro de la Fuente y Montenegro Ejemplo Ruiz';
  const RESENA = `${'Atiende consultas y lleva causas de ejemplo ante distintos tribunales. '.repeat(6)}Perfil ficticio.`;
  let copia;
  let driver;
  let detenerCopia;

  before(async () => {
    copia = crearCopia();
    const equipo = copia.ruta('src/content/equipo');
    const modelo = readFileSync(`${equipo}/socia-b.md`, 'utf8');
    const unaArea = (texto, area) =>
      texto.replace(/^areas:\r?\n(?: +- .+\r?\n)+/m, `areas:\n  - ${area}\n`);
    const sinFoto = (texto) => texto.replace(/^foto: .*\r?\n/m, '');
    const nombrar = (texto, nombre, orden) =>
      texto
        .replace(/^nombre: .*$/m, `nombre: ${nombre}`)
        .replace(/^orden: .*$/m, `orden: ${orden}`);
    const personas = {
      'persona-3': nombrar(modelo, NOMBRE, 3),
      'persona-4': nombrar(modelo, 'Persona de Ejemplo Cuatro', 4).replace(
        /^bioBreve: .*$/m,
        `bioBreve: ${RESENA}`,
      ),
      'persona-5': sinFoto(nombrar(modelo, 'Persona de Ejemplo Cinco', 5)),
      'persona-6': unaArea(nombrar(modelo, 'Persona de Ejemplo Seis', 6), 'familia'),
    };
    for (const [id, texto] of Object.entries(personas)) {
      writeFileSync(`${equipo}/${id}.md`, texto);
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

  it('1, 2, 3 y 6 personas entran sin desborde, con retratos iguales y sin huecos', async () => {
    for (const ancho of [320, 390, 768, 1440, 1920, 2560]) {
      // Se parte por las seis y se quitan desde el final, que es lo único que cambia la hoja.
      // La última vuelta deja el nombre largo y la reseña larga entre tres.
      for (const cantidad of [6, 3, 2, 1]) {
        await abrir(driver, ancho, '/equipo');
        await js(
          `const lista = document.querySelector('.filas-equipo');
           while (lista.children.length > arguments[0]) lista.lastElementChild.remove();`,
          cantidad,
        );
        const filas = await js(FILAS);
        const caso = `${ancho} ${cantidad} ${JSON.stringify(filas)}`;
        assert.equal(filas.length, cantidad, caso);
        assert.equal((await medirDesborde(driver)).sobra, 0, caso);
        for (const f of filas) {
          assert.ok(Math.abs(f.foto - filas[0].foto) <= 1, caso);
          assert.ok(Math.abs(f.altoFoto - filas[0].altoFoto) <= 1, caso);
        }
        const columnas = new Set(filas.map((f) => Math.round(f.x))).size;
        assert.equal(columnas, ancho >= 1920 && cantidad % 2 === 0 ? 2 : 1, caso);
        for (let i = columnas; i < filas.length; i += 1) {
          const arriba = filas[i - columnas];
          assert.ok(Math.abs(filas[i].y - (arriba.y + arriba.alto)) <= 1, caso);
        }
      }
      if (ancho === 390 || ancho === 1440) {
        await abrir(driver, ancho, '/equipo');
        assert.deepEqual(await revisarAccesibilidad(driver), [], String(ancho));
      }
    }
  });

  it('sin foto quedan las iniciales en un marco del mismo tamaño', async () => {
    await abrir(driver, 1440, '/equipo');
    const marcos = await js(`return [...document.querySelectorAll('.filas-equipo .retrato')]
      .map((r) => ({ ancho: r.getBoundingClientRect().width, iniciales: !r.querySelector('img') }));`);
    assert.equal(marcos.filter((m) => m.iniciales).length, 1);
    assert.ok(marcos.every((m) => Math.abs(m.ancho - marcos[0].ancho) <= 1));
    for (const ancho of [320, 768, 1440]) {
      await abrir(driver, ancho, '/equipo/persona-5');
      const m = await js(PERFIL_CAJAS);
      assert.ok(m.retrato.ancho >= 160 && m.retrato.alto >= 200, `${ancho} ${JSON.stringify(m)}`);
      assert.equal((await medirDesborde(driver)).sobra, 0, String(ancho));
    }
  });

  it('el nombre largo y la reseña larga entran en su perfil', async () => {
    for (const ruta of ['/equipo/persona-3', '/equipo/persona-4']) {
      for (const ancho of [320, 390, 768, 1440, 2560]) {
        await abrir(driver, ancho, ruta);
        assert.equal((await medirDesborde(driver)).sobra, 0, `${ancho} ${ruta}`);
      }
    }
  });

  it('con una sola área llega elegida y no se pregunta otra vez', async () => {
    await abrir(driver, 1440, '/equipo/persona-6');
    assert.equal(await js("return document.querySelector('#campo-tipo').value"), 'familia');
    assert.equal(await js("return document.querySelectorAll('.consulta-areas').length"), 0);
  });
});
