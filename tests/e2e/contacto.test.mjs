// Contacto y formulario: lo elegido se ve aparte y se puede quitar, el orden es el mismo en todas
// las páginas y tras enviar la confirmación ocupa el lugar del formulario.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By, Key } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const SITUACION = 'Pensión de alimentos';
const SLUG = 'consulta-familia--pension-de-alimentos';
const LINEA = `Situación: ${SITUACION}\n`;
const ESCRITO = 'Necesito orientación.';
const PAGINAS = ['/contacto', '/areas/familia', '/equipo/socio-a'];

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

function ayudas(obtener) {
  const js = (codigo, ...valores) => obtener().executeScript(codigo, ...valores);
  const el = (selector) => obtener().findElement(By.css(selector));
  const abrir = async (ruta, ancho = 390, alto = 844) => {
    await obtener().get('about:blank');
    await fijarTamano(obtener(), ancho, alto);
    await obtener().get(URL_BASE + ruta);
    await js('return document.fonts.ready.then(() => true)');
    await esperar(100);
  };
  const pulsar = async (selector) => {
    const elemento = await el(selector);
    await js('arguments[0].scrollIntoView({ block: "center", behavior: "instant" })', elemento);
    await elemento.click();
  };
  const resumen = () =>
    js(`return [...document.querySelectorAll('#formulario [data-resumen]')]
      .filter((n) => n.checkVisibility({ visibilityProperty: true }))
      .map((n) => n.innerText.trim());`);
  const visible = (selector) =>
    js(
      `return [...document.querySelectorAll(arguments[0])]
        .filter((n) => n.checkVisibility({ visibilityProperty: true })).length`,
      selector,
    );
  const mensaje = () => js("return document.querySelector('#campo-mensaje').value");
  const contador = () => js("return document.querySelector('#contador').textContent.trim()");
  const whatsapp = () =>
    js(`return [...document.querySelectorAll('a[href^="https://wa.me/"]')]
      .map((a) => new URL(a.href).searchParams.get('text'));`);
  // Guarda lo que el formulario manda y contesta lo que se pida, sin salir del navegador.
  const simular = (cuerpo = { ok: true }, estado = 200, demora = 0) =>
    js(
      `const [cuerpo, estado, demora] = arguments;
       window.enviados = [];
       window.fetch = (_, opciones) => {
         window.enviados.push(JSON.parse(opciones.body));
         return new Promise((listo) => setTimeout(
           () => listo(new Response(JSON.stringify(cuerpo), { status: estado })), demora));
       };`,
      cuerpo,
      estado,
      demora,
    );
  const enviado = () => js('return window.enviados.at(-1)');
  const completar = async (texto = ESCRITO) => {
    await el('#campo-nombre').sendKeys('Persona de ejemplo');
    await el('#campo-correo').sendKeys('persona@example.com');
    if ((await js("return document.querySelector('#campo-tipo').value")) === '') {
      await pulsar('#campo-tipo option[value="familia"]');
    }
    if (texto) await el('#campo-mensaje').sendKeys(texto);
    await pulsar('#campo-consentimiento');
  };
  const confirmado = () =>
    obtener().wait(
      () =>
        js("return document.querySelector('#formulario-contacto').hasAttribute('data-enviado')"),
      8000,
      'no llegó la confirmación',
    );
  return {
    js,
    el,
    abrir,
    pulsar,
    resumen,
    visible,
    mensaje,
    contador,
    whatsapp,
    simular,
    enviado,
    completar,
    confirmado,
  };
}

