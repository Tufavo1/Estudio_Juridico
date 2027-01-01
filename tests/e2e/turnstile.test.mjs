// El formulario con Turnstile de punta a punta: sitio compilado con una clave pública de mentira,
// el Worker compilado, y el script, la verificación y el correo falsos. Nada sale a la red.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare';
import { Browser, By } from 'selenium-webdriver';
import ScriptManager from 'selenium-webdriver/bidi/scriptManager.js';
import { SITIO } from '../../src/lib/sitio.ts';
import { crearCopia } from '../helpers/copia.mjs';
import {
  abrirNavegador,
  ANCHOS,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { URL_BASE } from '../helpers/servidor.mjs';

const CLAVE_PUBLICA = 'clave-publica-falsa';
const HOSTNAME = new URL(SITIO.url).hostname;
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

// Lo que reciben los servicios falsos. Cada token sirve una sola vez, como en el real.
const visto = { tokens: [], correos: 0, rechazar: false };
const red = async (solicitud) => {
  if (solicitud.url.endsWith('/siteverify')) {
    const { response } = await solicitud.json();
    const repetido = visto.tokens.includes(response);
    visto.tokens.push(response);
    const success = !repetido && !visto.rechazar && response.startsWith('token-');
    return Response.json({ success, hostname: HOSTNAME, action: 'contacto' });
  }
  if (solicitud.url === 'https://api.resend.com/emails') visto.correos += 1;
  return Response.json({ id: 'correo-falso' });
};

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

let copia;
let trabajador;
let servidor;
before(async () => {
  copia = crearCopia();
  copia.compilar({ PUBLIC_TURNSTILE_CLAVE_SITIO: CLAVE_PUBLICA });
  const salida = copia.ruta('.cloudflare/output/v1/workers/default');
  const bundle = join(salida, 'bundle');
  const modulos = readdirSync(bundle, { recursive: true })
    .filter((archivo) => archivo.endsWith('.mjs'))
    .sort((a, b) => (b === 'entry.mjs') - (a === 'entry.mjs'));
  trabajador = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          modules: modulos.map((a) => ({ type: 'ESModule', path: join(bundle, a) })),
          modulesRoot: bundle,
          compatibilityDate: '2026-12-01',
          bindings: {
            RESEND_API_KEY: 'clave-falsa',
            CORREO_DESTINO: 'destino@example.com',
            TURNSTILE_SECRETO: 'secreto-falso-de-prueba',
          },
          serviceBindings: {
            ASSETS: () => Response.json({ tipos: ['familia'], whatsapp: null }),
          },
          outboundService: red,
        },
      ],
    }),
  );
  // Sirve las páginas compiladas y entrega el envío al Worker.
  servidor = createServer(async (pedido, respuesta) => {
    const { pathname } = new URL(pedido.url, URL_BASE);
    if (pathname === '/api/contacto') {
      const partes = [];
      for await (const parte of pedido) partes.push(parte);
      const contestada = await trabajador.dispatchFetch(URL_BASE + pathname, {
        method: pedido.method,
        headers: {
          origin: pedido.headers.origin ?? '',
          'content-type': pedido.headers['content-type'] ?? '',
        },
        body: Buffer.concat(partes),
      });
      respuesta.writeHead(contestada.status, { 'Content-Type': 'application/json' });
      respuesta.end(await contestada.text());
      return;
    }
    const archivo = extname(pathname) ? pathname : `${pathname}.html`;
    try {
      const cuerpo = readFileSync(join(salida, 'assets', archivo));
      respuesta.writeHead(200, { 'Content-Type': TIPOS[extname(archivo)] ?? 'image/*' });
      respuesta.end(cuerpo);
    } catch {
      respuesta.writeHead(404).end();
    }
  });
  await new Promise((listo) => servidor.listen(Number(new URL(URL_BASE).port), '127.0.0.1', listo));
});
after(async () => {
  servidor?.close();
  servidor?.closeAllConnections();
  await trabajador?.dispose();
  copia?.eliminar();
});

