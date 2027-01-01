// Correcciones de la auditoría final en el sitio público: el cierre de la portada, la ruta de un
// área, Contacto en el teléfono, el fallo de envío, el pie, el menú de accesibilidad y el índice
// de un artículo.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, By, Key } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const AREA = '/areas/familia';
const SITUACION = '/contacto#consulta-familia--pension-de-alimentos';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Correcciones finales en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const abrir = async (ruta, ancho, alto = 900) => {
      await fijarTamano(driver, ancho, alto);
      await driver.get('about:blank');
      await driver.get(URL_BASE + ruta);
      await js('return document.fonts.ready.then(() => true)');
    };
    const caja = (selector) =>
      js('return document.querySelector(arguments[0]).getBoundingClientRect().toJSON()', selector);

    it('el formulario de la portada va en orden, con columnas separadas y sitio para escribir', async () => {
      for (const ancho of [1280, 1440, 1920, 2560]) {
        await abrir('/', ancho);
        const c = await js(`const q = (s) => {
            const r = document.querySelector('#consulta ' + s).getBoundingClientRect();
            return { x: r.left, y: r.top, d: r.right, f: r.bottom, alto: r.height }; };
          return { tipo: q('#campo-tipo'), nombre: q('#campo-nombre'), medio: q('fieldset'),
            avisos: q('[data-avisos]'), mensaje: q('#campo-mensaje'),
            formulario: q('#formulario-contacto') };`);
        const caso = `${ancho} ${JSON.stringify(c)}`;
        assert.ok(Math.abs(c.tipo.y - c.nombre.y) <= 1 && c.nombre.x - c.tipo.d >= 20, caso);
        assert.ok(c.medio.y >= c.tipo.f && c.avisos.y >= c.medio.f, caso);
        assert.ok(c.mensaje.y >= c.avisos.f && c.mensaje.alto >= 88, caso);
        for (const pieza of [c.avisos, c.mensaje]) {
          assert.ok(Math.abs(pieza.x - c.formulario.x) <= 1, caso);
          assert.ok(Math.abs(pieza.d - c.formulario.d) <= 1, caso);
        }
      }
    });

    it('la ruta de un área no salta números: anillos sin ellos o 1, 2 y 3', async () => {
      const marcas = () =>
        js(`return [...document.querySelectorAll('main .parada, #abogados > h2')]
          .map((n) => [n, getComputedStyle(n, '::before')])
          .filter(([, e]) => e.content !== 'none' && e.content !== 'normal' && e.display !== 'none')
          .map(([n, e]) => (e.content === '""' ? '' : n.dataset.parada));`);
      for (const [ancho, esperado] of [
        [768, ['1', '2', '3']],
        [1024, ['', '']],
        [1440, ['', '']],
        [2560, ['', '']],
        [390, []],
      ]) {
        await abrir(AREA, ancho);
        const vistas = await marcas();
        // En una columna el título de las personas es la segunda parada.
        assert.deepEqual(vistas, esperado, `${ancho}: ${JSON.stringify(vistas)}`);
      }
    });

    it('en la portada «Cómo trabajamos» no lleva números en ningún ancho', async () => {
      for (const ancho of [320, 390, 768, 1440]) {
        await abrir('/', ancho);
        const marcas = await js(`return [...document.querySelectorAll('#como .pasos li')]
          .map((n) => getComputedStyle(n, '::before').content);`);
        assert.equal(marcas.length, 3);
        assert.ok(
          marcas.every((m) => m === 'none' || m === 'normal'),
          `${ancho}: ${marcas}`,
        );
      }
    });

    it('en Contacto el título de la página es mayor que el del formulario', async () => {
      const letra = (s) =>
        js('return parseFloat(getComputedStyle(document.querySelector(arguments[0])).fontSize)', s);
      for (const ancho of [320, 390]) {
        await abrir(AREA, ancho);
        const interior = await letra('main h1');
        await abrir('/contacto', ancho);
        const [titulo, formulario] = [await letra('main h1'), await letra('#formulario > h2')];
        assert.equal(titulo, interior, String(ancho));
        assert.ok(titulo >= formulario * 1.1, `${ancho}: ${titulo} y ${formulario}`);
      }
    });

    it('en Contacto los pasos siguen al formulario, antes de los datos y del mapa', async () => {
      for (const ancho of [390, 768, 1440]) {
        await abrir('/contacto', ancho);
        const m = await js(`const n = ['#formulario', 'main [data-pasos]', '#datos',
            '#mas-contacto [data-incrustar]'].map((s) => document.querySelector(s));
          return { enOrden: n.every((e, i) => !i || !!(n[i - 1].compareDocumentPosition(e) & 4)),
            y: n.map((e) => Math.round(e.getBoundingClientRect().top + scrollY)) };`);
        const caso = `${ancho} ${JSON.stringify(m)}`;
        assert.ok(m.enOrden, caso);
        const [, pasos, datos, mapa] = m.y;
        assert.ok(pasos < datos && datos < mapa, caso);
      }
    });

    it('con una situación la ayuda del mensaje y el contador dicen el mismo máximo', async () => {
      await abrir(SITUACION, 390);
      const leer = () =>
        js(`return [document.querySelector('#campo-mensaje-ayuda').textContent.trim(),
          document.querySelector('#contador').textContent.trim(),
          document.querySelector('#campo-mensaje').maxLength];`);
      const [ayuda, contador, maximo] = await leer();
      assert.ok(maximo < 1000, String(maximo));
      assert.equal(ayuda, `Entre 10 y ${maximo} caracteres.`);
      assert.equal(contador, `0 de ${maximo} caracteres`);
      await driver.findElement(By.css('[data-actual] [data-quitar]')).click();
      assert.deepEqual(await leer(), [
        'Entre 10 y 1.000 caracteres.',
        '0 de 1.000 caracteres',
        1000,
      ]);
    });

    it('si el envío falla dice que lo escrito sigue, con un solo WhatsApp', async () => {
      await abrir('/contacto', 390);
      const escribir = (s, texto) => driver.findElement(By.css(s)).sendKeys(texto);
      await escribir('#campo-tipo', 'Familia');
      await escribir('#campo-nombre', 'Persona de ejemplo');
      await escribir('#campo-correo', 'persona@example.com');
      await escribir('#campo-mensaje', 'Consulta ficticia de prueba.');
      await js(`document.querySelector('#campo-consentimiento').click();
        window.fetch = () => Promise.resolve(new Response(JSON.stringify({ ok: false,
          errores: { general: 'No pudimos enviar tu consulta. Escríbenos por WhatsApp.' } }),
          { status: 502 }));
        document.querySelector('#formulario-contacto').requestSubmit();`);
      const resultado = () =>
        js(`const r = document.querySelector('#resultado-formulario');
          return { texto: r.innerText.replace(/\\s+/g, ' ').trim(),
            enlaces: [...r.querySelectorAll('a[href^="https://wa.me/"]')]
              .filter((a) => a.checkVisibility()).length,
            escrito: [...document.querySelectorAll('#campo-nombre, #campo-correo, #campo-mensaje')]
              .map((c) => c.value),
            aceptado: document.querySelector('#campo-consentimiento').checked };`);
      await driver.wait(async () => (await resultado()).texto !== '', 5000);
      assert.deepEqual(await resultado(), {
        texto:
          'No pudimos enviar tu consulta. Lo que escribiste sigue aquí. Prueba de nuevo o escríbenos por WhatsApp.',
        enlaces: 1,
        escrito: ['Persona de ejemplo', 'persona@example.com', 'Consulta ficticia de prueba.'],
        aceptado: true,
      });
    });

    it('«Ingresar» va en la línea final del pie y conserva sus 44 px', async () => {
      for (const ancho of [320, 390, 768, 1440]) {
        await abrir('/equipo', ancho);
        const m = await js(`const a = document.querySelector('footer a[href="/ingresar"]');
          const final = document.querySelector('footer > .pie-final');
          const r = a.getBoundingClientRect();
          return { dentro: !!final && final.contains(a), ancho: r.width, alto: r.height,
            arriba: r.top, columnas: document.querySelector('footer > .grid').getBoundingClientRect().bottom };`);
        const caso = `${ancho} ${JSON.stringify(m)}`;
        assert.ok(m.dentro && m.arriba >= m.columnas, caso);
        assert.ok(m.ancho >= 43.5 && m.alto >= 43.5, caso);
        assert.equal((await medirDesborde(driver)).sobra, 0, caso);
      }
    });

    it('el menú de accesibilidad abre sin tapar su botón', async () => {
      for (const ancho of [320, 390, 768, 1440]) {
        for (const bajado of [0, 600]) {
          await abrir('/', ancho);
          await js(`scrollTo({ top: arguments[0], behavior: 'instant' })`, bajado);
          await driver.sleep(300);
          await driver.findElement(By.id('accesibilidad-abrir')).click();
          const boton = await caja('#accesibilidad-abrir');
          const panel = await caja('#accesibilidad-panel');
          const alto = await js('return innerHeight');
          const caso = `${ancho} ${bajado}: botón ${boton.bottom}, panel ${panel.top}`;
          assert.ok(panel.top >= boton.bottom, caso);
          assert.ok(panel.bottom <= alto, `${caso}: termina en ${panel.bottom} de ${alto}`);
          await driver.actions().sendKeys(Key.ESCAPE).perform();
        }
      }
    });

    it('el índice de un artículo va antes del texto para el teclado y el lector', async () => {
      await abrir('/articulos/articulo-de-ejemplo-1', 1440);
      const paradas = [];
      for (let i = 0; i < 40; i += 1) {
        await driver.actions().sendKeys(Key.TAB).perform();
        paradas.push(
          await js(`const e = document.activeElement;
            return e.closest('.indice-fijo') ? 'indice'
              : e.closest('.articulo-cuerpo') ? 'texto' : 'otra';`),
        );
      }
      const [indice, texto] = [paradas.indexOf('indice'), paradas.indexOf('texto')];
      assert.ok(indice >= 0 && (texto < 0 || indice < texto), paradas.join());
      // El dibujo no cambia: el índice sigue a la derecha del texto y bajo la foto.
      const [lateral, texto2, foto] = [
        await caja('.articulo-lateral'),
        await caja('.articulo-cuerpo'),
        await caja('.articulo-rejilla > .cabecera-foto'),
      ];
      assert.ok(lateral.left >= texto2.right && lateral.top >= foto.bottom - 1);
    });
  });
}

