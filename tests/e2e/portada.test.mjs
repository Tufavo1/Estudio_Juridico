// Pruebas de la portada, el encabezado y el menú.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, By, Key, logging } from 'selenium-webdriver';
import { politicaCsp } from '../../src/lib/seguridad.ts';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

// Localizadores y esperas para el menú del teléfono.
const boton = By.css('.menu-boton');
const enlaceAreas = By.css('#menu-principal a[href="/areas"]');
// El atributo lo actualiza el evento `close` del diálogo, que Chrome despacha un instante después.
const esperarMarcaCerrada = (driver, menu) =>
  driver.wait(
    async () => (await menu.getAttribute('aria-expanded')) === 'false',
    2000,
    'el botón sigue marcado como abierto',
  );

/** Repite la medida hasta que dos lecturas seguidas coinciden y ya hubo desplazamiento. */
async function quieto(driver, codigo, ...valores) {
  let anterior = '';
  return driver.wait(async () => {
    const actual = await driver.executeScript(codigo, ...valores);
    const igual = JSON.stringify(actual) === anterior;
    anterior = JSON.stringify(actual);
    return actual.desplazado && igual ? actual : false;
  }, 5000);
}

/** El panel del menú entra con una animación: se espera a que termine. */
const menuQuieto = (driver) =>
  driver.wait(
    () =>
      driver.executeScript(`
        const panel = document.querySelector('dialog.menu-panel');
        return panel.open && panel.getAnimations({ subtree: true }).length === 0;`),
    3000,
    'el menú no terminó de abrir',
  );

