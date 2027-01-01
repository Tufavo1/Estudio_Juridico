// Fundamentos del rediseño: un solo borde izquierdo, medida de lectura, encabezado de tableta,
// secciones sin animación y la ruta dibujada en el margen.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const ARTICULO = '/articulos/articulo-de-ejemplo-1';
const RUTAS = [
  '/',
  '/areas',
  '/areas/familia',
  '/equipo',
  '/equipo/socio-a',
  '/articulos',
  ARTICULO,
  '/contacto',
  '/privacidad',
  '/aviso-legal',
  '/ingresar',
  '/404',
];
const LECTURA = [ARTICULO, '/privacidad', '/aviso-legal', '/areas/familia', '/equipo/socio-a'];

// Dónde empieza el primer texto visible de cada bloque, medido sobre el texto y no sobre su caja.
const BORDES = `
const inicio = (raiz) => {
  if (!raiz) return null;
  const textos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = textos.nextNode(); n; n = textos.nextNode()) {
    const padre = n.parentElement;
    if (!n.textContent.trim() || !padre.checkVisibility({ visibilityProperty: true })) continue;
    if (padre.closest('.sr-only')) continue;
    const rango = document.createRange();
    rango.setStart(n, n.textContent.search(/\\S/));
    rango.setEnd(n, n.textContent.trimEnd().length);
    const [caja] = rango.getClientRects();
    if (caja && caja.width > 1) return caja.left;
  }
  return null;
};
return {
  marca: inicio(document.querySelector('body > header a')),
  h1: inicio(document.querySelector('main h1')),
  texto: inicio(document.querySelector('main')),
  pie: inicio(document.querySelector('body > footer')),
};`;

