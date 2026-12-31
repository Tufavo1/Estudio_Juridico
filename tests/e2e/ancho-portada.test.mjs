// Mide el espacio de las áreas y la foto sin depender de la longitud de los textos del panel.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { capturar } from '../helpers/captura.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());
for (const navegador of NAVEGADORES) {
  it('portada adaptable en ' + navegador, async () => {
    const driver = await abrirNavegador(navegador);
    try {
      // Espera la tipografía antes de comparar las dimensiones entre navegadores.
      const medidas = [];
      for (const ancho of [320, 390, 1920, 2560]) {
        await fijarTamano(driver, ancho);
        await driver.get(URL_BASE);
        await driver.executeScript('return document.fonts.ready.then(()=>true)');
        const datos = await driver.executeScript(`
          const areas = document.querySelector('#areas .areas');
          // La marca y los dos bloques del pie deben compartir el inicio del título.
          const borde = selector => {
            const nodo = document.querySelector(selector);
            return nodo.getBoundingClientRect().left + parseFloat(getComputedStyle(nodo).paddingLeft);
          };
          return {
            titulo: borde('#inicio h1'),
            bordes: ['body > header a', 'body > footer > .grid', 'body > footer > p'].map(borde),
            ancho: document.documentElement.clientWidth,
            alto: document.documentElement.scrollHeight,
            hero: document.querySelector('#inicio').offsetHeight,
            foto: Boolean(document.querySelector('.portada-foto')),
            areas: areas?.offsetWidth,
            lista: areas?.querySelector('ul')?.offsetHeight
          };
        `);
        medidas.push(datos);
        console.log(datos);
        if (process.env.CAPTURAS_PORTADA && navegador === 'chrome')
          await capturar(
            driver,
            URL_BASE,
            ancho,
            process.env.CAPTURAS_PORTADA + '-' + ancho + '.png',
          );
      }
      // En teléfonos quedan el resumen y el enlace. En escritorio se aprovecha el ancho.
      for (const m of medidas) {
        if (m.ancho > 1600) {
          for (const inicio of m.bordes) {
            assert.ok(Math.abs(inicio - m.titulo) <= 1, JSON.stringify(m));
          }
          if (m.areas) assert.ok(m.areas + COLUMNA >= m.ancho * 0.9);
          if (m.foto) assert.ok(m.hero >= m.ancho * 0.33);
        } else if (m.lista != null) assert.equal(m.lista, 0);
      }
    } finally {
      await driver.quit();
    }
  });
}

// Deja la página con la tipografía cargada antes de medir.
const abrir = async (driver, ancho, ruta, alto) => {
  await fijarTamano(driver, ancho, alto);
  await driver.get(URL_BASE + ruta);
  await driver.executeScript('return document.fonts.ready.then(()=>true)');
};

// Borde donde empieza y termina el contenido de cada bloque que coincida.
const BORDES = `
return arguments[0].map(selector => {
  const nodo = document.querySelector(selector);
  if (!nodo) return { selector };
  const caja = nodo.getBoundingClientRect(), estilo = getComputedStyle(nodo);
  return { selector,
    izquierda: Math.round(caja.left + parseFloat(estilo.paddingLeft)),
    derecha: Math.round(caja.right - parseFloat(estilo.paddingRight)) };
});`;

// Columna que la línea de la ruta deja a la izquierda de sus secciones, en píxeles.
const COLUMNA = 56;
const MARCO = ['body > header > div', 'body > footer > .grid', 'body > footer > p'];
const LISTADO = ['main > div:first-child', 'main > div:nth-child(2)', '#accion'];
const SECCIONES = {
  '/': [
    '#inicio .portada-texto',
    ...['areas', 'como', 'equipo', 'articulos', 'preguntas', 'testimonios', 'consulta'].map(
      (id) => '#' + id + ' > div',
    ),
  ],
  '/areas': LISTADO,
  '/equipo': LISTADO,
  '/articulos': LISTADO,
};
// Piezas que deben llegar al borde derecho para no dejar huecos en pantallas muy anchas.
const LLENAN = {
  '/': ['#areas article', '#equipo li', '#articulos article', '#consulta .consulta-formulario'],
  '/areas': ['.bloques-area > article'],
  '/equipo': ['.filas-equipo > article'],
  '/articulos': ['.lista-articulos article'],
};