// Comportamiento en cada navegador.
for (const navegador of NAVEGADORES) {
  describe(`Portada compilada en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    it('PE-01 abre en español de Chile, con un h1 y los dos botones a la vista', async () => {
      for (const [ancho, alto] of [
        [375, 667],
        [1280, 720],
      ]) {
        await fijarTamano(driver, ancho, alto);
        await driver.get(URL_BASE);
        assert.equal(await driver.findElement(By.css('html')).getAttribute('lang'), 'es-CL');
        assert.equal((await driver.findElements(By.css('h1'))).length, 1);
        const botones = await driver.executeScript(`
          return [...document.querySelectorAll('#inicio .hero-acciones a')].map((a) =>
            [a.textContent.trim(), a.getBoundingClientRect().bottom <= innerHeight]);`);
        assert.deepEqual(botones, [
          ['Agenda tu consulta', true],
          ['Escríbenos por WhatsApp', true],
        ]);
      }
    });

    it('RF-13 el menú móvil abre, cierra con Esc y devuelve el foco', async () => {
      await fijarTamano(driver, 375);
      await driver.get(URL_BASE);
      const menu = await driver.findElement(boton);
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.equal(await driver.findElement(enlaceAreas).isDisplayed(), false);

      await menu.sendKeys(Key.ENTER);
      assert.equal(await menu.getAttribute('aria-expanded'), 'true');
      // El panel entra deslizándose durante unos 200 ms.
      await driver.wait(() => driver.findElement(enlaceAreas).isDisplayed(), 2000);
      // Con el menú abierto el contenido baja y la barra lo taparía.
      const acciones = await driver.findElements(By.css('#barra-accion a'));
      assert.equal(acciones.length, 2);
      for (const accion of acciones) assert.equal(await accion.isDisplayed(), false);

      await driver.actions().sendKeys(Key.TAB, Key.ESCAPE).perform();
      await esperarMarcaCerrada(driver, menu);
      assert.equal(
        await driver.executeScript('return document.activeElement.className'),
        await menu.getAttribute('class'),
      );
    });

    it('F2 el encabezado queda fijo arriba y se compacta al desplazarse', async () => {
      for (const ancho of [320, 768, 1440]) {
        await fijarTamano(driver, ancho, 700);
        await driver.get(URL_BASE);
        const medir = () =>
          driver.executeScript(`
            const h = document.querySelector('body > header').getBoundingClientRect();
            return { top: h.top, alto: h.height,
              compacto: document.querySelector('body > header').hasAttribute('data-compacto') };`);
        const reposo = await medir();
        assert.equal(reposo.compacto, false, `${ancho}: compacto al inicio`);
        await driver.executeScript('window.scrollTo(0, 600)');
        await driver.wait(async () => (await medir()).compacto, 3000, `${ancho}: no se compacta`);
        // La transición dura unos 200 ms.
        await driver.wait(async () => (await medir()).alto <= 64.5, 3000, `${ancho}: alto`);
        const compacto = await medir();
        assert.equal(compacto.top, 0, `${ancho}: el encabezado no queda arriba`);
        assert.ok(reposo.alto >= 79.5 && compacto.alto < reposo.alto, `${ancho}: ${reposo.alto}`);
        assert.equal((await medirDesborde(driver)).sobra, 0, `${ancho}: desborde`);
        await driver.executeScript('window.scrollTo(0, 0)');
        await driver.wait(
          async () => !(await medir()).compacto,
          3000,
          `${ancho}: no se descompacta`,
        );
      }
    });

    it('F2 el destino de un ancla no queda bajo el encabezado', async () => {
      for (const ancho of [320, 1440]) {
        await fijarTamano(driver, ancho, 700);
        // En el teléfono la sección de áreas está oculta, así que el ancla común es la del equipo.
        for (const [ruta, destino] of [
          ['/#equipo', '#equipo h2'],
          ['/contacto#formulario', '#formulario h2'],
          ...(ancho === 1440 ? [['/#areas', '#areas h2']] : []),
        ]) {
          await driver.get(URL_BASE + ruta);
          const medidas = await quieto(
            driver,
            `return { encabezado: document.querySelector('body > header').getBoundingClientRect().bottom,
              titulo: document.querySelector(arguments[0]).getBoundingClientRect().top,
              desplazado: scrollY > 0 };`,
            destino,
          );
          assert.ok(
            medidas.titulo >= medidas.encabezado - 0.5,
            `${ruta} a ${ancho}: título en ${medidas.titulo}, encabezado hasta ${medidas.encabezado}`,
          );
        }
      }
    });

    it('F2 en pantalla ancha la acción principal está en el encabezado', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      const accion = await driver.findElement(
        By.css('body > header a[href="/contacto#formulario"]'),
      );
      assert.equal(await accion.isDisplayed(), true);
      assert.equal((await accion.getText()).trim(), 'Agenda tu consulta');
    });

    it('F2 el panel móvil enfoca el primer enlace, atrapa el foco y devuelve el foco', async () => {
      await fijarTamano(driver, 320, 640);
      await driver.get(URL_BASE);
      const menu = await driver.findElement(boton);
      assert.equal((await medirDesborde(driver)).sobra, 0);
      // Con teclado el foco va al primer enlace. Con un clic entra al panel, sin recuadro.
      await menu.sendKeys(Key.ENTER);
      await menuQuieto(driver);
      const dialogo = By.css('dialog.menu-panel');
      assert.equal(
        await driver.executeScript('return document.querySelector("dialog.menu-panel").open'),
        true,
      );
      assert.equal(
        await driver.executeScript('return document.activeElement.getAttribute("href")'),
        '/areas',
      );
      assert.equal((await medirDesborde(driver)).sobra, 0);
      // Con 8 Tab se da más de una vuelta: el foco no sale del panel.
      for (let i = 0; i < 8; i += 1) {
        await driver.actions().sendKeys(Key.TAB).perform();
        assert.equal(
          await driver.executeScript('return !!document.activeElement.closest("dialog[open]")'),
          true,
          `Tab ${i + 1} sale del panel`,
        );
      }
      assert.equal(await driver.findElement(dialogo).isDisplayed(), true);
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      assert.equal(await driver.findElement(dialogo).isDisplayed(), false);
      await esperarMarcaCerrada(driver, menu);
      assert.equal(
        await driver.executeScript('return document.activeElement.className'),
        await menu.getAttribute('class'),
      );

      await menu.click();
      await menuQuieto(driver);
      assert.deepEqual(
        await driver.executeScript(`
          const foco = document.activeElement;
          return [foco.id, getComputedStyle(foco).outlineStyle];`),
        ['menu-panel', 'none'],
      );
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      await esperarMarcaCerrada(driver, menu);

      // El botón de cierre también cierra y devuelve el foco.
      await menu.click();
      await menuQuieto(driver);
      await driver.findElement(By.css('.menu-panel-cerrar')).click();
      assert.equal(await driver.findElement(dialogo).isDisplayed(), false);
      assert.equal(
        await driver.executeScript('return document.activeElement.className'),
        await menu.getAttribute('class'),
      );
      // El panel ocupa la ventana: detrás no queda página a la vista que se pueda tocar.
      await menu.click();
      await menuQuieto(driver);
      const fuera = await driver.executeScript(`
        const puntos = [[1, 1], [5, 300], [innerWidth - 2, 1], [1, innerHeight - 2],
          [innerWidth - 2, innerHeight - 2], [innerWidth / 2, innerHeight / 2]];
        return puntos.filter(([x, y]) => !document.elementFromPoint(x, y)?.closest('dialog[open]'));`);
      assert.deepEqual(fuera, []);
    });

    it('la consulta de la portada trae el formulario y los botones llevan a uno', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      const contar = async (selector) => (await driver.findElements(By.css(selector))).length;
      assert.equal(await contar('#consulta #formulario-contacto'), 1);
      assert.ok((await contar('#consulta a[href^="https://wa.me/"]')) >= 1);
      // La ruta suma enlaces por situación, y fuera de ella sigue habiendo un solo botón.
      const enlaces = await driver.executeScript(`
        const todos = [...document.querySelectorAll('#inicio a[href="/contacto#formulario"]')];
        const situaciones = [...document.querySelectorAll('#inicio details[name="situacion"] li a')];
        return {
          sinContexto: situaciones
            .filter((a) => !/^\\/contacto#consulta-[a-z-]+--[a-z0-9-]+$/.test(a.getAttribute('href')))
            .length,
          conSituaciones: situaciones.length > 0,
          botones: todos.filter((a) => a.closest('.hero-acciones')).map((a) => a.textContent.trim()),
          sueltos: todos
            .filter((a) => !a.closest('.hero-acciones'))
            .map((a) => a.textContent.trim()),
        };`);
      assert.deepEqual(enlaces, {
        sinContexto: 0,
        conSituaciones: true,
        botones: ['Agenda tu consulta'],
        sueltos: [],
      });
    });

    it('RF-13 en pantalla ancha no hay botón de menú y los enlaces se ven', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      assert.equal(await driver.findElement(boton).isDisplayed(), false);
      for (const selector of ['header .areas-boton', 'header a[href="/equipo"]']) {
        assert.equal(await driver.findElement(By.css(selector)).isDisplayed(), true, selector);
      }
      // La lista de áreas queda a un clic.
      await driver.findElement(By.css('header .areas-boton')).click();
      // La lista entra con una transición corta.
      const todas = await driver.findElement(By.css('#submenu-areas a[href="/areas"]'));
      await driver.wait(() => todas.isDisplayed(), 2000);
    });
  });

  // Los enlaces siguen disponibles.
  describe(`Portada sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true });
    });
    after(() => driver?.quit());

    it('RF-13 los enlaces del menú quedan a la vista', async () => {
      await fijarTamano(driver, 375);
      await driver.get(URL_BASE);
      assert.equal(await driver.findElement(boton).isDisplayed(), false);
      assert.equal(await driver.findElement(enlaceAreas).isDisplayed(), true);
    });

    it('F2 sin JavaScript el encabezado no se fija y no desborda a 320', async () => {
      await fijarTamano(driver, 320, 568);
      await driver.get(URL_BASE);
      assert.equal(await driver.findElement(enlaceAreas).isDisplayed(), true);
      assert.equal((await medirDesborde(driver)).sobra, 0);
      assert.equal(
        await driver.executeScript(
          "return getComputedStyle(document.querySelector('body > header')).position",
        ),
        'static',
      );
    });
  });
}

