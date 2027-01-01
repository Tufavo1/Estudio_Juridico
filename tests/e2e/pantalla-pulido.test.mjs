// Remates del panel: estado claro, salidas y contenido quieto. Todos los datos son ficticios.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, By } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { BASE, enCadaNavegador, iniciarPanel, manejar } from '../helpers/pantalla.mjs';
import { frenar, medirSaltos } from '../helpers/saltos.mjs';

// Peor caso plausible: palabras sin un solo espacio y cifras de seis dígitos, todo ficticio.
const LARGO = 'Pensiondealimentosgastosextraordinariosycompensacionficticiasinespacios';
const SQL = `INSERT INTO metricas (dia,tipo,clave,cantidad) VALUES
   (date('now','-1 days'),'pagina','/articulos/${LARGO.toLowerCase()}',412345),
   (date('now','-1 days'),'visitante','',333333);
   INSERT INTO publicaciones (version,estado,pedida,pedida_por,detalle)
   VALUES (1,'publicada','2026-12-20 14:00:00','administrador@estudio.example',
   '{"build":"0f8fad5b-d9cb-469f-a165-70867728950e"}');`;

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'remates',
  (s) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);
    const medida = async (ancho, alto = 900) => {
      await fijarTamano(s.driver, ancho, alto);
      await s.driver.sleep(150);
    };
    const caja = (selector) =>
      js('return document.querySelector(arguments[0]).getBoundingClientRect().toJSON()', selector);

    it('el índice de la portada marca la sección en que se está', async () => {
      await medida(1440);
      await s.abrir('administrador', 'contenido/portada');
      const marcada = () =>
        js(`return [...document.querySelectorAll('.indice a')]
              .findIndex((a) => a.getAttribute('aria-current') === 'location')`);
      await s.esperarQue(async () => (await marcada()) === 0, 'la primera al entrar');
      await js(`const g = document.querySelectorAll('main form .grupo-campos')[2];
        scrollTo({ top: g.getBoundingClientRect().top + scrollY - 120, behavior: 'instant' });`);
      await s.esperarQue(async () => (await marcada()) === 2, 'la tercera al bajar');
      assert.equal(
        await js("return document.querySelectorAll('.indice [aria-current]').length"),
        1,
      );
      await medida(1280);
    });

    it('al salir con cambios, el botón lleno es seguir editando', async () => {
      await s.abrir('administrador', 'contenido/areas/familia');
      await s.escribir('#campo-resumen', 'Cambio ficticio sin guardar');
      await js('location.hash = "#/resumen"');
      await s.css('dialog[open]');
      const clases = await js(
        `return Object.fromEntries([...document.querySelectorAll('dialog[open] .acciones button')]
           .map((b) => [b.textContent, b.className]))`,
      );
      assert.deepEqual(clases, { 'Seguir editando': 'principal', 'Salir sin guardar': '' });
      await s.enDialogo('Salir sin guardar');
    });

    it('la pantalla que no carga ofrece recargar', async () => {
      await s.abrir('administrador', 'cuenta');
      await js(`window.fetch = async () => new Response('{"mensaje":"Falla ficticia."}', { status: 500 });
        location.hash = "#/contenido/areas"`);
      await s.ver('main h1', 'No pudimos cargar');
      await s.pulsar('Recargar');
      await s.ver('main h1', 'Áreas');
    });

    it('en el teléfono el historial no deja un rótulo sin contenido', async () => {
      await medida(390, 844);
      await s.abrir('administrador', 'publicar');
      await s.css('[data-historial]');
      const rotulos = await js(
        `return [...document.querySelectorAll('[data-historial] td')].filter((td) => {
           const resto = [...td.childNodes].filter((n) => n.nodeName !== 'DETAILS');
           return getComputedStyle(td, '::before').content !== 'none' &&
             getComputedStyle(td, '::before').content !== '""' &&
             !resto.some((n) => n.textContent.trim());
         }).map((td) => td.dataset.rotulo);`,
      );
      assert.deepEqual(rotulos, []);
      await medida(1280);
    });

    it('en la tableta el desplegable de secciones mide lo que los campos', async () => {
      await medida(768, 1024);
      await s.abrir('administrador', 'contenido/portada');
      const boton = await caja('.indice button');
      const grupo = await caja('main form .grupo-campos');
      assert.ok(Math.abs(boton.width - grupo.width) <= 1, `${boton.width} y ${grupo.width}`);
      await medida(1280);
    });

    it('Quitar y Anterior empiezan en el borde de su columna y la paginación respira', async () => {
      await medida(1440);
      const sobra = (selector) =>
        js(
          `const b = document.querySelector(arguments[0]);
           const r = document.createRange();
           r.selectNodeContents(b);
           const fila = b.closest('.acciones');
           const texto = r.getBoundingClientRect(), c = fila.getBoundingClientRect();
           const primero = b.offsetTop > fila.firstElementChild.offsetTop || b === fila.firstElementChild;
           return primero ? Math.min(texto.left - c.left, c.right - texto.right) : 0;`,
          selector,
        );
      await s.abrir('administrador', 'usuarios');
      await s.css('[data-quitar]');
      assert.ok(
        Math.abs(await sobra('[data-quitar]')) <= 1.5,
        `Quitar ${await sobra('[data-quitar]')}`,
      );
      await medida(390, 844);
      await s.abrir('administrador', 'imagenes');
      const anterior = '[data-lista-biblioteca] > .acciones:not([data-pie]) button';
      await s.css(anterior);
      assert.ok(Math.abs(await sobra(anterior)) <= 1.5, `Anterior ${await sobra(anterior)}`);
      const paginas = await caja('[data-lista-biblioteca] > .acciones:not([data-pie])');
      const fotos = await caja('[data-lista-biblioteca] .biblioteca');
      assert.ok(fotos.top - paginas.bottom >= 12, `${fotos.top - paginas.bottom}`);
      await medida(1280);
    });

    it('con la letra grande en el teléfono Historial no toca su borde', async () => {
      await medida(320, 640);
      await s.abrir('administrador', 'contenido/equipo/socio-a');
      await js("document.documentElement.style.fontSize = '175%'");
      const aire = await js(
        `const b = [...document.querySelectorAll('.vistas-editor button')].at(-1);
         const r = document.createRange();
         r.selectNodeContents(b);
         const t = r.getBoundingClientRect(), c = b.getBoundingClientRect();
         return Math.min(t.left - c.left, c.right - t.right);`,
      );
      assert.ok(aire >= 6, `${aire}`);
      await medida(1280);
    });

    it('al guardar el aviso no tapa la vista previa y el lector lo oye una vez', async () => {
      await medida(1440);
      await s.abrir('administrador', 'contenido/areas/familia');
      await s.escribir('#campo-resumen', `Resumen ficticio ${Date.now()}`);
      await s.pulsar('Guardar cambios');
      await s.ver('#avisos', 'Guardado');
      await s.ver('.estado-guardado', 'Guardado');
      const tapa = await js(
        `const a = document.querySelector('#avisos').getBoundingClientRect();
         const p = document.querySelector('.previa-lado').getBoundingClientRect();
         return Math.max(0, Math.min(a.right, p.right) - Math.max(a.left, p.left)) *
           Math.max(0, Math.min(a.bottom, p.bottom) - Math.max(a.top, p.top));`,
      );
      assert.equal(tapa, 0, `el aviso tapa ${tapa} px² de la vista previa`);
      // Tampoco se sienta sobre la navegación.
      const sobreMenu = await js(
        `const a = document.querySelector('#avisos').getBoundingClientRect();
         const m = document.querySelector('#menu-lateral').getBoundingClientRect();
         return Math.max(0, Math.min(a.right, m.right) - Math.max(a.left, m.left));`,
      );
      assert.ok(sobreMenu < 1, `el aviso tapa ${sobreMenu} px del menú`);
      // El aviso ya lo anuncia, así que la línea de estado no lo repite en voz.
      assert.equal(
        await js("return document.querySelector('.estado-guardado').getAttribute('aria-live')"),
        'off',
      );
      await s.escribir('#campo-resumen', 'Otro cambio ficticio');
      await s.ver('.estado-guardado', 'Sin guardar');
      assert.equal(
        await js("return document.querySelector('.estado-guardado').getAttribute('aria-live')"),
        'polite',
      );
      await medida(1280);
    });

    it('con textos sin espacios y cifras largas nada se sale de la pantalla', async () => {
      await s.panel.cambiar('POST', '/api/admin/usuarios', {
        correo: `${LARGO.toLowerCase()}@estudio-ficticio.example`,
        nombre: LARGO,
        rol: 'editor',
      });
      await s.panel.cambiar('POST', '/api/admin/contenido/articulos', {
        datos: {
          titulo: LARGO,
          resumen: '',
          fecha: '2026-12-01',
          autor: '',
          area: '',
          imagen: '',
          video: '',
        },
        cuerpo: '',
        estado: 'borrador',
      });
      for (const ancho of [390, 768, 1440]) {
        await medida(ancho);
        for (const ruta of ['contenido/articulos', 'usuarios', 'reportes']) {
          await s.abrir('administrador', ruta);
          await s.driver.sleep(200);
          assert.equal((await medirDesborde(s.driver)).sobra, 0, `${ruta} a ${ancho}`);
        }
        const cortadas = await js(
          `const lienzo = document.querySelector('.grafico svg').getBoundingClientRect();
           return [...document.querySelectorAll('.grafico svg text')]
             .filter((t) => t.getBoundingClientRect().left < lienzo.left - 0.5)
             .map((t) => t.textContent);`,
        );
        assert.deepEqual(cortadas, [], `eje a ${ancho}`);
      }
      await medida(1280);
    });

    it('nombra las situaciones como las mostrará el sitio', async () => {
      await s.abrir('administrador', 'contenido/areas/familia');
      assert.equal(await s.texto('#titulo-situaciones'), 'Situaciones que mostrará el sitio');
    });
  },
  { sql: SQL },
);

