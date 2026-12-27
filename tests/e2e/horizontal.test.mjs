// Pruebas con el teléfono en posición horizontal.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

// Teléfonos acostados: el más angosto muestra el menú móvil y el ancho, el de escritorio.
// Tamaños probados y detección del control tapado.
const TAMANOS = [
  [667, 375],
  [812, 375],
];

// El control con foco, si su centro queda fuera de la vista o bajo otro elemento.
const TAPADO = `
  const a = document.activeElement;
  if (a === document.body) return null;
  const c = a.getBoundingClientRect();
  const arriba = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
  const visible = arriba && (a === arriba || a.contains(arriba) || arriba.closest('label')?.contains(a));
  return visible ? null : a.outerHTML.slice(0, 80);`;

// Menú, foco y contenido en cada navegador.
for (const navegador of NAVEGADORES) {
  describe(`Teléfono en horizontal en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const el = (selector) => driver.findElement(By.css(selector));
    const cabe = (selector) =>
      js(
        `const c = document.querySelector(arguments[0]).getBoundingClientRect();
         return c.top >= 0 && c.left >= 0 && c.bottom <= innerHeight && c.right <= innerWidth;`,
        selector,
      );

    it('con la ventana baja el encabezado se va con la página y las anclas quedan arriba', async () => {
      for (const [ancho, alto] of [
        [844, 390],
        [320, 240],
      ]) {
        await fijarTamano(driver, ancho, alto);
        await driver.get(URL_BASE);
        const inicial = await js('return document.documentElement.scrollHeight');
        await js("window.scrollTo({ top: 600, behavior: 'instant' })");
        await driver.wait(
          () => js("return document.querySelector('body > header').hasAttribute('data-compacto')"),
          3000,
        );
        await driver.sleep(300);
        const despues = await js(`return {
          abajo: document.querySelector('body > header').getBoundingClientRect().bottom,
          alto: document.documentElement.scrollHeight, y: scrollY };`);
        assert.ok(despues.abajo <= 0, `${ancho}x${alto}: encabezado hasta ${despues.abajo}`);
        // Al pasar al estado compacto la página no se mueve ni cambia de alto.
        assert.deepEqual([despues.alto, despues.y], [inicial, 600], `${ancho}x${alto}`);

        await driver.get(`${URL_BASE}/contacto#formulario`);
        await driver.wait(() => js('return scrollY > 0'), 3000);
        await driver.sleep(600);
        const arriba = await js(
          "return document.querySelector('#formulario').getBoundingClientRect().top",
        );
        assert.ok(arriba >= 0 && arriba <= 32, `${ancho}x${alto}: ancla a ${arriba}`);
      }
    });

    it('con la ventana baja la portada muestra título y botones, y la foto no queda en franja', async () => {
      await fijarTamano(driver, 844, 390);
      await driver.get(URL_BASE);
      await js('return document.fonts.ready.then(()=>true)');
      const m = await js(`
        const caja = s => document.querySelector(s).getBoundingClientRect();
        return { abajo: caja('#inicio .hero-acciones').bottom, vista: innerHeight,
          titulo: caja('#inicio h1').top, texto: caja('#inicio h1').right,
          foto: caja('.portada-foto').left, altoFoto: caja('.portada-foto').height,
          bloque: caja('#inicio').height };`);
      assert.ok(m.titulo >= 0 && m.abajo <= m.vista, JSON.stringify(m));
      assert.ok(m.foto >= m.texto, JSON.stringify(m));
      assert.ok(Math.abs(m.altoFoto - m.bloque) <= 1, JSON.stringify(m));

      // En una ventana angosta y baja no hay espacio para la cara completa: la foto se quita.
      for (const [ancho, alto] of [
        [568, 320],
        [320, 240],
      ]) {
        await fijarTamano(driver, ancho, alto);
        await driver.get(URL_BASE);
        assert.equal(await (await el('.portada-foto')).isDisplayed(), false, `${ancho}x${alto}`);
      }
    });

    for (const [ancho, alto] of TAMANOS) {
      it(`a ${ancho}x${alto} no desborda y el foco nunca queda tapado`, async () => {
        await fijarTamano(driver, ancho, alto);
        for (const ruta of ['/', '/areas/familia', '/contacto']) {
          await driver.get(URL_BASE + ruta);
          assert.equal((await medirDesborde(driver)).sobra, 0, ruta);
        }
        const tapados = [];
        for (let i = 0; i < 30; i += 1) {
          await driver.actions().sendKeys(Key.TAB).perform();
          const tapado = await js(TAPADO);
          if (tapado) tapados.push(tapado);
        }
        assert.deepEqual(tapados, []);
      });

      it(`a ${ancho}x${alto} se usan el menú, la accesibilidad y el formulario`, async () => {
        await fijarTamano(driver, ancho, alto);
        await driver.get(URL_BASE);
        const boton = await el('.menu-boton');
        if (await boton.isDisplayed()) {
          await boton.click();
          await driver.wait(async () => (await el('#menu-principal')).isDisplayed(), 3000);
        }
        // A contacto se llega con el botón del encabezado, dentro o fuera del panel.
        const enlace = await el('body > header .menu-accion a');
        await js('arguments[0].scrollIntoView({ block: "nearest" })', enlace);
        await enlace.click();
        await driver.wait(async () => (await driver.getCurrentUrl()).includes('/contacto'), 5000);

        await (await el('#accesibilidad-abrir')).click();
        assert.equal(await cabe('#accesibilidad-panel'), true);
        await (await el('#accesibilidad-agrandar')).click();
        assert.equal(await js('return document.documentElement.dataset.texto'), '125');
        assert.equal(await cabe('#accesibilidad-panel'), true);
        await (await el('#accesibilidad-restablecer')).click();
        await driver.actions().sendKeys(Key.ESCAPE).perform();

        const enviar = await el('#enviar');
        await js('arguments[0].scrollIntoView({ block: "center" })', enviar);
        await enviar.click();
        await driver.wait(
          async () => /Revisa/.test(await (await el('#resultado-formulario')).getText()),
          8000,
        );
        assert.equal((await medirDesborde(driver)).sobra, 0);
      });
    }
  });
}
