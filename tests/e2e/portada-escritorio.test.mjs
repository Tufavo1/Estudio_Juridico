// Pruebas de la portada en tableta y escritorio: la pregunta y las áreas se ven al llegar, sobre un
// panel liso junto a la foto, y las áreas de más abajo se leen como una lista.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const FILAS = '#inicio details[name="situacion"]';
// Alto de la portada a 1440 antes de la ruta de escritorio. Puede crecer como mucho un 5 %.
const ALTO_ESCRITORIO = 5104;
// La foto de ejemplo, con la cara del abogado y sus manos con los papeles como parte de su ancho y
// alto. La versión ancha es la foto entera y la angosta es un recorte.
const CON_FOTO_DE_EJEMPLO = /^imagenHero:.*imagenHero-muestra/m.test(
  readFileSync('src/content/portada/index.yaml', 'utf8'),
);
const ZONAS = {
  ancha: { cara: [0.64, 0.23, 0.74, 0.45], manos: [0.53, 0.62, 0.73, 0.7] },
  angosta: { cara: [0.4, 0.16, 0.57, 0.49] },
};

// Caja de cada pieza en la página, para comparar antes y después de abrir un área.
const CAJAS = `return arguments[0].map((s) => {
  const c = document.querySelector(s).getBoundingClientRect();
  return [c.left, c.top + scrollY, c.width, c.height].map(Math.round);
});`;

// Lo que se ve en la primera pantalla y hasta dónde llega lo visible.
const PRIMERA = `
const aviso = document.querySelector('#aviso-cookies');
const tope = aviso?.checkVisibility() ? aviso.getBoundingClientRect().top : innerHeight;
const piezas = [document.querySelector('#inicio h1'), document.querySelector('#inicio .parada'),
  ...document.querySelectorAll('#inicio details > summary'),
  document.querySelector('#inicio .hero-acciones a')];
return { tope, aviso: Boolean(aviso?.checkVisibility()), filas:
  document.querySelectorAll('#inicio details > summary').length,
  piezas: piezas.map((n) => { const c = n.getBoundingClientRect();
    return { texto: n.textContent.trim().slice(0, 30), arriba: c.top, abajo: c.bottom }; }),
  portada: document.querySelector('#inicio').getBoundingClientRect().bottom };`;

