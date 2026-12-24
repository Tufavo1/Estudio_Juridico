import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, By, Key, logging, until } from 'selenium-webdriver';
import { probarPagina } from '../helpers/comunes.mjs';
import { rutasDelSitio } from '../helpers/compilado.mjs';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarLandmarks,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

const TITULOS = [
  'Artículo de ejemplo 1: lorem ipsum dolor sit amet',
  'Artículo de ejemplo 2: consectetur adipiscing elit',
  'Artículo de ejemplo 3: integer posuere erat',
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
          assert.equal(
            await driver.executeScript('return localStorage.length + sessionStorage.length'),
            0,
          );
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
        await pulsar(driver, `#menu-principal a[href="${ruta}"]`);
        await driver.wait(until.urlIs(URL_BASE + ruta), 5000);
        const actual = await driver.findElements(By.css('header [aria-current="page"]'));
        assert.equal(actual.length, 1, ruta);
        assert.equal(await actual[0].getAttribute('href'), URL_BASE + ruta);
      }
      await driver.get(`${URL_BASE}/areas/familia`);
      const seccion = await driver.findElement(By.css('header [aria-current="true"]'));
      assert.equal(await seccion.getAttribute('href'), `${URL_BASE}/areas`);
    });

    it('PE-04 un área muestra su contenido, sus abogados, artículos y llamado a la acción', async () => {
      await driver.get(`${URL_BASE}/areas/familia`);
      assert.deepEqual(await textos(driver, 'h1'), ['Familia']);
      assert.deepEqual(await textos(driver, '[aria-label="Migas de pan"] li'), [
        'Inicio',
        '/Áreas',
        '/Familia',
      ]);
      assert.deepEqual(await textos(driver, '#abogados h3'), ['Socio A']);
      assert.deepEqual(await textos(driver, '#relacionados h3'), [
        'Artículo de ejemplo 1: lorem ipsum dolor sit amet',
      ]);
      assert.deepEqual(await textos(driver, '#accion a'), [
        'Escríbenos por WhatsApp',
        'Contáctanos',
      ]);
    });

    it('PE-06 el equipo lista solo perfiles visibles y cada perfil abre', async () => {
      await driver.get(`${URL_BASE}/equipo`);
      assert.deepEqual(await textos(driver, 'main h2'), ['Socio A', 'Socia B']);
      await pulsar(driver, 'main a[href="/equipo/socio-a"]');
      await driver.wait(until.urlIs(`${URL_BASE}/equipo/socio-a`), 5000);
      assert.deepEqual(await textos(driver, 'h1'), ['Socio A']);
      assert.deepEqual(await textos(driver, '#areas-del-perfil a'), [
        'Familia',
        'Área por definir',
      ]);
      assert.ok((await textos(driver, '#curriculum p')).length > 0);
    });

    it('PE-07 los artículos se listan por fecha y el detalle avisa que no es asesoría', async () => {
      await driver.get(`${URL_BASE}/articulos`);
      assert.deepEqual(await textos(driver, 'main h2'), TITULOS);
      await pulsar(driver, 'main a[href="/articulos/articulo-de-ejemplo-2"]');
      await driver.wait(until.urlIs(`${URL_BASE}/articulos/articulo-de-ejemplo-2`), 5000);
      const [principal] = await textos(driver, 'main');
      assert.match(principal, /1 de diciembre de 2026/);
      assert.match(principal, /Socia B/);
      assert.match(principal, /Penal/);
      assert.match(principal, /no constituye asesoría legal/);
    });

    it('PE-23 a PE-25 la portada muestra sus secciones en orden', async () => {
      await driver.get(URL_BASE);
      assert.deepEqual(
        await driver.executeScript(
          "return [...document.querySelectorAll('main > section')].map((s) => s.id)",
        ),
        [
          'inicio',
          'nosotros',
          'areas',
          'equipo',
          'entrevista',
          'testimonios',
          'articulos',
          'preguntas',
          'contacto',
        ],
      );
      assert.equal(await contar(driver, '#nosotros li'), 3);
      assert.deepEqual(await textos(driver, '#areas h3'), ['Familia', 'Penal', 'Área por definir']);
      assert.equal(await contar(driver, '#entrevista img'), 1);
      assert.equal(
        await contar(driver, '#entrevista a[href="/articulos/articulo-de-ejemplo-1"]'),
        1,
      );
      assert.equal(await contar(driver, '#testimonios figure'), 3);
      assert.equal(await contar(driver, '#articulos article'), 3);
      // El código QR está solo en la página de contacto.
      assert.equal(await contar(driver, '[role="img"]'), 0);
      assert.equal(await contar(driver, '#contacto [data-incrustar]'), 1);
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
      assert.equal(
        await driver.executeScript('return localStorage.length + sessionStorage.length'),
        0,
      );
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
      const enHero = await driver.executeScript(
        "return [...document.querySelectorAll('#inicio nav[aria-label=\"Áreas de práctica\"] a')].map((a) => a.getAttribute('href'))",
      );
      const enLista = await driver.executeScript(
        "return [...document.querySelectorAll('#areas a[href^=\"/areas/\"]')].map((a) => a.getAttribute('href'))",
      );
      assert.equal(enHero.length, 3);
      assert.deepEqual(enHero, [...new Set(enLista)]);
      // Las áreas se ven en el primer pantallazo.
      for (const a of await driver.findElements(
        By.css('#inicio nav[aria-label="Áreas de práctica"] a'),
      )) {
        assert.equal(await a.isDisplayed(), true);
        assert.ok((await a.getRect()).y + (await a.getRect()).height <= 800);
      }
      // Sin fotografía de portada no hay imagen rota ni hueco.
      assert.equal(await contar(driver, '#inicio img'), 0);
    });

    it('F3 las áreas se listan numeradas y las personas sin foto muestran sus iniciales', async () => {
      await driver.get(`${URL_BASE}/areas`);
      assert.deepEqual(await textos(driver, 'main ol > li .numero-area'), ['01', '02', '03']);
      assert.equal(await contar(driver, 'main img'), 0);
      await driver.get(`${URL_BASE}/equipo`);
      assert.equal(await contar(driver, 'main article .retrato'), 2);
      assert.equal(await contar(driver, 'main article img'), 0);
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

describe('Terceros al hacer clic, con la política de contenido activa', () => {
  let driver;
  before(async () => {
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(() => driver?.quit());

  for (const [caso, ruta, anfitrion] of [
    ['PE-08 el video', '/areas/familia', 'www.youtube-nocookie.com'],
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
      await driver.sleep(2000);
      const mensajes = await driver.manage().logs().get(logging.Type.BROWSER);
      assert.deepEqual(
        mensajes.filter((m) => /Content Security Policy|Refused to/i.test(m.message)),
        [],
      );
    });
  }
});
