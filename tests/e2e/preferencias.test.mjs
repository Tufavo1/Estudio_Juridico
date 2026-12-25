import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { rutasDelSitio } from '../helpers/compilado.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const CLAVE = 'preferencias-accesibilidad';
// Bloques de texto visibles cuyo ancho no alcanza para leerse: menos de 12 caracteres, o una
// palabra normal cortada. Los enlaces dentro de un párrafo (en línea) no cuentan como bloques.
const ILEGIBLES = `
  const lienzo = document.createElement('canvas').getContext('2d');
  const malos = [];
  const raiz = getComputedStyle(document.body);
  const selector = 'h1, h2, h3, p, li, a, dt, dd, summary, label, legend, button';
  for (const e of document.querySelectorAll(selector)) {
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    if (r.width === 0 || r.height === 0 || s.visibility === 'hidden') continue;
    if (e.querySelector('.sr-only') || e.closest('.sr-only, [hidden], dialog:not([open]), .break-all')) continue;
    if (s.display === 'inline') continue;
    const texto = e.textContent.trim().replace(/\\s+/g, ' ');
    if (texto === '') continue;
    lienzo.font = s.fontStyle + ' ' + s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
    const natural = lienzo.measureText(texto).width;
    const larga = Math.max(...texto.split(/[ -]/).map((w) => lienzo.measureText(w).width));
    lienzo.font = raiz.fontSize + ' ' + raiz.fontFamily;
    const ch = lienzo.measureText('0').width;
    const util = r.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)
      - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth);
    const control = e.matches('a, button');
    if (!control && util + 1 < Math.min(12 * ch, natural)) {
      malos.push('angosto ' + Math.round(util) + 'px: ' + e.tagName + ' ' + texto.slice(0, 30));
    } else if (util + 1 < larga) {
      malos.push('palabra cortada: ' + e.tagName + ' ' + texto.slice(0, 30));
    }
  }
  const marca = document.querySelector('body > header a[href="/"] span');
  const rango = document.createRange();
  rango.selectNodeContents(marca);
  if (rango.getClientRects().length !== 1) malos.push('la marca se parte');
  return malos;`;

