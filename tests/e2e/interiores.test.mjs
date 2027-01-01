// Pruebas de las páginas de área, perfil y Contacto: qué se ve primero, lo que el sitio ya sabe de
// la consulta y los correos que se pueden tocar.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By } from 'selenium-webdriver';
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

const ajustes = parse(readFileSync('src/content/ajustes/index.yaml', 'utf8'));
const AREAS = readdirSync('src/content/areas')
  .map((archivo) => [archivo, readFileSync(`src/content/areas/${archivo}`, 'utf8')])
  .filter(([, texto]) => /^publicada: true/m.test(texto))
  .map(([archivo]) => archivo.replace('.md', ''));
const SLUG = 'consulta-familia--pension-de-alimentos';
const RESUMEN = 'Tu consulta: Familia. Pensión de alimentos.';
const PAGINAS = [
  '/areas/familia',
  '/areas/penal',
  '/equipo/socia-b',
  `/contacto#${SLUG}`,
  '/areas',
  '/equipo',
  '/articulos',
  '/privacidad',
  '/aviso-legal',
];
// Cuántas veces muestra cada página el correo del Estudio.
const CORREOS = { '/contacto': 2, '/areas/familia': 2, '/privacidad': 3, '/aviso-legal': 2 };

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

/** Ayudas comunes a los grupos, sobre el navegador que se le pase. */
function ayudas(obtener) {
  const js = (codigo, ...valores) => obtener().executeScript(codigo, ...valores);
  const abrir = async (ruta, ancho = 390) => {
    // Sin pasar por una página vacía, cambiar solo el fragmento no recarga.
    await obtener().get('about:blank');
    await fijarTamano(obtener(), ancho, 844);
    await obtener().get(URL_BASE + ruta);
    await js('return document.fonts.ready.then(() => true)');
  };
  const pulsar = async (selector) => {
    const elemento = await obtener().findElement(By.css(selector));
    await js('arguments[0].scrollIntoView({ block: "center", behavior: "instant" })', elemento);
    await elemento.click();
  };
  // El resumen aparece por CSS apenas cambia el fragmento, antes de que el sitio procese el cambio.
  // La marca la pone un oyente registrado después del sitio, así que confirma que ya terminó.
  const pulsarSituacion = async (selector) => {
    await js(`window.__situacionAplicada = false;
      addEventListener('hashchange', () => { window.__situacionAplicada = true; }, { once: true });`);
    await pulsar(selector);
    await obtener().wait(
      () => js('return window.__situacionAplicada'),
      5000,
      'no se procesó el cambio de situación',
    );
  };
  const elegirTipo = (valor) =>
    js(
      `const tipo = document.querySelector('#campo-tipo');
       tipo.value = arguments[0];
       tipo.dispatchEvent(new Event('change', { bubbles: true }));`,
      valor,
    );
  const tipo = () => js("return document.querySelector('#campo-tipo').value");
  // Lo que se lee de los destinos del formulario. Un destino oculto no aporta nada.
  const resumen = () =>
    js(`return [...document.querySelectorAll('#formulario > [data-area] [data-resumen]')]
      .filter((d) => d.checkVisibility({ visibilityProperty: true }))
      .map((d) => d.innerText.trim());`);
  const whatsapp = () =>
    js(`return [...document.querySelectorAll('a[href^="https://wa.me/"]')]
      .map((a) => new URL(a.href).searchParams.get('text'));`);
  return { js, abrir, pulsar, pulsarSituacion, elegirTipo, tipo, resumen, whatsapp };
}

/** Posición de cada parte de la página de área, en coordenadas del documento. */
const PARTES = `const partes = ['h1', 'main .prosa', '#abogados', '#consulta', '#relacionados',
    '#mas-del-area'].map((s) => document.querySelector(s));
  return {
    enOrden: partes.every((p, i) => i === 0 ||
      !!(partes[i - 1].compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING)),
    cajas: partes.map((p) => { const c = p.getBoundingClientRect();
      return { arriba: c.top + scrollY, abajo: c.bottom + scrollY, izquierda: c.left,
        derecha: c.right }; }),
  };`;

