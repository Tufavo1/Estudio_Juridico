// Sitio con datos al límite y sitio sin contenido, en copias del proyecto. Nada se corta ni
// desborda, todo se puede tocar y ninguna página deja a la persona sin salida.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Browser, By } from 'selenium-webdriver';
import { crearCopia } from '../helpers/copia.mjs';
import { escribirExtremos, escribirVacio, RUTAS_EXTREMAS } from '../helpers/extremos.mjs';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const ANCHOS = [320, 390, 768, 1024, 1440, 2560];
const COMUNES = [
  '/',
  '/areas',
  '/equipo',
  '/articulos',
  '/contacto',
  '/privacidad',
  '/aviso-legal',
  '/ingresar',
  '/no-existe',
  '/500',
];

// Texto que se sale de su bloque o queda recortado, y controles chicos para el dedo.
const REVISION = `
const ancho = document.documentElement.clientWidth;
const visible = (e) => e.checkVisibility({ visibilityProperty: true }) &&
  !e.closest('.sr-only, .ingresar-texto, .barra-accion .barra-nombre, [aria-hidden="true"], dialog:not([open]), [popover]');
const nombre = (e) => e.tagName + '.' + String(e.className).slice(0, 30) + ' «' +
  e.textContent.trim().slice(0, 40) + '»';
const cortados = [];
const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
for (let n = textos.nextNode(); n; n = textos.nextNode()) {
  const padre = n.parentElement;
  if (!n.textContent.trim() || padre.closest('option, script, style') || !visible(padre)) continue;
  let bloque = padre;
  while (getComputedStyle(bloque).display.startsWith('inline') && bloque.parentElement) {
    bloque = bloque.parentElement;
  }
  const limite = bloque.getBoundingClientRect();
  // Las cajas que recortan sin desplazamiento no pueden dejar letras fuera.
  const recortes = [];
  for (let c = padre; c && c !== document.body; c = c.parentElement) {
    const s = getComputedStyle(c);
    if (/hidden|clip/.test(s.overflowX + s.overflowY)) recortes.push(c.getBoundingClientRect());
  }
  const rango = document.createRange();
  rango.selectNodeContents(n);
  for (const r of rango.getClientRects()) {
    if (r.width < 2) continue;
    if (r.right > Math.min(limite.right, ancho) + 1.5 || r.left < Math.max(limite.left, 0) - 1.5) {
      cortados.push(nombre(padre));
      break;
    }
    if (recortes.some((c) => r.right > c.right + 1.5 || r.bottom > c.bottom + 1.5)) {
      cortados.push('recorte ' + nombre(padre));
      break;
    }
  }
}
const chicos = [];
for (let e of document.querySelectorAll('a[href], button, summary, input:not([type=hidden]), select, textarea')) {
  if (!visible(e) || e.classList.contains('tarjeta-enlace')) continue;
  if (e.tagName === 'A' && getComputedStyle(e).display === 'inline' &&
    e.parentElement.textContent.trim().length > e.textContent.trim().length + 3) continue;
  if (e.matches('input[type=checkbox], input[type=radio]') && e.labels?.[0]) e = e.labels[0];
  const r = e.getBoundingClientRect();
  if (r.width > 1 && (r.width < 43.5 || r.height < 43.5)) {
    chicos.push(nombre(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
}
return { cortados: cortados.slice(0, 6), chicos: chicos.slice(0, 6) };`;

/** Compila una copia con otro contenido y la sirve mientras duran sus pruebas. */
function conCopia(escribir) {
  const estado = { drivers: new Map() };
  before(async () => {
    estado.copia = crearCopia();
    escribir(estado.copia);
    estado.copia.compilar();
    estado.detener = await iniciarVistaPrevia({ raiz: estado.copia.raiz });
    for (const navegador of NAVEGADORES) {
      estado.drivers.set(navegador, await abrirNavegador(navegador));
    }
  });
  after(async () => {
    for (const driver of estado.drivers.values()) await driver.quit();
    estado.detener?.();
    estado.copia?.eliminar();
  });
  return estado;
}

async function abrir(driver, ruta, ancho, alto = 900) {
  await driver.get('about:blank');
  await fijarTamano(driver, ancho, alto);
  await driver.get(URL_BASE + ruta);
  await driver.executeScript('return document.fonts.ready.then(() => true)');
}

async function revisar(driver, rutas, anchos, texto) {
  const fallos = [];
  for (const ruta of rutas) {
    await abrir(driver, ruta, anchos[0]);
    for (const ancho of anchos) {
      await fijarTamano(driver, ancho, 900);
      if (texto) await driver.executeScript(`document.documentElement.dataset.texto = '175'`);
      const { sobra } = await medirDesborde(driver);
      const { cortados, chicos } = await driver.executeScript(REVISION);
      if (sobra || cortados.length || chicos.length) {
        fallos.push(`${ruta} ${ancho}: ${JSON.stringify({ sobra, cortados, chicos })}`);
      }
    }
  }
  assert.deepEqual(fallos, []);
}

