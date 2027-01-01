// Pruebas del formulario de contacto en el navegador.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Browser, By, Key, logging, until } from 'selenium-webdriver';
import {
  abrirNavegador,
  ANCHOS,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

const PAGINA = `${URL_BASE}/contacto`;
const MENSAJE = 'Consulta de prueba escrita desde el navegador.';
const CAMPOS = ['nombre', 'correo', 'telefono', 'tipo', 'mensaje', 'consentimiento'];

// Reemplaza la red del navegador para provocar cada estado, y cuenta los envíos.
const RED = {
  pendiente: 'new Promise(() => {})',
  sinConexion: "Promise.reject(new TypeError('Failed to fetch'))",
  fallo:
    "Promise.resolve(new Response(JSON.stringify({ ok: false, errores: { general: 'No pudimos enviar tu consulta. Escríbenos por WhatsApp.' } }), { status: 502 }))",
  rechazo:
    "Promise.resolve(new Response(JSON.stringify({ ok: false, errores: { general: 'No pudimos verificar tu envío. Intenta de nuevo.' } }), { status: 403 }))",
  enviado: 'Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))',
  rara: "Promise.resolve(new Response('<html>', { status: 500 }))",
  caido: "Promise.resolve(new Response('<html>', { status: 503 }))",
  limite: "Promise.resolve(new Response('<html>', { status: 429 }))",
  cupo: "Promise.resolve(Response.json({ ok: false, errores: { general: 'Recibimos muchas consultas. Escríbenos por WhatsApp.' } }, { status: 429 }))",
  larga: "Promise.resolve(new Response('', { status: 413 }))",
  lenta:
    "new Promise((_, no) => opciones.signal.addEventListener('abort', () => no(opciones.signal.reason)))",
};

// Los mismos casos en cada navegador.
for (const navegador of NAVEGADORES) {
  describe(`Formulario en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());
    beforeEach(async () => {
      await fijarTamano(driver, 1280);
      await driver.get(PAGINA);
    });

    // Ayudantes para pulsar, simular la red, completar y esperar el resultado.
    const el = (selector) => driver.findElement(By.css(selector));
    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const pulsar = async (selector) => {
      const elemento = await el(selector);
      await js('arguments[0].scrollIntoView({ block: "center" })', elemento);
      await elemento.click();
    };
    const simular = (caso) =>
      js(`window.envios = 0;
          window.fetch = (ruta, opciones) => { window.envios += 1; return ${RED[caso]}; };`);
    const completar = async ({ consentir = true } = {}) => {
      await el('#campo-nombre').sendKeys('Persona de prueba');
      await el('#campo-correo').sendKeys('persona@example.com');
      await pulsar('#campo-tipo option[value="familia"]');
      await el('#campo-mensaje').sendKeys(MENSAJE);
      if (consentir) await pulsar('#campo-consentimiento');
    };
    const resultado = async (patron) => {
      const caja = await el('#resultado-formulario');
      let visto = '';
      await driver
        .wait(async () => patron.test((visto = await caja.getText())), 8000)
        .catch(() => assert.fail(`sin ${patron}. Se ve: "${visto}"`));
      return caja.getText();
    };
    const enfocado = () => js('return document.activeElement.id');
    const sinProblemas = async () => {
      assert.deepEqual(await revisarAccesibilidad(driver), []);
      for (const ancho of ANCHOS) {
        await fijarTamano(driver, ancho);
        assert.deepEqual(await medirDesborde(driver), { ancho, sobra: 0 });
      }
    };

    it('alterna medios sin enviar el oculto y reúne los avisos antes de aceptar', async () => {
      assert.equal(await el('#campo-telefono').isDisplayed(), false);
      await el('#campo-correo').sendKeys('prueba@ejemplo', Key.TAB);
      assert.match(await el('#campo-correo-error').getText(), /correo válido/);
      await pulsar('#medio-telefono');
      assert.equal(await el('#campo-correo').isDisplayed(), false);
      assert.equal(await el('#campo-telefono').isDisplayed(), true);
      assert.equal(
        await js(
          "return new FormData(document.querySelector('form#formulario-contacto')).has('correo')",
        ),
        false,
      );
      await pulsar('#medio-correo');
      assert.equal(await el('#campo-correo').getAttribute('value'), 'prueba@ejemplo');
      assert.ok(
        await js(`const avisos = document.querySelector('[data-avisos]');
        const va = (a, b) => !!(a.compareDocumentPosition(b) & 4);
        return avisos.textContent.includes('No incluyas detalles privados') &&
          va(document.querySelector('#campo-telefono'), avisos) &&
          va(avisos, document.querySelector('#campo-mensaje'));`),
      );
    });

    it('acepta solo el celular y vuelve al correo después de la simulación', async () => {
      await completar();
      await pulsar('#medio-telefono');
      // Número ficticio para el servicio local simulado.
      await el('#campo-telefono').sendKeys('9 1234', Key.TAB);
      assert.match(await el('#campo-telefono-error').getText(), /celular chileno/);
      await el('#campo-telefono').sendKeys(Key.END, ' 5678');
      assert.equal(await el('#campo-telefono-error').isDisplayed(), false);
      await pulsar('#enviar');
      await resultado(/simulación/);
      assert.equal(await el('#medio-correo').isSelected(), true);
      assert.equal(await el('#campo-telefono').isEnabled(), false);
      assert.equal(await el('#campo-correo').isEnabled(), true);
    });

    it('si falta el celular seleccionado, enfoca el campo visible y enlaza su error', async () => {
      await pulsar('#campo-tipo option[value="familia"]');
      await el('#campo-nombre').sendKeys('Persona ficticia');
      await pulsar('#medio-telefono');
      await pulsar('#enviar');
      await resultado(/Revisa/);
      assert.equal(await enfocado(), 'campo-telefono');
      assert.equal(
        await js("return document.querySelector('#resultado-formulario li a').hash"),
        '#campo-telefono',
      );
      assert.match(
        await el('#campo-telefono').getAttribute('aria-describedby'),
        /campo-contacto-error/,
      );
    });

    it('en el teléfono, WhatsApp y el formulario son lo primero', async () => {
      await fijarTamano(driver, 375, 667);
      await driver.get(PAGINA);
      const [whatsapp, tipo, datos] = await js(`
        const caja = (s) => document.querySelector(s).getBoundingClientRect();
        return [caja('main a[href^="https://wa.me/"]'), caja('#campo-tipo'), caja('#datos')]
          .map((c) => ({ arriba: c.top, abajo: c.bottom }));`);
      assert.ok(whatsapp.abajo <= 667, `WhatsApp termina en ${whatsapp.abajo}`);
      assert.ok(tipo.abajo <= 667, `el primer campo termina en ${tipo.abajo}`);
      assert.ok(datos.arriba > tipo.abajo);
      assert.match(await el('main h1 + p').getText(), /formulario/);
    });

    it('en escritorio usa dos columnas', async () => {
      // La segunda columna abre con lo que pasa después, que va primero en el código.
      const [formulario, datos] = await js(`
        return ['#formulario', 'main [data-pasos]'].map((s) => document.querySelector(s).getBoundingClientRect())
          .map((c) => ({ izquierda: c.left, derecha: c.right, arriba: c.top }));`);
      assert.ok(datos.izquierda >= formulario.derecha);
      assert.ok(Math.abs(datos.arriba - formulario.arriba) < 2);
    });

    it('PE-10 la casilla viene desmarcada y sin marcarla no se envía', async () => {
      assert.equal(await el('#campo-consentimiento').isSelected(), false);
      await completar({ consentir: false });
      await pulsar('#enviar');
      await resultado(/Acepta la política de privacidad/);
      assert.equal(await enfocado(), 'campo-consentimiento');
      assert.equal(await el('#campo-mensaje').getAttribute('value'), MENSAJE);
    });

    it('PE-13 el aviso se ve antes del botón, y también que no se envía nada', async () => {
      const texto = await js(`
        const boton = document.querySelector('#enviar');
        return [...document.querySelectorAll('#formulario-contacto p')]
          .filter((p) => p.offsetParent && p.compareDocumentPosition(boton) & 4)
          .map((p) => p.textContent).join(' ');`);
      assert.match(texto, /no crea una relación abogado-cliente/);
      assert.match(texto, /No incluyas detalles privados/);
      // El aviso debe ser cierto con el envío activo y sin él.
      assert.match(
        texto.replace(/\s+/g, ' '),
        /Si el envío está activo, la consulta la recibe Dinovance, que desarrolla el sitio, y no el Estudio/,
      );
    });

    it('dice al empezar qué hay que completar, y el grupo de contacto lo conserva', async () => {
      const [primero, leyenda, descripcion] = await js(`
        const grupo = document.querySelector('#formulario-contacto fieldset');
        const id = grupo.getAttribute('aria-describedby');
        return [document.querySelector('#formulario p[id="formulario-indicaciones"]')?.textContent.trim(),
          grupo.querySelector('legend').textContent.trim(),
          id && document.getElementById(id).textContent.trim()];`);
      const frase =
        'Completa todos los campos. Para responderte basta con un correo o un teléfono.';
      assert.equal(primero.replace(/\s+/g, ' '), frase);
      assert.equal(descripcion.replace(/\s+/g, ' '), frase);
      assert.equal(leyenda, 'Cómo responderte: correo o teléfono');
    });

    it('al corregir un campo se retira su error, sin mover el foco ni tocar los demás', async () => {
      await pulsar('#enviar');
      await resultado(/Revisa/);
      const lineas = () =>
        js(
          "return [...document.querySelectorAll('#resultado-formulario li a')].map((a) => a.hash)",
        );
      const visible = (id) => el(`#campo-${id}-error`).isDisplayed();
      const invalido = (id) => el(`#campo-${id}`).getAttribute('aria-invalid');
      const antes = await lineas();
      assert.ok(antes.includes('#campo-nombre') && antes.includes('#campo-correo'));

      await el('#campo-nombre').sendKeys('Pe');
      assert.equal(await visible('nombre'), false);
      assert.equal(await invalido('nombre'), null);
      assert.equal((await lineas()).includes('#campo-nombre'), false);
      assert.equal(await enfocado(), 'campo-nombre');
      assert.equal(await visible('mensaje'), true);
      assert.equal(await invalido('mensaje'), 'true');
      assert.doesNotMatch(
        (await el('#campo-nombre').getAttribute('aria-describedby')) ?? '',
        /-error/,
      );

      // El error del par se quita al escribir en cualquiera de los dos.
      await pulsar('#medio-telefono');
      await el('#campo-telefono').sendKeys('9');
      assert.equal(await visible('contacto'), false);
      assert.equal(await invalido('correo'), null);
      assert.equal(await invalido('telefono'), null);

      await pulsar('#campo-tipo option[value="familia"]');
      await el('#campo-mensaje').sendKeys('a');
      await pulsar('#campo-consentimiento');
      assert.deepEqual(await lineas(), []);
      assert.equal(await (await el('#resultado-formulario')).getText(), '');
    });

    it('ayuda a escribir y esconde el campo trampa', async () => {
      for (const [campo, autocompletar] of [
        ['nombre', 'name'],
        ['correo', 'email'],
        ['telefono', 'tel'],
      ]) {
        assert.equal(await el(`#campo-${campo}`).getAttribute('autocomplete'), autocompletar);
      }
      assert.equal(await el('#campo-telefono').getAttribute('inputmode'), 'tel');
      assert.equal(await el('#campo-correo').getAttribute('inputmode'), 'email');
      await el('#campo-mensaje').sendKeys('Hola');
      assert.match(await el('#contador').getText(), /^4 de 1\.000/);
      const trampa = await el('input[name="sitio_web"]');
      assert.equal(await trampa.getAttribute('tabindex'), '-1');
      assert.equal(
        await js('return Boolean(arguments[0].closest("[aria-hidden=true]"))', trampa),
        true,
      );
      const ancho =
        'return arguments[0].closest("[aria-hidden=true]").getBoundingClientRect().width';
      assert.ok((await js(ancho, trampa)) <= 1);
    });

    it('PE-11 cada error aparece junto a su campo, con resumen y foco en el primero', async () => {
      await pulsar('#enviar');
      const resumen = await resultado(/Revisa/);
      assert.match(resumen, /nombre/);
      assert.equal(await enfocado(), 'campo-tipo');
      for (const campo of ['nombre', 'tipo', 'mensaje', 'consentimiento']) {
        const control = await el(`#campo-${campo}`);
        const error = await el(`#campo-${campo}-error`);
        assert.equal(await control.getAttribute('aria-invalid'), 'true', campo);
        assert.match(await control.getAttribute('aria-describedby'), new RegExp(`${campo}-error`));
        assert.ok((await error.isDisplayed()) && (await error.getText()), campo);
      }
      assert.match(await el('#campo-contacto-error').getText(), /un correo o un teléfono/);
      const orden = await js(
        "return [...document.querySelectorAll('#resultado-formulario li a')].map((a) => a.hash)",
      );
      assert.deepEqual(orden, [
        '#campo-tipo',
        '#campo-nombre',
        '#campo-correo',
        '#campo-mensaje',
        '#campo-consentimiento',
      ]);
      for (const campo of ['correo', 'telefono']) {
        const control = await el(`#campo-${campo}`);
        assert.equal(await control.getAttribute('aria-invalid'), 'true', campo);
        assert.match(await control.getAttribute('aria-describedby'), /campo-contacto-error/);
      }
      await sinProblemas();
    });

    it('un envío que sale de verdad no dice que sea una simulación', async () => {
      await completar();
      await simular('enviado');
      await pulsar('#enviar');
      const texto = await resultado(/Recibimos tu consulta/);
      assert.doesNotMatch(texto, /simulación/);
      assert.match(texto, /Te responderemos con los datos que dejaste/);
    });

    it('PE-12 un envío válido confirma la simulación y limpia el formulario', async () => {
      await completar();
      await pulsar('#enviar');
      assert.match(await resultado(/simulación/), /no llegó al Estudio ni se guardó/);
      assert.equal(await enfocado(), 'resultado-formulario');
      for (const campo of CAMPOS.slice(0, 5)) {
        assert.equal(await el(`#campo-${campo}`).getAttribute('value'), '', campo);
      }
      assert.equal(await el('#campo-consentimiento').isSelected(), false);
      // El formulario queda oculto tras la confirmación, así que el contador se lee del documento.
      assert.match(await el('#contador').getAttribute('textContent'), /^\s*0 de/);
      assert.equal(await el('#enviar').isDisplayed(), false);
      await sinProblemas();
    });

    it('mientras envía avisa, conserva el foco y no repite el envío', async () => {
      await completar();
      await simular('pendiente');
      const boton = await el('#enviar');
      await js('arguments[0].scrollIntoView({ block: "center" })', boton);
      await driver.actions().doubleClick(boton).perform();
      await boton.sendKeys(Key.ENTER, Key.ENTER);
      await el('#campo-nombre').sendKeys(Key.ENTER);
      assert.equal(await js('return window.envios'), 1);
      assert.equal(await boton.getText(), 'Enviando…');
      assert.equal(await boton.getAttribute('aria-disabled'), 'true');
      await js('arguments[0].focus()', boton);
      assert.equal(await enfocado(), 'enviar');
      await sinProblemas();
    });

    for (const [caso, patron] of [
      ['sinConexion', /No hay conexión/],
      ['fallo', /No pudimos enviar tu consulta/],
      ['rechazo', /No pudimos verificar/],
      ['rara', /servicio no está disponible/],
      ['caido', /servicio no está disponible/],
      ['limite', /demasiadas solicitudes/],
      ['cupo', /Recibimos muchas consultas/],
      ['larga', /demasiado largo/],
      ['lenta', /tardó demasiado/],
    ]) {
      it(`ante ${caso} conserva los datos y ofrece WhatsApp`, async () => {
        await completar();
        await js("document.querySelector('#formulario-contacto').dataset.limite = '300'");
        await simular(caso);
        await pulsar('#enviar');
        await resultado(patron);
        assert.equal(await enfocado(), 'resultado-formulario');
        const enlace = await el('#resultado-formulario a[href^="https://wa.me/"]');
        assert.equal(await enlace.isDisplayed(), true);
        assert.equal(await el('#campo-mensaje').getAttribute('value'), MENSAJE);
        assert.equal(await el('#enviar').getText(), 'Enviar consulta');
        assert.equal(await el('#enviar').getAttribute('aria-disabled'), null);
        await sinProblemas();
      });
    }

    it('tras un 503 se puede reintentar sin escribir de nuevo', async () => {
      await completar();
      await simular('caido');
      await pulsar('#enviar');
      await resultado(/servicio no está disponible/);
      await simular('enviado');
      await pulsar('#enviar');
      await resultado(/Recibimos tu consulta/);
      assert.equal(await js('return window.envios'), 1);
    });

    it('PE-27 la política de privacidad abre desde el formulario sin perder lo escrito', async () => {
      await el('#campo-nombre').sendKeys('Persona');
      const original = await driver.getWindowHandle();
      await pulsar('#formulario-contacto a[href="/privacidad"]');
      await driver.wait(async () => (await driver.getAllWindowHandles()).length === 2, 5000);
      const nueva = (await driver.getAllWindowHandles()).find((v) => v !== original);
      await driver.switchTo().window(nueva);
      await driver.wait(until.urlIs(`${URL_BASE}/privacidad`), 5000);
      await driver.close();
      await driver.switchTo().window(original);
      assert.equal(await el('#campo-nombre').getAttribute('value'), 'Persona');
    });
  });

  // Sin JavaScript queda el aviso con la alternativa.
  describe(`Formulario sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true });
    });
    after(() => driver?.quit());

    it('no se puede escribir en él y se ofrece WhatsApp', async () => {
      await driver.get(PAGINA);
      assert.equal(await driver.findElement(By.id('formulario-contacto')).isDisplayed(), false);
      const alternativa = await driver.findElement(By.id('sin-formulario'));
      assert.match(await alternativa.getText(), /necesita JavaScript/);
      const enlace = await alternativa.findElement(By.css('a[href^="https://wa.me/"]'));
      assert.equal(await enlace.isDisplayed(), true);
    });
  });
}

// El envío no viola la política de contenido (CSP).
describe('Formulario y política de contenido', () => {
  let driver;
  before(async () => {
    driver = await abrirNavegador(Browser.CHROME);
  });
  after(() => driver?.quit());

  it('envía sin violar la política', async () => {
    await driver.get(PAGINA);
    await driver.findElement(By.id('campo-nombre')).sendKeys('Persona', Key.ENTER);
    const caja = await driver.findElement(By.id('resultado-formulario'));
    await driver.wait(until.elementTextMatches(caja, /Revisa/), 8000);
    const mensajes = await driver.manage().logs().get(logging.Type.BROWSER);
    assert.deepEqual(
      mensajes.filter((m) => /Content Security Policy|Refused to/i.test(m.message)),
      [],
    );
  });
});