for (const navegador of NAVEGADORES) {
  describe(`Páginas interiores en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const { js, abrir, pulsarSituacion, pulsar, elegirTipo, tipo, resumen, whatsapp } = ayudas(
      () => driver,
    );

    it('el área va de lo propio a lo demás: texto, personas, consulta y el resto', async () => {
      await abrir('/areas/familia');
      const { enOrden, cajas } = await js(PARTES);
      assert.ok(enOrden, 'orden en el DOM');
      cajas.forEach((caja, i) => {
        if (i > 0) assert.ok(caja.arriba >= cajas[i - 1].abajo - 1, JSON.stringify(cajas));
      });
    });

    it('en escritorio las personas acompañan al texto bajo la foto, sin hueco al lado', async () => {
      for (const area of AREAS) {
        await abrir(`/areas/${area}`, 1440);
        const [foto, texto, personas, consulta] =
          await js(`const s = (x) => document.querySelector(x);
          return ['main .cabecera-foto', 'main .prosa', '#abogados', '#consulta'].map((x) => {
            const c = s(x).getBoundingClientRect();
            return { arriba: c.top, abajo: c.bottom, izquierda: c.left, derecha: c.right }; });`);
        assert.ok(personas.izquierda >= texto.derecha, area);
        assert.ok(Math.abs(personas.izquierda - foto.izquierda) <= 1, area);
        assert.ok(personas.arriba >= foto.abajo && personas.arriba - foto.abajo <= 64, area);
        // El texto sigue a la bajada sin esperar a que termine la foto.
        const bajada = await js(
          "return document.querySelector('main h1 + p').getBoundingClientRect().bottom",
        );
        assert.ok(texto.arriba - bajada <= 48, `${area}: ${texto.arriba - bajada}`);
        assert.ok(consulta.arriba >= Math.max(texto.abajo, personas.abajo), area);
      }
    });

    it('a 390 la primera situación termina en los primeros 780 px', async () => {
      for (const area of AREAS) {
        await abrir(`/areas/${area}`);
        const fin = await js(
          "return document.querySelector('.prosa .enlace-situacion').getBoundingClientRect().bottom",
        );
        console.log(navegador, area, 'primera situación termina en', Math.round(fin));
        assert.ok(fin <= 780, `${area}: ${fin}`);
      }
    });

    it('en Contacto lo elegido se lee sobre los campos', async () => {
      for (const [fragmento, texto] of [
        [SLUG, RESUMEN],
        ['consulta-familia', 'Tu consulta: Familia.'],
      ]) {
        await abrir(`/contacto#${fragmento}`);
        assert.deepEqual(await resumen(), [texto]);
        const [fin, campo] = await js(
          `return [document.getElementById(arguments[0]).getBoundingClientRect().bottom,
             document.querySelector('#campo-tipo').getBoundingClientRect().top];`,
          fragmento,
        );
        assert.ok(fin <= campo, `${fin} ${campo}`);
      }
    });

    it('sin contexto no hay resumen ni destinos que un lector de pantalla pueda leer', async () => {
      await abrir('/contacto');
      assert.deepEqual(await resumen(), []);
      const expuestos = await js(`return [...document.querySelectorAll('#formulario > [data-area]')]
        .filter((d) => d.checkVisibility()).length;`);
      assert.equal(expuestos, 0);
    });

    it('al cambiar el área el resumen se oculta sin mover el campo, y vuelve con ella', async () => {
      await abrir(`/contacto#${SLUG}`);
      await driver.wait(async () => (await tipo()) === 'familia', 5000);
      const arriba = () => js("return document.querySelector('#campo-tipo').offsetTop");
      const antes = await arriba();
      // Mientras coincide, el resumen ocupa el lugar de las indicaciones. Después vuelven.
      const indicaciones = () =>
        js("return getComputedStyle(document.querySelector('#formulario-indicaciones')).opacity");
      assert.equal(await indicaciones(), '0');
      await elegirTipo('penal');
      assert.deepEqual(await resumen(), []);
      assert.equal(await indicaciones(), '1');
      assert.equal(await arriba(), antes);
      // La situación ya se quitó, así que al volver se anuncia solo el área.
      await elegirTipo('familia');
      assert.deepEqual(await resumen(), ['Tu consulta: Familia.']);
      assert.equal(await arriba(), antes);
    });

    it('en la página del área la misma situación vuelve a aplicarse tras cambiar el campo', async () => {
      await abrir('/areas/familia');
      const enlace = `.prosa a[href="#${SLUG}"]`;
      await pulsarSituacion(enlace);
      await driver.wait(async () => (await resumen())[0] === RESUMEN, 5000);
      await elegirTipo('penal');
      assert.deepEqual(await resumen(), []);
      await pulsar(enlace);
      await driver.wait(async () => (await tipo()) === 'familia', 5000, 'no se volvió a aplicar');
      assert.deepEqual(await resumen(), [RESUMEN]);
    });

    it('si la nueva situación no cabe en el mensaje, el resumen y WhatsApp no la anuncian', async () => {
      await abrir('/areas/familia');
      await js("document.querySelector('#campo-mensaje').value = 'a'.repeat(995)");
      await pulsarSituacion(`.prosa a[href="#${SLUG}"]`);
      await driver.wait(async () => (await tipo()) === 'familia', 5000);
      assert.equal(await js("return document.querySelector('#campo-mensaje').value.length"), 995);
      assert.deepEqual(await resumen(), []);
      for (const texto of await whatsapp()) assert.doesNotMatch(texto, /Situación:/);
    });

    it('al limpiarse el formulario en la página del área, el resumen se va', async () => {
      await abrir('/areas/familia');
      await pulsarSituacion(`.prosa a[href="#${SLUG}"]`);
      await driver.wait(async () => (await resumen())[0] === RESUMEN, 5000);
      await js("document.querySelector('#formulario-contacto').reset()");
      await driver.wait(async () => (await resumen()).length === 0, 5000, 'el resumen quedó');
      assert.equal(await tipo(), 'familia');
    });

    it('en Contacto hay un solo WhatsApp antes del formulario y el título respira', async () => {
      for (const ancho of [390, 1440]) {
        await abrir('/contacto', ancho);
        const medidas = await js(`const formulario = document.querySelector('#formulario');
          const antes = [...document.querySelectorAll('a[href^="https://wa.me/"]')]
            .filter((a) => a.checkVisibility({ visibilityProperty: true }) &&
              a.getBoundingClientRect().top < formulario.getBoundingClientRect().top);
          const vara = document.createElement('div');
          vara.style.height = 'var(--spacing-seccion)';
          formulario.parentElement.append(vara);
          const seccion = vara.getBoundingClientRect().height;
          vara.remove();
          return { cuantos: antes.length, seccion, hueco: antes.length &&
            formulario.querySelector('h2').getBoundingClientRect().top -
              antes[0].getBoundingClientRect().bottom };`);
        assert.equal(medidas.cuantos, 1, `a ${ancho}`);
        assert.ok(medidas.hueco >= medidas.seccion - 1, `a ${ancho} ${JSON.stringify(medidas)}`);
      }
    });

    it('cada correo del Estudio se puede tocar y abre el correo', async () => {
      for (const [ruta, cantidad] of Object.entries(CORREOS)) {
        for (const ancho of [390, 1440]) {
          await abrir(ruta, ancho);
          const medidas = await js(
            `const correo = arguments[0];
             const sueltos = [];
             const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
             while (textos.nextNode()) {
               const nodo = textos.currentNode;
               if (nodo.textContent.includes(correo) && !nodo.parentElement.closest('a, script')) {
                 sueltos.push(nodo.textContent);
               }
             }
             const enlaces = [...document.querySelectorAll('a[href="mailto:' + correo + '"]')];
             return { sueltos, altos: enlaces.filter((a) => a.checkVisibility())
               .map((a) => a.getBoundingClientRect().height) };`,
            ajustes.correo,
          );
          assert.deepEqual(medidas.sueltos, [], `${ruta} ${ancho}`);
          assert.equal(medidas.altos.length, cantidad, `${ruta} ${ancho}`);
          assert.ok(
            medidas.altos.every((alto) => alto >= 44),
            `${ruta} ${ancho} ${medidas.altos}`,
          );
        }
      }
    });

    it('ninguna página desborda a 320, 390, 768 ni 1440', async () => {
      for (const ruta of PAGINAS) {
        for (const ancho of [320, 390, 768, 1440]) {
          await abrir(ruta, ancho);
          assert.equal((await medirDesborde(driver)).sobra, 0, `${ruta} ${ancho}`);
        }
      }
    });

    it('axe no encuentra problemas graves', async () => {
      for (const ruta of PAGINAS) {
        for (const ancho of [390, 1440]) {
          await abrir(ruta, ancho);
          assert.deepEqual(await revisarAccesibilidad(driver), [], `${ruta} ${ancho}`);
        }
      }
    });

    if (navegador === Browser.CHROME) {
      it('llegar a Contacto con contexto no mueve nada de lo ya dibujado', async () => {
        // Se repite porque el navegador no marca el destino siempre en el mismo momento.
        for (const ancho of [390, 1440, 390, 1440, 390, 1440]) {
          await abrir(`/contacto#${SLUG}`, ancho);
          await esperar(800);
          const saltos = await driver.executeAsyncScript(`
            const listo = arguments[arguments.length - 1];
            const vistos = [];
            new PerformanceObserver((lista) => vistos.push(...lista.getEntries()))
              .observe({ type: 'layout-shift', buffered: true });
            setTimeout(() => listo(vistos.filter((s) => !s.hadRecentInput).map((s) => s.value)), 200);`);
          assert.deepEqual(saltos, [], `a ${ancho}`);
        }
      });
    }
  });

  describe(`Páginas interiores sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true });
    });
    after(() => driver?.quit());

    const visibles = () =>
      driver
        .findElements(By.css('#formulario > [data-area]'))
        .then((lista) => Promise.all(lista.map((d) => d.getText())))
        .then((textos) => textos.filter(Boolean));

    it('el resumen se lee igual, y el área mantiene su orden y sus correos', async () => {
      await fijarTamano(driver, 390, 844);
      await driver.get(`${URL_BASE}/contacto#${SLUG}`);
      assert.deepEqual(await visibles(), [RESUMEN]);
      await driver.get(`${URL_BASE}/areas/familia`);
      assert.deepEqual(await visibles(), []);
      const altos = [];
      for (const selector of ['main .prosa', '#abogados', '#consulta', '#mas-del-area']) {
        altos.push((await driver.findElement(By.css(selector)).getRect()).y);
      }
      assert.deepEqual(
        altos,
        [...altos].sort((a, b) => a - b),
      );
      const correo = await driver.findElement(By.css('footer a[href^="mailto:"]'));
      assert.ok((await correo.getRect()).height >= 44);
    });
  });
}

