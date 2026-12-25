// Errores de consola y botones, en todas las rutas publicadas.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, By, logging } from 'selenium-webdriver';
import { rutasDelSitio } from '../helpers/compilado.mjs';
import { abrirNavegador, fijarTamano } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
let driver;
before(async () => {
  detener = await iniciarVistaPrevia();
  driver = await abrirNavegador(Browser.CHROME);
});
after(async () => {
  await driver?.quit();
  detener?.();
});

const consola = () => driver.manage().logs().get(logging.Type.BROWSER);
// Todo lo que un botón puede cambiar: el documento, las capas abiertas, la posición y el foco.
const ESTADO = `return [document.documentElement.outerHTML,
  document.querySelectorAll(':popover-open').length, document.querySelectorAll('[open]').length,
  Math.round(scrollY), location.href, document.activeElement?.id].join('|');`;

describe('Recursos y controles', () => {
  it('ninguna ruta escribe errores en la consola', async () => {
    for (const ruta of [...rutasDelSitio(), '/500']) {
      await consola();
      await driver.get(URL_BASE + ruta);
      await driver.executeScript('scrollTo(0, document.documentElement.scrollHeight)');
      await driver.sleep(200);
      const errores = (await consola()).filter((e) => e.level.name === 'SEVERE');
      assert.deepEqual(
        errores.map((e) => e.message),
        [],
        ruta,
      );
    }
  });

  it('cada botón declara su tipo y al pulsarlo hace algo', async () => {
    let probados = 0;
    for (const ancho of [390, 1280]) {
      await fijarTamano(driver, ancho);
      for (const ruta of ['/', '/areas/familia', '/contacto', '/articulos/articulo-de-ejemplo-1']) {
        await driver.get(URL_BASE + ruta);
        const total = (await driver.findElements(By.css('button'))).length;
        for (let i = 0; i < total; i += 1) {
          await driver.get(URL_BASE + ruta);
          await driver.executeScript('localStorage.clear()');
          const boton = (await driver.findElements(By.css('button')))[i];
          const nombre = await boton.getAttribute('outerHTML');
          assert.ok(await boton.getDomAttribute('type'), `sin tipo: ${nombre.slice(0, 80)}`);
          if (!(await boton.isDisplayed()) || !(await boton.isEnabled())) continue;
          await driver.executeScript('arguments[0].scrollIntoView({ block: "center" })', boton);
          await driver.sleep(150);
          const antes = await driver.executeScript(ESTADO);
          await boton.click();
          await driver
            .wait(async () => (await driver.executeScript(ESTADO)) !== antes, 3000)
            .catch(() => assert.fail(`${ruta} ${ancho} sin efecto: ${nombre.slice(0, 120)}`));
          probados += 1;
        }
      }
    }
    assert.ok(probados > 10, `solo se probaron ${probados}`);
  });
});