// Reemplaza el script de Cloudflare antes de que corra la página: anota que se pidió y entrega un
// widget de mentira. El modo guardado permite simular un bloqueador o una verificación sin terminar.
const FALSO = `() => {
  const estado = { pedidos: [], opciones: null, emitidos: [], reinicios: 0 };
  window.__turnstile = estado;
  const emitir = () => setTimeout(() => {
    if (localStorage.getItem('modo-turnstile') === 'pendiente') return;
    const token = 'token-' + Math.random().toString(36).slice(2);
    estado.emitidos.push(token);
    estado.opciones.callback(token);
  }, 50);
  const original = HTMLHeadElement.prototype.append;
  HTMLHeadElement.prototype.append = function (...nodos) {
    const [nodo] = nodos;
    if (!nodo?.src?.startsWith('https://challenges.cloudflare.com/')) {
      return original.apply(this, nodos);
    }
    estado.pedidos.push(nodo.src);
    setTimeout(() => {
      if (localStorage.getItem('modo-turnstile') === 'bloqueado') {
        nodo.dispatchEvent(new Event('error'));
        return;
      }
      window.turnstile = {
        render(hueco, opciones) {
          estado.opciones = opciones;
          hueco.textContent = 'Verificación falsa de prueba';
          emitir();
          return 'widget-falso';
        },
        reset() {
          estado.reinicios += 1;
          emitir();
        },
      };
      nodo.dispatchEvent(new Event('load'));
    }, 50);
  };
}`;

async function abrirConFalso(navegador) {
  const driver = await abrirNavegador(navegador);
  if (navegador === Browser.CHROME) {
    await driver.sendDevToolsCommand('Page.addScriptToEvaluateOnNewDocument', {
      source: `(${FALSO})()`,
    });
  } else {
    const guiones = await ScriptManager(await driver.getWindowHandle(), driver);
    await guiones.addPreloadScript(FALSO);
  }
  return driver;
}

