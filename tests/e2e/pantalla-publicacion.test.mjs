// Panel: publicar contra un servicio falso de este equipo, ver el estado cambiar solo, el historial y
// la vuelta a una versión anterior. Los datos son ficticios.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { By } from 'selenium-webdriver';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const BUILD = '0f8fad5b-d9cb-469f-a165-70867728950e';
const CLAVE = 'clave-muy-secreta';
// La consulta automática es cada quince segundos.
const LARGO = 40_000;

let llamadas = 0;
const gancho = createServer((_solicitud, respuesta) => {
  llamadas += 1;
  respuesta.writeHead(200, { 'content-type': 'application/json' });
  respuesta.end(JSON.stringify({ success: true, result: { build_uuid: BUILD } }));
});
await new Promise((listo) => gancho.listen(0, '127.0.0.1', listo));
after(() => gancho.close());

// Solicitudes ficticias anteriores, una de cada estado que no se puede provocar en la prueba.
const antigua = (version, estado, detalle) =>
  `INSERT INTO publicaciones (version, estado, pedida, pedida_por, detalle)
   VALUES (${version}, '${estado}', datetime('now', '-1 day'), 'administrador@estudio.example', '${detalle}');\n\n`;
const sql = [
  antigua(1, 'fallida', '{"motivo":"rechazada"}'),
  antigua(1, 'publicada', `{"build":"${BUILD}","reutilizada":true}`),
].join('');

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'publicación',
  (s) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);
    const sitio = (version) =>
      writeFileSync(join(s.panel.carpeta, 'version.json'), JSON.stringify({ version }));
    const situacion = () => s.panel.leer('/api/admin/publicacion');
    const editarFamilia = async (cuerpo) => {
      const ruta = '/api/admin/contenido/areas/familia';
      const { entrada } = await s.panel.leer(ruta);
      await s.panel.cambiar('PUT', ruta, {
        revision: entrada.revision,
        datos: entrada.datos,
        cuerpo,
      });
    };
    // Cuenta las consultas de estado que hace la pantalla.
    const contar = () =>
      js(
        `window.consultas = 0;
         const pedir = window.fetch;
         window.fetch = (ruta, o) => {
           if (ruta === '/api/admin/publicacion') window.consultas += 1;
           return pedir(ruta, o);
         };`,
      );
    const verLargo = (selector, texto) =>
      s.driver.wait(
        async () => (await s.texto(selector)).includes(texto),
        LARGO,
        `${selector} con ${texto}`,
      );
    const pausa = (ms) => new Promise((listo) => setTimeout(listo, ms));
    let primera;
    // El aviso de la pantalla sale al responder el envío, pero el seguimiento empieza recién cuando
    // la barra consulta y muestra el estado. Si antes se oculta la pestaña o termina la compilación,
    // la pantalla no lo nota. Se comprueba que la barra no lo decía ya, para que la espera valga.
    const enviarYSeguir = async (enviar) => {
      assert.doesNotMatch(await s.texto('#barra-publicacion'), /Publicando/);
      await enviar();
      await s.ver('.avance', 'Publicando');
      await s.ver('#barra-publicacion', 'Publicando');
    };

    it('publica, se pone al día sola sin mover el foco y deja el identificador', async () => {
      await editarFamilia('Primer cambio ficticio.');
      await s.abrir('administrador', 'publicar');
      const antes = llamadas;
      await enviarYSeguir(() => s.pulsar('Publicar ahora'));
      await s.ver('table[data-historial] tbody tr:first-child', 'Pedida');
      assert.equal(llamadas, antes + 1);
      await js("document.querySelector('#menu').focus()");
      primera = (await situacion()).version;
      sitio(primera);
      await verLargo('.avance', 'El sitio está al día.');
      assert.equal(await js('return document.activeElement.id'), 'menu');
      assert.equal(await js("return document.querySelector('.avance').role"), 'status');
      await s.ver('table[data-historial] tbody tr:first-child', 'En línea');
      // El identificador queda plegado hasta que se pide el detalle técnico.
      assert.equal((await s.texto('table[data-historial]')).includes(BUILD), false);
      await s.pulsarElemento(
        await s.css('table[data-historial] tbody tr:first-child details summary'),
      );
      await s.ver('table[data-historial] tbody tr:first-child', BUILD);
      await s.ver('#barra-publicacion', 'El sitio está al día');
      assert.equal((await s.driver.getPageSource()).includes(CLAVE), false);
    });

    it('muestra cada estado con texto y quién pidió solo a quien administra', async () => {
      const tabla = 'table[data-historial]';
      await s.ver(tabla, 'No se pudo pedir');
      await s.ver(tabla, 'El servicio de publicación rechazó la solicitud.');
      assert.equal((await s.texto(tabla)).includes('Cloudflare'), false);
      await js(
        "document.querySelectorAll('[data-historial] details').forEach((d) => (d.open = true))",
      );
      await s.ver(tabla, 'Cloudflare rechazó la solicitud.');
      await s.ver(tabla, 'Ya estaba en cola.');
      await s.ver(tabla, 'administrador@estudio.example');
      await s.abrir('editor', 'publicar');
      await s.ver(tabla, 'No se pudo pedir');
      assert.equal((await s.texto(tabla)).includes('@'), false);
    });

    it('el historial cabe en cualquier ancho y no tiene hallazgos', async () => {
      await s.abrir('administrador', 'publicar');
      for (const ancho of [320, 390, 768, 1024, 1440, 2560]) {
        await fijarTamano(s.driver, ancho, 900);
        assert.deepEqual(await medirDesborde(s.driver), { ancho, sobra: 0 }, `ancho ${ancho}`);
      }
      for (const ancho of [390, 1440]) {
        await fijarTamano(s.driver, ancho, 900);
        assert.deepEqual(await revisarAccesibilidad(s.driver), [], `axe ${ancho}`);
      }
      await fijarTamano(s.driver, 1280, 900);
    });

    it('deja de consultar con la pestaña oculta y al salir de la pantalla', async () => {
      await editarFamilia('Segundo cambio ficticio.');
      await s.abrir('administrador', 'publicar');
      await contar();
      // Publicar consulta dos veces, la pantalla y la barra. Ocultar entre ambas contaría la segunda
      // como hecha con la pestaña oculta.
      await enviarYSeguir(() => s.pulsar('Publicar ahora'));
      const ocultar = (oculta) =>
        js(
          `Object.defineProperty(document, 'hidden', { configurable: true, get: () => arguments[0] });
           document.dispatchEvent(new Event('visibilitychange'));`,
          oculta,
        );
      await ocultar(true);
      const hechas = await js('return window.consultas');
      await pausa(17_000);
      assert.equal(await js('return window.consultas'), hechas);
      // Al volver consulta de inmediato. Fuera de la pantalla no queda nada que redibujar.
      await s.ir('cuenta');
      sitio((await situacion()).version);
      await ocultar(false);
      await verLargo('#barra-publicacion', 'El sitio está al día');
      assert.equal(await s.existe('table[data-historial]'), false);
      const final = await js('return window.consultas');
      await pausa(17_000);
      assert.equal(await js('return window.consultas'), final);
    });

    it('avisa la versión anterior y solo quien administra la repone, confirmando', async () => {
      sitio(primera);
      const aviso = 'El sitio muestra una versión anterior a la última publicada.';
      await s.abrir('editor', 'publicar');
      await s.ver('main', aviso);
      await s.ver('#barra-publicacion', aviso);
      assert.equal(await (await s.css('button[data-publicar]')).isEnabled(), false);
      await s.abrir('administrador', 'publicar');
      const antes = llamadas;
      await s.pulsar('Volver a publicar');
      await s.enDialogo('Cancelar');
      assert.equal(llamadas, antes);
      await enviarYSeguir(async () => {
        await s.pulsar('Volver a publicar');
        await s.enDialogo('Volver a publicar');
      });
      assert.equal(llamadas, antes + 1);
      const { publicada } = await situacion();
      sitio(publicada);
      await verLargo('.avance', 'El sitio está al día.');
      const filas = await s.driver.findElements(By.css('table[data-historial] tbody tr'));
      assert.match(await filas[0].getText(), /En línea/);
    });

    it('recupera el estado tras un corte de la barra sin repetir la publicación', async () => {
      await editarFamilia('Cambio ficticio con corte de red.');
      await s.abrir('administrador', 'publicar');
      await s.ver('#barra-publicacion', 'sin publicar');
      const antes = llamadas;
      // Solo falla la lectura de la barra posterior a la carga de la pantalla.
      await js(`
        const pedir = window.fetch;
        const esperar = window.setTimeout;
        window.setTimeout = (fn, ms, ...args) => esperar(fn, ms === 15000 ? 600 : ms, ...args);
        window.envios = 0;
        let lecturas = 0;
        window.fetch = (ruta, opciones) => {
          if (ruta === '/api/admin/publicar') window.envios++;
          if (window.envios && ruta === '/api/admin/publicacion' && ++lecturas === 2)
            return Promise.reject(new TypeError('Corte ficticio'));
          return pedir(ruta, opciones);
        };
      `);
      await s.pulsar('Publicar ahora');
      await s.ver('#barra-publicacion', 'No pudimos consultar');
      const envios = await js('return window.envios');
      sitio((await situacion()).version);
      await s.driver.wait(
        async () => (await s.texto('.avance')).includes('El sitio está al día.'),
        5000,
        'La pantalla sigue en Publicando',
      );
      await s.ver('#barra-publicacion', 'El sitio está al día');
      assert.equal(await js('return window.envios'), envios);
      assert.equal(llamadas, antes + 1);
    });
  },
  { sql, gancho: `http://127.0.0.1:${gancho.address().port}/deploy_hooks/${CLAVE}` },
);
