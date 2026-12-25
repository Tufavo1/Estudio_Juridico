// Pruebas de accesibilidad en el navegador sobre todas las páginas compiladas.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { Browser, By, Key } from 'selenium-webdriver';
import { capturar } from '../helpers/captura.mjs';
import { rutasDelSitio } from '../helpers/compilado.mjs';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  revisarAccesibilidad,
  revisarLandmarks,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Complementa a axe-core. Nada de esto reemplaza una revisión con lector de pantalla.
const CONTROLES =
  'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';

// Lista los textos que quedan cortados dentro de una caja que no se desplaza.
// Utilidades para aplicar estilos, emular preferencias y recorrer las páginas.
const RECORTADOS = `
  return [...document.querySelectorAll('body *')]
    .filter((e) => {
      const estilo = getComputedStyle(e);
      // Lo que solo leen los lectores de pantalla está recortado a propósito.
      if (e.closest('[class*=sr-only]') || !e.textContent.trim()) return false;
      const corta = (valor) => valor === 'hidden' || valor === 'clip';
      return (corta(estilo.overflowX) && e.scrollWidth > e.clientWidth + 1) ||
        (corta(estilo.overflowY) && e.scrollHeight > e.clientHeight + 1);
    })
    .map((e) => e.tagName + ' ' + e.textContent.trim().slice(0, 40));`;

// Las hojas construidas por código no las bloquea la política de seguridad.
const aplicarEstilos = (driver, reglas) =>
  driver.executeScript(
    `const hoja = new CSSStyleSheet();
     hoja.replaceSync(arguments[0]);
     document.adoptedStyleSheets = [hoja];`,
    reglas,
  );

const emular = (driver, features) =>
  driver.sendDevToolsCommand('Emulation.setEmulatedMedia', { features });

let detener;
let driver;
let rutas;
before(async () => {
  detener = await iniciarVistaPrevia();
  driver = await abrirNavegador(Browser.CHROME);
  rutas = [...rutasDelSitio(), '/no-existe'];
});
after(async () => {
  await driver?.quit();
  detener?.();
});

async function enCadaPagina(ancho, revisar) {
  await fijarTamano(driver, ancho);
  for (const ruta of rutas) {
    await driver.get(URL_BASE + ruta);
    await revisar(ruta);
  }
}

const sinPerdidas = async (ruta, caso) => {
  assert.equal((await medirDesborde(driver)).sobra, 0, `${ruta} ${caso}: se desborda`);
  assert.deepEqual(await driver.executeScript(RECORTADOS), [], `${ruta} ${caso}: texto cortado`);
};

// En desarrollo Vite puede recargar la página. axe debe inyectarse y correr en un mismo paso.
describe('Revisión con axe', () => {
  it('no depende de que la página se mantenga entre la inyección y la revisión', async () => {
    await driver.get(`${URL_BASE}/`);
    // Cada ejecución corta recarga la página, como haría el servidor de desarrollo.
    const conRecargas = {
      executeScript: async (...args) => {
        await driver.executeScript(...args);
        await driver.navigate().refresh();
      },
      executeAsyncScript: (...args) => driver.executeAsyncScript(...args),
    };
    assert.deepEqual(await revisarAccesibilidad(conRecargas), []);
    assert.deepEqual(await revisarLandmarks(conRecargas), []);
  });
});