for (const navegador of NAVEGADORES) {
  describe(`Formulario con Turnstile en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirConFalso(navegador);
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const el = (selector) => driver.findElement(By.css(selector));
    const pulsar = async (selector) => {
      const elemento = await el(selector);
      await js('arguments[0].scrollIntoView({ block: "center" })', elemento);
      await elemento.click();
    };
    const abrir = async (modo = '', ancho = 1280) => {
      await fijarTamano(driver, ancho);
      await driver.get(`${URL_BASE}/contacto`);
      await js('localStorage.setItem("modo-turnstile", arguments[0])', modo);
      await driver.get(`${URL_BASE}/contacto`);
    };
    const espera = async (selector, patron) => {
      let texto = '';
      await driver
        .wait(async () => patron.test((texto = await (await el(selector)).getText())), 8000)
        .catch(() => assert.fail(`sin ${patron}. Se ve: "${texto}"`));
    };
    const estado = (patron) => espera('#verificacion [role="status"]', patron);
    const resultado = (patron) => espera('#resultado-formulario', patron);
    const completar = async () => {
      await el('#campo-nombre').sendKeys('Persona de prueba');
      await el('#campo-correo').sendKeys('persona@example.com');
      await pulsar('#campo-tipo option[value="familia"]');
      await el('#campo-mensaje').sendKeys('Consulta de prueba escrita desde el navegador.');
      await pulsar('#campo-consentimiento');
    };
    const mensaje = async () => (await el('#campo-mensaje')).getAttribute('value');
    // Posición del botón dentro del formulario, para ver que nada se mueve.
    const lugarDelBoton = () =>
      js(`const caja = (s) => document.querySelector(s).getBoundingClientRect().top;
        return Math.round(caja('#enviar') - caja('#formulario-contacto'));`);

    beforeEach(() => Object.assign(visto, { tokens: [], correos: 0, rechazar: false }));

    it('no lleva pase simulado y no pide nada a Cloudflare hasta usar el formulario', async () => {
      await abrir();
      const formulario = await el('#formulario-contacto');
      assert.equal(await formulario.getAttribute('data-pase'), null);
      assert.equal(await formulario.getAttribute('data-turnstile'), CLAVE_PUBLICA);
      await driver.sleep(400);
      assert.deepEqual(await js('return window.__turnstile.pedidos'), []);
      const antes = await lugarDelBoton();

      await pulsar('#campo-nombre');
      await estado(/Verificación lista/);
      assert.deepEqual(await js('return window.__turnstile.pedidos'), [SCRIPT]);
      const opciones = await js(`const o = window.__turnstile.opciones;
        return [o.sitekey, o.action, o.language, o.size, o['response-field']];`);
      assert.deepEqual(opciones, [CLAVE_PUBLICA, 'contacto', 'es', 'flexible', false]);
      assert.equal(await lugarDelBoton(), antes);
      assert.equal(await js('return document.activeElement.id'), 'campo-nombre');
      assert.match(await (await el('#verificacion')).getText(), /programas automáticos/);
      assert.deepEqual(await revisarAccesibilidad(driver), []);
      for (const ancho of ANCHOS) {
        await fijarTamano(driver, ancho);
        assert.deepEqual(await medirDesborde(driver), { ancho, sobra: 0 });
      }
    });

    it('en una pantalla angosta usa el tamaño compacto', async () => {
      await abrir('', 320);
      await pulsar('#campo-nombre');
      await estado(/Verificación lista/);
      assert.equal(await js('return window.__turnstile.opciones.size'), 'compact');
    });

    it('pide un token nuevo para cada envío', async () => {
      await abrir();
      for (const vez of [1, 2]) {
        // Tras confirmar se vuelve al formulario antes de escribir otra consulta.
        if (vez === 2) await pulsar('#resultado-formulario [data-otra]');
        await completar();
        await estado(/Verificación lista/);
        await pulsar('#enviar');
        await resultado(/Recibimos tu consulta/);
        await driver.wait(
          async () => (await js('return window.__turnstile.emitidos.length')) === vez + 1,
          5000,
        );
      }
      assert.equal(visto.correos, 2);
      assert.equal(new Set(visto.tokens).size, 2);
      assert.equal(await js('return window.__turnstile.reinicios'), 2);
    });

    it('si el token vence lo dice, no envía y sirve el renovado', async () => {
      await abrir();
      await completar();
      await estado(/Verificación lista/);
      await js("window.__turnstile.opciones['expired-callback']()");
      await estado(/venció/);
      await pulsar('#enviar');
      await resultado(/verificación todavía no termina/);
      assert.equal(visto.correos, 0);
      assert.deepEqual(visto.tokens, []);
      assert.match(await mensaje(), /desde el navegador/);
      await js("window.__turnstile.opciones.callback('token-renovado')");
      await pulsar('#enviar');
      await resultado(/Recibimos tu consulta/);
      assert.equal(visto.correos, 1);
    });

    it('si el servidor rechaza el token conserva lo escrito y pide otro', async () => {
      await abrir();
      await completar();
      await estado(/Verificación lista/);
      visto.rechazar = true;
      await pulsar('#enviar');
      await resultado(/No pudimos verificar/);
      assert.equal(visto.correos, 0);
      assert.equal(await js('return window.__turnstile.reinicios'), 1);
      assert.match(await mensaje(), /desde el navegador/);
      assert.ok(await (await el('#resultado-formulario a[href^="https://wa.me/"]')).isDisplayed());
    });

    it('con el script bloqueado lo explica, ofrece WhatsApp y no pierde lo escrito', async () => {
      await abrir('bloqueado');
      await completar();
      await estado(/No se pudo cargar la verificación/);
      assert.ok(await (await el('#verificacion a[href^="https://wa.me/"]')).isDisplayed());
      const pedidos = () => js('return window.__turnstile.pedidos.length');
      assert.equal(await pedidos(), 1);
      await pulsar('#enviar');
      await resultado(/No se pudo cargar la verificación/);
      assert.equal(await pedidos(), 2);
      assert.equal(await js('return document.activeElement.id'), 'resultado-formulario');
      assert.ok(await (await el('#resultado-formulario a[href^="https://wa.me/"]')).isDisplayed());
      assert.equal(visto.correos, 0);
      assert.match(await mensaje(), /desde el navegador/);
      // Se revisa desde arriba: el encabezado fijo tapa lo que quede bajo él según el desplazamiento,
      // y eso se contaría como un control demasiado chico.
      await js("window.scrollTo({ top: 0, behavior: 'instant' })");
      assert.deepEqual(await revisarAccesibilidad(driver), []);
    });

    it('la política dice que la verificación está activa y cuándo se carga', async () => {
      await driver.get(`${URL_BASE}/privacidad`);
      const texto = await js('return document.querySelector("main").textContent');
      assert.match(texto.replace(/\s+/g, ' '), /recién cuando empiezas a usar el formulario/);
      assert.doesNotMatch(texto, /verificación es simulada|todavía no está activa en el sitio/);
    });
  });
}