const PAGINAS = ['/', '/areas', '/equipo', '/articulos', '/contacto', '/privacidad'];

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Panel de accesibilidad en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const estilo = (selector, propiedad) =>
      js(
        'return getComputedStyle(document.querySelector(arguments[0]))[arguments[1]]',
        selector,
        propiedad,
      );
    const dato = (nombre) =>
      js('return document.documentElement.dataset[arguments[0]] ?? null', nombre);
    const guardado = () =>
      js(`return { claves: Object.keys(localStorage),
        valor: localStorage.getItem('${CLAVE}'), sesion: sessionStorage.length,
        cookies: document.cookie };`);
    const abierto = () => js('return document.querySelector("#accesibilidad-panel").open');
    const abrir = async () => {
      await driver.findElement(By.id('accesibilidad-abrir')).click();
      await driver.sleep(300);
    };
    const restablecer = async () => {
      await js('localStorage.clear(); sessionStorage.clear()');
      await driver.get(URL_BASE);
    };

    it('sin interacción no guarda nada ni crea cookies', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      await js('localStorage.clear()');
      await driver.get(`${URL_BASE}/contacto`);
      assert.deepEqual(await guardado(), { claves: [], valor: null, sesion: 0, cookies: '' });
    });

    it('abre y cierra con teclado y devuelve el foco al botón', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      await js('document.querySelector("#accesibilidad-abrir").focus()');
      await driver.actions().sendKeys(Key.ENTER).perform();
      await driver.sleep(300);
      assert.equal(await abierto(), true);
      assert.equal(await js('return document.activeElement.name'), 'texto');
      assert.equal(
        await driver.findElement(By.id('accesibilidad-abrir')).getAttribute('aria-expanded'),
        'true',
      );
      // El foco no sale del panel.
      for (let i = 0; i < 14; i += 1) {
        await driver.actions().sendKeys(Key.TAB).perform();
        assert.equal(
          await js('return !!document.activeElement.closest("dialog[open]")'),
          true,
          `Tab ${i}`,
        );
      }
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      assert.equal(await abierto(), false);
      assert.equal(await js('return document.activeElement.id'), 'accesibilidad-abrir');

      await abrir();
      await driver.findElement(By.id('accesibilidad-cerrar')).click();
      assert.equal(await abierto(), false);
      assert.equal(await js('return document.activeElement.id'), 'accesibilidad-abrir');

      await abrir();
      await driver.actions().move({ x: 1200, y: 300, origin: 'viewport' }).click().perform();
      assert.equal(await abierto(), false);
      assert.equal(await js('return document.activeElement.id'), 'accesibilidad-abrir');
    });

    it('el botón queda abajo a la izquierda, mide 44 px y tiene nombre accesible', async () => {
      await fijarTamano(driver, 375, 667);
      await driver.get(URL_BASE);
      const boton = await driver.findElement(By.id('accesibilidad-abrir'));
      const r = await boton.getRect();
      assert.ok(r.width >= 44 && r.height >= 44, `${r.width}x${r.height}`);
      assert.ok(r.x < 40 && r.y + r.height > 600);
      assert.equal((await boton.getAccessibleName()).trim(), 'Accesibilidad');
      assert.equal(
        await js('return !!document.querySelector("aside[aria-label] #accesibilidad-abrir")'),
        true,
      );
    });

    it('cada opción cambia el atributo y el aspecto', async () => {
      await fijarTamano(driver, 1280);
      await restablecer();
      await abrir();
      for (const [valor, px] of [
        ['125', '20px'],
        ['150', '24px'],
        ['175', '28px'],
        ['100', '16px'],
      ]) {
        await js(`document.querySelector('input[name=texto][value="${valor}"]').click()`);
        assert.equal(await dato('texto'), valor === '100' ? null : valor);
        assert.equal(await estilo('html', 'fontSize'), px);
      }
      const marcar = (nombre) => js(`document.querySelector('input[name=${nombre}]').click()`);

      await marcar('contraste');
      assert.equal(await dato('contraste'), 'alto');
      assert.equal(await estilo('body', 'color'), 'rgb(0, 0, 0)');
      await marcar('contraste');
      assert.equal(await dato('contraste'), null);

      await marcar('espaciado');
      assert.equal(await dato('espaciado'), 'lectura');
      assert.equal(await estilo('#inicio p.text-bajada', 'letterSpacing'), '2.16px');
      assert.equal(await estilo('#inicio p.text-bajada', 'lineHeight'), '27px');
      await marcar('espaciado');

      await marcar('subrayado');
      assert.equal(await dato('subrayado'), 'enlaces');
      assert.match(await estilo('footer a', 'textDecorationLine'), /underline/);
      await marcar('subrayado');

      await marcar('animaciones');
      assert.equal(await dato('animaciones'), 'detenidas');
      assert.ok(parseFloat(await estilo('body > header', 'transitionDuration')) < 0.001);
      await marcar('animaciones');

      await marcar('foco');
      assert.equal(await dato('foco'), 'fuerte');
      await js('document.querySelector("#accesibilidad-cerrar").click()');
      // El foco vuelve al botón; con Mayús+Tab pasa a un control de la página.
      await driver.actions().keyDown(Key.SHIFT).sendKeys(Key.TAB).keyUp(Key.SHIFT).perform();
      assert.equal(await js('return document.activeElement.matches(":focus-visible")'), true);
      assert.equal(await js('return getComputedStyle(document.activeElement).outlineWidth'), '5px');
    });

    it('persiste al recargar y navegar, usa una sola clave y Restablecer la borra', async () => {
      await fijarTamano(driver, 1280);
      await restablecer();
      await abrir();
      await js('document.querySelector("input[name=texto][value=\\"150\\"]").click()');
      await js('document.querySelector("input[name=contraste]").click()');
      let estado = await guardado();
      assert.deepEqual(estado.claves, [CLAVE]);
      assert.deepEqual(JSON.parse(estado.valor), { texto: '150', contraste: 'alto' });
      assert.equal(estado.sesion, 0);
      assert.equal(estado.cookies, '');

      await driver.navigate().refresh();
      assert.equal(await dato('texto'), '150');
      assert.equal(await dato('contraste'), 'alto');
      await driver.get(`${URL_BASE}/areas`);
      assert.equal(await dato('texto'), '150');
      assert.equal(await estilo('html', 'fontSize'), '24px');

      await abrir();
      assert.equal(
        await js('return document.querySelector("input[name=texto][value=\\"150\\"]").checked'),
        true,
      );
      await js('document.querySelector("#accesibilidad-restablecer").click()');
      assert.equal(await dato('texto'), null);
      assert.equal(await dato('contraste'), null);
      assert.deepEqual(await guardado(), { claves: [], valor: null, sesion: 0, cookies: '' });
      await driver.navigate().refresh();
      assert.equal(await dato('texto'), null);
    });

    it('ignora valores dañados y sigue funcionando si el almacenamiento falla', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      await js(`localStorage.setItem('${CLAVE}', '{"texto":"999","contraste":"x"}')`);
      await driver.navigate().refresh();
      assert.equal(await dato('texto'), null);
      await js('localStorage.clear()');
      // Sin almacenamiento el cambio vale en la sesión y no lanza errores.
      await js(`Storage.prototype.setItem = () => { throw new Error('lleno'); };
                Storage.prototype.removeItem = () => { throw new Error('lleno'); };`);
      await abrir();
      await js('document.querySelector("input[name=foco]").click()');
      assert.equal(await dato('foco'), 'fuerte');
    });

    it('un almacenamiento manipulado no llega al DOM ni al CSS fuera de los valores permitidos', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      const hostiles = [
        '{"texto":',
        'null',
        '[]',
        '"texto"',
        '{"desconocida":"alto","__proto__":{"texto":"175"},"constructor":"x"}',
        '{"texto":999,"contraste":["alto"],"espaciado":{"a":1},"foco":true}',
        '{"texto":"175\\"><script>window.__xss=1</script>"}',
        '{"contraste":"alto\\" onload=\\"window.__xss=1"}',
        '{"texto":"url(https://otro.example/x.png)","foco":"expression(window.__xss=1)"}',
        '{"subrayado":"enlaces;background:url(//otro.example)","animaciones":"detenidas\\u0000"}',
        '{"texto":"125","texto":"<img src=x onerror=window.__xss=1>"}',
      ];
      const PERMITIDOS = {
        texto: ['125', '150', '175'],
        contraste: ['alto'],
        espaciado: ['lectura'],
        subrayado: ['enlaces'],
        animaciones: ['detenidas'],
        foco: ['fuerte'],
      };
      for (const crudo of hostiles) {
        await js(`localStorage.setItem('${CLAVE}', arguments[0])`, crudo);
        await driver.navigate().refresh();
        const estado = await js(`return {
          datos: { ...document.documentElement.dataset },
          estilo: document.documentElement.getAttribute('style'),
          scripts: document.querySelectorAll('script:not([src]):not([type])').length,
          inyectado: window.__xss ?? null,
          atributos: [...document.documentElement.attributes].map((a) => a.name) };`);
        assert.equal(estado.inyectado, null, crudo);
        assert.equal(estado.estilo, null, crudo);
        for (const [nombre, valor] of Object.entries(estado.datos)) {
          if (nombre in PERMITIDOS)
            assert.ok(PERMITIDOS[nombre].includes(valor), `${crudo}: ${nombre}`);
        }
        for (const atributo of estado.atributos) {
          assert.ok(
            ['lang', 'class'].includes(atributo) || atributo.startsWith('data-'),
            `${crudo}: atributo ${atributo}`,
          );
        }
        // El panel, que lee lo mismo, tampoco debe reflejar nada ajeno.
        await abrir();
        assert.equal(
          await js(
            'return document.querySelectorAll("#accesibilidad-panel [onerror], #accesibilidad-panel script").length',
          ),
          0,
          crudo,
        );
        await driver.actions().sendKeys('\uE00C').perform();
      }
      await js('localStorage.clear()');
    });

    it('a 175 % y 320 px no hay desbordamiento y con alto contraste axe no marca errores', async () => {
      await fijarTamano(driver, 1280);
      await restablecer();
      await js(
        `localStorage.setItem('${CLAVE}', JSON.stringify({ texto: '175', contraste: 'alto' }))`,
      );
      for (const ruta of PAGINAS) {
        await fijarTamano(driver, 320, 640);
        await driver.get(URL_BASE + ruta);
        assert.equal((await medirDesborde(driver)).sobra, 0, `${ruta} a 320`);
        for (const ancho of [375, 1280]) {
          await fijarTamano(driver, ancho);
          assert.deepEqual(await revisarAccesibilidad(driver), [], `${ruta} a ${ancho}`);
        }
      }
      await restablecer();
    });

    for (const [ancho, texto] of [
      [320, '175'],
      [390, '150'],
      [768, '175'],
    ]) {
      it(`con el texto al ${texto} % a ${ancho} px todo se puede leer, sin palabras cortadas`, async () => {
        await restablecer();
        await js(`localStorage.setItem('${CLAVE}', JSON.stringify({ texto: '${texto}' }))`);
        await fijarTamano(driver, ancho, 800);
        const fallos = [];
        for (const ruta of [...rutasDelSitio(), '/no-existe']) {
          await driver.get(URL_BASE + ruta);
          for (const mal of await js(ILEGIBLES)) fallos.push(ruta + ': ' + mal);
          if ((await medirDesborde(driver)).sobra !== 0) fallos.push(ruta + ': desborda');
        }
        assert.deepEqual(fallos, [], `a ${ancho} px y ${texto} %`);
        await restablecer();
      });
    }

    it('con 175 % y 320 px el panel abierto cabe y se puede recorrer', async () => {
      await fijarTamano(driver, 320, 568);
      await js(`localStorage.setItem('${CLAVE}', JSON.stringify({ texto: '175' }))`);
      await driver.get(URL_BASE);
      await abrir();
      assert.equal((await medirDesborde(driver)).sobra, 0);
      const fuera = await js(`
        const p = document.querySelector('#accesibilidad-panel');
        return p.scrollWidth - p.clientWidth;`);
      assert.ok(fuera <= 0, `el panel se desborda ${fuera}`);
      await restablecer();
    });
  });
}

describe('Panel de accesibilidad sin JavaScript', () => {
  let driver;
  before(async () => {
    driver = await abrirNavegador('chrome', { sinJavaScript: true });
  });
  after(() => driver?.quit());

  it('el botón no aparece', async () => {
    await fijarTamano(driver, 375);
    await driver.get(URL_BASE);
    assert.equal(await driver.findElement(By.id('accesibilidad-abrir')).isDisplayed(), false);
  });
});