// Criterios WCAG que una herramienta automática no cubre sola.
describe('Accesibilidad más allá de axe-core', () => {
  it('1.4.4 el texto al 200 % no desborda ni se corta', async () => {
    for (const ancho of [320, 1280]) {
      await enCadaPagina(ancho, async (ruta) => {
        await driver.executeScript("document.documentElement.style.fontSize = '200%'");
        await sinPerdidas(ruta, `200 % a ${ancho}`);
      });
    }
  });

  it('1.4.12 admite más espacio entre líneas, palabras y letras', async () => {
    await enCadaPagina(320, async (ruta) => {
      await aplicarEstilos(
        driver,
        `* { line-height: 1.5 !important; letter-spacing: 0.12em !important;
             word-spacing: 0.16em !important; }
         p { margin-bottom: 2em !important; }`,
      );
      await sinPerdidas(ruta, 'espaciado');
    });
  });

  it('2.4.3 y 4.1.2 el orden de foco sigue al documento y todo control tiene nombre', async () => {
    await enCadaPagina(1280, async (ruta) => {
      const positivos = await driver.findElements(By.css('[tabindex]:not([tabindex^="-"])'));
      for (const e of positivos) assert.equal(await e.getAttribute('tabindex'), '0', ruta);
      for (const control of await driver.findElements(By.css(CONTROLES))) {
        if (!(await control.isDisplayed())) continue;
        const nombre = (await control.getAccessibleName()).trim();
        assert.ok(nombre, `${ruta}: sin nombre ${await control.getAttribute('outerHTML')}`);
      }
    });
  });

  it('2.4.11 el control con foco nunca queda tapado', async () => {
    for (const ancho of [375, 1280]) {
      await enCadaPagina(ancho, async (ruta) => {
        for (let i = 0; i < 80; i += 1) {
          await driver.actions().sendKeys(Key.TAB).perform();
          const estado = await driver.executeScript(
            `
            const e = document.activeElement;
            if (!e || e === document.body) return null;
            const orden = [...document.querySelectorAll(arguments[0])].indexOf(e);
            const tapado = [...e.getClientRects()].every((r) => {
              const x = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1);
              const y = r.top + r.height / 2;
              const encima = document.elementFromPoint(x, y);
              return !encima || !(e === encima || e.contains(encima) || encima.contains(e));
            });
            return { orden, tapado, html: e.outerHTML.slice(0, 80) };`,
            CONTROLES,
          );
          if (!estado) break;
          assert.equal(estado.tapado, false, `${ruta} ${ancho}: ${estado.html}`);
        }
      });
    }
  });

  it('2.5.8 los objetivos miden al menos 24 px, y 44 px los botones y el menú', async () => {
    await enCadaPagina(375, async (ruta) => {
      const chicos = await driver.executeScript(
        `
        return [...document.querySelectorAll(arguments[0])]
          .filter((e) => {
            // Los enlaces dentro de una oración quedan fuera de la regla.
            if (e.matches('p a, li p a') || e.closest('.sr-only')) return false;
            if (getComputedStyle(e).visibility === 'hidden') return false;
            const objetivo = e.matches('input[type=checkbox]') ? e.closest('label') ?? e : e;
            const r = objetivo.getBoundingClientRect();
            if (r.width <= 1) return false;
            // Una tarjeta agranda su enlace con ::after.
            if (getComputedStyle(e, '::after').position === 'absolute') return false;
            const minimo = e.matches('button, summary, nav a, header a') ? 44 : 24;
            return r.width < minimo || r.height < minimo;
          })
          .map((e) => e.outerHTML.slice(0, 90));`,
        CONTROLES,
      );
      assert.deepEqual(chicos, [], ruta);
    });
  });

  it('las migas dejan el mismo espacio a cada lado de la barra, con 44 px de área táctil', async () => {
    for (const ancho of [375, 1280]) {
      await fijarTamano(driver, ancho);
      for (const ruta of ['/contacto', '/areas/familia', '/equipo/socio-a', '/areas']) {
        await driver.get(URL_BASE + ruta);
        const migas = await driver.executeScript(`
          const texto = (e) => {
            const rango = document.createRange();
            rango.selectNodeContents(e);
            return rango.getBoundingClientRect();
          };
          const pasos = [...document.querySelectorAll('nav[aria-label="Migas de pan"] li')];
          return {
            espacios: pasos.slice(1).map((li, i) => {
              const barra = li.firstElementChild.getBoundingClientRect();
              const antes = texto(pasos[i].lastElementChild);
              const despues = texto(li.lastElementChild);
              return Math.abs(barra.left - antes.right - (despues.left - barra.right));
            }),
            areas: pasos.flatMap((li) => [...li.querySelectorAll('a')]).map((a) => {
              const r = a.getBoundingClientRect();
              return [r.width, r.height];
            }),
          };`);
        assert.ok(migas.espacios.length > 0, ruta);
        for (const diferencia of migas.espacios) {
          assert.ok(diferencia < 1, `${ruta} ${ancho}: difieren ${diferencia}`);
        }
        for (const [w, h] of migas.areas) assert.ok(w >= 44 && h >= 44, `${ruta}: ${w}x${h}`);
      }
    }
  });

  it('1.4.1 la información no depende solo del color', async () => {
    await fijarTamano(driver, 1280);
    // La sección activa del menú, o el botón en /contacto, se distingue por el subrayado y el peso, no solo por el color.
    for (const ruta of ['/areas', '/equipo', '/articulos', '/contacto']) {
      await driver.get(URL_BASE + ruta);
      const actual = await driver.executeScript(`
        const a = document.querySelector('header [aria-current="page"]');
        const s = getComputedStyle(a);
        return [s.textDecorationLine, s.fontWeight];`);
      assert.match(actual[0], /underline/, ruta);
      assert.ok(Number(actual[1]) >= 600, ruta);
    }
    // Los enlaces dentro de un texto llevan subrayado.
    for (const ruta of rutas) {
      await driver.get(URL_BASE + ruta);
      const sinSubrayar = await driver.executeScript(`
        return [...document.querySelectorAll('main p a, footer p a, .prosa a')]
          .filter((a) => !getComputedStyle(a).textDecorationLine.includes('underline'))
          .map((a) => a.outerHTML.slice(0, 80));`);
      assert.deepEqual(sinSubrayar, [], ruta);
    }
    // Los errores del formulario llevan texto e icono.
    await driver.get(`${URL_BASE}/contacto`);
    await driver.findElement(By.id('campo-nombre')).sendKeys(Key.ENTER);
    await driver.wait(
      async () =>
        driver.executeScript(
          "return !document.querySelector('#resultado-formulario [data-caja]:not([hidden])') === false",
        ),
      5000,
    );
    const errores = await driver.executeScript(`
      const campos = [...document.querySelectorAll('[id$="-error"]:not([hidden])')].map((e) => ({
        texto: e.textContent.trim(),
        icono: getComputedStyle(e, '::before').content,
      }));
      const caja = document.querySelector('#resultado-formulario [data-caja]:not([hidden])');
      return { campos, resumen: caja.textContent.trim(), icono: !!caja.querySelector('svg') };`);
    assert.ok(errores.campos.length > 0);
    for (const campo of errores.campos) {
      assert.notEqual(campo.texto, '');
      assert.notEqual(campo.icono, 'none');
    }
    assert.notEqual(errores.resumen, '');
    assert.equal(errores.icono, true);
  });

  it('2.3.3 con movimiento reducido no hay transiciones ni desplazamiento suave', async () => {
    await emular(driver, [{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await enCadaPagina(1280, async (ruta) => {
      const moviles = await driver.executeScript(`
        return [document.documentElement, ...document.querySelectorAll('body *')]
          .filter((e) => {
            const s = getComputedStyle(e);
            const segundos = (v) => Math.max(...v.split(',').map(parseFloat));
            return segundos(s.transitionDuration) > 0.001 ||
              (s.animationName !== 'none' && segundos(s.animationDuration) > 0.001) ||
              s.scrollBehavior === 'smooth';
          })
          .map((e) => e.tagName);`);
      assert.deepEqual(moviles, [], ruta);
    });
    await emular(driver, []);
  });

  it('con colores forzados, los botones conservan un borde que los distinga', async () => {
    await emular(driver, [{ name: 'forced-colors', value: 'active' }]);
    await enCadaPagina(1280, async (ruta) => {
      const sinBorde = await driver.executeScript(`
        return [...document.querySelectorAll('button, .min-h-toque.inline-flex')]
          .filter((e) => e.getClientRects().length > 0)
          .filter((e) => {
            const s = getComputedStyle(e);
            return !s.textDecorationLine.includes('underline') && parseFloat(s.borderTopWidth) === 0;
          })
          .map((e) => e.outerHTML.slice(0, 90));`);
      assert.deepEqual(sinBorde, [], ruta);
    });
    mkdirSync('reports/pruebas', { recursive: true });
    for (const [nombre, ruta] of [
      ['portada', '/'],
      ['contacto', '/contacto'],
    ]) {
      await capturar(
        driver,
        URL_BASE + ruta,
        375,
        `reports/pruebas/colores-forzados-${nombre}.png`,
      );
    }
    await emular(driver, []);
  });
});
