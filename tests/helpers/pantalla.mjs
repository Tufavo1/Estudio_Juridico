// Pruebas de la pantalla del panel: levanta `npm run panel` sobre una base propia y ofrece ayudas
// para manejar el navegador como lo haría una persona.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { By, until } from 'selenium-webdriver';

const PUERTO = Number(process.env.PUERTO_PRUEBAS ?? 4329);
export const BASE = `http://127.0.0.1:${PUERTO}`;
const ESPERA = 15_000;

/**
 * `sql` agrega datos ficticios que la interfaz no puede crear, como mediciones de días pasados.
 * `gancho` es la dirección de un servicio falso de compilación en este equipo.
 */
export async function iniciarPanel({ sql = '', gancho = '' } = {}) {
  const carpeta = mkdtempSync(join(tmpdir(), 'pantalla-'));
  const extra = join(carpeta, 'extra.sql');
  writeFileSync(extra, sql);
  const proceso = spawn(process.execPath, ['scripts/panel.mjs', '--sin-compilar'], {
    env: {
      ...process.env,
      PANEL_PUERTO: String(PUERTO),
      PANEL_CARPETA: carpeta,
      PANEL_SQL: extra,
      PANEL_GANCHO: gancho,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((listo, falla) => {
    proceso.stdout.on('data', (parte) => String(parte).includes('/entrar') && listo());
    proceso.on('exit', () => falla(new Error('El panel local no arrancó.')));
  });

  const pedir = (ruta, rol, opciones = {}) =>
    fetch(BASE + ruta, {
      redirect: 'manual',
      ...opciones,
      headers: { ...(rol && { cookie: `panel_rol=${rol}` }), ...opciones.headers },
    });

  return {
    pedir,
    carpeta,
    async leer(ruta, rol = 'administrador') {
      return (await pedir(ruta, rol)).json();
    },
    async cambiar(metodo, ruta, json, rol = 'administrador') {
      const respuesta = await pedir(ruta, rol, {
        method: metodo,
        body: JSON.stringify(json),
        headers: {
          'content-type': 'application/json',
          origin: BASE,
          'sec-fetch-site': 'same-origin',
          'x-panel': '1',
        },
      });
      const datos = await respuesta.json();
      assert.ok(respuesta.ok, `${metodo} ${ruta}: ${datos.mensaje}`);
      return datos;
    },
    async cerrar() {
      if (proceso.exitCode === null) {
        proceso.removeAllListeners('exit');
        const fin = new Promise((listo) => proceso.on('exit', listo));
        proceso.kill();
        await fin;
      }
      rmSync(carpeta, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}

export function manejar(driver) {
  const css = async (selector) => {
    const elemento = await driver.wait(until.elementLocated(By.css(selector)), ESPERA, selector);
    await driver.wait(until.elementIsVisible(elemento), ESPERA, selector);
    return elemento;
  };
  const existe = async (selector) => (await driver.findElements(By.css(selector))).length > 0;
  const boton = async (texto, dentro = '') => {
    const xpath = `${dentro}//button[normalize-space(.)="${texto}" or @aria-label="${texto}"]`;
    let visible;
    await driver.wait(
      async () => {
        for (const e of await driver.findElements(By.xpath(xpath))) {
          if (await e.isDisplayed().catch(() => false)) visible = e;
        }
        return !!visible;
      },
      ESPERA,
      `botón ${texto}`,
    );
    return visible;
  };
  // Se centra antes de pulsar, para que las barras fijas no tapen el control.
  const pulsarElemento = async (elemento) => {
    await driver.executeScript('arguments[0].scrollIntoView({ block: "center" })', elemento);
    await elemento.click();
  };
  const pulsar = async (texto, dentro) => pulsarElemento(await boton(texto, dentro));
  const enDialogo = (texto) => pulsar(texto, '//dialog[@open]');
  const escribir = async (selector, texto) => {
    const entrada = await css(selector);
    await entrada.clear();
    await entrada.sendKeys(texto);
  };
  const texto = async (selector) => (await css(selector)).getText();
  const ver = (selector, esperado) =>
    driver.wait(
      async () => {
        const elementos = await driver.findElements(By.css(selector));
        const textos = await Promise.all(elementos.map((e) => e.getText().catch(() => '')));
        return textos.some((t) => t.includes(esperado));
      },
      ESPERA,
      `${selector} con ${esperado}`,
    );
  const valor = async (selector) => (await css(selector)).getAttribute('value');
  // Si la pantalla se redibuja justo al leerla, se vuelve a mirar. La condición sigue siendo exigida.
  const esperarQue = (condicion, motivo) =>
    driver.wait(
      () =>
        Promise.resolve(condicion()).catch((falla) => {
          if (falla.name === 'StaleElementReferenceError') return false;
          throw falla;
        }),
      ESPERA,
      motivo,
    );
  const abrir = async (rol, ruta = 'resumen') => {
    await driver.get(`${BASE}/entrar?rol=${rol}`);
    await driver.get('about:blank');
    await driver.get(`${BASE}/admin#/${ruta}`);
    await css('main[data-lista="si"]');
  };
  const ir = async (ruta) => {
    await driver.executeScript('location.hash = arguments[0]', `#/${ruta}`);
    await css('main[data-lista="si"]');
  };
  return {
    driver,
    css,
    existe,
    boton,
    pulsar,
    pulsarElemento,
    enDialogo,
    escribir,
    texto,
    ver,
    valor,
    esperarQue,
    abrir,
    ir,
  };
}

/** Un describe por navegador, cada uno con su base y su ventana. */
export function enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  titulo,
  pruebas,
  opciones,
) {
  for (const navegador of NAVEGADORES) {
    describe(`${titulo} en ${navegador}`, () => {
      const estado = {};
      before(async () => {
        estado.panel = await iniciarPanel(opciones);
        estado.driver = await abrirNavegador(navegador);
        await fijarTamano(estado.driver, 1280, 900);
        Object.assign(estado, manejar(estado.driver));
      });
      after(async () => {
        await estado.driver?.quit();
        await estado.panel?.cerrar();
      });
      pruebas(estado, navegador);
    });
  }
}
