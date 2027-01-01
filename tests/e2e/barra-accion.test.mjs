// Pruebas de la barra de acción: en el teléfono la consulta queda al alcance del pulgar sin tapar
// nada, y en el computador se mantiene el botón flotante de WhatsApp.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By, Key } from 'selenium-webdriver';
import { parse } from 'yaml';
import { crearCopia } from '../helpers/copia.mjs';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const { mensajeInicial: BASE } = parse(readFileSync('src/content/ajustes/index.yaml', 'utf8'));
const AREA = '/areas/familia';
const PERFIL = '/equipo/socio-a';
const ARTICULO = '/articulos/articulo-de-ejemplo-1';
const PRIVACIDAD = '/privacidad';

// Estado de la barra: si se ve, dónde queda y qué enlaces ofrece.
const BARRA = `
  const barra = document.querySelector('#barra-accion');
  const enlaces = [...barra.querySelectorAll('a')].filter((a) =>
    a.checkVisibility({ visibilityProperty: true }));
  return { enlaces: enlaces.map((a) => {
    const c = a.getBoundingClientRect();
    return { nombre: a.textContent.trim().replace(/\\s+/g, ' '), href: a.getAttribute('href'),
      ancho: c.width, alto: c.height, izquierda: c.left, derecha: c.right, abajo: c.bottom };
  }), arriba: barra.getBoundingClientRect().top, alto: barra.getBoundingClientRect().height };`;

// Acciones de consulta que se ven completas bajo el encabezado, sea en la barra o en la página.
const ACCIONES = `
  const techo = Math.max(0, document.querySelector('body > header').getBoundingClientRect().bottom);
  return [...document.querySelectorAll('#barra-accion a, .hero-acciones a, #accion a,' +
    '#consulta a[href^="https://wa.me/"], #consulta a[href="/contacto#formulario"],' +
    '#formulario :is(input, select, textarea, button)')]
    .filter((n) => {
      if (!n.checkVisibility({ visibilityProperty: true })) return false;
      const c = n.getBoundingClientRect();
      const desde = n.closest('#barra-accion') ? 0 : techo;
      return c.height > 0 && c.top >= desde - 1 && c.bottom <= innerHeight + 1;
    }).length;`;

// Elementos del pie con texto o enlace que quedan bajo la barra.
const PIE_TAPADO = `
  const barra = document.querySelector('#barra-accion').getBoundingClientRect();
  return [...document.querySelectorAll('body > footer *')]
    .filter((n) => (n.matches('a, button') || (!n.children.length && n.textContent.trim()))
      && n.checkVisibility({ visibilityProperty: true })
      && n.getBoundingClientRect().bottom > barra.top + 1)
    .map((n) => n.textContent.trim().slice(0, 40));`;

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

const ayudantes = (obtener) => {
  const js = (codigo, ...valores) => obtener().executeScript(codigo, ...valores);
  // Deja que el navegador avise qué zonas quedaron a la vista.
  const asentar = () =>
    obtener().executeAsyncScript(`const listo = arguments[arguments.length - 1];
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(listo, 60)));`);
  const abrir = async (ruta, ancho = 390, alto = 844) => {
    await fijarTamano(obtener(), ancho, alto);
    await obtener().get(URL_BASE + ruta);
    await js('return document.fonts.ready.then(() => true)');
    await asentar();
  };
  const bajar = async (y) => {
    await js("scrollTo({ top: arguments[0], behavior: 'instant' })", y);
    await asentar();
  };
  const alFinal = () => bajar(1e6);
  const mostrar = async (selector, block = 'start') => {
    await js(
      "document.querySelector(arguments[0]).scrollIntoView({ block: arguments[1], behavior: 'instant' })",
      selector,
      block,
    );
    await asentar();
  };
  const barra = () => js(BARRA);
  const enlaces = async () => (await barra()).enlaces;
  return { js, asentar, abrir, bajar, alFinal, mostrar, barra, enlaces };
};

