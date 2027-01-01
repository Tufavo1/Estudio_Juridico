// Pruebas del menú y el encabezado en el teléfono: panel a pantalla completa con las áreas al
// frente, las acciones al alcance del pulgar y la marca en una línea.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { Browser, By, Key } from 'selenium-webdriver';
import { parse } from 'yaml';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const { nombre: NOMBRE } = parse(readFileSync('src/content/ajustes/index.yaml', 'utf8'));
// Áreas publicadas en su orden, leídas del contenido para que la prueba sirva con cualquiera.
const AREAS = readdirSync('src/content/areas')
  .map((archivo) => readFileSync(`src/content/areas/${archivo}`, 'utf8').split(/^---$/m)[1])
  .map((cabecera) => parse(cabecera))
  .filter((datos) => datos.publicada)
  .sort((a, b) => a.orden - b.orden)
  .map((datos) => datos.titulo);

const PANEL = '#menu-panel';
const AREAS_DEL_PANEL = '#submenu-areas li:not(.areas-todas) a';
// Dónde está el foco y si dibuja contorno.
const FOCO = `
  const foco = document.activeElement;
  return { dentro: !!foco.closest('#menu-panel[open]'), id: foco.id,
    areas: foco.matches('.areas-titulo'), contorno: getComputedStyle(foco).outlineStyle };`;
// Enlaces y botones del panel que se ven.
const TOCABLES = `[...document.querySelectorAll('#menu-panel :is(a, button)')]
  .filter((n) => n.checkVisibility({ visibilityProperty: true }))`;

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

const ayudantes = (obtener) => {
  const js = (codigo, ...valores) => obtener().executeScript(codigo, ...valores);
  const el = (selector) => obtener().findElement(By.css(selector));
  const abrir = async (ruta = '/', ancho = 390, alto = 844) => {
    await fijarTamano(obtener(), ancho, alto);
    await obtener().get(URL_BASE + ruta);
    await js('return document.fonts.ready.then(() => true)');
  };
  // El panel entra con una animación breve.
  const quieto = () =>
    obtener().wait(
      () =>
        js(`const panel = document.querySelector('#menu-panel');
          return panel.open && panel.getAnimations({ subtree: true }).length === 0;`),
      3000,
      'el menú no terminó de abrir',
    );
  const abrirConClic = async () => {
    await (await el('.menu-boton')).click();
    await quieto();
  };
  const abrirConEnter = async () => {
    await (await el('.menu-boton')).sendKeys(Key.ENTER);
    await quieto();
  };
  const abierto = () => js('return document.querySelector("#menu-panel").open');
  const pulsarTab = (atras) => {
    const acciones = obtener().actions();
    if (!atras) return acciones.sendKeys(Key.TAB).perform();
    return acciones.keyDown(Key.SHIFT).sendKeys(Key.TAB).keyUp(Key.SHIFT).perform();
  };
  return { js, el, abrir, quieto, abrirConClic, abrirConEnter, abierto, pulsarTab };
};