// Caracteres de cada línea de cada párrafo, contados con la posición real de cada letra.
const LINEAS = `
const parrafos = [];
for (const nodo of document.querySelectorAll('main p, main li')) {
  if (!nodo.checkVisibility() || nodo.querySelector('p, li, ul, ol, div, h2, h3, a.block, span.block'))
    continue;
  const lineas = [];
  const rango = document.createRange();
  const textos = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT);
  for (let n = textos.nextNode(); n; n = textos.nextNode()) {
    for (let i = 0; i < n.length; i += 1) {
      rango.setStart(n, i);
      rango.setEnd(n, i + 1);
      const caja = rango.getClientRects()[0];
      if (!caja || caja.width === 0) continue;
      const medio = caja.top + caja.height / 2;
      const linea = lineas.find((l) => Math.abs(l.medio - medio) < caja.height / 2);
      if (linea) linea.letras += 1;
      else lineas.push({ medio, letras: 1 });
    }
  }
  if (lineas.length) parrafos.push({ texto: nodo.textContent.trim().slice(0, 40),
    lineas: lineas.map((l) => l.letras) });
}
return parrafos;`;

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Fundamentos en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const abrir = async (ancho, ruta) => {
      await fijarTamano(driver, ancho, 900);
      await driver.get(URL_BASE + ruta);
      await js('return document.fonts.ready.then(() => true)');
    };

    it('marca, título, texto y pie comparten un borde en cada página y ancho', async () => {
      const fuera = [];
      for (const ancho of [390, 768, 1024, 1440, 1920, 2560]) {
        for (const ruta of RUTAS) {
          await abrir(ancho, ruta);
          const bordes = await js(BORDES);
          const valores = Object.values(bordes);
          assert.ok(
            valores.every((v) => v !== null),
            `${ancho} ${ruta} ${JSON.stringify(bordes)}`,
          );
          if (Math.max(...valores) - Math.min(...valores) > 1) {
            fuera.push(`${ancho} ${ruta} ${valores.map(Math.round)}`);
          }
        }
      }
      assert.deepEqual(fuera, []);
    });

    it('las páginas de lectura tienen una medida cómoda', async () => {
      const fuera = [];
      for (const ancho of [768, 1440, 2560]) {
        for (const ruta of LECTURA) {
          await abrir(ancho, ruta);
          const parrafos = await js(LINEAS);
          // La última línea de cada párrafo queda corta y no dice nada de la medida.
          const llenas = parrafos.flatMap((p) => p.lineas.slice(0, -1)).sort((a, b) => a - b);
          assert.ok(llenas.length > 0, `${ancho} ${ruta}: sin líneas que medir`);
          const mediana = llenas[Math.floor(llenas.length / 2)];
          if (mediana > 72) fuera.push(`${ancho} ${ruta}: mediana ${mediana}`);
          for (const p of parrafos) {
            const enteras = p.lineas.length > 1 ? p.lineas.slice(0, -1) : p.lineas;
            const media = enteras.reduce((a, b) => a + b) / enteras.length;
            if (media > 80) fuera.push(`${ancho} ${ruta}: ${Math.round(media)} en «${p.texto}»`);
          }
        }
      }
      assert.deepEqual(fuera, []);
    });

    it('a 768 la marca y el menú no se tocan y la barra no crece', async () => {
      await abrir(768, '/');
      // El ancho útil es de 768: la barra de desplazamiento se suma a la ventana.
      const barra = await js('return innerWidth - document.documentElement.clientWidth');
      await fijarTamano(driver, 768 + barra, 900);
      const m = await js(`
        const texto = (s) => {
          const r = document.createRange();
          r.selectNodeContents(document.querySelector(s));
          return r.getBoundingClientRect();
        };
        return { hueco: texto('header .areas-boton').left - texto('header a .text-marca').right,
          alto: document.querySelector('body > header').offsetHeight };`);
      assert.ok(m.hueco >= 24, `hueco de ${m.hueco}`);
      assert.ok(m.alto <= 81, `barra de ${m.alto}`);
    });

    it('ninguna sección arranca oculta ni se anima al desplazarse', async () => {
      for (const ruta of RUTAS) {
        await abrir(1440, ruta);
        const malas = await js(`
          return [...document.querySelectorAll('main section, main section > *, main > div > *')]
            .filter((n) => getComputedStyle(n).opacity !== '1' &&
              !n.matches('#formulario > *') ||
              n.getAnimations().some((a) => a.timeline && a.timeline !== document.timeline))
            .map((n) => n.id || n.className);`);
        assert.deepEqual(malas, [], ruta);
      }
    });

    it('a 768 y 1440 los círculos y la línea quedan enteros en el margen', async () => {
      for (const ancho of [768, 1440]) {
        await abrir(ancho, '/');
        const { eje } = await js(
          `return { eje: document.querySelector('#inicio h1').getBoundingClientRect().left };`,
        );
        const piezas = await js(`
          const circulos = [...document.querySelectorAll('main .parada')]
            .filter((p) => p.checkVisibility())
            .map((p) => {
              const izquierda = p.getBoundingClientRect().left;
              return [izquierda, izquierda + parseFloat(getComputedStyle(p, '::before').width)];
            });
          const lineas = [...document.querySelectorAll('#areas, #areas ~ section')].map((s) => {
            const linea = getComputedStyle(s, '::before');
            const x = s.getBoundingClientRect().left + parseFloat(linea.left);
            return [x, x + parseFloat(linea.borderLeftWidth)];
          });
          return { circulos, lineas };`);
        assert.equal(piezas.circulos.length, 3);
        for (const [desde, hasta] of [...piezas.circulos, ...piezas.lineas]) {
          assert.ok(desde >= 0 && hasta <= eje, `${ancho}: ${desde}-${hasta} con eje ${eje}`);
        }
      }
    });

    it('la bajada de cabecera entra en una línea cuando puede', async () => {
      await fijarTamano(driver, 1440, 900);
      await driver.get(`${URL_BASE}/equipo`);
      const [lineas, ajuste] = await driver.executeAsyncScript(`
        const listo = arguments[arguments.length - 1];
        document.fonts.ready.then(() => {
          const bajada = document.querySelector('main h1 + p');
          const rango = document.createRange();
          rango.selectNodeContents(bajada);
          listo([new Set([...rango.getClientRects()].map((c) => Math.round(c.top))).size,
            getComputedStyle(bajada).textWrapStyle || getComputedStyle(bajada).textWrap]);
        });`);
      assert.equal(lineas, 1);
      // Firefox todavía no conoce el ajuste y deja el normal.
      if (await driver.executeScript("return CSS.supports('text-wrap', 'pretty')")) {
        assert.equal(ajuste, 'pretty');
      }
    });

    it('en las páginas interiores la segunda columna sigue a la de texto', async () => {
      // La foto de la cabecera, el índice, las personas y los datos parten en el mismo punto.
      const PARES = [
        [ARTICULO, 'article h1', '.cabecera-foto'],
        [ARTICULO, '.lectura', '.indice-fijo'],
        ['/privacidad', '.lectura', '.indice-fijo'],
        ['/aviso-legal', '.lectura', '.indice-fijo'],
        ['/areas/familia', '.area-texto', '#abogados'],
        ['/areas/familia', 'main h1', '.cabecera-foto'],
        ['/contacto', '#formulario-contacto', '#datos'],
      ];
      for (const ancho of [1440, 2560]) {
        const inicios = [];
        for (const [ruta, texto, segunda] of PARES) {
          await abrir(ancho, ruta);
          const m = await js(
            `const caja = (s) => document.querySelector(s)?.getBoundingClientRect();
             const a = caja(arguments[0]), b = caja(arguments[1]);
             return a && b && { desde: b.left, hueco: b.left - a.right, alto: b.height,
               texto: a.left, ancho: a.width };`,
            texto,
            segunda,
          );
          const caso = `${ancho} ${ruta} ${segunda} ${JSON.stringify(m)}`;
          assert.ok(m, caso);
          assert.ok(m.hueco >= 63 && m.desde > m.texto, caso);
          if (segunda === '.cabecera-foto') assert.ok(m.alto <= 577, caso);
          inicios.push(m.desde);
        }
        assert.ok(Math.max(...inicios) - Math.min(...inicios) <= 1, `${ancho}: ${inicios}`);

        // El retrato del perfil está en la segunda columna y termina en el borde del contenido. A
        // 2560 le sigue la columna de artículos, así que ahí parte en el mismo eje que las demás.
        await abrir(ancho, '/equipo/socio-a');
        const retrato = await js(
          `const c = (s) => document.querySelector(s).getBoundingClientRect();
           const r = c('.perfil-retrato');
           return { x: r.left, derecha: r.right, texto: c('#curriculum .prosa').right,
             fin: c('.perfil-rejilla').right };`,
        );
        const caso = `${ancho} ${JSON.stringify(retrato)}`;
        assert.ok(retrato.x - retrato.texto >= 63, caso);
        if (ancho === 2560) assert.ok(Math.abs(retrato.x - inicios[0]) <= 1, caso);
        else assert.ok(Math.abs(retrato.derecha - retrato.fin) <= 1, caso);
      }
    });
  });
}
