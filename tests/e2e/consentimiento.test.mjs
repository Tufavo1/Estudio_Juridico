// Aviso de cookies: las tres elecciones, el cambio posterior, lo que se carga con cada una y que el
// aviso no estorbe al teclado, al texto ampliado ni a quien no decide.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, By, Key, logging } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const CLAVE = 'consentimiento-cookies';
const CON_VIDEO = '/articulos/articulo-de-ejemplo-2';
const BOTONES = {
  todas: 'Aceptar todas',
  analisis: 'Solo rendimiento y análisis',
  rechazadas: 'Rechazar',
};
// Lo pedido a otros sitios, incluidos los marcos.
const AJENAS = `return performance.getEntriesByType('resource').map((r) => r.name)
  .filter((u) => !u.startsWith(location.origin) && !u.startsWith('data:'));`;

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Aviso de cookies en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { conAviso: true });
    });
    after(() => driver?.quit());

    // Ayudantes sobre un navegador que llega sin elección guardada.
    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const ir = (ruta) => driver.get(URL_BASE + ruta);
    const primeraVisita = async (ruta = '/') => {
      await ir(ruta);
      await js('localStorage.clear()');
      await ir(ruta);
    };
    const aviso = () => driver.findElement(By.id('aviso-cookies'));
    const visible = async () => (await aviso()).isDisplayed();
    const boton = (eleccion) =>
      driver.findElement(By.css(`#aviso-cookies [data-eleccion="${eleccion}"]`));
    const guardado = () => js(`return JSON.parse(localStorage.getItem('${CLAVE}'))`);
    const marcos = () =>
      js(`return [...document.querySelectorAll('iframe')].map((m) => m.loading)`);
    const reabrir = async () => {
      const enlace = await driver.findElement(By.id('cookies-preferencias'));
      await js('arguments[0].scrollIntoView({ block: "center" })', enlace);
      await enlace.click();
    };

    it('en la primera visita pregunta con tres botones iguales y no guarda ni carga nada', async () => {
      await fijarTamano(driver, 1280);
      for (const ruta of [CON_VIDEO, '/contacto']) {
        await primeraVisita(ruta);
        assert.equal(await visible(), true, ruta);
        assert.equal(await (await aviso()).getAccessibleName(), 'Cookies');
        const medidas = [];
        for (const [eleccion, texto] of Object.entries(BOTONES)) {
          const b = await boton(eleccion);
          assert.equal(await b.getText(), texto);
          assert.equal(await b.getAttribute('aria-pressed'), null, 'nada premarcado');
          const { width, height } = await b.getRect();
          medidas.push([Math.round(width), Math.round(height), await b.getAttribute('class')]);
        }
        assert.deepEqual(medidas, [medidas[0], medidas[0], medidas[0]], 'mismo peso y tamaño');
        assert.ok(medidas[0][1] >= 44);
        assert.equal(await js('return localStorage.length'), 0);
        assert.deepEqual(await marcos(), []);
        assert.deepEqual(await js(AJENAS), []);
        assert.equal(
          await driver.findElement(By.id('whatsapp-flotante')).isDisplayed(),
          false,
          'el botón flotante no se cruza con el aviso',
        );
      }
    });

    it('Escape y seguir navegando no deciden nada', async () => {
      await primeraVisita('/');
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      assert.equal(await visible(), true);
      await ir('/areas');
      assert.equal(await visible(), true);
      assert.equal(await guardado(), null);
    });

    for (const [eleccion, categorias] of [
      ['todas', { analisis: true, externo: true }],
      ['analisis', { analisis: true, externo: false }],
      ['rechazadas', { analisis: false, externo: false }],
    ]) {
      it(`«${BOTONES[eleccion]}» guarda su elección y carga solo lo permitido`, async () => {
        await fijarTamano(driver, 1280);
        await primeraVisita(CON_VIDEO);
        await (await boton(eleccion)).click();
        assert.equal(await visible(), false);
        const { version, categorias: guardadas, fecha } = await guardado();
        assert.deepEqual([version, guardadas], [2, categorias]);
        assert.ok(Math.abs(Date.now() - Date.parse(fecha)) < 60_000);
        for (const ruta of [CON_VIDEO, '/contacto']) {
          await ir(ruta);
          assert.equal(await visible(), false, `${ruta}: no vuelve a preguntar`);
          if (categorias.externo) {
            assert.deepEqual(await marcos(), ['lazy'], ruta);
            assert.deepEqual(
              await js('return [document.activeElement === document.body, scrollY]'),
              [true, 0],
              'sin robar el foco ni mover la página',
            );
          } else {
            assert.deepEqual(await marcos(), [], ruta);
            assert.deepEqual(await js(AJENAS), [], ruta);
          }
        }
      });
    }

    it('se cambia desde el pie, muestra la elección vigente y retirar vale en la carga siguiente', async () => {
      await fijarTamano(driver, 1280);
      await primeraVisita(CON_VIDEO);
      await (await boton('todas')).click();
      assert.equal((await marcos()).length, 1, 'al aceptar se muestran sin recargar');
      await reabrir();
      assert.equal(await visible(), true);
      assert.match(await (await aviso()).getText(), /Elección actual: Aceptar todas\./);
      assert.equal(await js('return document.activeElement.id'), 'aviso-cookies');
      await driver.findElement(By.id('aviso-cookies-cerrar')).click();
      assert.equal(await visible(), false);
      assert.equal(await js('return document.activeElement.id'), 'cookies-preferencias');
      assert.equal((await guardado()).categorias.externo, true, 'cerrar no cambia nada');
      await reabrir();
      await (await boton('rechazadas')).click();
      assert.deepEqual((await guardado()).categorias, { analisis: false, externo: false });
      await ir(CON_VIDEO);
      assert.deepEqual(await marcos(), []);
      assert.deepEqual(await js(AJENAS), []);
    });

    it('vuelve a preguntar a los seis meses, con otra versión o con un valor dañado', async () => {
      const antiguo = new Date(Date.now() - 200 * 86_400_000).toISOString();
      const permiso = { analisis: true, externo: true };
      for (const valor of [
        JSON.stringify({ version: 2, categorias: permiso, fecha: antiguo }),
        JSON.stringify({ version: 0, categorias: permiso, fecha: new Date().toISOString() }),
        '{roto',
        'null',
      ]) {
        await ir(CON_VIDEO);
        await js(`localStorage.setItem('${CLAVE}', arguments[0])`, valor);
        await ir(CON_VIDEO);
        assert.equal(await visible(), true, valor);
        assert.deepEqual(await marcos(), [], valor);
      }
    });

    it('se alcanza pronto con el teclado y se decide con él', async () => {
      await fijarTamano(driver, 1280);
      await primeraVisita('/');
      const recorridos = [];
      for (let i = 0; i < 5; i += 1) {
        await driver.actions().sendKeys(Key.TAB).perform();
        recorridos.push(await js('return document.activeElement.textContent.trim()'));
        assert.notEqual(
          await js('return getComputedStyle(document.activeElement).outlineStyle'),
          'none',
        );
      }
      assert.deepEqual(recorridos, [
        'Saltar al contenido',
        'Política de privacidad',
        ...Object.values(BOTONES),
      ]);
      await driver.actions().sendKeys(Key.ENTER).perform();
      assert.equal(await visible(), false);
      assert.deepEqual((await guardado()).categorias, { analisis: false, externo: false });
    });

    it('cabe y se lee a 320, 390 y 1440, también con texto al 175 %, contraste y lectura fácil', async () => {
      const ampliado = JSON.stringify({
        texto: '175',
        contraste: 'alto',
        espaciado: 'lectura',
        subrayado: 'enlaces',
      });
      for (const preferencias of [null, ampliado]) {
        for (const ancho of [320, 390, 1440]) {
          await fijarTamano(driver, ancho, 700);
          await ir('/');
          await js('localStorage.clear()');
          if (preferencias) {
            await js(
              "localStorage.setItem('preferencias-accesibilidad', arguments[0])",
              preferencias,
            );
          }
          await ir('/');
          const caso = `${ancho} ${preferencias ? 'ampliado' : 'normal'}`;
          assert.equal(await visible(), true, caso);
          assert.equal((await medirDesborde(driver)).sobra, 0, caso);
          const [sobra, alto, ventana, chicos] = await js(`
            const a = document.querySelector('#aviso-cookies');
            const chicos = [...a.querySelectorAll('a, button:not([hidden])')]
              .filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim());
            return [a.scrollWidth - a.clientWidth, a.offsetHeight, innerHeight, chicos];`);
          assert.equal(sobra, 0, caso);
          assert.ok(alto <= ventana * 0.71, `${caso}: ${alto} de ${ventana}`);
          assert.deepEqual(chicos, [], caso);
          assert.deepEqual(await revisarAccesibilidad(driver), [], caso);
        }
      }
      await js('localStorage.clear()');
    });

    it('recorrido completo sin decidir: el aviso no tapa lo que se enfoca ni impide consultar', async () => {
      await fijarTamano(driver, 390, 700);
      // El elemento enfocado, si quedó entero bajo el aviso.
      const tapado = `
        const a = document.activeElement, aviso = document.querySelector('#aviso-cookies');
        if (a === document.body || aviso.contains(a)) return null;
        const r = a.getBoundingClientRect(), t = aviso.getBoundingClientRect().top;
        return r.top >= t - 1 ? a.outerHTML.slice(0, 80) : null;`;
      for (const ruta of ['/', '/contacto']) {
        await primeraVisita(ruta);
        let enfocados = 0;
        for (let i = 0; i < 90; i += 1) {
          await driver.actions().sendKeys(Key.TAB).perform();
          if (await js('return document.activeElement === document.body')) break;
          enfocados += 1;
          assert.equal(await js(tapado), null, ruta);
        }
        assert.ok(enfocados > 20, `${ruta}: solo ${enfocados}`);
      }
      await ir('/contacto');
      await driver.findElement(By.id('campo-nombre')).sendKeys('Persona de Prueba');
      await driver.findElement(By.id('campo-correo')).sendKeys('prueba@example.com');
      await js("document.querySelector('#campo-tipo').selectedIndex = 1");
      await driver
        .findElement(By.id('campo-mensaje'))
        .sendKeys('Mensaje de prueba sin datos reales.');
      for (const id of ['campo-consentimiento', 'enviar']) {
        const elemento = await driver.findElement(By.id(id));
        await js('arguments[0].scrollIntoView({ block: "center" })', elemento);
        await elemento.click();
      }
      await driver.wait(
        async () => /simulación/.test(await driver.findElement(By.css('main')).getText()),
        10000,
        'no se envió',
      );
      assert.equal(await visible(), true);
      assert.equal(await guardado(), null);
      assert.deepEqual(await marcos(), []);
    });
  });

  describe(`Aviso de cookies sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true, conAviso: true });
    });
    after(() => driver?.quit());

    it('no aparece, no ofrece preferencias y no carga nada externo', async () => {
      for (const ruta of [CON_VIDEO, '/contacto']) {
        await driver.get(URL_BASE + ruta);
        for (const id of ['aviso-cookies', 'cookies-preferencias']) {
          assert.equal(await driver.findElement(By.id(id)).isDisplayed(), false, id);
        }
        assert.deepEqual(await driver.findElements(By.css('iframe')), []);
      }
    });
  });
}

describe('Aviso de cookies con el almacenamiento bloqueado', () => {
  let driver;
  before(async () => {
    driver = await abrirNavegador(Browser.CHROME, { conAviso: true });
    await driver.sendDevToolsCommand('Page.addScriptToEvaluateOnNewDocument', {
      source: `for (const m of ['getItem', 'setItem', 'removeItem']) {
        Storage.prototype[m] = () => { throw new DOMException('bloqueado', 'SecurityError'); };
      }`,
    });
  });
  after(() => driver?.quit());

  it('cuenta como sin permiso, se puede decidir y no hay errores', async () => {
    await driver.get(URL_BASE + CON_VIDEO);
    assert.deepEqual(await driver.findElements(By.css('iframe')), []);
    await driver.findElement(By.css('[data-eleccion="rechazadas"]')).click();
    assert.equal(await driver.findElement(By.id('aviso-cookies')).isDisplayed(), false);
    const errores = await driver.manage().logs().get(logging.Type.BROWSER);
    assert.deepEqual(
      errores.filter((e) => e.level.name === 'SEVERE').map((e) => e.message),
      [],
    );
  });
});