// Con el contenido actual todos los perfiles visibles tienen dos áreas, así que el de una sola se
// prueba en una copia que muestra al que está oculto.
describe('Perfil según sus áreas', () => {
  let copia;
  let detenerCopia;
  const drivers = new Map();
  before(async () => {
    copia = crearCopia();
    const ruta = copia.ruta('src/content/equipo/socio-c.md');
    writeFileSync(ruta, readFileSync(ruta, 'utf8').replace('visible: false', 'visible: true'));
    copia.compilar();
    detener?.();
    detener = null;
    await esperar(500);
    detenerCopia = await iniciarVistaPrevia({ raiz: copia.raiz });
    for (const navegador of NAVEGADORES) drivers.set(navegador, await abrirNavegador(navegador));
  });
  after(async () => {
    for (const driver of drivers.values()) await driver.quit();
    detenerCopia?.();
    copia?.eliminar();
  });

  for (const navegador of NAVEGADORES) {
    const { abrir, tipo, whatsapp } = ayudas(() => drivers.get(navegador));

    it(`con una sola área llega elegida y WhatsApp la nombra, en ${navegador}`, async () => {
      await abrir('/equipo/socio-c');
      assert.equal(await tipo(), 'penal');
      const textos = await whatsapp();
      // Menú, consulta, barra y pie.
      assert.ok(textos.length >= 4, `${textos.length} enlaces`);
      assert.deepEqual(
        textos,
        textos.map(() => `${ajustes.mensajeInicial}\nÁrea: Penal`),
      );
    });

    it(`con varias áreas no se elige ninguna, en ${navegador}`, async () => {
      await abrir('/equipo/socio-a');
      assert.equal(await tipo(), '');
      const textos = await whatsapp();
      assert.deepEqual(
        textos,
        textos.map(() => ajustes.mensajeInicial),
      );
    });
  }
});
