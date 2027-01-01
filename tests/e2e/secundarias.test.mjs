// Páginas secundarias: legales, ingreso y errores se ven del mismo sitio y ofrecen una salida.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const INGRESO =
  'Se entra con tu correo autorizado y un código. El estudio nunca pide tu contraseña en esta página.';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Páginas secundarias en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const abrir = async (ruta, ancho, alto = 900) => {
      await driver.get('about:blank');
      await fijarTamano(driver, ancho, alto);
      await driver.get(URL_BASE + ruta);
      await js('return document.fonts.ready.then(() => true)');
    };

    it('los avisos de las legales van sobre fondo suave, con icono y sin filete grueso', async () => {
      for (const [ruta, cuantos] of [
        ['/privacidad', 2],
        ['/aviso-legal', 1],
      ]) {
        await abrir(ruta, 1440);
        const avisos = await js(`return [...document.querySelectorAll('main [data-titulo]')]
          .map((t) => { const caja = t.parentElement.parentElement; const e = getComputedStyle(caja);
            return { lados: [e.borderLeftWidth, e.borderTopWidth], fondo: e.backgroundColor,
              icono: !!caja.querySelector('svg') }; });`);
        assert.equal(avisos.length, cuantos, ruta);
        for (const a of avisos) {
          assert.equal(a.lados[0], a.lados[1], ruta);
          assert.ok(parseFloat(a.lados[0]) <= 1 && a.icono, `${ruta} ${JSON.stringify(a)}`);
          assert.notEqual(a.fondo, 'rgba(0, 0, 0, 0)', ruta);
        }
      }
    });

    it('el índice plegado de las legales mide lo que la columna de lectura', async () => {
      await abrir('/aviso-legal', 768);
      const [indice, texto] = await js(
        `return ['.indice-plegable', '.lectura'].map((s) => document.querySelector(s).getBoundingClientRect().width);`,
      );
      assert.ok(indice <= Math.max(texto, 31 * 18) + 1, `${indice} ${texto}`);
    });

    it('a 2560 la legal mantiene el texto en el eje y el índice al lado, sin estirarse', async () => {
      for (const ruta of ['/privacidad', '/aviso-legal']) {
        await abrir(ruta, 2560, 1440);
        const m = await js(`const c = (s) => document.querySelector(s).getBoundingClientRect();
          return { titulo: c('main h1').left, texto: c('.lectura').left, ancho: c('.lectura').width,
            indice: c('.indice-fijo').left, fin: c('.lectura').right, anchoIndice: c('.indice-fijo').width };`);
        const caso = `${ruta} ${JSON.stringify(m)}`;
        assert.ok(Math.abs(m.titulo - m.texto) <= 1 && m.ancho <= 44 * 16, caso);
        assert.ok(m.indice - m.fin >= 63 && m.indice - m.fin <= 97 && m.anchoIndice <= 320, caso);
      }
    });

    it('ingresar explica cómo se entra sin nombrar al proveedor y cabe en una pantalla', async () => {
      for (const ancho of [390, 1440]) {
        await abrir('/ingresar', ancho, 844);
        const texto = await js("return document.querySelector('main').innerText");
        assert.ok(texto.includes(INGRESO), texto);
        assert.doesNotMatch(texto, /Cloudflare/);
        assert.match(texto, /Si no puedes entrar/);
        const m = await js(`const a = document.querySelector('main a[href="/admin"]');
          const c = (s) => document.querySelector(s).getBoundingClientRect();
          return { rel: a.rel, previa: a.dataset.astroPrefetch, fin: c('main').bottom,
            marca: c('body > header a').left, titulo: c('main h1').left,
            migas: !!document.querySelector('main nav[aria-label="Migas de pan"]') };`);
        const caso = `${ancho} ${JSON.stringify(m)}`;
        assert.deepEqual([m.rel, m.previa, m.migas], ['nofollow', 'false', true], caso);
        assert.ok(Math.abs(m.marca - m.titulo) <= 1 && m.fin <= 844, caso);
      }
    });

    it('404 y 500 dan un botón y las áreas y Contacto como salidas, sin repetir el cierre', async () => {
      await abrir('/areas', 1440);
      const areas = await js(
        `return [...document.querySelectorAll('footer nav[aria-label="Áreas de práctica en el pie"] a')]
          .map((a) => a.getAttribute('href'));`,
      );
      assert.ok(areas.length > 0);
      for (const [ruta, extra] of [
        ['/no-existe', []],
        ['/500', ['https://wa.me']],
      ]) {
        for (const ancho of [390, 1440]) {
          await abrir(ruta, ancho);
          const m = await js(`const enlaces = [...document.querySelectorAll('main a')];
            const c = (n) => n.getBoundingClientRect();
            return {
              botones: enlaces.filter((a) => a.matches('.bg-accion')).map((a) => a.getAttribute('href')),
              salidas: [...document.querySelectorAll('main .salidas-otras a')]
                .map((a) => a.getAttribute('href').replace(/^(https:\\/\\/wa\\.me).*/, '$1')),
              total: enlaces.length, cierre: !!document.querySelector('#accion, form'),
              bajos: enlaces.filter((a) => c(a).height < 43.5).length,
              lista: c(document.querySelector('main .salidas-otras')).left,
              titulo: c(document.querySelector('main h1')) };`);
          const caso = `${ancho} ${ruta} ${JSON.stringify(m)}`;
          assert.deepEqual(m.botones, ['/'], caso);
          assert.deepEqual(m.salidas, [...areas, '/contacto', ...extra], caso);
          assert.deepEqual([m.total, m.cierre, m.bajos], [m.salidas.length + 1, false, 0], caso);
          if (ancho === 1440) assert.ok(m.lista >= m.titulo.right, caso);
          else assert.ok(Math.abs(m.lista - m.titulo.left) <= 1, caso);
        }
      }
    });
  });
}
