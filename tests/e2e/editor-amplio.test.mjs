// Panel: en monitores grandes el editor muestra el formulario y su vista previa lado a lado.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Key } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const ATAQUE = '<img src=x onerror="window.__xss=1">';
const RUTA = 'contenido/articulos/articulo-de-ejemplo-1';
// Texto ficticio largo, para que la vista previa tenga que desplazarse por dentro.
const LARGO = Array.from({ length: 30 }, (_, i) => `Párrafo ficticio número ${i + 1}.`).join(
  '\n\n',
);

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'editor amplio',
  (s, navegador) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);
    const activo = () => js('return document.activeElement.id');
    const visible = (selector) =>
      js('return !!document.querySelector(arguments[0])?.getClientRects().length', selector);
    const botonPrevia = () =>
      js(
        `return [...document.querySelectorAll('.vistas-editor button')]
           .filter((b) => b.getClientRects().length)
           .map((b) => b.textContent.trim())
           .filter((t) => t !== 'Historial')[0] ?? ''`,
      );
    const caja = (selector) =>
      js('return document.querySelector(arguments[0]).getBoundingClientRect().toJSON()', selector);
    const ancho = async (medida) => {
      await fijarTamano(s.driver, medida, 900);
      // La pantalla se acomoda al aviso de la consulta de medios, que llega un instante después.
      await s.driver.sleep(150);
    };
    const abrir = async (ruta = RUTA, rol = 'editor') => {
      await ancho(1920);
      await s.abrir(rol, ruta);
    };

    before(async () => {
      const api = `/api/admin/${RUTA}`;
      const { entrada } = await s.panel.leer(api);
      await s.panel.cambiar('PUT', api, {
        revision: entrada.revision,
        datos: entrada.datos,
        cuerpo: LARGO,
      });
    });

    it('registra cuánto del ancho ocupa el editor', async () => {
      await abrir();
      for (const medida of [1920, 2560]) {
        await ancho(medida);
        const m = await js(
          `const main = document.querySelector('main');
           const e = getComputedStyle(main);
           const util = main.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight);
           const cajas = [...main.querySelectorAll('.grupo-campos, .previa')]
             .filter((x) => x.getClientRects().length)
             .map((x) => x.getBoundingClientRect());
           return {
             util,
             vista: main.querySelector('.vista').getBoundingClientRect().width,
             usado: Math.max(...cajas.map((c) => c.right)) - Math.min(...cajas.map((c) => c.left)),
           };`,
        );
        const parte = (v) => `${Math.round(v)} px (${Math.round((v / m.util) * 100)} %)`;
        console.log(
          `${navegador} ${medida}: útil ${Math.round(m.util)} px, vista ${parte(m.vista)}, ocupado ${parte(m.usado)}`,
        );
      }
    });

    it('a 1920 px se ven a la vez, sin solaparse, sin desbordar y sin faltas', async () => {
      await abrir();
      assert.equal(await visible('form'), true);
      assert.equal(await visible('#vista-previa'), true);
      assert.equal(await botonPrevia(), '');
      const campos = await caja('form .grupo-campos');
      const previa = await caja('#vista-previa');
      assert.ok(previa.left >= campos.right, `previa ${previa.left}, campos ${campos.right}`);
      assert.ok(campos.width <= 44 * 16 + 1, `campos ${campos.width}`);
      const barra = await caja('.acciones-editor');
      assert.ok(barra.right <= previa.left, `barra ${barra.right}, previa ${previa.left}`);
      for (const medida of [1600, 1920, 2560]) {
        await ancho(medida);
        assert.equal(await visible('#vista-previa'), true, `${medida}`);
        assert.deepEqual(await medirDesborde(s.driver), { ancho: medida, sobra: 0 });
      }
      await ancho(1920);
      assert.deepEqual(await revisarAccesibilidad(s.driver), []);
    });

    it('refleja lo escrito sin mover el foco ni el cursor', async () => {
      await abrir();
      const titulo = await s.css('#campo-titulo');
      await s.escribir('#campo-titulo', 'Título ficticio');
      await js('arguments[0].setSelectionRange(2, 2)', titulo);
      await titulo.sendKeys('XY');
      await s.ver('#vista-previa h2', 'TíXYtulo ficticio');
      assert.equal(await activo(), 'campo-titulo');
      assert.equal(await js('return document.activeElement.selectionStart'), 4);
      assert.equal(
        await js("return !!document.querySelector('#vista-previa').closest('[aria-live]')"),
        false,
      );
      await s.escribir('#campo-resumen', ATAQUE);
      await s.ver('#vista-previa .bajada', 'onerror');
      assert.equal(await s.existe('#vista-previa img[src="x"]'), false);
      assert.equal(await js('return window.__xss ?? 0'), 0);
      assert.equal(await activo(), 'campo-resumen');
    });

    it('sigue a los botones que cambian datos sin escribir', async () => {
      await abrir();
      await s.escribir('#campo-cuerpo', 'frase');
      await s.ver('#vista-previa p', 'frase');
      await js("document.querySelector('#campo-cuerpo').setSelectionRange(0, 5)");
      await s.pulsar('Negrita');
      await s.ver('#vista-previa strong', 'frase');
      await s.escribir('#campo-cuerpo', 'otra');
      await (await s.css('#campo-cuerpo')).sendKeys(Key.chord(Key.CONTROL, 'a'));
      await (await s.css('#campo-cuerpo')).sendKeys(Key.chord(Key.CONTROL, 'i'));
      await s.esperarQue(() => s.existe('#vista-previa em'), 'cursiva por atajo');
      if (await s.existe('#vista-previa img')) {
        await s.pulsar('Quitar imagen');
        await s.esperarQue(async () => !(await s.existe('#vista-previa img')), 'sin imagen');
      }
      await s.pulsar('Elegir imagen');
      await s.pulsarElemento(await s.css('dialog[open] button[data-ruta]'));
      await s.esperarQue(() => s.existe('#vista-previa img'), 'imagen elegida');
    });

    it('en la portada sigue al agregar, ordenar y quitar', async () => {
      await abrir('contenido/portada', 'administrador');
      const preguntas = () =>
        js("return [...document.querySelectorAll('#vista-previa h4')].map((h) => h.textContent)");
      const antes = await preguntas();
      await s.pulsar('Agregar a Preguntas frecuentes');
      const i = antes.length;
      await s.escribir(`#campo-preguntas-${i}-pregunta`, '¿Pregunta ficticia?');
      await s.esperarQue(async () => (await preguntas()).length === i + 1, 'agregada');
      await s.pulsar(`Subir Preguntas frecuentes ${i + 1}`);
      await s.esperarQue(
        async () => (await preguntas())[i - 1] === '¿Pregunta ficticia?',
        'ordenada',
      );
      await s.pulsar(`Quitar Preguntas frecuentes ${i}`);
      await s.esperarQue(
        async () => !(await preguntas()).includes('¿Pregunta ficticia?'),
        'quitada',
      );
    });

    it('la vista previa queda fija, se recorre con teclado y conserva su desplazamiento', async () => {
      await abrir();
      await s.escribir('#campo-cuerpo', LARGO);
      await s.ver('#vista-previa', 'número 30');
      const zona = await s.css('.previa-lado');
      assert.equal(await zona.getAttribute('tabindex'), '0');
      await js('arguments[0].focus()', zona);
      await zona.sendKeys(Key.PAGE_DOWN);
      await s.esperarQue(
        async () => (await js('return arguments[0].scrollTop', zona)) > 0,
        'desplazamiento con teclado',
      );
      await s.driver.sleep(400);
      await js('arguments[0].scrollTop = 300', zona);
      await s.escribir('#campo-titulo', 'Otro título ficticio');
      await s.ver('#vista-previa h2', 'Otro título ficticio');
      assert.equal(await js('return arguments[0].scrollTop', zona), 300);
      await js('scrollTo(0, document.documentElement.scrollHeight)');
      const fija = await caja('.previa-lado');
      const barra = await caja('.barra');
      assert.ok(fija.top >= barra.bottom, `previa ${fija.top}, barra ${barra.bottom}`);
      assert.ok(fija.bottom <= 900 && fija.top < 200, `previa ${fija.top} a ${fija.bottom}`);
    });

    for (const medida of [1280, 390]) {
      it(`a ${medida} px sigue el botón y al cambiar de ancho no se pierde lo escrito`, async () => {
        await abrir();
        await s.escribir('#campo-titulo', `Sin guardar ${medida}`);
        await ancho(medida);
        assert.equal(await visible('form'), true);
        assert.equal(await visible('#vista-previa'), false);
        assert.equal(await botonPrevia(), 'Vista previa');
        assert.equal(await s.valor('#campo-titulo'), `Sin guardar ${medida}`);
        await s.pulsar('Vista previa');
        await s.ver('#vista-previa h2', `Sin guardar ${medida}`);
        assert.equal(await visible('form'), false);
        assert.equal(await botonPrevia(), 'Volver a editar');
        await ancho(1920);
        assert.equal(await visible('form'), true);
        assert.equal(await visible('#vista-previa'), true);
        assert.equal(await botonPrevia(), '');
        assert.equal(await s.valor('#campo-titulo'), `Sin guardar ${medida}`);
        await ancho(medida);
        assert.equal(await botonPrevia(), 'Vista previa');
        // El aviso de cambios sin guardar sigue vigente.
        await js('location.hash = "#/resumen"');
        await s.ver('dialog[open]', 'sin guardar');
        await s.enDialogo('Salir sin guardar');
        await s.ver('h1', 'Resumen');
        await ancho(1920);
      });
    }

    it('quien solo mira también la ve al lado', async () => {
      await abrir(RUTA, 'lector');
      assert.equal(await visible('form'), true);
      assert.equal(await visible('#vista-previa'), true);
      assert.deepEqual(await revisarAccesibilidad(s.driver), []);
    });
  },
);
