// Pruebas del rediseño: desplegable de Áreas, índice de artículo, equipo con distinta cantidad de
// personas, áreas en bloques, consulta por página, páginas de error y portada con y sin foto.

import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By, Key } from 'selenium-webdriver';
import { archivos, leer, rutasDelSitio, SALIDA } from '../helpers/compilado.mjs';
import { capturar } from '../helpers/captura.mjs';
import { crearCopia } from '../helpers/copia.mjs';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const ARTICULO = '/articulos/articulo-de-ejemplo-1';
mkdirSync('reports/pruebas', { recursive: true });

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Rediseño en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const contar = async (selector) => (await driver.findElements(By.css(selector))).length;

    it('el desplegable de Áreas abre con teclado y cierra con Escape y con un clic fuera', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(`${URL_BASE}/equipo`);
      const boton = await driver.findElement(By.css('header .areas-boton'));
      const enlace = await driver.findElement(By.css('#submenu-areas a[href="/areas/penal"]'));
      const expandido = () => boton.getAttribute('aria-expanded');
      assert.equal(await expandido(), 'false');
      assert.equal(await enlace.isDisplayed(), false);

      await boton.sendKeys(Key.ENTER);
      assert.equal(await expandido(), 'true');
      await driver.actions().sendKeys(Key.TAB).perform();
      assert.equal(await js('return document.activeElement.getAttribute("href")'), '/areas/penal');
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      assert.equal(await expandido(), 'false');
      assert.equal(
        await js('return document.activeElement.classList.contains("areas-boton")'),
        true,
      );

      await boton.click();
      assert.equal(await expandido(), 'true');
      await driver.findElement(By.css('h1')).click();
      assert.equal(await expandido(), 'false');
    });

    it('el desplegable sale de su botón y solo se anima si no se abre con teclado', async () => {
      await fijarTamano(driver, 1440);
      await driver.get(`${URL_BASE}/equipo`);
      const boton = await driver.findElement(By.css('header .areas-boton'));
      // La animación se anota en el mismo clic, porque en un equipo lento termina antes de leerla.
      await js(`document.addEventListener('click', () => {
        const [animacion] = document.querySelector('#submenu-areas').getAnimations();
        window.duracionMenu = animacion?.effect.getTiming().duration ?? 0;
        animacion?.finish();
      });`);
      const medir = () =>
        js(`const menu = document.querySelector('#submenu-areas');
          return { duracion: window.duracionMenu, origen: getComputedStyle(menu).transformOrigin,
            desvio: menu.getBoundingClientRect().left -
              document.querySelector('.areas-boton').getBoundingClientRect().left };`);
      await boton.click();
      const conPuntero = await medir();
      assert.ok(conPuntero.duracion >= 150 && conPuntero.duracion <= 200, `${conPuntero.duracion}`);
      assert.equal(conPuntero.origen, '0px 0px');
      assert.ok(Math.abs(conPuntero.desvio) <= 1, `desvío de ${conPuntero.desvio}`);
      await boton.click();
      await boton.sendKeys(Key.ENTER);
      assert.equal((await medir()).duracion, 0, 'con teclado no se anima');
      await driver.actions().sendKeys(Key.ESCAPE).perform();
    });

    it('un artículo con tres o más subtítulos tiene índice: fijo en computador y plegado en teléfono', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE + ARTICULO);
      const esperados = await js(
        "return [...document.querySelectorAll('.lectura h2')].map((h) => '#' + h.id)",
      );
      assert.ok(esperados.length >= 3);
      const enlaces = (selector) =>
        js(
          'return [...document.querySelectorAll(arguments[0])].map((a) => a.getAttribute("href"))',
          selector,
        );
      assert.deepEqual(await enlaces('.indice-fijo a'), esperados);
      assert.equal(await driver.findElement(By.css('.indice-fijo')).isDisplayed(), true);
      assert.equal(await driver.findElement(By.css('.indice-plegable')).isDisplayed(), false);
      // Acompaña la lectura: con el último apartado arriba sigue entero bajo el encabezado.
      const fijo = await js(`const h = [...document.querySelectorAll('.lectura h2')].at(-1);
        scrollTo({ top: h.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' });
        const r = document.querySelector('.indice-fijo').getBoundingClientRect();
        return { arriba: r.top, abajo: r.bottom, alto: innerHeight };`);
      assert.ok(
        fijo.arriba >= 60 && fijo.arriba <= 120 && fijo.abajo <= fijo.alto,
        JSON.stringify(fijo),
      );

      await fijarTamano(driver, 390);
      assert.equal(await driver.findElement(By.css('.indice-fijo')).isDisplayed(), false);
      const plegable = await driver.findElement(By.css('.indice-plegable'));
      assert.equal(await plegable.isDisplayed(), true);
      assert.equal(await js('return arguments[0].open', plegable), false);
      // Se centra antes de tocar, porque al borde inferior queda bajo la barra de acción.
      const titulo = await plegable.findElement(By.css('summary'));
      await js("arguments[0].scrollIntoView({ block: 'center', behavior: 'instant' })", titulo);
      await titulo.click();
      assert.equal(await js('return arguments[0].open', plegable), true);
      assert.deepEqual(await enlaces('.indice-plegable a'), esperados);
      assert.equal((await medirDesborde(driver)).sobra, 0);
    });

    it('el equipo queda junto y alineado con una, dos, tres o cuatro personas', async () => {
      await fijarTamano(driver, 1280);
      for (const [ruta, lista] of [
        ['/', '#equipo ul.equipo'],
        ['/equipo', 'div.filas-equipo'],
      ]) {
        await driver.get(URL_BASE + ruta);
        for (const cantidad of [1, 2, 3, 4]) {
          const medidas = await js(
            `const lista = document.querySelector(arguments[0]);
             while (lista.children.length > arguments[1]) lista.lastElementChild.remove();
             while (lista.children.length < arguments[1])
               lista.append(lista.firstElementChild.cloneNode(true));
             const caja = lista.getBoundingClientRect();
             return { inicio: caja.left, items: [...lista.children].map((hijo) => {
               const r = hijo.getBoundingClientRect();
               return { x: r.left, y: r.top, derecha: r.right, ancho: r.width };
             }) };`,
            lista,
            cantidad,
          );
          assert.ok(Math.abs(medidas.items[0].x - medidas.inicio) < 1, `${ruta} ${cantidad}`);
          for (const [i, item] of medidas.items.entries()) {
            const previo = medidas.items[i - 1];
            if (previo && Math.abs(previo.y - item.y) < 2) {
              assert.ok(item.x - previo.derecha <= 64.5, `${ruta} ${cantidad}: separados`);
            }
            assert.ok(Math.abs(item.ancho - medidas.items[0].ancho) < 1, `${ruta} ${cantidad}`);
          }
        }
      }
    });

    it('cada área es una fila con foto a la derecha, situaciones y enlace, y el texto en el eje', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(`${URL_BASE}/areas`);
      const bloques = await js(`return [...document.querySelectorAll('.bloque-area')].map((b) => {
        const foto = b.querySelector('.foto-marco')?.getBoundingClientRect();
        const caja = b.getBoundingClientRect();
        return { foto: foto?.left, finFoto: foto?.right, borde: caja.right,
          texto: b.querySelector('h2').getBoundingClientRect().left, eje: caja.left,
          situaciones: b.querySelectorAll('li').length,
          enlace: b.querySelector('a[href^="/areas/"]')?.textContent.trim() }; });`);
      assert.equal(bloques.length, 3);
      for (const b of bloques) {
        assert.ok(b.foto > b.texto, JSON.stringify(b));
        assert.ok(Math.abs(b.finFoto - b.borde) <= 1, JSON.stringify(b));
        assert.ok(Math.abs(b.texto - b.eje) <= 1, JSON.stringify(b));
      }
      assert.ok(bloques.every((b) => b.situaciones >= 3 && /^Ver /.test(b.enlace)));
    });

    it('a 1920 y 2560 las filas reparten el ancho y la foto crece, sin vacío antes de ella', async () => {
      for (const ancho of [1920, 2560]) {
        await fijarTamano(driver, ancho);
        await driver.get(`${URL_BASE}/areas`);
        const filas = await js(`return [...document.querySelectorAll('.bloque-area')].map((b) => {
          const foto = b.querySelector('.foto-marco').getBoundingClientRect();
          const lista = b.querySelector('ul').getBoundingClientRect();
          return { foto: foto.width / b.getBoundingClientRect().width,
            hueco: foto.left - lista.right, proporcion: foto.width / foto.height }; });`);
        for (const f of filas) {
          assert.ok(
            f.foto >= 0.3 && f.hueco <= 80 && f.proporcion < 2.4,
            `${ancho} ${JSON.stringify(f)}`,
          );
        }
      }
    });

    it('la consulta acompaña al área con el tipo elegido y a cada perfil', async () => {
      await driver.get(`${URL_BASE}/areas/familia`);
      assert.equal(await contar('#consulta #formulario-contacto'), 1);
      assert.equal(await js("return document.querySelector('#campo-tipo').value"), 'familia');
      await driver.get(`${URL_BASE}/equipo/socio-a`);
      assert.equal(await contar('#consulta #formulario-contacto'), 1);
      assert.match(await driver.findElement(By.css('main')).getText(), /perfil ficticio/i);
    });

    it('con una o dos personas cada una ocupa media grilla o más y muestra su reseña', async () => {
      await fijarTamano(driver, 1280);
      for (const [ruta, cantidad] of [
        ['/', 2],
        ['/areas/familia', 1],
      ]) {
        await driver.get(URL_BASE + ruta);
        const medidas = await js(`const lista = document.querySelector('ul.equipo');
          const ancho = lista.getBoundingClientRect().width;
          return [...lista.children].map((li) => {
            const foto = li.querySelector('.retrato').getBoundingClientRect();
            const nombre = li.querySelector('h3').getBoundingClientRect();
            return { parte: li.getBoundingClientRect().width / ancho, alLado: nombre.left >= foto.right,
              resena: li.querySelector('.persona-resena').offsetHeight > 0 };
          });`);
        assert.equal(medidas.length, cantidad, ruta);
        for (const m of medidas) {
          assert.ok(m.parte > 0.45 && m.alLado && m.resena, `${ruta} ${JSON.stringify(m)}`);
        }
      }
    });

    it('con tres o cuatro personas vuelven los retratos en fila, sin reseña', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE);
      for (const cantidad of [3, 4]) {
        const medidas = await js(
          `const lista = document.querySelector('ul.equipo');
           while (lista.children.length < arguments[0])
             lista.append(lista.firstElementChild.cloneNode(true));
           return [...lista.children].map((li) => ({ y: li.getBoundingClientRect().top,
             resena: li.querySelector('.persona-resena').offsetHeight }));`,
          cantidad,
        );
        assert.ok(
          medidas.every((m) => Math.abs(m.y - medidas[0].y) < 2 && m.resena === 0),
          JSON.stringify(medidas),
        );
      }
    });

    it('en la página del equipo las áreas llegan al borde y en teléfono van bajo el texto, en el eje', async () => {
      const medir = () =>
        js(`const fila = document.querySelector('.fila-persona');
          const caja = (s) => fila.querySelector(s).getBoundingClientRect();
          return { fila: fila.getBoundingClientRect().right, foto: caja('.retrato').bottom,
            eje: fila.getBoundingClientRect().left, finTexto: caja('.fila-texto').bottom,
            arriba: caja('.fila-areas').top,
            texto: caja('.fila-texto').left, ancho: caja('.fila-texto').width,
            areas: caja('.fila-areas').left, borde: caja('.fila-areas').right };`);
      await fijarTamano(driver, 1440);
      await driver.get(`${URL_BASE}/equipo`);
      const grande = await medir();
      assert.ok(Math.abs(grande.fila - grande.borde) < 2, JSON.stringify(grande));
      assert.ok(grande.ancho >= 600, JSON.stringify(grande));
      await fijarTamano(driver, 390);
      const chica = await medir();
      assert.ok(Math.abs(chica.areas - chica.texto) < 2, JSON.stringify(chica));
      assert.ok(Math.abs(chica.areas - chica.eje) < 2, JSON.stringify(chica));
      assert.ok(
        chica.arriba >= chica.foto && chica.arriba >= chica.finTexto - 9,
        JSON.stringify(chica),
      );
    });

    it('las listas terminan con un llamado: agendar en bronce a la derecha y WhatsApp', async () => {
      await fijarTamano(driver, 1280);
      for (const ruta of ['/areas', '/equipo', '/articulos', ARTICULO]) {
        await driver.get(URL_BASE + ruta);
        const llamado = await js(`const s = document.querySelector('#accion');
          const titulo = s.querySelector('h2').getBoundingClientRect();
          return [...s.querySelectorAll('a')].map((a) => ({ texto: a.textContent.trim(),
            destino: a.getAttribute('href'), bronce: a.classList.contains('bg-acento-inverso'),
            derecha: a.getBoundingClientRect().left >= titulo.right }));`);
        assert.equal(llamado.length, 2, ruta);
        assert.deepEqual(
          llamado[0],
          {
            texto: 'Agenda tu consulta',
            // El artículo lleva su área a la consulta, para no explicar el tema de nuevo.
            destino: ruta === ARTICULO ? '/contacto#consulta-familia' : '/contacto#formulario',
            bronce: true,
            derecha: true,
          },
          ruta,
        );
        assert.equal(llamado[1].texto, 'Escríbenos por WhatsApp', ruta);
      }
    });

    it('en el artículo lo que sigue al texto mide lo mismo que la columna de lectura', async () => {
      await fijarTamano(driver, 1280);
      await driver.get(URL_BASE + ARTICULO);
      const anchos = await js(`const texto = document.querySelector('.lectura');
        // El autor puede ir al lado, y entonces su copia bajo el texto no se dibuja.
        return [texto, ...texto.nextElementSibling.children]
          .filter((e) => e.getClientRects().length)
          .map((e) => Math.round(e.getBoundingClientRect().width));`);
      assert.ok(anchos.length >= 3);
      assert.ok(
        anchos.every((a) => Math.abs(a - anchos[0]) <= 1),
        anchos.join(' '),
      );
    });

    it('el índice plegado muestra una señal que cambia al abrirlo', async () => {
      await fijarTamano(driver, 390);
      await driver.get(URL_BASE + ARTICULO);
      const senal = await driver.findElement(By.css('.indice-plegable summary svg'));
      assert.equal(await senal.isDisplayed(), true);
      const giro = () => js("return getComputedStyle(arguments[0].closest('span')).rotate", senal);
      assert.equal(await giro(), 'none');
      const titulo = await driver.findElement(By.css('.indice-plegable summary'));
      await js("arguments[0].scrollIntoView({ block: 'center', behavior: 'instant' })", titulo);
      await titulo.click();
      assert.equal(await giro(), '180deg');
    });

    it('404 y 500 ofrecen un botón principal y las áreas y Contacto, sin repetir el cierre', async () => {
      for (const ruta of ['/no-existe', '/500']) {
        await driver.get(URL_BASE + ruta);
        for (const destino of ['/', '/areas/penal', '/areas/familia', '/contacto']) {
          assert.equal(await contar(`main a[href="${destino}"]`), 1, `${ruta} ${destino}`);
        }
        assert.equal(await contar('.salidas a.bg-accion'), 1, ruta);
        assert.equal(await contar('main a.bg-accion'), 1, ruta);
        // Las tres áreas publicadas y Contacto. El error del servidor suma WhatsApp, que nombra.
        assert.equal(await contar('.salidas-otras a'), ruta === '/500' ? 5 : 4, ruta);
        assert.equal(await contar('#accion'), 0, ruta);
        assert.equal(await contar('form'), 0, ruta);
      }
    });
  });
}

