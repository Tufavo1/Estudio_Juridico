// Pruebas del menú de accesibilidad.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import {
  abrirNavegador,
  CLAVE_ELECCION,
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
    // Lo marcado como partible no cuenta, esté en el elemento o dentro de él.
    const resto = e.cloneNode(true);
    for (const partible of resto.querySelectorAll('.break-all')) partible.remove();
    const fijas = resto.textContent.trim().replace(/\\s+/g, ' ').split(/[ -]/);
    const larga = Math.max(...fijas.map((w) => lienzo.measureText(w).width));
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

// Las mismas pruebas en cada navegador.
for (const navegador of NAVEGADORES) {
  describe(`Panel de accesibilidad en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    // Ayudantes para leer estilos, preferencias guardadas y abrir el menú.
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
      // La elección de cookies la deja el navegador de prueba y no es de este menú.
      js(`return { claves: Object.keys(localStorage).filter((k) => k !== '${CLAVE_ELECCION}'),
        valor: localStorage.getItem('${CLAVE}'), sesion: sessionStorage.length,
        cookies: document.cookie };`);
    const abierto = () =>
      js('return document.querySelector("#accesibilidad-panel").matches(":popover-open")');
    const abrir = async () => {
      // El mismo botón abre y cierra: se espera a que el estado cambie.
      const antes = await abierto();
      await driver.findElement(By.id('accesibilidad-abrir')).click();
      await driver.wait(async () => (await abierto()) !== antes, 3000);
    };
    const pulsar = async (id) => driver.findElement(By.id(`accesibilidad-${id}`)).click();
    const atributo = (id, nombre) =>
      driver.findElement(By.id(`accesibilidad-${id}`)).getAttribute(nombre);
    const LECTURA = ['espaciado', 'subrayado', 'animaciones', 'foco'];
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

    it('abre y cierra con teclado, sin atrapar el foco, y lo devuelve al botón', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      await js('document.querySelector("#accesibilidad-abrir").focus()');
      await driver.actions().sendKeys(Key.ENTER).perform();
      await driver.wait(abierto, 3000);
      assert.equal(await abierto(), true);
      // El evento `toggle` que actualiza el atributo llega un instante después de abrir.
      await driver.wait(async () => (await atributo('abrir', 'aria-expanded')) === 'true', 2000);
      await driver.actions().sendKeys(Key.TAB).perform();
      assert.equal(
        await js('return !!document.activeElement.closest("#accesibilidad-panel")'),
        true,
      );
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      assert.equal(await abierto(), false);
      assert.equal(await js('return document.activeElement.id'), 'accesibilidad-abrir');
      await driver.wait(async () => (await atributo('abrir', 'aria-expanded')) === 'false', 2000);

      // El mismo botón lo cierra.
      await abrir();
      await abrir();
      assert.equal(await abierto(), false);
      assert.equal(await js('return document.activeElement.id'), 'accesibilidad-abrir');

      await abrir();
      await driver.actions().move({ x: 100, y: 500, origin: 'viewport' }).click().perform();
      assert.equal(await abierto(), false);

      // No es modal: al seguir con Tab se sale del menú.
      await abrir();
      let fuera = false;
      for (let i = 0; i < 8 && !fuera; i += 1) {
        await driver.actions().sendKeys(Key.TAB).perform();
        fuera = await js('return !document.activeElement.closest("#accesibilidad-panel, aside")');
      }
      assert.equal(fuera, true);
    });

    it('el menú usa solo botones y deja usar la página sin taparla', async () => {
      await fijarTamano(driver, 1280);
      await restablecer();
      await abrir();
      assert.equal(
        await js(
          'return document.querySelectorAll("#accesibilidad-panel :is(input, select)").length',
        ),
        0,
      );
      // Ni diálogo modal ni fondo: en el centro de la página sigue estando la página.
      assert.equal(await js('return document.querySelectorAll(":modal").length'), 0);
      assert.equal(
        await js('return !!document.elementFromPoint(innerWidth / 2, 300).closest("main")'),
        true,
      );
      assert.notEqual(await estilo('html', 'overflow'), 'hidden');
      await restablecer();
    });

    it('el botón está en la barra, mide 44 px y tiene nombre accesible', async () => {
      await fijarTamano(driver, 375, 667);
      await driver.get(URL_BASE);
      const boton = await driver.findElement(By.id('accesibilidad-abrir'));
      const r = await boton.getRect();
      assert.ok(r.width >= 44 && r.height >= 44, `${r.width}x${r.height}`);
      // Arriba a la derecha, a la vista sin desplazarse.
      assert.ok(r.x > 250 && r.y + r.height <= 120, `${r.x} ${r.y}`);
      assert.equal((await boton.getAccessibleName()).trim(), 'Accesibilidad');
      assert.equal(
        await js('return !!document.querySelector("body > header #accesibilidad-abrir")'),
        true,
      );
    });

    it('A+ y A− recorren los cuatro tamaños y se detienen en los extremos', async () => {
      await fijarTamano(driver, 1280);
      await restablecer();
      await abrir();
      const estado = () =>
        js(`const p = document.querySelector('#accesibilidad-tamano');
            return [p.textContent.trim(), p.getAttribute('aria-live'),
              getComputedStyle(document.documentElement).fontSize];`);
      assert.deepEqual(await estado(), ['Normal', 'polite', '16px']);
      assert.equal(await atributo('achicar', 'aria-disabled'), 'true');
      assert.equal(await atributo('achicar', 'aria-label'), 'Achicar el texto');
      assert.equal(await atributo('agrandar', 'aria-label'), 'Agrandar el texto');
      for (const [palabra, px, valor] of [
        ['Grande', '20px', '125'],
        ['Muy grande', '24px', '150'],
        ['Máximo', '28px', '175'],
        ['Máximo', '28px', '175'],
      ]) {
        await pulsar('agrandar');
        assert.deepEqual(await estado(), [palabra, 'polite', px]);
        assert.equal(await dato('texto'), valor);
      }
      assert.equal(await atributo('agrandar', 'aria-disabled'), 'true');
      assert.equal(await js('return document.activeElement.id'), 'accesibilidad-agrandar');
      for (const palabra of ['Muy grande', 'Grande', 'Normal', 'Normal']) {
        await pulsar('achicar');
        assert.equal((await estado())[0], palabra);
      }
      assert.equal(await dato('texto'), null);
      assert.deepEqual((await guardado()).claves, []);
    });

    it('Más contraste cambia el aspecto y muestra su estado con texto', async () => {
      await fijarTamano(driver, 1280);
      await restablecer();
      await abrir();
      assert.equal(await atributo('contraste', 'aria-pressed'), 'false');
      await pulsar('contraste');
      assert.equal(await atributo('contraste', 'aria-pressed'), 'true');
      assert.equal(await dato('contraste'), 'alto');
      assert.equal(await estilo('body', 'color'), 'rgb(0, 0, 0)');
      assert.match(
        await driver.findElement(By.id('accesibilidad-contraste')).getText(),
        /Activado/,
      );
      await pulsar('contraste');
      assert.equal(await dato('contraste'), null);
      assert.doesNotMatch(
        await driver.findElement(By.id('accesibilidad-contraste')).getText(),
        /Activado/,
      );
    });

    it('Lectura fácil activa y desactiva juntas las cuatro preferencias', async () => {
      await fijarTamano(driver, 1280);
      await restablecer();
      await abrir();
      await pulsar('lectura');
      assert.equal(await atributo('lectura', 'aria-pressed'), 'true');
      // Sin movimiento queda una transición mínima: el estilo nuevo llega en el cuadro siguiente.
      await driver.wait(
        async () => (await estilo('#inicio p.text-bajada', 'letterSpacing')) === '2.16px',
        2000,
        'no se separan las letras',
      );
      assert.equal(await estilo('#inicio p.text-bajada', 'lineHeight'), '27px');
      assert.match(await estilo('footer a', 'textDecorationLine'), /underline/);
      assert.ok(parseFloat(await estilo('body > header', 'transitionDuration')) < 0.001);
      await driver.actions().keyDown(Key.SHIFT).sendKeys(Key.TAB).keyUp(Key.SHIFT).perform();
      await driver.wait(
        async () =>
          (await js('return getComputedStyle(document.activeElement).outlineWidth')) === '5px',
        2000,
        'el foco no se ve más grueso',
      );
      await pulsar('lectura');
      for (const nombre of LECTURA) assert.equal(await dato(nombre), null, nombre);
    });

    it('una combinación parcial guardada se conserva y Lectura fácil la completa', async () => {
      await fijarTamano(driver, 1280);
      await restablecer();
      await js(`localStorage.setItem('${CLAVE}', '{"subrayado":"enlaces"}')`);
      await driver.navigate().refresh();
      assert.equal(await dato('subrayado'), 'enlaces');
      await abrir();
      assert.equal(await atributo('lectura', 'aria-pressed'), 'false');
      await pulsar('lectura');
      for (const nombre of LECTURA) assert.notEqual(await dato(nombre), null, nombre);
      await restablecer();
    });

    it('persiste al recargar y navegar, usa una sola clave y Volver a lo normal la borra', async () => {
      await fijarTamano(driver, 1280);
      await restablecer();
      await abrir();
      const volver = () => driver.findElement(By.id('accesibilidad-restablecer')).isDisplayed();
      assert.equal(await volver(), false);
      await pulsar('agrandar');
      await pulsar('agrandar');
      await pulsar('contraste');
      assert.equal(await volver(), true);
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
      assert.equal(await atributo('contraste', 'aria-pressed'), 'true');
      await pulsar('restablecer');
      assert.equal(await dato('texto'), null);
      assert.equal(await dato('contraste'), null);
      assert.equal(await volver(), false);
      // El botón que desaparece no deja el foco perdido.
      assert.equal(await js('return document.activeElement.id'), 'accesibilidad-agrandar');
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
      await pulsar('lectura');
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

    it('con 175 % y 320 px el menú abierto cabe en la pantalla', async () => {
      await fijarTamano(driver, 320, 568);
      await js(
        `localStorage.setItem('${CLAVE}', JSON.stringify({ texto: '175', espaciado: 'lectura' }))`,
      );
      await driver.get(URL_BASE);
      await abrir();
      assert.equal((await medirDesborde(driver)).sobra, 0);
      const medidas = await js(`
        const p = document.querySelector('#accesibilidad-panel');
        const r = p.getBoundingClientRect();
        return { desborde: p.scrollWidth - p.clientWidth, izquierda: r.left, arriba: r.top,
          derecha: innerWidth - r.right, abajo: innerHeight - r.bottom };`);
      assert.ok(medidas.desborde <= 0, JSON.stringify(medidas));
      const partidos = await js(`
        return ['achicar', 'agrandar', 'tamano'].filter((id) => {
          const rango = document.createRange();
          rango.selectNodeContents(document.querySelector('#accesibilidad-' + id));
          return new Set([...rango.getClientRects()].map((r) => Math.round(r.top))).size > 1;
        });`);
      assert.deepEqual(partidos, []);
      for (const lado of ['izquierda', 'arriba', 'derecha', 'abajo']) {
        assert.ok(medidas[lado] >= 0, JSON.stringify(medidas));
      }
      await restablecer();
    });
  });
}

// Sin JavaScript el botón no se muestra.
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