// Textos de la portada que pisan la foto, y el color del panel que tienen detrás.
const SOBRE_LA_FOTO = `
const foto = document.querySelector('.portada picture')?.getBoundingClientRect();
const texto = document.querySelector('.portada-texto');
const encima = [];
const recorrido = document.createTreeWalker(texto, NodeFilter.SHOW_TEXT);
for (let n = recorrido.nextNode(); n; n = recorrido.nextNode()) {
  if (!n.textContent.trim() || !n.parentElement.checkVisibility()) continue;
  if (n.parentElement.closest('.sr-only')) continue;
  const rango = document.createRange();
  rango.selectNodeContents(n);
  for (const c of rango.getClientRects()) {
    if (foto && c.width > 1 && c.left < foto.right - 1 && c.right > foto.left + 1 &&
        c.top < foto.bottom - 1 && c.bottom > foto.top + 1)
      encima.push(n.textContent.trim().slice(0, 30));
  }
}
return { encima, panel: getComputedStyle(document.querySelector('#inicio')).backgroundColor };`;

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Portada en tableta y escritorio en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const abrir = async (ancho, alto = 900) => {
      await fijarTamano(driver, ancho, alto);
      await driver.get(URL_BASE);
      await js(
        "document.documentElement.dataset.animaciones = 'detenidas';" +
          'return document.fonts.ready.then(() => true)',
      );
    };

    const revisarPrimera = async (d, conAviso) => {
      const m = await d.executeScript(PRIMERA);
      assert.equal(m.aviso, conAviso);
      assert.ok(m.filas >= 3);
      for (const p of m.piezas) {
        assert.ok(p.arriba >= 0 && p.abajo <= m.tope + 0.5, `${p.texto}: ${p.abajo} de ${m.tope}`);
      }
      // El bloque llena lo que queda de pantalla sin pasar de ella.
      assert.ok(Math.abs(m.portada - 900) <= 2, `la portada termina en ${m.portada}`);
    };

    it('a 1440 por 900 la primera pantalla muestra la pregunta, las áreas y la consulta', async () => {
      await abrir(1440);
      await revisarPrimera(driver, false);
      const nuevo = await abrirNavegador(navegador, { conAviso: true });
      try {
        await fijarTamano(nuevo, 1440, 900);
        await nuevo.get(URL_BASE);
        await nuevo.executeScript('return document.fonts.ready.then(() => true)');
        await revisarPrimera(nuevo, true);
      } finally {
        await nuevo.quit();
      }
    });

    it('a 1024 por 768 el título ocupa hasta tres líneas y se ven las tres áreas', async () => {
      await abrir(1024, 768);
      const lineas = await js(`const rango = document.createRange();
        rango.selectNodeContents(document.querySelector('#inicio h1'));
        return new Set([...rango.getClientRects()].map((c) => Math.round(c.top))).size;`);
      assert.ok(lineas <= 3, `${lineas} líneas`);
      const { piezas } = await js(PRIMERA);
      for (const p of piezas.slice(1, 5)) assert.ok(p.abajo <= 768, `${p.texto}: ${p.abajo}`);
    });

    it('las filas comparten el eje con el título y los círculos van en el margen', async () => {
      for (const ancho of [768, 1024, 1440, 1920, 2560]) {
        await abrir(ancho);
        const m = await js(`
          const izquierda = (n) => n.getBoundingClientRect().left;
          const filas = [...document.querySelectorAll('#inicio details > summary')];
          const parada = document.querySelector('#inicio .parada');
          const rango = document.createRange();
          rango.selectNodeContents(parada);
          const tramo = document.querySelector('#inicio .linea-ruta');
          const linea = getComputedStyle(tramo, '::before');
          return { eje: izquierda(document.querySelector('#inicio h1')),
            nombres: filas.map((f) => izquierda(f.querySelector('h3'))),
            pregunta: rango.getClientRects()[0].left,
            circulo: izquierda(parada) + parseFloat(getComputedStyle(parada, '::before').width),
            centro: izquierda(parada) + 16,
            puntos: filas.map((f) => {
              const p = getComputedStyle(f, '::before');
              const x = izquierda(f) + parseFloat(p.left);
              return { centro: x + parseFloat(p.width) / 2, fin: x + parseFloat(p.width) };
            }),
            linea: { x: izquierda(tramo) + parseFloat(linea.left) + 1,
              grosor: parseFloat(linea.borderLeftWidth) } };`);
        const caso = `${ancho}: ${JSON.stringify(m)}`;
        assert.ok(m.eje >= 56 - 1, caso);
        for (const x of [...m.nombres, m.pregunta]) assert.ok(Math.abs(x - m.eje) <= 1, caso);
        assert.ok(m.circulo <= m.eje, caso);
        assert.equal(m.linea.grosor, 2, caso);
        assert.ok(Math.abs(m.linea.x - m.centro) <= 1, caso);
        for (const p of m.puntos) {
          assert.ok(Math.abs(p.centro - m.centro) <= 1 && p.fin <= m.eje, caso);
        }
      }
    });

    it('abrir un área muestra sus situaciones sin mover lo de arriba y lleva el área', async () => {
      const ARRIBA = ['#inicio h1', '#inicio .parada'];
      for (const [ancho, alto] of [
        [768, 1024],
        [1440, 900],
      ]) {
        for (const manera of ['clic', 'teclado']) {
          await abrir(ancho, alto);
          const antes = await js(CAJAS, ARRIBA);
          const foto = CON_FOTO_DE_EJEMPLO ? await js(CAJAS, ['.portada picture']) : null;
          const fila = (await driver.findElements(By.css(FILAS)))[2];
          const resumen = await fila.findElement(By.css('summary'));
          if (manera === 'clic') await resumen.click();
          else await resumen.sendKeys(Key.ENTER);
          await driver.wait(() => js('return arguments[0].open', fila), 2000);
          const enlaces = await fila.findElements(By.css('a[href^="/contacto#consulta-"]'));
          assert.ok(enlaces.length > 0);
          for (const enlace of enlaces) assert.equal(await enlace.isDisplayed(), true);
          assert.deepEqual(await js(CAJAS, ARRIBA), antes, `${ancho} ${manera}`);
          // La foto tampoco cambia de tamaño al abrir.
          if (foto) assert.deepEqual(await js(CAJAS, ['.portada picture']), foto);
          const area = await fila.getAttribute('data-area');
          await driver.wait(
            async () =>
              (await driver
                .findElement(By.css('#inicio .hero-acciones a'))
                .getAttribute('href')) === `${URL_BASE}/contacto#consulta-${area}`,
            2000,
            'el botón no lleva el área',
          );
          assert.deepEqual((await js(SOBRE_LA_FOTO)).encima, [], `${ancho} abierta`);
          if (manera === 'clic') assert.deepEqual(await revisarAccesibilidad(driver), []);
        }
      }
    });

    it('todo el texto de la portada queda sobre el panel liso, no sobre la foto', async () => {
      for (const [ancho, alto] of [
        [768, 1024],
        [1024, 768],
        [1440, 900],
        [1920, 1080],
        [2560, 1440],
      ]) {
        await abrir(ancho, alto);
        const m = await js(SOBRE_LA_FOTO);
        assert.deepEqual(m.encima, [], String(ancho));
        assert.equal(m.panel, 'rgb(20, 35, 63)');
        assert.equal((await medirDesborde(driver)).sobra, 0, String(ancho));
      }
    });

    it('a 1440 con el texto al 175 % el título y la pregunta caben en la primera pantalla', async () => {
      await abrir(1440, 900);
      await js("document.documentElement.dataset.texto = '175'");
      // El cambio de tamaño se asienta en dos cuadros.
      await driver.executeAsyncScript(
        'const listo = arguments[0]; setTimeout(() => requestAnimationFrame(listo), 400);',
      );
      const fines = await js(`return ['#inicio h1', '#inicio .ruta-situacion .parada']
        .map((s) => document.querySelector(s).getBoundingClientRect().bottom);`);
      assert.ok(Math.max(...fines) <= (await js('return innerHeight')), `${fines}`);
      await js('localStorage.clear()');
    });

    it('la foto conserva la cara completa y las manos con los papeles', async (t) => {
      if (!CON_FOTO_DE_EJEMPLO) return t.skip('la portada usa otra foto');
      for (const [ancho, alto] of [
        [768, 1024],
        [1024, 768],
        [1440, 900],
        [1920, 1080],
        [2560, 1440],
      ]) {
        await abrir(ancho, alto);
        const m = await js(`const img = document.querySelector('.portada-foto');
          return img.decode().then(() => {
            const c = img.getBoundingClientRect(), p = img.parentElement.getBoundingClientRect();
            const escala = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
            const [w, h] = [img.naturalWidth * escala, img.naturalHeight * escala];
            const [x, y] = getComputedStyle(img).objectPosition.split(' ')
              .map((v) => parseFloat(v) / 100);
            return { nombre: img.currentSrc, x: c.left + (c.width - w) * x,
              y: c.top + (c.height - h) * y, w, h,
              caja: [p.left, p.top, p.right, p.bottom], ancho: p.width };
          });`);
        const zonas = ZONAS[m.nombre.includes('portada-ancha') ? 'ancha' : 'angosta'];
        for (const [nombre, [x1, y1, x2, y2]] of Object.entries(zonas)) {
          const zona = [m.x + x1 * m.w, m.y + y1 * m.h, m.x + x2 * m.w, m.y + y2 * m.h];
          const caso = `${ancho} ${nombre}: ${zona.map(Math.round)} en ${m.caja.map(Math.round)}`;
          assert.ok(zona[0] >= m.caja[0] && zona[1] >= m.caja[1], caso);
          assert.ok(zona[2] <= m.caja[2] && zona[3] <= m.caja[3], caso);
        }
      }
    });

    it('las áreas son una lista sin huecos con 1, 2, 3, 4 y 6, con foto y sin ella', async () => {
      for (const ancho of [768, 1024, 1440, 1920, 2560]) {
        for (const sinFoto of [false, true]) {
          for (const cantidad of [1, 2, 3, 4, 6]) {
            await abrir(ancho);
            // La lista se arma repitiendo o quitando filas, que es lo único que cambia la hoja.
            const m = await js(
              `const [cantidad, sinFoto] = arguments;
               const lista = document.querySelector('#areas .areas');
               const base = [...lista.children];
               lista.replaceChildren(...Array.from({ length: cantidad },
                 (_, i) => base[i % base.length].cloneNode(true)));
               if (sinFoto) lista.querySelectorAll('.foto-marco').forEach((n) => n.remove());
               const caja = (n) => n.getBoundingClientRect().toJSON();
               return { titulo: document.querySelector('#areas h2').textContent.trim(),
                 eje: document.querySelector('#inicio h1').getBoundingClientRect().left,
                 lista: caja(lista),
                 filas: [...lista.children].map((f) => ({ ...caja(f),
                   nombre: caja(f.querySelector('h3')).left,
                   foto: f.querySelector('.foto-marco') && caja(f.querySelector('.foto-marco')),
                   derecha: Math.max(...[...f.querySelectorAll('h3, p, ul, .foto-marco')]
                     .map((n) => n.getBoundingClientRect().right)) })) };`,
              cantidad,
              sinFoto,
            );
            const caso = `${ancho} ${cantidad} ${sinFoto ? 'sin' : 'con'} foto`;
            assert.equal(m.titulo, 'En qué te ayudamos');
            assert.equal(m.filas.length, cantidad);
            assert.equal((await medirDesborde(driver)).sobra, 0, caso);
            for (const [i, f] of m.filas.entries()) {
              assert.ok(Math.abs(f.width - m.lista.width) <= 1, caso);
              assert.ok(Math.abs(f.nombre - m.eje) <= 1, caso);
              if (i > 0) assert.ok(Math.abs(f.top - m.filas[i - 1].bottom) <= 1, caso);
              if (sinFoto) {
                // La segunda columna pasa de la mitad, así no queda el lado de la foto vacío.
                if (ancho >= 1024) assert.ok(f.derecha > m.lista.left + m.lista.width * 0.55, caso);
              } else {
                assert.ok(Math.abs(f.foto.right - f.right) <= 1, caso);
                // Desde 150 rem la foto se acorta para no dejar un vacío bajo el texto.
                const tope = ancho >= 2560 ? 2.4 : 1.51;
                assert.ok(f.foto.width / f.foto.height <= tope, `${caso}: foto apaisada de más`);
                assert.ok(f.foto.width >= 260, `${caso}: miniatura de ${f.foto.width}`);
              }
            }
          }
        }
      }
    });

    it('la portada no se alarga y el cierre es corto', async () => {
      await abrir(1440);
      const m = await js(`return { alto: document.documentElement.scrollHeight,
        cierre: document.querySelector('#consulta').getBoundingClientRect().height };`);
      assert.ok(m.alto <= ALTO_ESCRITORIO * 1.05, `${m.alto} px`);
      assert.ok(m.cierre <= 780, `cierre de ${m.cierre}`);
      await abrir(768, 1024);
      const tableta = await js('return document.documentElement.scrollHeight');
      assert.ok(tableta <= 7000, `${tableta} px a 768`);
      for (const [ancho, alto] of [
        [1920, 1080],
        [2560, 1440],
      ]) {
        await abrir(ancho, alto);
        const portada = await js(`return document.querySelector('#inicio').offsetHeight`);
        assert.ok(portada >= ancho * 0.33, `${ancho}: ${portada}`);
      }
    });
  });
}