for (const navegador of NAVEGADORES) {
  describe(`Contacto en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    const {
      js,
      el,
      abrir,
      pulsar,
      resumen,
      visible,
      mensaje,
      contador,
      whatsapp,
      simular,
      enviado,
      completar,
      confirmado,
    } = ayudas(() => driver);
    const conSituacion = async (ancho = 390) => {
      await abrir(`/contacto#${SLUG}`, ancho);
      await driver.wait(async () => (await visible('[data-quitar]')) === 1, 5000);
    };

    it('la situación se lee aparte, con su botón, y el mensaje llega vacío', async () => {
      await conSituacion();
      assert.deepEqual(await resumen(), [`Tu consulta: Familia. ${SITUACION}.`]);
      assert.equal(await mensaje(), '');
      const m = await js(`const caja = (s) => document.querySelector(s).getBoundingClientRect();
        const boton = [...document.querySelectorAll('[data-quitar]')].find((b) => b.checkVisibility());
        return { titulo: caja('#formulario h2').bottom, resumen: boton.parentElement.getBoundingClientRect().top,
          fin: boton.parentElement.getBoundingClientRect().bottom, tipo: caja('#campo-tipo').top,
          alto: boton.getBoundingClientRect().height, texto: boton.textContent.trim() };`);
      assert.ok(m.titulo <= m.resumen && m.fin <= m.tipo, JSON.stringify(m));
      assert.ok(m.alto >= 44, JSON.stringify(m));
      assert.equal(m.texto, 'Quitar situación');
      const max = 1000 - LINEA.length;
      assert.equal(await (await el('#campo-mensaje')).getAttribute('maxlength'), String(max));
      assert.equal(await contador(), `0 de ${max} caracteres`);
    });

    it('sin escribir no se envía la situación y el error del servidor queda junto al mensaje', async () => {
      await conSituacion();
      await completar('');
      await pulsar('#enviar');
      await driver.wait(async () => (await visible('#campo-mensaje-error')) === 1, 8000);
      assert.match(await (await el('#campo-mensaje-error')).getText(), /al menos 10 caracteres/);
      assert.equal(await mensaje(), '');
      // Con menos del mínimo va lo escrito tal cual.
      await simular(
        { ok: false, errores: { mensaje: 'Escribe un mensaje de al menos 10 caracteres.' } },
        400,
      );
      await (await el('#campo-mensaje')).sendKeys('  corto   ');
      await pulsar('#enviar');
      await driver.wait(async () => !!(await enviado()), 5000);
      assert.equal((await enviado()).mensaje, '  corto   ');
    });

    it('con 10 caracteres escritos el envío antepone la situación y no pasa de 1.000', async () => {
      await conSituacion();
      await completar('1234567890');
      await simular({ ok: false, errores: { general: 'Fallo ficticio.' } }, 502);
      await pulsar('#enviar');
      await driver.wait(async () => !!(await enviado()), 5000);
      assert.equal((await enviado()).mensaje, `${LINEA}1234567890`);
      assert.equal(await mensaje(), '1234567890');
      await (await el('#campo-mensaje')).sendKeys('x'.repeat(1100));
      await pulsar('#enviar');
      await driver.wait(async () => (await js('return window.enviados.length')) === 2, 5000);
      assert.equal((await enviado()).mensaje.length, 1000);
    });

    it('quitar la situación, con ratón o teclado, deja el área y pasa al mensaje', async () => {
      for (const modo of ['raton', 'teclado']) {
        await conSituacion();
        const boton = '#formulario [data-area]:target [data-quitar]';
        if (modo === 'raton') await pulsar(boton);
        else await (await el(boton)).sendKeys(Key.ENTER);
        assert.equal(await js('return location.hash'), '', modo);
        assert.equal(await js('return document.activeElement.id'), 'campo-mensaje', modo);
        assert.equal(await js("return document.querySelector('#campo-tipo').value"), 'familia');
        assert.deepEqual(await resumen(), ['Tu consulta: Familia.'], modo);
        assert.equal(await visible('[data-quitar]'), 0);
        assert.match(
          await js("return document.querySelector('#formulario [role=status]').textContent"),
          /situación/i,
        );
        assert.equal(await (await el('#campo-mensaje')).getAttribute('maxlength'), '1000');
        for (const texto of await whatsapp()) {
          assert.match(texto, /Área: Familia/);
          assert.doesNotMatch(texto, /Situación:/);
        }
      }
    });

    it('cambiar de área quita la situación del envío', async () => {
      await conSituacion();
      await completar();
      await pulsar('#campo-tipo option[value="penal"]');
      assert.deepEqual(await resumen(), []);
      await pulsar('#campo-tipo option[value="familia"]');
      assert.deepEqual(await resumen(), ['Tu consulta: Familia.']);
      await simular();
      await pulsar('#enviar');
      await confirmado();
      assert.equal((await enviado()).mensaje, ESCRITO);
    });

    it('en un área, volver atrás en el navegador deja de anunciar la situación', async () => {
      await abrir('/areas/familia');
      await pulsar(`.prosa a[href="#${SLUG}"]`);
      await driver.wait(async () => (await visible('[data-quitar]')) === 1, 5000);
      await driver.navigate().back();
      await driver.wait(async () => (await resumen()).length === 0, 5000, 'quedó el resumen');
      assert.equal(await (await el('#campo-mensaje')).getAttribute('maxlength'), '1000');
      for (const texto of await whatsapp()) assert.doesNotMatch(texto, /Situación:/);
    });

    it('tras enviar, la confirmación reemplaza al formulario y dice qué sigue', async () => {
      for (const ancho of [390, 1440]) {
        for (const ruta of [`/contacto#${SLUG}`, '/areas/familia']) {
          await abrir(ruta, ancho);
          await completar();
          await simular();
          await pulsar('#enviar');
          await confirmado();
          const caso = `${ancho} ${ruta}`;
          assert.equal(await visible('#enviar'), 0, caso);
          assert.equal(await (await el('#enviar')).isEnabled(), false, caso);
          assert.equal(await visible('#formulario-contacto :is(input, select, textarea)'), 0, caso);
          assert.equal(await visible('[data-quitar]'), 0, caso);
          assert.equal(await js('return document.activeElement.id'), 'resultado-formulario', caso);
          const texto = await (await el('#resultado-formulario')).getText();
          assert.match(texto, /Recibimos tu consulta/, caso);
          assert.match(texto, /Qué pasa después de enviar/, caso);
          assert.match(texto, /Revisamos tu consulta/, caso);
          assert.equal(await visible('#resultado-formulario a[href^="https://wa.me/"]'), 1, caso);
          const [arriba, abajo, alto, encabezado] = await js(
            `const r = document.querySelector('#resultado-formulario').getBoundingClientRect();
             return [r.top, r.bottom, innerHeight,
               document.querySelector('body > header').getBoundingClientRect().bottom];`,
          );
          assert.ok(arriba >= encabezado - 1 && abajo <= alto + 1, `${caso} ${arriba} ${abajo}`);
          // axe se mide desde arriba: bajo el encabezado fijo un botón parece más chico.
          await js("scrollTo({ top: 0, behavior: 'instant' })");
          assert.deepEqual(await revisarAccesibilidad(driver), [], caso);

          await pulsar('[data-otra]');
          assert.equal(await js('return document.activeElement.id'), 'campo-tipo', caso);
          assert.equal(await visible('#enviar'), 1, caso);
          assert.equal(await (await el('#enviar')).isEnabled(), true, caso);
          assert.equal(await mensaje(), '', caso);
          assert.equal(await (await el('#campo-nombre')).getAttribute('value'), '', caso);
          assert.equal(await visible('#resultado-formulario [data-caja]'), 0, caso);
        }
      }
    });

    it('la confirmación queda entera a la vista y el bloque se ajusta a su alto', async () => {
      for (const [ancho, alto] of [
        [320, 640],
        [390, 844],
        [768, 1024],
        [1440, 900],
        [2560, 1440],
      ]) {
        for (const ruta of [`/contacto#${SLUG}`, '/areas/familia', '/equipo/socio-a']) {
          await abrir(ruta, ancho, alto);
          await completar();
          await simular({ ok: true }, 200, 900);
          await pulsar('#enviar');
          await confirmado();
          await esperar(400);
          const m = await js(`
            const caja = (n) => n.getBoundingClientRect();
            const r = caja(document.querySelector('#resultado-formulario'));
            const seccion = document.querySelector('#formulario').closest('.consulta');
            const estilo = getComputedStyle(seccion);
            // Lo primero que se ve desde el borde inferior de la confirmación, en cualquier columna.
            let hueco = Infinity;
            for (const n of document.querySelectorAll('main :is(h2,h3,p,li,dt,dd,a,button,iframe), footer p')) {
              const c = caja(n);
              if (n.closest('#resultado-formulario, .sr-only') || c.height < 2) continue;
              if (!n.checkVisibility({ visibilityProperty: true }) || c.bottom <= r.bottom + 1) continue;
              hueco = Math.min(hueco, Math.max(0, c.top - r.bottom));
            }
            return { arriba: r.top, abajo: r.bottom, alto: innerHeight, hueco,
              encabezado: caja(document.querySelector('body > header')).bottom,
              bloque: caja(document.querySelector('#formulario')).height - r.height,
              seccion: parseFloat(estilo.paddingTop),
              foco: document.activeElement.id };`);
          const caso = `${ancho} ${ruta} ${JSON.stringify(m)}`;
          assert.equal(m.foco, 'resultado-formulario', caso);
          assert.ok(m.arriba >= m.encabezado - 1, caso);
          assert.ok(m.abajo <= m.alto + 1 || m.arriba <= m.encabezado + 24, caso);
          assert.ok(Math.abs(m.bloque) <= 1, caso);
          assert.ok(m.hueco <= Math.max(m.seccion, 48) + 1, caso);
        }
      }
    });

    it('los avisos y el resumen tienen el mismo relleno a los lados', async () => {
      for (const ancho of [320, 390, 1440]) {
        await abrir(`/contacto#${SLUG}`, ancho);
        const [avisos, resumen] = await js(
          `return ['[data-avisos]', '#formulario > [data-actual]'].map((s) => {
             const e = getComputedStyle(document.querySelector(s));
             return [parseFloat(e.paddingLeft), parseFloat(e.paddingRight), parseFloat(e.paddingTop)]; });`,
        );
        const caso = `${ancho} ${avisos} ${resumen}`;
        assert.deepEqual(avisos.slice(0, 2), resumen.slice(0, 2), caso);
        assert.ok(avisos[0] >= 12 && resumen[2] >= 8, caso);
      }
    });

    it('en Contacto la última columna llega al borde derecho del contenido', async () => {
      for (const ancho of [1440, 1920, 2560]) {
        await abrir('/contacto', ancho, 1080);
        const [borde, ultima] = await js(
          `const z = document.querySelector('.contacto-zonas');
           return [z.getBoundingClientRect().right - parseFloat(getComputedStyle(z).paddingRight),
             Math.max(...['#datos', '#mas-contacto'].map((s) =>
               document.querySelector(s).getBoundingClientRect().right))];`,
        );
        assert.ok(Math.abs(borde - ultima) <= 1, `${ancho}: ${borde} ${ultima}`);
      }
    });

    it('hay un solo WhatsApp antes del formulario en Contacto, áreas y perfil', async () => {
      for (const ancho of [390, 1440]) {
        for (const ruta of PAGINAS) {
          await abrir(ruta, ancho);
          const antes = await js(`const f = document.querySelector('#formulario-contacto');
            return [...document.querySelectorAll('main a[href^="https://wa.me/"]')]
              .filter((a) => !f.contains(a) && a.checkVisibility() &&
                a.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING).length;`);
          assert.equal(antes, 1, `${ancho} ${ruta}`);
        }
      }
    });

    it('en el teléfono los pasos y los datos van después del formulario', async () => {
      for (const ruta of PAGINAS) {
        await abrir(ruta, 390);
        const [fin, ...despues] = await js(
          `return [document.querySelector('#formulario-contacto').getBoundingClientRect().bottom,
            ...[...document.querySelectorAll('main dl, main [data-pasos]')]
              .filter((n) => n.checkVisibility() && !n.closest('#formulario-contacto'))
              .map((n) => n.getBoundingClientRect().top)];`,
        );
        assert.ok(despues.length >= 2, ruta);
        for (const arriba of despues) assert.ok(arriba >= fin, `${ruta} ${arriba} ${fin}`);
      }
    });

    it('el formulario tiene el mismo orden en todas las páginas', async () => {
      const esperado = [
        'campo-tipo',
        'campo-nombre',
        'medio-correo',
        'medio-telefono',
        'campo-correo',
        'campo-telefono',
        'avisos',
        'campo-mensaje',
        'campo-consentimiento',
        'resultado-formulario',
        'enviar',
      ];
      for (const ruta of ['/', ...PAGINAS]) {
        await abrir(ruta, 1440);
        const orden = await js(
          `return [...document.querySelectorAll(arguments[0])].map((n) => n.id || 'avisos');`,
          [
            ...esperado.filter((id) => id !== 'avisos').map((id) => `#${id}`),
            '[data-avisos]',
          ].join(),
        );
        assert.deepEqual(orden, esperado, ruta);
        const borde = await js(
          "return getComputedStyle(document.querySelector('[data-avisos]')).borderLeftWidth",
        );
        assert.equal(borde, '0px', ruta);
        const bajos = await js(`return [...document.querySelectorAll(
          '#formulario-contacto :is(input:not([type=radio],[type=checkbox]), select, textarea, #enviar)')]
          .filter((n) => n.checkVisibility() && !n.closest('.sr-only'))
          .map((n) => n.getBoundingClientRect().height).filter((alto) => alto < 48);`);
        assert.deepEqual(bajos, [], ruta);
      }
    });

    it('mientras envía el botón no cambia de tamaño', async () => {
      for (const ancho of [390, 1440]) {
        await abrir('/contacto', ancho);
        await completar();
        const caja = () =>
          js(`const r = document.querySelector('#enviar').getBoundingClientRect();
            return [Math.round(r.width), Math.round(r.height)];`);
        const antes = await caja();
        await js('window.fetch = () => new Promise(() => {})');
        await pulsar('#enviar');
        assert.equal(await (await el('#enviar')).getText(), 'Enviando…');
        assert.deepEqual(await caja(), antes, `a ${ancho}`);
      }
    });

    it('al elegir un tema, el resumen y el borde de la tarjeta se ven completos', async () => {
      for (const ancho of [390, 1440]) {
        for (const [ruta, acceso, id] of [
          ['/equipo/socio-a', '.consulta-areas a[href="#consulta-penal"]', 'consulta-penal'],
          ['/areas/familia', `.prosa a[href="#${SLUG}"]`, SLUG],
        ]) {
          await abrir(ruta, ancho);
          await pulsar(acceso);
          await esperar(400);
          const m = await js(
            `const s = (x) => document.querySelector(x).getBoundingClientRect();
             return { encabezado: s('body > header').bottom, tarjeta: s('.consulta-formulario').top,
               resumen: s('#' + arguments[0]).top, fin: s('#' + arguments[0]).bottom, alto: innerHeight };`,
            id,
          );
          const caso = `${ancho} ${ruta} ${JSON.stringify(m)}`;
          assert.ok(m.tarjeta >= m.encabezado && m.resumen >= m.encabezado, caso);
          assert.ok(m.fin <= m.alto, caso);
        }
      }
    });

    it('Contacto reparte tres zonas en pantallas anchas y el título es la tercera parada', async () => {
      for (const ancho of [1920, 2560]) {
        await abrir('/contacto', ancho, 1080);
        const [formulario, datos, mas, pasos] = await js(
          `return ['#formulario', '#datos', '#mas-contacto', 'main [data-pasos]'].map((s) => {
             const c = document.querySelector(s).getBoundingClientRect();
             return { x: c.left, derecha: c.right, y: c.top, ancho: c.width }; });`,
        );
        const caso = JSON.stringify([formulario, datos, mas, pasos]);
        assert.ok(formulario.ancho <= 44 * 16 + 1, caso);
        assert.ok(datos.x >= formulario.derecha && mas.x >= datos.derecha, caso);
        // La columna del medio abre con los pasos y el mapa parte a su misma altura.
        assert.ok(Math.abs(mas.y - pasos.y) <= 1 && Math.abs(datos.x - pasos.x) <= 1, caso);
      }
      for (const [ancho, numero] of [
        [390, false],
        [768, true],
        [1440, true],
      ]) {
        await abrir('/contacto', ancho);
        const m = await js(`const h = document.querySelector('main h1');
          const antes = getComputedStyle(h, '::before');
          return [h.dataset.parada, antes.content !== 'none' && antes.display !== 'none',
            h.getBoundingClientRect().left];`);
        assert.equal(m[0], '3');
        assert.equal(m[1], numero, `a ${ancho}`);
        if (numero)
          assert.ok(
            m[2] <
              (await js(
                "return document.querySelector('#campo-tipo').getBoundingClientRect().left",
              )),
          );
      }
    });

    it('con el texto al 175 % no desborda, ni antes ni después de enviar', async () => {
      for (const ancho of [320, 1440]) {
        await abrir(`/contacto#${SLUG}`, ancho);
        await js("document.documentElement.dataset.texto = '175'");
        assert.equal((await medirDesborde(driver)).sobra, 0, `a ${ancho}`);
        await completar();
        await simular();
        await pulsar('#enviar');
        await confirmado();
        assert.equal((await medirDesborde(driver)).sobra, 0, `confirmado a ${ancho}`);
      }
    });

    if (navegador === Browser.CHROME) {
      const saltos = () =>
        driver.executeAsyncScript(`
          const listo = arguments[arguments.length - 1];
          const vistos = [];
          new PerformanceObserver((lista) => vistos.push(...lista.getEntries()))
            .observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => listo(vistos.filter((s) => !s.hadRecentInput).map((s) => s.value)), 200);`);

      it('llegar con una situación no mueve nada', async () => {
        for (const ancho of [320, 390, 1440, 2560, 320, 390, 1440, 2560]) {
          await abrir(`/contacto#${SLUG}`, ancho);
          await esperar(600);
          assert.deepEqual(await saltos(), [], `a ${ancho}`);
        }
      });
    }
  });
}
