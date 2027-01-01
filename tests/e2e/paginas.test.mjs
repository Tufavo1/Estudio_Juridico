// Recorre todas las páginas compiladas en Chrome y Firefox.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { Browser, By, Key, logging, until } from 'selenium-webdriver';
import { probarPagina } from '../helpers/comunes.mjs';
import { rutasDelSitio } from '../helpers/compilado.mjs';
import {
  abrirNavegador,
  CLAVE_ELECCION,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarLandmarks,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Todo lo que hay guardado en el navegador.
const almacenado = (driver) =>
  driver.executeScript('return [...Object.keys(localStorage), ...Object.keys(sessionStorage)]');

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

// Datos esperados y ayudantes de lectura de la página.
const TITULOS = [
  'Cómo prepararte para una audiencia de familia',
  'Qué hacer si recibes una citación de la fiscalía',
  'Qué es la investigación en delitos económicos',
];
const rutas = [...rutasDelSitio(), '/no-existe'];
const textos = (driver, selector) =>
  driver.executeScript(
    'return [...document.querySelectorAll(arguments[0])].map((e) => e.textContent.trim().replace(/\\s+/g, " "))',
    selector,
  );
const contar = async (driver, selector) => (await driver.findElements(By.css(selector))).length;
const pulsar = async (driver, selector) => {
  const elemento = await driver.findElement(By.css(selector));
  await driver.executeScript('arguments[0].scrollIntoView({ block: "center" })', elemento);
  await elemento.click();
};

// Comprobaciones generales y propias de cada página.
for (const navegador of NAVEGADORES) {
  describe(`Sitio en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    for (const ruta of rutas) {
      describe(ruta, () => {
        probarPagina(() => driver, URL_BASE + ruta);

        it('PE-19 a PE-21 sin cookies, sin terceros al cargar y legible con zoom al 200 %', async () => {
          // 640 px de ancho equivale a 1280 px con zoom al 200 %.
          await fijarTamano(driver, 640, 400);
          await driver.get(URL_BASE + ruta);
          assert.deepEqual(await driver.manage().getCookies(), []);
          assert.equal(await driver.executeScript('return document.cookie'), '');
          // La única clave es la elección de cookies que deja el navegador de prueba.
          assert.deepEqual(await almacenado(driver), [CLAVE_ELECCION]);
          const ajenas = await driver.executeScript(`
            return performance.getEntriesByType('resource')
              .map((r) => r.name)
              .filter((u) => !u.startsWith(location.origin) && !u.startsWith('data:'));`);
          assert.deepEqual(ajenas, []);
          assert.equal(await contar(driver, 'iframe'), 0);
          assert.equal((await medirDesborde(driver)).sobra, 0);
          assert.equal(await driver.findElement(By.css('h1')).isDisplayed(), true);
        });
      });
    }

    it('PE-02 el menú de escritorio lleva a cada página y la marca como actual', async () => {
      await fijarTamano(driver, 1280);
      for (const ruta of ['/areas', '/equipo', '/articulos', '/contacto']) {
        await driver.get(URL_BASE);
        // A contacto se llega con el botón, que apunta directo al formulario.
        const destino = ruta === '/contacto' ? '/contacto#formulario' : ruta;
        // Áreas es un desplegable: primero se abre y se elige «Ver todas las áreas».
        if (ruta === '/areas') {
          await pulsar(driver, 'header .areas-boton');
          await pulsar(driver, '#submenu-areas a[href="/areas"]');
        } else {
          await pulsar(driver, `header a[href="${destino}"]`);
        }
        await driver.wait(until.urlIs(URL_BASE + destino), 5000);
        const actual = await driver.findElements(
          By.css('header [aria-current="page"]:not(.areas-titulo)'),
        );
        assert.equal(actual.length, 1, ruta);
        assert.equal(await actual[0].getAttribute('href'), URL_BASE + destino);
      }
      await driver.get(`${URL_BASE}/areas/familia`);
      // Dentro de un área queda marcado el botón del desplegable.
      const seccion = await driver.findElement(By.css('header [aria-current="true"]'));
      assert.match(await seccion.getAttribute('class'), /areas-boton/);
      assert.equal((await seccion.getText()).trim(), 'Áreas');
    });

    it('PE-04 un área muestra su contenido, sus abogados, artículos y llamado a la acción', async () => {
      await driver.get(`${URL_BASE}/areas/familia`);
      assert.deepEqual(await textos(driver, 'h1'), ['Familia']);
      assert.deepEqual(await textos(driver, '[aria-label="Migas de pan"] li'), [
        'Inicio',
        '/Áreas',
        '/Familia',
      ]);
      assert.deepEqual(await textos(driver, '#abogados h3'), ['Elena Ejemplo Salas']);
      assert.deepEqual(await textos(driver, '#relacionados h3'), [
        'Cómo prepararte para una audiencia de familia',
      ]);
      assert.equal(await contar(driver, '#consulta #formulario-contacto'), 1);
      assert.ok((await contar(driver, '#consulta a[href^="https://wa.me/"]')) >= 1);
      assert.equal(
        await driver.executeScript("return document.querySelector('#campo-tipo').value"),
        'familia',
      );
    });

    it('PE-06 el equipo lista solo perfiles visibles y cada perfil abre', async () => {
      await driver.get(`${URL_BASE}/equipo`);
      assert.deepEqual(await textos(driver, '.filas-equipo h2'), [
        'Tomás Ejemplo Rivas',
        'Elena Ejemplo Salas',
      ]);
      await pulsar(driver, 'main a[href="/equipo/socio-a"]');
      await driver.wait(until.urlIs(`${URL_BASE}/equipo/socio-a`), 5000);
      assert.deepEqual(await textos(driver, 'h1'), ['Tomás Ejemplo Rivas']);
      assert.deepEqual(await textos(driver, '#areas-del-perfil a'), ['Penal', 'Penal económico']);
      assert.ok((await textos(driver, '#curriculum p')).length > 0);
    });

    it('PE-07 los artículos se listan por fecha y el detalle avisa que no es asesoría', async () => {
      await driver.get(`${URL_BASE}/articulos`);
      assert.deepEqual(await textos(driver, '.lista-articulos h2'), TITULOS);
      await pulsar(driver, 'main a[href="/articulos/articulo-de-ejemplo-2"]');
      await driver.wait(until.urlIs(`${URL_BASE}/articulos/articulo-de-ejemplo-2`), 5000);
      const [principal] = await textos(driver, 'main');
      assert.match(principal, /1 de diciembre de 2026/);
      assert.match(principal, /Elena Ejemplo Salas/);
      assert.match(principal, /Penal/);
      assert.match(principal, /no constituye asesoría legal/);
    });

    it('en un área, los artículos relacionados pesan menos que el título de la sección', async () => {
      const tamanos = (selector) =>
        driver.executeScript(
          'return [...document.querySelectorAll(arguments[0])].map((e) => parseFloat(getComputedStyle(e).fontSize))',
          selector,
        );
      for (const ancho of [375, 1280]) {
        await fijarTamano(driver, ancho);
        await driver.get(`${URL_BASE}/areas/familia`);
        const [seccion] = await tamanos('#relacionados h2');
        const [articulo] = await tamanos('#relacionados h3');
        assert.ok(articulo < seccion, `${ancho}: ${articulo} no es menor que ${seccion}`);

        await driver.get(`${URL_BASE}/articulos`);
        const [destacado, ...otros] = await tamanos('main article h2');
        assert.ok(
          otros.every((otro) => otro < destacado),
          `${ancho}: ${destacado} y ${otros}`,
        );
      }
    });

    it('PE-23 a PE-25 la portada muestra sus secciones en orden', async () => {
      await driver.get(URL_BASE);
      // El equipo pasa antes de cómo trabajamos porque es la segunda parada de la ruta.
      assert.deepEqual(
        await driver.executeScript(
          "return [...document.querySelectorAll('main > section')].map((s) => s.id)",
        ),
        ['inicio', 'areas', 'equipo', 'como', 'articulos', 'preguntas', 'testimonios', 'consulta'],
      );
      // Quiénes somos, los valores y los pasos salen del panel.
      assert.equal(await contar(driver, '#como ul li'), 3);
      assert.equal(await contar(driver, '#como ol li'), 3);
      assert.deepEqual(await textos(driver, '#areas h3'), ['Penal', 'Penal económico', 'Familia']);
      // La ruta del teléfono nombra las mismas áreas y en el mismo orden.
      assert.deepEqual(
        await textos(driver, '#inicio details summary h3'),
        await textos(driver, '#areas h3'),
      );
      assert.ok(
        (await textos(driver, '#articulos h3')).includes(
          'Entrevista ficticia: cómo llegar preparado a una audiencia',
        ),
      );
      assert.equal(await contar(driver, '#testimonios figure'), 1);
      // Tres artículos y la entrevista.
      assert.equal(await contar(driver, '#articulos article'), 4);
      // El código QR y el mapa están solo en la página de contacto.
      assert.equal(await contar(driver, '[role="img"]'), 0);
      assert.equal(await contar(driver, '[data-incrustar]'), 0);
      await driver.get(`${URL_BASE}/contacto`);
      assert.equal(await contar(driver, '[role="img"]'), 1);
      assert.equal(await contar(driver, '#mas-contacto [data-incrustar]'), 1);
      assert.equal(await contar(driver, '#datos address'), 1);
    });

    it('F4 todo el contenido queda dentro de un landmark, también el botón flotante', async () => {
      await fijarTamano(driver, 375);
      for (const ruta of rutas) {
        await driver.get(URL_BASE + ruta);
        assert.deepEqual(await revisarLandmarks(driver), [], ruta);
      }
    });

    it('F4 el pie enlaza privacidad, cookies y aviso legal, y la ancla #cookies existe', async () => {
      await fijarTamano(driver, 1280);
      for (const ruta of rutas) {
        await driver.get(URL_BASE + ruta);
        for (const destino of ['/privacidad', '/privacidad#cookies', '/aviso-legal']) {
          assert.equal(
            await contar(driver, `footer a[href="${destino}"]`),
            1,
            `${ruta}: ${destino}`,
          );
        }
      }
      await driver.get(`${URL_BASE}/privacidad#cookies`);
      assert.equal(await contar(driver, 'h2#cookies, section#cookies'), 1);
      // La única excepción es la clave del panel de accesibilidad.
      assert.match(
        await driver.findElement(By.css('#cookies')).getText(),
        /preferencias-accesibilidad/,
      );
      assert.equal(await driver.executeScript('return document.cookie'), '');
      assert.deepEqual(await almacenado(driver), [CLAVE_ELECCION]);
    });

    it('F3 la portada muestra h1, la acción principal y un enlace a cada área publicada', async () => {
      await fijarTamano(driver, 1280, 800);
      await driver.get(URL_BASE);
      assert.equal(await contar(driver, '#inicio h1'), 1);
      assert.deepEqual(await textos(driver, '#inicio .hero-acciones a'), [
        'Agenda tu consulta',
        'Escríbenos por WhatsApp',
      ]);
      assert.equal(
        await contar(driver, '#inicio .hero-acciones a[href="/contacto#formulario"]'),
        1,
      );
      const enlaces = (selector) =>
        driver.executeScript(
          'return [...document.querySelectorAll(arguments[0])].map((a) => a.getAttribute("href"))',
          selector,
        );
      const publicadas = await enlaces('#submenu-areas li:not(.areas-todas) a');
      assert.equal(publicadas.length, 3);
      assert.deepEqual(await enlaces('#areas a.area-enlace'), publicadas);
      // Lo que sigue depende de si el panel tiene una fotografía de portada.
      const conFoto = /^imagenHero:[ \t]*\S+\/\S+/m.test(
        readFileSync('src/content/portada/index.yaml', 'utf8'),
      );
      // Sin foto, las áreas asoman en el primer pantallazo.
      if (!conFoto) {
        const titulo = await driver.findElement(By.css('#areas h2')).getRect();
        assert.ok(titulo.y + titulo.height <= 800);
      }
      // Sin fotografía no hay imagen rota ni hueco. Con ella, la imagen carga.
      const anchos = await driver.executeScript(
        "return [...document.querySelectorAll('#inicio img')].map((i) => i.naturalWidth)",
      );
      assert.equal(anchos.length, conFoto ? 1 : 0);
      assert.ok(anchos.every((ancho) => ancho > 0));
    });

    it('F3 cada área muestra foto y enlace, y cada persona tiene foto o iniciales', async () => {
      await driver.get(`${URL_BASE}/areas`);
      assert.equal(await contar(driver, 'main .bloque-area h2'), 3);
      assert.equal(await contar(driver, 'main .bloque-area img'), 3);
      assert.equal(await contar(driver, 'main .bloque-area a.area-enlace'), 3);
      await driver.get(`${URL_BASE}/equipo`);
      assert.equal(await contar(driver, 'main article .retrato'), 2);
      // Cada retrato muestra una sola cosa: la foto subida o las iniciales.
      const retratos = await driver.executeScript(
        "return [...document.querySelectorAll('main article .retrato')].map((r) => r.querySelectorAll(':scope > picture, :scope > span').length)",
      );
      assert.deepEqual(retratos, [1, 1]);
    });

    it('PE-26 las preguntas abren y cierran con mouse y teclado', async () => {
      await driver.get(URL_BASE);
      const abierta = () =>
        driver.executeScript("return document.querySelector('#preguntas details').open");
      await pulsar(driver, '#preguntas summary');
      assert.equal(await abierta(), true);
      await driver.findElement(By.css('#preguntas summary')).sendKeys(Key.ENTER);
      assert.equal(await abierta(), false);
    });

    it('PE-27 privacidad y aviso legal abren desde el pie', async () => {
      for (const [ruta, titulo] of [
        ['/privacidad', 'Política de privacidad'],
        ['/aviso-legal', 'Aviso legal'],
      ]) {
        await driver.get(URL_BASE);
        await pulsar(driver, `footer a[href="${ruta}"]`);
        await driver.wait(until.urlIs(URL_BASE + ruta), 5000);
        assert.deepEqual(await textos(driver, 'h1'), [titulo]);
      }
    });
  });
}