describe('Salida publicada', () => {
  it('404 y 500 llevan noindex, sin canónica y fuera del mapa del sitio', () => {
    for (const pagina of ['404.html', '500.html']) {
      const html = leer(pagina);
      assert.match(html, /<meta name="robots" content="noindex"/);
      assert.doesNotMatch(html, /rel="canonical"/);
    }
    assert.ok(rutasDelSitio().every((ruta) => !/^\/(404|500)/.test(ruta)));
  });

  it('solo existen rutas de entradas publicadas', () => {
    const publicadas = (carpeta, marca) =>
      readdirSync(`src/content/${carpeta}`)
        .filter((a) => marca.test(readFileSync(`src/content/${carpeta}/${a}`, 'utf8')))
        .map((a) => `${carpeta}/${a.replace('.md', '')}.html`);
    const esperadas = [
      ...publicadas('areas', /^publicada: true/m),
      ...publicadas('equipo', /^visible: true/m),
      ...publicadas('articulos', /^estado: publicado/m),
    ].sort();
    const generadas = archivos()
      .map((ruta) => ruta.slice(SALIDA.length + 1))
      .filter((ruta) => /^(areas|equipo|articulos)\/.*\.html$/.test(ruta))
      .sort();
    assert.deepEqual(generadas, esperadas);
  });
});