describe('Datos al límite', () => {
  const estado = conCopia(escribirExtremos);
  const rutas = [
    ...COMUNES,
    ...Object.values(RUTAS_EXTREMAS),
    '/contacto#consulta-area-extrema--pension-de-alimentos',
  ];

  for (const navegador of NAVEGADORES) {
    it(`de 320 a 2560 nada desborda, se corta ni queda chico en ${navegador}`, async () => {
      await revisar(estado.drivers.get(navegador), rutas, ANCHOS);
    });

    it(`con el texto al 175 % tampoco en ${navegador}`, async () => {
      await revisar(estado.drivers.get(navegador), rutas, [320, 1440], true);
    });
  }

  it('con un nombre de 60 caracteres el encabezado sigue bajo y el menú en una fila', async () => {
    const driver = estado.drivers.get(Browser.CHROME);
    for (const [ancho, tope] of [
      [390, 112],
      [1440, 112],
      [2560, 112],
    ]) {
      await abrir(driver, '/equipo', ancho);
      const m = await driver.executeScript(`
        const c = (s) => document.querySelector(s).getBoundingClientRect();
        const centro = (s) => c(s).top + c(s).height / 2;
        return { alto: c('body > header').height,
          fila: Math.abs(centro('#accesibilidad-abrir') - centro('.encabezado-fila > a')) };`);
      const caso = `${ancho} ${JSON.stringify(m)}`;
      assert.ok(m.alto <= tope && m.fila <= 2, caso);
    }
  });

  it('en el teléfono más angosto ese encabezado no queda fijo', async () => {
    const driver = estado.drivers.get(Browser.CHROME);
    await abrir(driver, '/equipo', 320, 568);
    const posicion = await driver.executeScript(
      "return getComputedStyle(document.querySelector('body > header')).position",
    );
    assert.equal(posicion, 'static');
  });

  it('no hay problemas graves de accesibilidad en ninguna ruta', async () => {
    const driver = estado.drivers.get(Browser.CHROME);
    for (const ruta of rutas) {
      for (const ancho of [390, 1440]) {
        await abrir(driver, ruta, ancho);
        assert.deepEqual(await revisarAccesibilidad(driver), [], `${ruta} ${ancho}`);
      }
    }
  });
});

describe('Sitio sin contenido ni WhatsApp', () => {
  const estado = conCopia(escribirVacio);

  for (const navegador of NAVEGADORES) {
    it(`cada página se ve completa en ${navegador}`, async () => {
      await revisar(estado.drivers.get(navegador), COMUNES, ANCHOS);
    });

    it(`cada página ofrece una salida y no promete WhatsApp en ${navegador}`, async () => {
      const driver = estado.drivers.get(navegador);
      for (const ruta of COMUNES) {
        await abrir(driver, ruta, 1440);
        const m = await driver.executeScript(`return {
          whatsapp: document.querySelectorAll('a[href^="https://wa.me/"]').length,
          // Los pasos de la portada los escribe el propietario y no se juzgan aquí.
          texto: [...document.querySelectorAll('main > *:not(#como)')].map((n) => n.innerText).join(' '),
          salidas: document.querySelectorAll(
            'main a[href^="/contacto"], main a[href^="mailto:"], main form').length,
        };`);
        assert.equal(m.whatsapp, 0, ruta);
        // Las legales describen el servicio y la de ingreso lleva al panel.
        if (/privacidad|aviso-legal/.test(ruta)) continue;
        assert.doesNotMatch(m.texto, /WhatsApp/, ruta);
        if (ruta !== '/ingresar') assert.ok(m.salidas > 0, ruta);
      }
    });

    it(`sin áreas la portada no numera paradas ni deja la columna de la línea en ${navegador}`, async () => {
      const driver = estado.drivers.get(navegador);
      await abrir(driver, '/', 390, 844);
      const m =
        await driver.executeScript(`const x = (s) => document.querySelector(s).getBoundingClientRect().left;
        return { paradas: document.querySelectorAll('[data-parada]').length,
          titulo: x('#inicio h1'), boton: x('#inicio .hero-acciones a') };`);
      assert.equal(m.paradas, 0);
      assert.ok(Math.abs(m.boton - m.titulo) <= 1, JSON.stringify(m));
    });

    it(`un envío fallido no manda a un WhatsApp que no existe en ${navegador}`, async () => {
      const driver = estado.drivers.get(navegador);
      await abrir(driver, '/contacto', 390, 844);
      await driver.executeScript(`window.fetch = () => Promise.resolve(new Response(
        JSON.stringify({ ok: false }), { status: 502 }));`);
      const boton = await driver.findElement(By.id('enviar'));
      await driver.executeScript(
        'arguments[0].scrollIntoView({ block: "center", behavior: "instant" })',
        boton,
      );
      await boton.click();
      const caja = await driver.findElement(By.id('resultado-formulario'));
      await driver.wait(async () => (await caja.getText()).length > 0, 5000);
      assert.doesNotMatch(await caja.getText(), /WhatsApp/);
    });
  }
});