// Video y mapa cargan solo al pedirlos.
describe('Terceros al hacer clic, con la política de contenido activa', () => {
  let driver;
  before(async () => {
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(() => driver?.quit());

  for (const [caso, ruta, anfitrion] of [
    ['PE-08 el video', '/articulos/articulo-de-ejemplo-2', 'www.youtube-nocookie.com'],
    ['PE-09 el mapa', '/contacto', 'www.google.com'],
  ]) {
    it(`${caso} carga recién al hacer clic y sin violar la política`, async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE + ruta);
      assert.equal(await contar(driver, 'iframe'), 0);
      await driver.manage().logs().get(logging.Type.BROWSER);
      await pulsar(driver, '[data-incrustar]');
      const marco = await driver.wait(until.elementLocated(By.css('iframe')), 5000);
      await driver.switchTo().frame(marco);
      // Si la política lo bloqueara, el marco quedaría en una página de error del navegador.
      await driver.wait(
        async () => (await driver.executeScript('return location.host')) === anfitrion,
        20000,
      );
      await driver.switchTo().defaultContent();
      // No hay qué esperar: se comprueba que en ese plazo no aparece ninguna infracción.
      await driver.sleep(2000);
      const mensajes = await driver.manage().logs().get(logging.Type.BROWSER);
      assert.deepEqual(
        mensajes.filter((m) => /Content Security Policy|Refused to/i.test(m.message)),
        [],
      );
    });
  }
});