describe('Portada con y sin foto', () => {
  let copia;
  let driver;
  let detenerCopia;
  before(async () => {
    copia = crearCopia();
    const ruta = copia.ruta('src/content/portada/index.yaml');
    writeFileSync(ruta, readFileSync(ruta, 'utf8').replace(/^imagenHero:.*\n/m, ''));
    copia.compilar();
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(async () => {
    await driver?.quit();
    detenerCopia?.();
    copia?.eliminar();
  });

  const portada = () =>
    driver.executeScript(`const s = document.querySelector('#inicio');
      return { fotos: [...s.querySelectorAll('img')].map((i) => i.currentSrc),
        alto: s.getBoundingClientRect().height,
        cargadas: [...s.querySelectorAll('img')].every((i) => i.complete && i.naturalWidth > 0) };`);

  it('con foto sirve la versión ancha en computador y el recorte en teléfono', async () => {
    for (const [ancho, nombre] of [
      [1440, /portada-ancha/],
      [390, /portada-movil/],
    ]) {
      await fijarTamano(driver, ancho);
      await driver.get(URL_BASE);
      const { fotos, cargadas } = await portada();
      assert.match(fotos[0], nombre);
      assert.equal(cargadas, true);
    }
  });

  it('sin foto no deja hueco ni imagen rota', async () => {
    detener();
    detener = null;
    detenerCopia = await iniciarVistaPrevia({ raiz: copia.raiz });
    for (const ancho of [390, 1440]) {
      await fijarTamano(driver, ancho);
      await driver.get(URL_BASE);
      const { fotos, alto } = await portada();
      assert.deepEqual(fotos, []);
      // La portada incluye la ruta en todos los anchos, así que el hueco se mide de forma directa y
      // el alto queda en lo que ocupa su contenido.
      assert.ok(alto < (ancho === 390 ? 560 : 720), `a ${ancho} la portada sin foto mide ${alto}`);
      const huecos = await driver.executeScript(`
        const s = document.querySelector('#inicio');
        const caja = s.getBoundingClientRect();
        const fines = [...s.querySelectorAll('*')]
          .filter((n) => (n.matches('a') || !n.children.length) && n.checkVisibility())
          .map((n) => n.getBoundingClientRect())
          .filter((c) => c.height > 0)
          .map((c) => c.bottom);
        return { arriba: s.querySelector('h1').getBoundingClientRect().top - caja.top,
          abajo: caja.bottom - Math.max(...fines) };`);
      assert.ok(huecos.arriba <= 48 && huecos.abajo <= 48, `${ancho} ${JSON.stringify(huecos)}`);
      assert.equal((await medirDesborde(driver)).sobra, 0);
    }
  });

  it('sin foto, desde 60 rem la descripción y los botones acompañan a la pregunta', async () => {
    for (const ancho of [1440, 2560]) {
      await fijarTamano(driver, ancho);
      await driver.get(URL_BASE);
      const m = await driver.executeScript(`
        const c = (s) => document.querySelector('#inicio ' + s).getBoundingClientRect();
        const pregunta = c('.ruta-situacion'), botones = c('.hero-acciones'), bajada = c('.portada-bajada');
        return { fin: pregunta.right, arriba: pregunta.top, botones: botones.left,
          bajada: bajada.left, desde: Math.min(botones.top, bajada.top), ancho: innerWidth,
          derecha: Math.max(botones.right, bajada.right) };`);
      const caso = `${ancho} ${JSON.stringify(m)}`;
      assert.ok(m.botones >= m.fin && m.bajada >= m.fin, caso);
      assert.ok(Math.abs(m.desde - m.arriba) <= 24, caso);
      assert.ok(m.derecha >= m.ancho * 0.7, caso);
    }
  });
});

// Una y seis áreas, con y sin foto, en el inicio y en la lista.
for (const [cantidad, conFoto] of [
  [1, true],
  [1, false],
  [6, true],
  [6, false],
]) {
  describe(`Áreas: ${cantidad} ${conFoto ? 'con' : 'sin'} foto`, () => {
    let copia;
    let driver;
    let detenerCopia;
    before(async () => {
      copia = crearCopia();
      const carpeta = copia.ruta('src/content/areas');
      let modelo = readFileSync(`${carpeta}/familia.md`, 'utf8');
      if (!conFoto) modelo = modelo.replace(/^imagen:.*\n/m, '');
      for (const archivo of readdirSync(carpeta)) rmSync(`${carpeta}/${archivo}`);
      for (let i = 1; i <= cantidad; i += 1) {
        writeFileSync(
          `${carpeta}/${i === 1 ? 'familia' : `area-${i}`}.md`,
          modelo.replace(/^orden:.*$/m, `orden: ${i}`),
        );
      }
      // Los perfiles y artículos apuntan a la única área que se conserva con su nombre.
      copia.compilar();
      // El servidor del repositorio puede seguir en pie si este grupo se corre solo.
      detener?.();
      detener = null;
      await esperar(500);
      detenerCopia = await iniciarVistaPrevia({ raiz: copia.raiz });
      driver = await abrirNavegador(Browser.CHROME);
    });
    after(async () => {
      await driver?.quit();
      detenerCopia?.();
      copia?.eliminar();
    });

    it('muestra cada área con su enlace, sin desborde, errores de accesibilidad ni huecos', async () => {
      // En el teléfono el inicio muestra las áreas como filas de la ruta, que no llevan foto.
      for (const [ruta, ancho, lista, bloque, fotos] of [
        ['/', 390, '#inicio .ruta-areas', '#inicio details[name="situacion"]', null],
        ['/', 1280, '#areas .pagina', '#areas article', Number(conFoto)],
        ['/areas', 390, '.bloques-area', '.bloque-area', Number(conFoto)],
        ['/areas', 1280, '.bloques-area', '.bloque-area', Number(conFoto)],
      ]) {
        await fijarTamano(driver, ancho);
        await driver.get(URL_BASE + ruta);
        const medidas = await driver.executeScript(
          `const caja = document.querySelector(arguments[0]);
             const estilo = getComputedStyle(caja);
             const util = caja.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
             return [...document.querySelectorAll(arguments[1])].map((a) => ({
               parte: a.getBoundingClientRect().width / util,
               fotos: a.querySelectorAll('img').length,
               enlaces: a.querySelectorAll('a[href^="/areas/"]').length }));`,
          lista,
          bloque,
        );
        assert.equal(medidas.length, cantidad, `${ruta} ${ancho}`);
        assert.ok(medidas.every((m) => m.parte > 0 && m.enlaces === 1));
        if (fotos !== null) assert.ok(medidas.every((m) => m.fotos === fotos));
        if (cantidad === 1) assert.ok(medidas[0].parte > 0.95, `${ruta} ${medidas[0].parte}`);
        assert.equal((await medirDesborde(driver)).sobra, 0, `${ruta} ${ancho}`);
        assert.deepEqual(await revisarAccesibilidad(driver), [], `${ruta} ${ancho}`);
        await capturar(
          driver,
          URL_BASE + ruta,
          ancho,
          `reports/pruebas/areas-${cantidad}-${conFoto ? 'con' : 'sin'}-foto-${ruta === '/' ? 'inicio' : 'lista'}-${ancho}.png`,
        );
      }
    });
  });
}