// La red lenta y la medida de saltos solo existen en Chrome.
describe('saltos de contenido en el panel', () => {
  let panel;
  let driver;
  before(async () => {
    panel = await iniciarPanel();
    for (let i = 1; i <= 14; i += 1) {
      await panel.cambiar('POST', '/api/admin/contenido/articulos', {
        datos: {
          titulo: `Artículo ficticio número ${i}`,
          resumen: '',
          fecha: '2026-12-01',
          autor: '',
          area: '',
          imagen: '',
          video: '',
        },
        cuerpo: '',
        estado: 'borrador',
      });
    }
    driver = await abrirNavegador(Browser.CHROME);
    await frenar(driver);
  });
  after(async () => {
    await driver?.quit();
    await panel?.cerrar();
  });

  for (const [ancho, alto] of [
    [390, 844],
    [1440, 900],
  ]) {
    it(`a ${ancho} las listas y el editor no pasan de 0,02`, async () => {
      await fijarTamano(driver, ancho, alto);
      const { css } = manejar(driver);
      for (const ruta of [
        'resumen',
        'contenido/articulos',
        'contenido/areas/familia',
        'imagenes',
        'usuarios',
      ]) {
        await driver.get(`${BASE}/entrar?rol=administrador`);
        await driver.get('about:blank');
        await driver.get(`${BASE}/admin#/${ruta}`);
        await css('main[data-lista="si"]');
        await driver.findElement(By.css('main'));
        const { total, de } = await medirSaltos(driver);
        assert.ok(total <= 0.02, `${ruta}: ${total.toFixed(4)} ${de.join(' | ')}`);
      }
    });
  }
});