for (const navegador of NAVEGADORES) {
  describe('composición del sitio en ' + navegador, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);

    it('en pantallas anchas todo comparte un borde, sin huecos ni líneas largas', async () => {
      for (const ancho of [1920, 2560]) {
        let comun;
        for (const [ruta, secciones] of Object.entries(SECCIONES)) {
          await abrir(driver, ancho, ruta);
          const cajas = await js(BORDES, [...MARCO, ...secciones]);
          comun ??= cajas[0];
          for (const caja of cajas) {
            const caso = `${ancho} ${ruta} ${JSON.stringify(caja)}`;
            // Las secciones de la portada dejan antes la columna de la línea.
            const enRuta = ruta === '/' && SECCIONES[ruta].slice(1).includes(caja.selector);
            const borde = comun.izquierda + (enRuta ? COLUMNA : 0);
            assert.ok(Math.abs(caja.izquierda - borde) <= 1, caso);
          }
          const medidas = await js(
            `return {
              derechas: arguments[0].map(s => [s, Math.round(Math.max(0,
                ...[...document.querySelectorAll(s)].map(n => n.getBoundingClientRect().right)))]),
              largos: [...document.querySelectorAll('main p')]
                .filter(p => !p.matches('.institucional') && !p.closest('#formulario') &&
                  p.getBoundingClientRect().width > 641)
                .map(p => p.textContent.trim().slice(0, 40)),
              formulario: document.querySelector('#formulario-contacto')?.offsetWidth ?? 0
            };`,
            LLENAN[ruta],
          );
          for (const [selector, derecha] of medidas.derechas) {
            assert.ok(derecha >= comun.derecha - 4, `${ancho} ${selector} llega a ${derecha}`);
          }
          assert.deepEqual(medidas.largos, [], `${ancho} ${ruta}`);
          assert.ok(medidas.formulario <= 769, `${ancho} formulario de ${medidas.formulario}`);
        }
      }
    });

    it('la marca no cambia de lugar entre la portada y contacto', async () => {
      for (const ancho of [390, 1440, 1920, 2560]) {
        const marcas = [];
        for (const ruta of ['/', '/contacto', '/privacidad']) {
          await abrir(driver, ancho, ruta);
          marcas.push((await js(BORDES, ['body > header a']))[0].izquierda);
        }
        assert.ok(Math.max(...marcas) - Math.min(...marcas) <= 1, `${ancho}: ${marcas}`);
      }
    });

    it('bajo el escritorio ancho el margen es el de cualquier página', async () => {
      for (const ancho of [320, 390, 768, 800, 1024, 1280]) {
        await abrir(driver, ancho, '/');
        const margenes = await js(`
          const margen = s => getComputedStyle(document.querySelector(s)).paddingLeft;
          return [margen('body > header > div'), margen('body > aside > p'),
            document.querySelector('body > header').offsetHeight];`);
        assert.equal(margenes[0], margenes[1], String(ancho));
        assert.ok(margenes[2] <= 81, `${ancho}: barra de ${margenes[2]}`);
      }
    });

    it('en el teléfono la portada no repite ni alarga y todo sigue enlazado', async () => {
      for (const [ancho, tope] of [
        [320, 6300],
        [390, 5300],
      ]) {
        await abrir(driver, ancho, '/');
        const m = await js(`
          const visible = s => [...document.querySelectorAll(s)]
            .filter(n => n.getClientRects().length).length;
          const enlaces = s => [...document.querySelectorAll(s)].filter(n => n.getClientRects().length)
            .map(n => [n.getAttribute('href').split('?')[0].replace(/^(https:..wa.me).*/, '$1'),
              Math.round(n.getBoundingClientRect().height) >= 44]);
          const redundantes = ['#formulario-contacto', '#consulta ol', '#consulta dl',
            '#equipo .persona-mas', '#equipo .persona-titulo', '#articulos .resumen',
            '#articulos article.border-t .meta-extra', '#areas article ul'];
          const resultado = {
            redundantes: redundantes.filter(s => visible(s) > 0),
            consulta: enlaces('#consulta a'),
            nombres: visible('#equipo h3 a') === document.querySelectorAll('#equipo li').length,
            titulos: visible('#articulos h3 a') === document.querySelectorAll('#articulos article').length
          };
          // El alto se compara con las cantidades del contenido de ejemplo: lo que el panel
          // agregue sobre tres áreas, personas o preguntas se retira antes de medir.
          for (const s of ['#areas .areas-resto', '#equipo li:nth-child(n+4)',
            '#preguntas details:nth-of-type(n+6)', 'body > footer nav:first-of-type li:nth-child(n+4)'])
            document.querySelectorAll(s).forEach(n => n.remove());
          resultado.alto = document.documentElement.scrollHeight;
          resultado.pie = visible('body > footer .pie-consulta');
          return resultado;`);
        console.log(navegador, ancho, m.alto);
        assert.deepEqual(m.redundantes, [], String(ancho));
        assert.deepEqual(m.consulta, [
          ['/contacto#formulario', true],
          ['https://wa.me', true],
        ]);
        assert.ok(m.nombres && m.titulos, String(ancho));
        assert.equal(m.pie, 0, `${ancho}: el pie repite los botones de la consulta`);
        // El margen sobre lo medido cubre textos algo más largos escritos desde el panel.
        assert.ok(m.alto <= tope, `${ancho}: ${m.alto} px`);
      }
    });

    it('en pantallas anchas la foto principal de áreas no queda en franja', async () => {
      for (const ancho of [1280, 1920, 2560]) {
        await abrir(driver, ancho, '/');
        const proporcion = await js(`
          const r = document.querySelector('#areas .area-principal .foto-marco')
            .getBoundingClientRect();
          return r.width / r.height;`);
        assert.ok(proporcion < 2.4, `${ancho}: ${proporcion}`);
      }
    });

    it('el contador del mensaje termina donde termina su campo', async () => {
      for (const [ancho, ruta] of [
        [768, '/'],
        [1920, '/'],
        [768, '/contacto'],
        [1920, '/contacto'],
      ]) {
        await abrir(driver, ancho, ruta);
        const diferencia = await js(`
          const derecha = s => document.querySelector(s).getBoundingClientRect().right;
          return derecha('#contador') - derecha('#campo-mensaje');`);
        assert.ok(Math.abs(diferencia) <= 1, `${ancho} ${ruta}: ${diferencia}`);
      }
    });

    it('el testimonio empieza en la misma columna que las preguntas', async () => {
      for (const ancho of [1280, 1920, 2560]) {
        await abrir(driver, ancho, '/');
        const diferencia = await js(`
          const izquierda = s => document.querySelector(s).getBoundingClientRect().left;
          return izquierda('#testimonios figure') - izquierda('#preguntas .preguntas-lista');`);
        assert.ok(Math.abs(diferencia) <= 1, `${ancho}: ${diferencia}`);
      }
    });

    it('en la tableta la portada usa dos columnas y no se alarga', async () => {
      await abrir(driver, 768, '/');
      // Mismo método que en el teléfono: se mide con las cantidades del contenido de ejemplo.
      const m = await js(`
        for (const s of ['#areas .areas-resto', '#equipo li:nth-child(n+4)',
          '#preguntas details:nth-of-type(n+6)', 'body > footer nav:first-of-type li:nth-child(n+4)'])
          document.querySelectorAll(s).forEach(n => n.remove());
        const lado = (a, b) => document.querySelector(b).getBoundingClientRect().left >=
          document.querySelector(a).getBoundingClientRect().right - 1;
        return { alto: document.documentElement.scrollHeight,
          columnas: [
            lado('#areas .area-principal .foto-marco', '#areas .area-principal h3'),
            lado('#como .foto-columna', '#como h2'),
            lado('#articulos .articulos-portada > article', '#articulos .articulos-otros')] };`);
      console.log(navegador, 768, m.alto);
      assert.deepEqual(m.columnas, [true, true, true]);
      // El margen sobre lo medido cubre textos algo más largos escritos desde el panel.
      assert.ok(m.alto <= 7000, `${m.alto} px`);
    });

    it('el formulario sigue en la portada desde 40 rem y en las fichas en el teléfono', async () => {
      for (const [ancho, ruta] of [
        [768, '/'],
        [1280, '/'],
        [390, '/areas/familia'],
        [390, '/equipo/socio-a'],
      ]) {
        await abrir(driver, ancho, ruta);
        const [formulario, breve] = await js(`
          const alto = s => document.querySelector(s)?.getClientRects().length ?? 0;
          return [alto('#formulario-contacto'), alto('#consulta .consulta-breve')];`);
        assert.ok(formulario > 0, `${ancho} ${ruta}`);
        assert.equal(breve, 0, `${ancho} ${ruta}`);
      }
    });

    it('ninguna página principal desborda a lo ancho', async () => {
      for (const ancho of [320, 390, 768, 1024, 1280, 1440, 1920, 2560]) {
        for (const ruta of ['/', '/areas', '/equipo', '/articulos', '/contacto']) {
          await abrir(driver, ancho, ruta);
          assert.equal((await medirDesborde(driver)).sobra, 0, `${ancho} ${ruta}`);
        }
      }
    });
  });

  it('sin JavaScript el teléfono ofrece la consulta por enlace en ' + navegador, async () => {
    const driver = await abrirNavegador(navegador, { sinJavaScript: true });
    try {
      await fijarTamano(driver, 390);
      await driver.get(URL_BASE);
      const enlaces = await driver.findElements(By.css('#consulta .consulta-breve a'));
      assert.equal(enlaces.length, 2);
      // Se mide la caja: la sección aparece recién al desplazarse y sin eso se lee como oculta.
      for (const enlace of enlaces) assert.ok((await enlace.getRect()).height >= 44);
    } finally {
      await driver.quit();
    }
  });
}