for (const navegador of NAVEGADORES) {
  describe(`Barra de acción en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const { js, asentar, abrir, bajar, alFinal, mostrar, barra, enlaces } = ayudantes(() => driver);

    it('a 390 reemplaza al flotante con dos botones en una fila', async () => {
      await abrir(PRIVACIDAD);
      const [agenda, whatsapp] = await enlaces();
      assert.equal(agenda?.nombre, 'Agenda tu consulta');
      assert.equal(whatsapp?.nombre, 'Escríbenos por WhatsApp');
      assert.ok(agenda.ancho > whatsapp.ancho, 'la consulta es el botón más ancho');
      assert.ok(Math.abs(agenda.abajo - whatsapp.abajo) < 1, 'van en una fila');
      const { arriba, alto } = await barra();
      assert.ok(Math.abs(arriba + alto - 844) <= 1, 'pegada abajo');
    });

    it('en cada posición se ve completa una acción de consulta', async () => {
      for (const ruta of [AREA, PERFIL, ARTICULO, PRIVACIDAD]) {
        await abrir(ruta);
        const fin = await js('return document.documentElement.scrollHeight - innerHeight');
        const vacias = [];
        for (let y = 0; y < fin + 150; y += 150) {
          await bajar(y);
          if ((await js(ACCIONES)) === 0) vacias.push(y);
        }
        assert.deepEqual(vacias, [], ruta);
      }
    });

    it('se oculta mientras la página ya ofrece la consulta y vuelve al salir', async () => {
      const oculta = async (caso) => assert.deepEqual(await enlaces(), [], caso);
      const aLaVista = async (caso) => assert.equal((await enlaces()).length, 2, caso);

      await abrir('/');
      await oculta('acciones de la portada');
      await mostrar('#como');
      await aLaVista('pasadas las acciones de la portada');

      await abrir(AREA);
      await aLaVista('inicio del área');
      for (const [selector, caso] of [
        ['#formulario', 'formulario'],
        ['#consulta', 'consulta final'],
      ]) {
        await mostrar(selector);
        await oculta(caso);
        await bajar(0);
        await aLaVista(`al salir de ${caso}`);
      }

      await abrir(ARTICULO);
      await mostrar('#accion', 'center');
      await oculta('bloque final');
      await bajar(0);
      await aLaVista('al salir del bloque final');
    });

    it('se oculta con el aviso, el menú, al escribir y en ventanas bajas', async () => {
      await abrir(PRIVACIDAD);
      await alFinal();
      await driver.findElement(By.id('cookies-preferencias')).click();
      await asentar();
      assert.deepEqual(await enlaces(), [], 'aviso de cookies');
      await driver.findElement(By.id('aviso-cookies-cerrar')).click();
      await js('document.activeElement.blur()');
      await asentar();
      assert.equal((await enlaces()).length, 2, 'aviso cerrado');

      await abrir(PRIVACIDAD);
      await driver.findElement(By.css('.menu-boton')).click();
      assert.deepEqual(await enlaces(), [], 'menú abierto');
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      await js('document.activeElement.blur()');
      await asentar();
      assert.equal((await enlaces()).length, 2, 'menú cerrado');

      await abrir(AREA);
      await js("document.querySelector('#campo-nombre').focus({ preventScroll: true })");
      assert.deepEqual(await enlaces(), [], 'al escribir');
      await js('document.activeElement.blur()');
      assert.equal((await enlaces()).length, 2, 'al dejar de escribir');

      await abrir(PRIVACIDAD, 390, 480);
      assert.deepEqual(await enlaces(), [], 'ventana de 30 rem de alto');
      await abrir(PRIVACIDAD, 390, 500);
      assert.equal((await enlaces()).length, 2, 'ventana más alta');
    });

    it('al llegar por un enlace al formulario no se muestra encima', async () => {
      for (const ruta of [`${AREA}#formulario`, '/contacto#formulario']) {
        // Firefox devuelve el control antes de tiempo si sale de otra dirección con ancla.
        await driver.get('about:blank');
        await abrir(ruta);
        assert.deepEqual(await enlaces(), [], ruta);
      }
      // Mientras el navegador no diga qué se ve, la barra espera oculta.
      await abrir(PRIVACIDAD);
      await js("document.body.removeAttribute('data-barra')");
      assert.deepEqual(await enlaces(), []);
    });

    it('al final de la página el pie queda libre', async () => {
      for (const [ancho, alto] of [
        [320, 640],
        [390, 844],
        [700, 900],
      ]) {
        for (const ruta of [AREA, PRIVACIDAD]) {
          await abrir(ruta, ancho, alto);
          await alFinal();
          assert.equal((await enlaces()).length, 2, `${ruta} a ${ancho}`);
          assert.deepEqual(await js(PIE_TAPADO), [], `${ruta} a ${ancho}`);
        }
      }
    });

    it('con el teclado ningún elemento con foco queda tapado', async () => {
      for (const ruta of [PRIVACIDAD, AREA]) {
        await abrir(ruta);
        let recorridos = 0;
        for (let i = 0; i < 150; i += 1) {
          await driver.actions().sendKeys(Key.TAB).perform();
          const tapado = await js(`
            const foco = document.activeElement;
            if (foco === document.body || !foco.matches(':focus')) return 'fin';
            const barra = document.querySelector('#barra-accion');
            if (barra.contains(foco) || getComputedStyle(barra).visibility === 'hidden') return null;
            const a = foco.getBoundingClientRect(), b = barra.getBoundingClientRect();
            return a.top < b.bottom && a.bottom > b.top ? foco.outerHTML.slice(0, 80) : null;`);
          if (tapado === 'fin') break;
          assert.equal(tapado, null, ruta);
          recorridos += 1;
        }
        assert.ok(recorridos >= 15, `${ruta}: solo ${recorridos}`);
      }
    });

    it('lleva al formulario más cercano y a WhatsApp con el área de la página', async () => {
      const mensaje = (href) => new URL(href).searchParams.get('text');
      const conFamilia = `${BASE}\nÁrea: Familia`;
      for (const [ruta, destino, texto] of [
        [AREA, '#formulario', conFamilia],
        [PERFIL, '#formulario', BASE],
        ['/contacto', '#formulario', BASE],
        // El artículo lleva su área a la consulta.
        [ARTICULO, '/contacto#consulta-familia', conFamilia],
        ['/equipo', '/contacto#formulario', BASE],
        ['/no-existe', '/contacto#formulario', BASE],
        ['/', '/contacto#formulario', BASE],
      ]) {
        await abrir(ruta);
        const hrefs = await js(
          "return [...document.querySelectorAll('#barra-accion a')].map((a) => a.getAttribute('href'))",
        );
        assert.equal(hrefs[0], destino, ruta);
        assert.equal(mensaje(hrefs[1]), texto, ruta);
      }
      // Con un área abierta en la portada, la barra lleva lo mismo que las acciones de arriba.
      await driver
        .findElement(By.css('#inicio details[data-area="familia"] > summary'))
        .sendKeys(Key.ENTER);
      await js('document.activeElement.blur()');
      await mostrar('#como');
      const [agenda, whatsapp] = await enlaces();
      assert.equal(agenda.href, '/contacto#consulta-familia');
      assert.equal(mensaje(whatsapp.href), conFamilia);
    });

    it('entre 48 y 64 rem no hay barra ni flotante, y desde 64 vuelve el flotante', async () => {
      for (const ruta of [PRIVACIDAD, AREA]) {
        // Son 768 px útiles, como en una tableta, donde la barra de desplazamiento no ocupa ancho.
        await abrir(ruta, 768);
        const sobra = await js('return innerWidth - document.documentElement.clientWidth');
        await abrir(ruta, 768 + sobra);
        assert.deepEqual(await enlaces(), [], `${ruta} a 768`);
        await alFinal();
        assert.deepEqual(await enlaces(), [], `${ruta} al final a 768`);
      }
      await abrir(PRIVACIDAD, 1280, 800);
      const [flotante, ...otros] = await enlaces();
      assert.deepEqual(otros, []);
      assert.equal(flotante.nombre, 'Escríbenos por WhatsApp');
      assert.deepEqual([flotante.ancho, flotante.alto], [48, 48]);
      assert.ok(flotante.abajo >= 800 - 20 && flotante.derecha >= 1280 - 40);
    });

    it('mide 44 px o más, no desborda y axe no encuentra problemas graves', async () => {
      for (const ancho of [320, 390]) {
        for (const ruta of [PRIVACIDAD, AREA]) {
          await abrir(ruta, ancho);
          const botones = await enlaces();
          assert.equal(botones.length, 2);
          for (const b of botones) {
            assert.ok(b.alto >= 44 && b.ancho >= 44, JSON.stringify(b));
            assert.ok(b.izquierda >= 0 && b.derecha <= ancho, JSON.stringify(b));
          }
          assert.equal((await medirDesborde(driver)).sobra, 0, `${ruta} a ${ancho}`);
          assert.deepEqual(await revisarAccesibilidad(driver), [], `${ruta} a ${ancho}`);
        }
      }
    });

    it('con el texto al 175 % no pasa de un tercio de la pantalla y deja el pie libre', async () => {
      for (const [ancho, alto] of [
        [390, 844],
        [320, 640],
        [390, 500],
      ]) {
        await abrir(PRIVACIDAD, ancho, alto);
        await js("document.documentElement.dataset.texto = '175'");
        await alFinal();
        const botones = await enlaces();
        if (botones.length) {
          assert.ok((await barra()).alto <= alto / 3, `${ancho}×${alto}`);
          assert.deepEqual(await js(PIE_TAPADO), [], `${ancho}×${alto}`);
        } else {
          assert.ok(alto <= 500, `${ancho}×${alto}: la barra cabía`);
        }
        assert.equal((await medirDesborde(driver)).sobra, 0);
      }
    });
  });

  describe(`Barra de acción sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true });
    });
    after(() => driver?.quit());

    it('en el teléfono no se muestra, así no tapa nada', async () => {
      for (const ruta of ['/', AREA, PRIVACIDAD]) {
        await fijarTamano(driver, 390, 844);
        await driver.get(URL_BASE + ruta);
        const acciones = await driver.findElements(By.css('#barra-accion a'));
        assert.equal(acciones.length, 2, ruta);
        for (const enlace of acciones) {
          assert.equal(await enlace.isDisplayed(), false, ruta);
        }
      }
    });
  });
}

// Va al final porque detiene la vista previa del repositorio para servir la copia.
describe('Portada con cuatro áreas y el aviso de cookies', () => {
  let copia;
  let detenerCopia;
  before(async () => {
    copia = crearCopia();
    const carpeta = copia.ruta('src/content/areas');
    writeFileSync(
      `${carpeta}/area-4.md`,
      readFileSync(`${carpeta}/familia.md`, 'utf8')
        .replace(/^titulo:.*$/m, 'titulo: Laboral')
        .replace(/^orden:.*$/m, 'orden: 9'),
    );
    assert.ok(
      readdirSync(carpeta).filter((a) =>
        /^publicada: true/m.test(readFileSync(`${carpeta}/${a}`, 'utf8')),
      ).length >= 4,
    );
    copia.compilar();
    detener?.();
    detener = null;
    await esperar(500);
    detenerCopia = await iniciarVistaPrevia({ raiz: copia.raiz });
  });
  after(() => {
    detenerCopia?.();
    copia?.eliminar();
  });

  for (const navegador of [Browser.CHROME, Browser.FIREFOX]) {
    it(`en ${navegador} título, pregunta, dos áreas y Agenda quedan sobre el aviso`, async () => {
      const driver = await abrirNavegador(navegador, { conAviso: true });
      try {
        const { js, abrir } = ayudantes(() => driver);
        await abrir('/');
        await js('localStorage.clear()');
        await abrir('/');
        const bordes = await js(`
          const fin = (n) => Math.ceil(n.getBoundingClientRect().bottom);
          const filas = document.querySelectorAll('#inicio details[name="situacion"] > summary');
          return { areas: filas.length, titulo: fin(document.querySelector('#inicio h1')),
            pregunta: fin(document.querySelector('#inicio h2')), primera: fin(filas[0]),
            segunda: fin(filas[1]), agenda: fin(document.querySelector('#inicio .hero-acciones a')),
            aviso: Math.floor(document.querySelector('#aviso-cookies').getBoundingClientRect().top),
            fila: filas[0].getBoundingClientRect().height };`);
        console.log(navegador, 'cuatro áreas', bordes);
        const { areas, aviso, fila, ...fines } = bordes;
        assert.equal(areas, 4);
        assert.ok(fila >= 44, `fila de ${fila}`);
        for (const [nombre, borde] of Object.entries(fines)) {
          assert.ok(borde <= Math.min(aviso, 611), `${nombre} termina en ${borde}`);
        }
      } finally {
        await driver.quit();
      }
    });
  }
});
