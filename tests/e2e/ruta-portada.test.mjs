// Pruebas de la portada en el teléfono: la ruta que parte por la situación y sigue hasta la consulta.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Las áreas publicadas se leen del contenido, así la prueba sirve con cualquier cantidad.
const PUBLICADAS = readdirSync('src/content/areas').filter((archivo) =>
  /^publicada: true/m.test(readFileSync(`src/content/areas/${archivo}`, 'utf8')),
).length;
// Límite bajo el cual el aviso de cookies no tapa nada a 390 por 844.
const SOBRE_EL_AVISO = 611;
const FILAS = '#inicio details[name="situacion"]';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Ruta de la portada en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const abrir = async (ancho, alto) => {
      await fijarTamano(driver, ancho, alto);
      await driver.get(URL_BASE);
      await js('return document.fonts.ready.then(() => true)');
    };
    const filas = () => driver.findElements(By.css(FILAS));
    const abiertas = () =>
      js('return [...document.querySelectorAll(arguments[0])].map((d) => d.open)', FILAS);

    it('a 390 por 844 se ven título, pregunta, dos áreas y la consulta sobre el aviso', async () => {
      await abrir(390, 844);
      const bordes = await js(
        `const fin = (nodo) => nodo && nodo.getClientRects().length
           ? Math.ceil(nodo.getBoundingClientRect().bottom) : null;
         const filas = document.querySelectorAll(arguments[0] + ' > summary');
         return {
           titulo: fin(document.querySelector('#inicio h1')),
           pregunta: fin(document.querySelector('#inicio h2')),
           primera: fin(filas[0]),
           segunda: fin(filas[1]),
           agenda: fin(document.querySelector('#inicio .hero-acciones a')),
         };`,
        FILAS,
      );
      console.log(navegador, 'bordes a 390', bordes);
      for (const [nombre, borde] of Object.entries(bordes)) {
        assert.ok(borde !== null && borde <= SOBRE_EL_AVISO, `${nombre} termina en ${borde}`);
      }
    });

    it('a 375 por 667 los dos botones caben completos en la primera pantalla', async () => {
      await abrir(375, 667);
      const botones = await js(`return [...document.querySelectorAll('#inicio .hero-acciones a')]
        .map((a) => { const c = a.getBoundingClientRect();
          return { fin: c.bottom, derecha: c.right, alto: innerHeight, ancho: innerWidth }; });`);
      assert.equal(botones.length, 2);
      for (const b of botones) {
        assert.ok(b.fin <= b.alto && b.derecha <= b.ancho, JSON.stringify(b));
      }
    });

    it('cada área publicada es una fila con H3 que se abre con teclado y toque, de a una', async () => {
      await abrir(390, 844);
      const lista = await filas();
      assert.equal(lista.length, PUBLICADAS);
      assert.equal(
        await js(
          'return document.querySelectorAll(arguments[0] + " > summary > h3").length',
          FILAS,
        ),
        PUBLICADAS,
      );
      await lista[0].findElement(By.css('summary')).sendKeys(Key.ENTER);
      assert.deepEqual((await abiertas()).slice(0, 2), [true, false]);
      await lista[1].findElement(By.css('summary')).click();
      assert.deepEqual((await abiertas()).slice(0, 2), [false, true]);
    });

    it('al abrir se ven las situaciones y todo lo que se toca mide 44 px o más', async () => {
      await abrir(390, 844);
      const lista = await filas();
      assert.equal(lista.length, PUBLICADAS);
      for (const fila of lista) {
        await fila.findElement(By.css('summary')).click();
        const enlaces = await fila.findElements(By.css('a[href^="/contacto#consulta-"]'));
        assert.ok(enlaces.length > 0);
        // Toda situación lleva su propio destino, y no queda otro enlace aparte del de su área.
        assert.equal(enlaces.length, (await fila.findElements(By.css('li a'))).length);
        assert.equal((await fila.findElements(By.css('a'))).length, enlaces.length + 1);
        for (const enlace of enlaces) {
          assert.equal(await enlace.isDisplayed(), true);
          assert.doesNotMatch(await enlace.getText(), /\.$/);
        }
        const bajos = await js(
          `return [...document.querySelectorAll('#inicio :is(a, summary)')]
             .filter((n) => n.getClientRects().length && n.getBoundingClientRect().height < 44)
             .map((n) => n.textContent.trim());`,
        );
        assert.deepEqual(bajos, []);
      }
    });

    it('la pregunta es un H2 y los títulos visibles no saltan de nivel', async () => {
      await abrir(390, 844);
      const titulos = await js(`return [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')]
        .filter((n) => n.checkVisibility())
        .map((n) => [Number(n.tagName[1]), n.textContent.trim()]);`);
      assert.deepEqual(titulos[1], [2, '¿Qué te está pasando?']);
      titulos.reduce((previo, [nivel, texto]) => {
        assert.ok(nivel <= previo + 1, `${texto} salta de ${previo} a ${nivel}`);
        return nivel;
      }, 0);
    });

    it('en el teléfono el equipo sigue a la ruta y la página no se alarga ni desborda', async () => {
      for (const [ancho, tope] of [
        [320, 6300],
        [390, 5300],
      ]) {
        await abrir(ancho, 844);
        const secciones = await js(`return [...document.querySelectorAll('main > section')]
          .filter((s) => s.getClientRects().length).map((s) => s.id);`);
        assert.deepEqual(secciones.slice(0, 2), ['inicio', 'equipo']);
        const alto = await js('return document.documentElement.scrollHeight');
        console.log(navegador, 'alto a', ancho, alto);
        assert.ok(alto <= tope, `a ${ancho} mide ${alto}`);
        assert.equal((await medirDesborde(driver)).sobra, 0, `desborde a ${ancho}`);
      }
    });

    it('con un área abierta axe no encuentra problemas graves', async () => {
      await abrir(390, 844);
      await (await filas())[0].findElement(By.css('summary')).click();
      assert.deepEqual(await revisarAccesibilidad(driver), []);
    });
  });

  describe(`Ruta de la portada sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true });
    });
    after(() => driver?.quit());

    it('las áreas se abren igual', async () => {
      await fijarTamano(driver, 390, 844);
      await driver.get(URL_BASE);
      const [primera] = await driver.findElements(By.css(FILAS));
      assert.ok(primera, 'no hay filas de situación');
      await primera.findElement(By.css('summary')).click();
      const enlace = await primera.findElement(By.css('a[href^="/contacto#consulta-"]'));
      assert.equal(await enlace.isDisplayed(), true);
    });
  });
}