// El diseño responde a consultas de contenedor, cuyos rem crecen con el texto ampliado. matchMedia
// no se entera, así que el cierre del menú no puede depender de él.
describe('Menú con el texto ampliado', () => {
  let driver;
  before(async () => {
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(() => driver?.quit());

  it('el panel abierto se cierra al pasar al encabezado de escritorio', async () => {
    await fijarTamano(driver, 1000);
    await driver.get(URL_BASE);
    await driver.executeScript(
      `localStorage.setItem('preferencias-accesibilidad', '{"texto":"175"}')`,
    );
    await driver.navigate().refresh();
    const menu = await driver.findElement(boton);
    assert.equal(await menu.isDisplayed(), true);
    await menu.click();
    const abierto = () =>
      driver.executeScript('return document.querySelector("dialog.menu-panel").open');
    assert.equal(await abierto(), true);

    await fijarTamano(driver, 1600);
    assert.equal(await menu.isDisplayed(), false);
    await driver.wait(async () => !(await abierto()), 2000, 'el panel sigue abierto');
    await esperarMarcaCerrada(driver, menu);
  });
});

// La política llega en la página y no se incumple.
describe('Política de contenido en la compilación', () => {
  let driver;
  before(async () => {
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(() => driver?.quit());

  it('PU-21 la página lleva la política y el navegador no bloquea nada', async () => {
    await driver.get(URL_BASE);
    const politica = await driver
      .findElement(By.css('meta[http-equiv="content-security-policy"]'))
      .getAttribute('content');
    for (const directiva of politicaCsp().directives) assert.ok(politica.includes(directiva));
    assert.doesNotMatch(politica, /unsafe-inline/);

    const mensajes = await driver.manage().logs().get(logging.Type.BROWSER);
    assert.deepEqual(
      mensajes.filter((m) => /Content Security Policy/i.test(m.message)),
      [],
    );
  });
});
