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

const boton = By.css('.menu-boton');
const enlaceAreas = By.css('#menu-principal a[href="/areas"]');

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
      // Con el menú abierto el contenido baja y el botón flotante lo taparía.
      const flotante = await driver.findElement(By.id('whatsapp-flotante'));
      assert.equal(await flotante.isDisplayed(), false);

      await driver.actions().sendKeys(Key.TAB, Key.ESCAPE).perform();
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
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
        for (const [ruta, destino] of [
          ['/#areas', '#areas h2'],
          ['/contacto#formulario', '#formulario h2'],
        ]) {
          await driver.get(URL_BASE + ruta);
          await driver.sleep(400);
          const medidas = await driver.executeScript(
            `return { encabezado: document.querySelector('body > header').getBoundingClientRect().bottom,
              titulo: document.querySelector(arguments[0]).getBoundingClientRect().top };`,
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
      await menu.click();
      await driver.sleep(300);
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
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.equal(
        await driver.executeScript('return document.activeElement.className'),
        await menu.getAttribute('class'),
      );

      // El botón de cierre y un clic en el fondo también cierran y devuelven el foco.
      await menu.click();
      await driver.sleep(300);
      await driver.findElement(By.css('.menu-panel-cerrar')).click();
      assert.equal(await driver.findElement(dialogo).isDisplayed(), false);
      assert.equal(
        await driver.executeScript('return document.activeElement.className'),
        await menu.getAttribute('class'),
      );
      await menu.click();
      await driver.sleep(300);
      await driver.actions().move({ x: 5, y: 300, origin: 'viewport' }).click().perform();
      assert.equal(await driver.findElement(dialogo).isDisplayed(), false);
      assert.equal(
        await driver.executeScript('return document.activeElement.className'),
        await menu.getAttribute('class'),
      );
    });

    it('RF-13 en pantalla ancha no hay botón y los enlaces se ven', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      assert.equal(await driver.findElement(boton).isDisplayed(), false);
      assert.equal(await driver.findElement(enlaceAreas).isDisplayed(), true);
    });
  });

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
