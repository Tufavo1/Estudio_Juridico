// Panel: menú de cuenta, salida, sesión vencida, cuenta sin acceso y la página de ingreso.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
  revisarLandmarks,
} from '../helpers/navegador.mjs';
import { BASE, enCadaNavegador } from '../helpers/pantalla.mjs';

const SALIDA = '/cdn-cgi/access/logout?returnTo=';

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'sesión',
  (s) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);
    const botonCuenta = () => s.css('#cuenta-boton');
    const abierto = async () => (await botonCuenta()).getAttribute('aria-expanded');
    const cerrarSesion = async () => {
      await (await botonCuenta()).click();
      await s.pulsarElemento(await s.css('#cuenta-menu a[data-salir]'));
    };
    const enUrl = (parte) =>
      s.esperarQue(async () => (await s.driver.getCurrentUrl()).includes(parte), parte);
    const dialogos = () =>
      s.driver.findElements(By.css('dialog[open][data-sesion]')).then((d) => d.length);
    const vencer = () => s.driver.manage().deleteCookie('panel_rol');

    it('el menú de cuenta dice quién entró y se cierra de las tres formas', async () => {
      await fijarTamano(s.driver, 1440, 900);
      await s.abrir('lector', 'resumen');
      assert.equal(await abierto(), 'false');
      await (await botonCuenta()).click();
      assert.equal(await abierto(), 'true');
      for (const texto of ['Persona ficticia lector', 'lector@estudio.example', 'Lector']) {
        await s.ver('#cuenta-menu', texto);
      }
      await s.css('#cuenta-menu a[href="#/cuenta"]');
      const salida = await (await s.css('#cuenta-menu a[data-salir]')).getAttribute('href');
      assert.ok(salida.includes(`${SALIDA}${encodeURIComponent(`${BASE}/ingresar#salida`)}`));
      assert.deepEqual(await revisarAccesibilidad(s.driver), []);
      assert.deepEqual(await revisarLandmarks(s.driver), []);
      await s.driver.actions().sendKeys(Key.ESCAPE).perform();
      assert.equal(await abierto(), 'false');
      assert.equal(await js('return document.activeElement.id'), 'cuenta-boton');
      await (await botonCuenta()).click();
      await (await s.css('h1')).click();
      assert.equal(await abierto(), 'false');
      // Con el teclado: al salir el foco del menú, se cierra.
      await (await botonCuenta()).sendKeys(Key.ENTER);
      for (let i = 0; i < 3; i += 1) await s.driver.actions().sendKeys(Key.TAB).perform();
      assert.equal(await abierto(), 'false');
    });

    it('dice que el ingreso es simulado y en el teléfono no desborda', async () => {
      await s.ver('.barra', 'Ingreso simulado');
      await fijarTamano(s.driver, 320, 800);
      await s.ver('.barra', 'Ingreso simulado');
      await (await botonCuenta()).click();
      assert.deepEqual(await medirDesborde(s.driver), { ancho: 320, sobra: 0 });
      const caja = await (await s.css('#cuenta-menu')).getRect();
      assert.ok(caja.x >= 0 && caja.x + caja.width <= 320, `${caja.x} ${caja.width}`);
      await fijarTamano(s.driver, 1440, 900);
    });

    it('con cambios sin guardar, salir pide confirmación', async () => {
      await s.abrir('editor', 'contenido/areas/familia');
      await s.escribir('#campo-resumen', 'Sin guardar');
      await cerrarSesion();
      await s.ver('dialog[open]', 'sin guardar');
      await s.enDialogo('Seguir editando');
      assert.equal(await s.valor('#campo-resumen'), 'Sin guardar');
      await cerrarSesion();
      await s.enDialogo('Salir sin guardar');
      await enUrl('/ingresar#salida');
    });

    it('al salir avisa, y atrás, entrar directo o pedir datos no muestran nada', async () => {
      await s.abrir('editor', 'resumen');
      await cerrarSesion();
      await enUrl('/ingresar#salida');
      await s.ver('#salida', 'Cerraste la sesión');
      assert.deepEqual(await s.driver.manage().getCookies(), []);
      await s.driver.navigate().back();
      await enUrl('/entrar');
      assert.equal(await s.existe('#principal'), false);
      await s.driver.get(`${BASE}/admin`);
      await enUrl('/entrar');
      const api = await js(
        `return fetch('/api/admin/resumen', { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
           .then(async (r) => [r.status, r.headers.get('cache-control'), Object.keys(await r.json()).sort()])`,
      );
      assert.deepEqual(api, [401, 'no-store', ['mensaje', 'ok']]);
    });

    it('no guarda en caché la pantalla ni los datos', async () => {
      for (const ruta of ['/admin', '/api/admin/sesion', '/api/admin/resumen']) {
        for (const rol of ['editor', '']) {
          const respuesta = await s.panel.pedir(ruta, rol);
          assert.equal(respuesta.headers.get('cache-control'), 'no-store', `${ruta} ${rol}`);
        }
      }
    });

    it('si el navegador devuelve la página guardada, la vuelve a pedir', async () => {
      await s.abrir('editor', 'resumen');
      await vencer();
      await js("window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))");
      await enUrl('/entrar');
    });

    it('al vencer la sesión avisa una sola vez y no borra lo escrito', async () => {
      await s.abrir('editor', 'contenido/areas/familia');
      await s.escribir('#campo-resumen', 'Texto que no se pierde');
      await vencer();
      await s.pulsar('Guardar cambios');
      await s.ver('dialog[open]', 'Sesión terminada');
      const volver = await s.css('dialog[open] a[href="/admin"]');
      assert.equal(await volver.getAttribute('target'), '_blank');
      assert.equal(await volver.getAttribute('rel'), 'noopener');
      await js("document.querySelector('.acciones-editor button').click()");
      await s.driver.sleep(500);
      assert.equal(await dialogos(), 1);
      await s.enDialogo('Seguir aquí');
      assert.equal(await dialogos(), 0);
      assert.equal(await s.valor('#campo-resumen'), 'Texto que no se pierde');
    });

    it('lo mismo si llega una página en vez de datos', async () => {
      await s.abrir('editor', 'contenido/areas/familia');
      await js("window.fetch = () => Promise.resolve(new Response('<html>Ingresa</html>'))");
      await s.pulsar('Guardar cambios');
      await s.ver('dialog[open]', 'Sesión terminada');
    });

    it('una cuenta suspendida ve acceso denegado, qué hacer y cómo salir', async () => {
      await s.abrir('editor', 'contenido/areas/familia');
      const suspender = (estado) =>
        s.panel.cambiar('PATCH', '/api/admin/usuarios', {
          correo: 'editor@estudio.example',
          estado,
        });
      await suspender('suspendido');
      try {
        await s.escribir('#campo-resumen', 'Sigue aquí');
        await s.pulsar('Guardar cambios');
        await s.ver('dialog[open]', 'Acceso denegado');
        await s.ver('dialog[open]', 'administra');
        await s.css(`dialog[open] a[href^="${SALIDA}"]`);
        await s.enDialogo('Seguir aquí');
        assert.equal(await s.valor('#campo-resumen'), 'Sigue aquí');
        await s.driver.get(`${BASE}/admin`);
        await s.ver('h1', 'Sin acceso al panel');
        await s.css(`a[href^="${SALIDA}"]`);
        const fondo = await (await s.css('a.boton.principal')).getCssValue('background-color');
        assert.match(fondo, /^rgba?\(20, 35, 63/);
        assert.deepEqual(await revisarAccesibilidad(s.driver), []);
      } finally {
        await suspender('activo');
      }
    });

    it('la página de ingreso explica cómo entrar y no pide ningún dato', async () => {
      await s.driver.get(`${BASE}/ingresar`);
      await s.ver('h1', 'Acceso privado');
      assert.equal(await s.existe('input:not([type="checkbox"]), textarea, form[action]'), false);
      for (const texto of ['correo autorizado', 'y un código', 'nunca pide tu contraseña']) {
        await s.ver('main', texto);
      }
      assert.doesNotMatch(await s.texto('main'), /Cloudflare/);
      assert.equal(await s.existe('meta[name="robots"][content="noindex"]'), true);
      assert.equal((await s.driver.findElements(By.css('main a[href="/admin"]'))).length, 1);
      const aviso = await s.driver.findElement(By.id('salida'));
      assert.equal(await aviso.isDisplayed(), false);
      await s.driver.get(`${BASE}/ingresar?salida=Texto+inventado#otro`);
      assert.doesNotMatch(await s.texto('body'), /Texto inventado|Cerraste la sesión/);
      for (const ancho of [320, 1440]) {
        await fijarTamano(s.driver, ancho, 900);
        await s.driver.get(`${BASE}/ingresar#salida`);
        await s.ver('#salida', 'Cerraste la sesión');
        assert.deepEqual(await medirDesborde(s.driver), { ancho, sobra: 0 });
        assert.deepEqual(await revisarAccesibilidad(s.driver), [], `${ancho}`);
        assert.deepEqual(await revisarLandmarks(s.driver), [], `${ancho}`);
      }
      await s.driver.get(`${BASE}/`);
      const enlace = await s.css('header a.ingresar');
      assert.equal(await enlace.getAttribute('href'), `${BASE}/ingresar`);
    });
  },
);