describe('Menú de accesibilidad desde el pie', () => {
  it('se sigue abriendo dentro de la pantalla', async () => {
    const driver = await abrirNavegador(Browser.CHROME);
    try {
      await fijarTamano(driver, 390, 844);
      await driver.get(`${URL_BASE}/equipo`);
      const boton = await driver.findElement(By.css('footer .a11y-boton'));
      await driver.executeScript('arguments[0].scrollIntoView({ block: "center" })', boton);
      await boton.click();
      const [arriba, abajo, alto] = await driver.executeScript(
        `const r = document.querySelector('#accesibilidad-panel').getBoundingClientRect();
         return [r.top, r.bottom, innerHeight];`,
      );
      assert.ok(arriba >= 0 && abajo <= alto, `${arriba} ${abajo} de ${alto}`);
    } finally {
      await driver.quit();
    }
  });
});

// En papel no hay dónde pulsar: la barra fija se repetía en cada hoja y el pie salía ilegible.
describe('Impresión de un artículo y de contacto', () => {
  it('sale el contenido sin barra fija, menús, franja final ni pie', async () => {
    const driver = await abrirNavegador(Browser.CHROME);
    try {
      await driver.sendDevToolsCommand('Emulation.setEmulatedMedia', { media: 'print' });
      for (const ruta of ['/articulos/articulo-de-ejemplo-1', '/contacto']) {
        await fijarTamano(driver, 800, 900);
        await driver.get(URL_BASE + ruta);
        const m = await driver.executeScript(`
          const visibles = (s) => [...document.querySelectorAll(s)]
            .filter((e) => e.checkVisibility({ visibilityProperty: true })).length;
          return {
            sobran: ['#barra-accion', 'body > header nav', 'body > header button', '#accion', 'body > footer']
              .filter(visibles),
            cabecera: getComputedStyle(document.querySelector('body > header')).position,
            marca: visibles('body > header a'),
            titulo: visibles('main h1'),
          };`);
        assert.deepEqual(m.sobran, [], ruta);
        assert.equal(m.cabecera, 'static', ruta);
        assert.ok(m.marca >= 1 && m.titulo === 1, ruta);
      }
    } finally {
      await driver.quit();
    }
  });
});

// Sin JavaScript las áreas quedan a la vista y el encabezado crece, así que no se fija.
describe('Encabezado sin JavaScript', () => {
  it('en computador se desplaza con la página', async () => {
    const driver = await abrirNavegador(Browser.CHROME, { sinJavaScript: true });
    try {
      await fijarTamano(driver, 1440, 900);
      await driver.get(`${URL_BASE}/areas/familia`);
      await driver.executeScript('scrollTo({ top: 600, behavior: "instant" })');
      const abajo = await driver.executeScript(
        "return document.querySelector('body > header').getBoundingClientRect().bottom",
      );
      assert.ok(abajo <= 0, `el encabezado llega hasta ${abajo}`);
    } finally {
      await driver.quit();
    }
  });
});