for (const navegador of NAVEGADORES) {
  describe(`Menú del teléfono en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const { js, el, abrir, abrirConClic, abrirConEnter, abierto, pulsarTab } = ayudantes(
      () => driver,
    );

    it('a 390 ocupa toda la ventana, en marino y con las áreas al frente', async () => {
      await abrir();
      await abrirConClic();
      const medidas = await js(
        `const panel = document.querySelector('#menu-panel');
         const c = panel.getBoundingClientRect();
         const letra = (n) => parseFloat(getComputedStyle(n).fontSize);
         const areas = [...document.querySelectorAll(arguments[0])];
         return { caja: [c.left, c.top, c.width, c.height], ventana: [0, 0, innerWidth, innerHeight],
           fondo: getComputedStyle(panel).backgroundColor,
           nombres: areas.filter((a) => a.checkVisibility()).map((a) => a.textContent.trim()),
           area: letra(areas[0]), equipo: letra(panel.querySelector('nav a[href="/equipo"]')) };`,
        AREAS_DEL_PANEL,
      );
      assert.deepEqual(medidas.caja, medidas.ventana);
      assert.equal(medidas.fondo, 'rgb(20, 35, 63)');
      assert.deepEqual(medidas.nombres, AREAS);
      assert.ok(medidas.area > medidas.equipo, `${medidas.area} y ${medidas.equipo}`);
    });

    it('arriba van el nombre como texto y «Cerrar» donde estaba «Menú»', async () => {
      await abrir();
      const margen = (selector) =>
        js(
          'return innerWidth - document.querySelector(arguments[0]).getBoundingClientRect().right' +
            ' - (innerWidth - document.documentElement.clientWidth)',
          selector,
        );
      const menu = await margen('.menu-boton');
      await abrirConClic();
      assert.ok(Math.abs((await margen('.menu-panel-cerrar')) - menu) <= 1);
      const marca = await js(`
        const n = document.querySelector('.menu-panel-marca');
        if (!n?.checkVisibility()) return null;
        const c = n.getBoundingClientRect();
        const cerrar = document.querySelector('.menu-panel-cerrar').getBoundingClientRect();
        return { texto: n.textContent.trim(), enlace: !!n.closest('a') || !!n.querySelector('a'),
          izquierda: c.right <= cerrar.left, fila: c.top < cerrar.bottom && c.bottom > cerrar.top };`);
      assert.deepEqual(marca, { texto: NOMBRE, enlace: false, izquierda: true, fila: true });
    });

    it('con el texto agrandado el nombre no se monta sobre «Cerrar»', async () => {
      for (const ancho of [320, 390]) {
        for (const texto of ['150', '175']) {
          await abrir('/', ancho);
          await js('document.documentElement.dataset.texto = arguments[0]', texto);
          await abrirConClic();
          const choque = await js(`
            const rango = document.createRange();
            rango.selectNodeContents(document.querySelector('.menu-panel-marca span'));
            const c = document.querySelector('.menu-panel-cerrar').getBoundingClientRect();
            return [...rango.getClientRects()].some((n) => n.left < c.right && n.right > c.left
              && n.top < c.bottom && n.bottom > c.top);`);
          assert.equal(choque, false, `${ancho} al ${texto} %`);
        }
      }
      await js('localStorage.clear()');
    });

    it('las dos acciones terminan dentro de la ventana y en su mitad inferior', async () => {
      await abrir();
      await abrirConClic();
      const acciones = await js(`return [...document.querySelectorAll(
          '#menu-panel a[href$="#formulario"], #menu-panel a[href^="https://wa.me/"]')]
        .map((a) => { const c = a.getBoundingClientRect();
          return { nombre: a.textContent.trim().replace(/\\s+/g, ' '), arriba: c.top,
            abajo: c.bottom, medio: innerHeight / 2, alto: innerHeight }; });`);
      assert.deepEqual(
        acciones.map((a) => a.nombre),
        ['Agenda tu consulta', 'Escríbenos por WhatsApp'],
      );
      for (const a of acciones) {
        assert.ok(a.arriba >= a.medio && a.abajo <= a.alto, JSON.stringify(a));
      }
      assert.ok(Math.abs(acciones[0].abajo - acciones[1].abajo) < 1, 'van en una fila');
    });

    it('abierto con clic el foco entra al panel sin dibujar contorno', async () => {
      await abrir();
      await abrirConClic();
      const foco = await js(FOCO);
      assert.deepEqual(
        { dentro: foco.dentro, id: foco.id, contorno: foco.contorno },
        { dentro: true, id: 'menu-panel', contorno: 'none' },
      );
    });

    it('abierto con Enter el foco está en Áreas y se ve', async () => {
      await abrir();
      await abrirConEnter();
      const foco = await js(FOCO);
      assert.equal(foco.areas, true);
      assert.notEqual(foco.contorno, 'none');
    });

    it('Tab y Mayús+Tab no salen del panel', async () => {
      for (const [modo, abrirMenu] of [
        ['clic', abrirConClic],
        ['Enter', abrirConEnter],
      ]) {
        for (const atras of [false, true]) {
          await abrir();
          await abrirMenu();
          for (let i = 0; i < 12; i += 1) {
            await pulsarTab(atras);
            const foco = await js(FOCO);
            const caso = `${modo}, ${atras ? 'Mayús+Tab' : 'Tab'} ${i + 1}`;
            assert.equal(foco.dentro, true, caso);
          }
        }
      }
    });

    it('cierra con Escape y con «Cerrar», y el foco vuelve al botón', async () => {
      await abrir();
      for (const cerrar of [
        () => driver.actions().sendKeys(Key.ESCAPE).perform(),
        async () => (await el('.menu-panel-cerrar')).click(),
      ]) {
        await abrirConClic();
        await cerrar();
        await driver.wait(async () => !(await abierto()), 2000);
        await driver.wait(
          () => js("return document.activeElement.matches('.menu-boton[aria-expanded=false]')"),
          2000,
        );
      }
    });

    it('solo el área que se está viendo lleva el punto lleno', async () => {
      await abrir('/areas/familia');
      await abrirConClic();
      const puntos = await js(
        `return [...document.querySelectorAll(arguments[0])].map((a) => {
          const punto = getComputedStyle(a, '::before');
          return { area: a.textContent.trim(), punto: punto.content !== 'none',
            lleno: parseFloat(punto.borderTopWidth) * 2 >= parseFloat(punto.height),
            actual: a.getAttribute('aria-current') };
        });`,
        AREAS_DEL_PANEL,
      );
      assert.deepEqual(
        puntos,
        AREAS.map((area) => ({
          area,
          punto: true,
          lleno: area === 'Familia',
          actual: area === 'Familia' ? 'page' : null,
        })),
      );
    });

    it('en un área, Agenda cierra el panel y deja su formulario a la vista', async () => {
      await abrir('/areas/familia');
      await abrirConClic();
      await (await el(`${PANEL} a[href="#formulario"]`)).click();
      await driver.wait(async () => !(await abierto()), 2000, 'el panel sigue abierto');
      // Se espera a que el cierre termine de avisar antes de mirar dónde quedó la página.
      await driver.sleep(400);
      const estado = await js(`
        const inicio = document.querySelector('#formulario').getBoundingClientRect().top;
        const techo = document.querySelector('body > header').getBoundingClientRect().bottom;
        return { ruta: location.pathname + location.hash,
          aLaVista: inicio >= techo - 1 && inicio < innerHeight / 2,
          enElBoton: document.activeElement.matches('.menu-boton') };`);
      assert.deepEqual(estado, {
        ruta: '/areas/familia#formulario',
        aLaVista: true,
        enElBoton: false,
      });
    });

    it('en la portada, Agenda lleva al formulario de contacto', async () => {
      await abrir();
      await abrirConClic();
      await (await el(`${PANEL} a[href="/contacto#formulario"]`)).click();
      await driver.wait(
        async () => (await driver.getCurrentUrl()).endsWith('/contacto#formulario'),
        5000,
      );
    });

    it('en pantallas chicas y con el texto al 175 % se alcanza todo desplazando', async () => {
      for (const [ancho, alto, texto] of [
        [320, 568],
        [667, 375],
        [390, 844, '175'],
      ]) {
        const caso = `${ancho}×${alto} ${texto ?? ''}`;
        await abrir('/', ancho, alto);
        if (texto) await js('document.documentElement.dataset.texto = arguments[0]', texto);
        await abrirConClic();
        const tapados = await js(`return ${TOCABLES}.filter((n) => {
          n.scrollIntoView({ block: 'nearest' });
          const c = n.getBoundingClientRect();
          const encima = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
          return c.top < -1 || c.bottom > innerHeight + 1 || !n.contains(encima);
        }).map((n) => n.textContent.trim());`);
        assert.deepEqual(tapados, [], caso);
        assert.ok((await js(`return ${TOCABLES}.length`)) >= AREAS.length + 6, caso);
        const sobra = await js(`const p = document.querySelector('#menu-panel');
          return p.scrollWidth - p.clientWidth;`);
        assert.equal(sobra, 0, caso);
        assert.equal((await medirDesborde(driver)).sobra, 0, caso);
      }
      await js('localStorage.clear()');
    });

    it('todo lo que se toca mide 44 px o más y axe no encuentra problemas graves', async () => {
      for (const ruta of ['/', '/areas/familia']) {
        await abrir(ruta);
        await abrirConClic();
        const chicos = await js(`return ${TOCABLES}.filter((n) => {
          const c = n.getBoundingClientRect();
          return c.width < 44 || c.height < 44;
        }).map((n) => n.textContent.trim());`);
        assert.deepEqual(chicos, [], ruta);
        assert.deepEqual(await revisarAccesibilidad(driver), [], ruta);
      }
    });

    it('la entrada se anula al detener las animaciones', async () => {
      await abrir();
      await js("document.documentElement.dataset.animaciones = 'detenidas'");
      await abrirConClic();
      const duracion = await js(
        "return getComputedStyle(document.querySelector('#menu-panel')).animationDuration",
      );
      assert.ok(parseFloat(duracion) < 0.001, duracion);
    });

    it('a 320, 360, 375 y 390 la marca ocupa una línea y no cambia el alto del encabezado', async () => {
      for (const util of [320, 360, 375, 390]) {
        await abrir('/', util);
        const barra = await js('return innerWidth - document.documentElement.clientWidth');
        await abrir('/', util + barra);
        const marca = await js(`
          const n = document.querySelector('body > header a[href="/"] span');
          const rango = document.createRange();
          rango.selectNodeContents(n);
          const alto = () => document.querySelector('body > header').getBoundingClientRect().height;
          const antes = alto();
          const lineas = rango.getClientRects().length;
          const letra = parseFloat(getComputedStyle(n).fontSize);
          // La letra de reemplazo, mientras llega la propia, es más ancha.
          n.style.fontFamily = 'serif';
          return { ancho: document.documentElement.clientWidth, lineas, letra,
            cambia: alto() - antes };`);
        assert.equal(marca.ancho, util);
        assert.equal(marca.lineas, 1, `a ${util}`);
        assert.ok(marca.letra >= 17, `${marca.letra} a ${util}`);
        assert.equal(marca.cambia, 0, `a ${util}`);
      }
    });

    it('a 320 con el texto al 175 % el nombre se parte solo entre palabras', async () => {
      // Con la preferencia del sitio y con la letra del navegador ampliada.
      for (const modo of ['preferencia', 'navegador']) {
        await abrir('/', 320);
        await js(
          modo === 'preferencia'
            ? "document.documentElement.dataset.texto = '175'"
            : "document.documentElement.style.fontSize = '175%'",
        );
        const partidas = await js(`
          const nodo = document.querySelector('body > header a[href="/"] span').firstChild;
          return [...nodo.textContent.matchAll(/\\S+/g)].filter(({ 0: palabra, index }) => {
            const rango = document.createRange();
            rango.setStart(nodo, index);
            rango.setEnd(nodo, index + palabra.length);
            return rango.getClientRects().length > 1;
          }).map(([palabra]) => palabra);`);
        assert.deepEqual(partidas, [], modo);
        assert.equal((await medirDesborde(driver)).sobra, 0, modo);
      }
      await js('localStorage.clear()');
    });

    it('un nombre largo se parte sin desbordar el encabezado ni el panel', async () => {
      await abrir('/', 360);
      await js(`for (const n of document.querySelectorAll(
          'body > header a[href="/"] span, .menu-panel-marca')) {
        n.textContent = 'Estudio Jurídico de Nombreextraordinariamentelargo y Asociados Limitada';
      }`);
      assert.equal((await medirDesborde(driver)).sobra, 0);
      await abrirConClic();
      const cerrar = await js(`
        const c = document.querySelector('.menu-panel-cerrar').getBoundingClientRect();
        const p = document.querySelector('#menu-panel');
        return { dentro: c.left >= 0 && c.right <= innerWidth, sobra: p.scrollWidth - p.clientWidth };`);
      assert.deepEqual(cerrar, { dentro: true, sobra: 0 });
    });

    it('a 1280 el encabezado conserva enlaces, desplegable y botón', async () => {
      await abrir('/', 1280, 800);
      const ver = async (selector) => (await el(selector)).isDisplayed();
      for (const selector of [
        'header .areas-boton',
        'header nav a[href="/equipo"]',
        'header nav a[href="/articulos"]',
        'header .menu-accion a[href="/contacto#formulario"]',
      ]) {
        assert.equal(await ver(selector), true, selector);
      }
      for (const selector of ['.menu-boton', '.menu-panel-cerrar', '.menu-panel-marca']) {
        assert.equal(await ver(selector), false, selector);
      }
      await (await el('header .areas-boton')).click();
      await driver.wait(() => ver('#submenu-areas a[href="/areas"]'), 2000);
      assert.equal(
        await js(`return getComputedStyle(document.querySelector('#submenu-areas a'), '::before')
          .content`),
        'none',
      );
      await abrir('/areas/familia', 1280, 800);
      assert.equal(await ver('header .menu-accion a[href="#formulario"]'), true);
    });
  });

  describe(`Menú sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true });
    });
    after(() => driver?.quit());

    it('los enlaces quedan a la vista y el nombre no se repite', async () => {
      await fijarTamano(driver, 390, 844);
      await driver.get(URL_BASE);
      for (const selector of [
        '#menu-principal a[href="/areas"]',
        '#submenu-areas a[href="/areas/familia"]',
        '#menu-principal a[href="/equipo"]',
        '#menu-principal a[href="/articulos"]',
        '#menu-panel a[href="/contacto#formulario"]',
        '#menu-panel a[href^="https://wa.me/"]',
        '#menu-panel a[href="/ingresar"]',
      ]) {
        assert.equal(await driver.findElement(By.css(selector)).isDisplayed(), true, selector);
      }
      const veces = (await driver.findElement(By.css('body > header')).getText()).split(NOMBRE);
      assert.equal(veces.length - 1, 1);
    });
  });
}

// Los colores forzados solo se pueden emular en Chrome.
describe('Menú con colores forzados', () => {
  let driver;
  before(async () => {
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(() => driver?.quit());

  it('conserva línea, puntos y botones', async () => {
    const { js, abrir, abrirConClic } = ayudantes(() => driver);
    await driver.sendDevToolsCommand('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    await abrir('/areas/familia');
    await abrirConClic();
    const bordes = await js(`
      const ancho = (n, parte) => parseFloat(getComputedStyle(n, parte).borderLeftWidth);
      const area = document.querySelector('#submenu-areas a');
      return { linea: ancho(area.closest('li'), '::before'), punto: ancho(area, '::before'),
        agenda: ancho(document.querySelector('.menu-accion a')),
        whatsapp: ancho(document.querySelector('.menu-whatsapp a')) };`);
    for (const [parte, ancho] of Object.entries(bordes)) assert.ok(ancho >= 1, parte);
  });
});
