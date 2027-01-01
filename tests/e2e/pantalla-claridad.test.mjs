// Panel: quien entra de vez en cuando sabe en qué estado está cada cosa, si guardó y qué se
// publicará. Todos los datos son ficticios.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const BUILD = '0f8fad5b-d9cb-469f-a165-70867728950e';
const SQL = `INSERT INTO publicaciones (version,estado,pedida,pedida_por,detalle)
   VALUES (1,'fallida','2026-12-20 13:50:00','administrador@estudio.example',
   '{"motivo":"rechazada"}'),
   (1,'publicada','2026-12-20 14:00:00','administrador@estudio.example','{"build":"${BUILD}"}');`;
const AREA = '/api/admin/contenido/areas';

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'claridad',
  (s) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);
    const medida = async (ancho, alto = 900) => {
      await fijarTamano(s.driver, ancho, alto);
      // La pantalla se acomoda un instante después de cambiar el ancho.
      await s.driver.sleep(150);
    };
    const insignia = (slug) => s.texto(`tr[data-slug="${slug}"] .insignia`);
    const visible = (selector) =>
      js('return !!document.querySelector(arguments[0])?.getClientRects().length', selector);

    before(async () => {
      const { entrada } = await s.panel.leer(`${AREA}/familia`);
      await s.panel.cambiar('PUT', `${AREA}/familia`, {
        revision: entrada.revision,
        datos: { ...entrada.datos, resumen: 'Cambio ficticio.' },
        cuerpo: entrada.cuerpo,
      });
      const copia = await s.panel.cambiar('POST', `${AREA}/familia/duplicar`, {});
      await s.panel.cambiar('POST', `${AREA}/familia-copia/estado`, {
        revision: copia.entrada.revision,
        estado: 'publicado',
      });
      const penal = await s.panel.leer(`${AREA}/penal`);
      await s.panel.cambiar('POST', `${AREA}/penal/estado`, {
        revision: penal.entrada.revision,
        estado: 'oculto',
      });
    });

    it('da un solo estado legible en la lista, en el editor y en el resumen', async () => {
      await medida(1280);
      await s.abrir('administrador', 'contenido/areas');
      assert.equal(await insignia('familia'), 'Cambios sin publicar');
      assert.equal(await insignia('familia-copia'), 'Nueva, sin publicar');
      assert.equal(await insignia('penal'), 'Oculto, se quita al publicar');
      assert.equal(await insignia('area-no-publicada'), 'Oculto');
      const porFila = await js(
        "return [...document.querySelectorAll('tbody tr')].map((f) => f.querySelectorAll('.insignia').length)",
      );
      assert.ok(
        porFila.every((n) => n === 1),
        String(porFila),
      );
      assert.ok((await s.texto('main tbody')).includes('En el sitio'));
      assert.doesNotMatch(await s.texto('main tbody'), /Publicado/);
      await s.ir('contenido/areas/familia');
      assert.equal(await s.texto('.titulo-pantalla .insignia'), 'Cambios sin publicar');
      await s.ir('contenido/portada');
      assert.equal(await s.texto('.titulo-pantalla .insignia'), 'En el sitio');
      await s.ir('resumen');
      const resumen = await s.texto('main');
      assert.match(resumen, /En el sitio/);
      assert.match(resumen, /Por publicar/);
      assert.doesNotMatch(resumen, /Publicados?\b/);
    });

    it('explica las viñetas y muestra en vivo las situaciones que saldrían', async () => {
      await s.abrir('administrador', 'contenido/areas/familia');
      await s.ver(
        'main form',
        'Cada viñeta de la primera lista aparece en el sitio como una situación que lleva a la consulta.',
      );
      const salen = () =>
        js("return [...document.querySelectorAll('#situaciones li')].map((l) => l.textContent)");
      await s.escribir(
        '#campo-cuerpo',
        ['Presentación ficticia.', '', '- **Divorcio** de común acuerdo.', '- Pensión'].join('\n'),
      );
      await s.esperarQue(async () => (await salen()).length === 2, 'dos situaciones');
      assert.deepEqual(await salen(), ['Divorcio de común acuerdo', 'Pensión']);
      await s.escribir('#campo-cuerpo', 'Sin lista.');
      await s.esperarQue(async () => (await salen()).length === 0, 'sin situaciones');
      await s.ver('#situaciones', 'no sale ninguna');
      await s.escribir('#campo-cuerpo', ['- Una', '', '## Documentos', '', '- Cédula'].join('\n'));
      await s.esperarQue(async () => (await salen()).join() === 'Una', 'solo la primera lista');
      await s.ver('#situaciones', 'no cuentan');
    });

    it('al guardar dice Guardando y después Guardado sin cambiar de tamaño', async () => {
      await s.abrir('administrador', 'contenido/areas/area-no-publicada');
      await s.ver('.estado-guardado', 'Guardar no publica');
      await s.escribir('#campo-resumen', 'Otro resumen ficticio');
      await s.ver('.estado-guardado', 'Sin guardar');
      await js(
        `const original = window.fetch;
         window.fetch = async (ruta, o) => {
           if (o?.method === 'PUT') await new Promise((l) => setTimeout(l, 1500));
           return original(ruta, o);
         };`,
      );
      const boton = await s.css('.acciones-editor button');
      const antes = await boton.getRect();
      await s.pulsarElemento(boton);
      const durante = await s.css('.acciones-editor button[aria-busy="true"]');
      assert.equal(await durante.getText(), 'Guardando…');
      const tamano = await durante.getRect();
      assert.deepEqual(
        [Math.round(tamano.width), Math.round(tamano.height)],
        [Math.round(antes.width), Math.round(antes.height)],
      );
      await s.ver('.acciones-editor button', 'Guardado');
      assert.equal(await s.existe('.acciones-editor [aria-busy]'), false);
      // Al volver a escribir, el botón recupera su nombre.
      await s.escribir('#campo-resumen', 'Un resumen ficticio más');
      assert.ok(await s.boton('Guardar cambios'));
    });

    it('la portada tiene índice a cada sección, al lado o plegado', async () => {
      await medida(1440);
      await s.abrir('administrador', 'contenido/portada');
      const titulos = await js(
        "return [...document.querySelectorAll('main form .grupo-campos h2')].map((h) => h.textContent)",
      );
      const enlaces = await js(
        "return [...document.querySelectorAll('.indice a')].map((a) => a.textContent)",
      );
      assert.deepEqual(enlaces, titulos);
      const [indice, form] = await js(
        `return ['.indice', 'main form'].map((q) =>
           document.querySelector(q).getBoundingClientRect().toJSON())`,
      );
      assert.ok(indice.right <= form.left, `índice ${indice.right}, formulario ${form.left}`);
      await s.pulsarElemento((await s.driver.findElements(By.css('.indice a'))).at(-1));
      assert.equal(await js('return document.activeElement.textContent'), 'Preguntas frecuentes');
      assert.match(await s.driver.getCurrentUrl(), /contenido\/portada$/);
      const arriba = await js(
        "return document.querySelector('.indice').getBoundingClientRect().top",
      );
      assert.ok(arriba >= 0 && arriba < 200, `índice a ${arriba}`);

      await medida(390, 844);
      await s.abrir('administrador', 'contenido/portada');
      assert.equal(await visible('.indice a'), false);
      const abrir = await s.css('.indice button');
      assert.equal(await abrir.getAttribute('aria-expanded'), 'false');
      await abrir.click();
      assert.equal(await abrir.getAttribute('aria-expanded'), 'true');
      await (await s.css('.indice a:nth-of-type(1), .indice li:nth-child(3) a')).click();
      assert.equal(await visible('.indice a'), false);
      await s.pulsar('Agregar a Cómo trabajamos');
      const rotulos = await s.texto('main form');
      assert.match(rotulos, /Valor 1/);
      assert.match(rotulos, /Nombre del paso/);
      assert.doesNotMatch(rotulos, /Valores 1/);
      await medida(1280);
    });

    it('cada casilla es una fila de 44 px que se puede pulsar entera', async () => {
      await medida(390, 844);
      await s.abrir('administrador', 'contenido/equipo/socio-a');
      const { filas, caja } = await js(
        `const caja = document.querySelector('#campo-areas');
         return {
           caja: caja.getBoundingClientRect().width,
           filas: [...caja.querySelectorAll('label')].map((l) => {
             const r = l.getBoundingClientRect();
             return { alto: r.height, ancho: r.width, forma: getComputedStyle(l).display };
           }),
         };`,
      );
      for (const fila of filas) {
        assert.ok(fila.alto >= 44 && fila.ancho >= caja - 1, JSON.stringify(fila));
        assert.equal(fila.forma, 'flex');
      }
      const fila = await s.css('#campo-areas label');
      const marcada = () => js("return document.querySelector('#campo-areas input').checked");
      const antes = await marcada();
      await js('arguments[0].scrollIntoView({ block: "center" })', fila);
      const { width } = await fila.getRect();
      await s.driver
        .actions()
        .move({ origin: fila, x: Math.floor(width / 2) - 4 })
        .click()
        .perform();
      assert.equal(await marcada(), !antes);
      await medida(1280);
    });

    it('deja la jerga y los identificadores plegados como detalle técnico', async () => {
      const PROVEEDOR = /Builds|Cloudflare|0f8fad5b|rama principal/;
      await s.abrir('administrador', 'publicar');
      await s.ver('[data-historial]', 'rechazó la solicitud');
      for (const ruta of ['publicar', 'usuarios']) {
        await s.ir(ruta);
        assert.doesNotMatch(await s.texto('main'), PROVEEDOR, ruta);
        const plegados = await js(
          "return [...document.querySelectorAll('main details')].map((d) => [d.querySelector('summary').textContent, d.open])",
        );
        assert.ok(plegados.length > 0, ruta);
        assert.ok(
          plegados.every(([rotulo, abierto]) => rotulo === 'Detalle técnico' && !abierto),
          JSON.stringify(plegados),
        );
      }
    });

    it('lo desactivado se ve atenuado y sin fondo de selección', async () => {
      await s.abrir('administrador', 'contenido/equipo');
      const [fondo, color, pintura] = await js(
        `const b = document.querySelector('.flechas button:disabled');
         const e = getComputedStyle(b);
         return [e.backgroundColor, e.color,
           getComputedStyle(document.documentElement).getPropertyValue('--arena')];`,
      );
      assert.ok(pintura, 'sin paleta');
      assert.equal(fondo, 'rgba(0, 0, 0, 0)');
      assert.equal(color, 'rgb(107, 115, 133)');
    });

    it('la ayuda de imágenes no promete una lectura que el sitio no hace', async () => {
      await s.abrir('editor', 'imagenes');
      const texto = await s.texto('.subidor');
      assert.doesNotMatch(texto, /voz alta/);
      assert.match(texto, /las fotos acompañan al texto/);
    });

    it('a 1440 la vista previa va al lado y en el teléfono guardar ocupa poco', async () => {
      await medida(1440);
      await s.abrir('editor', 'contenido/areas/familia');
      assert.equal(await visible('#vista-previa'), true);
      assert.deepEqual(await medirDesborde(s.driver), { ancho: 1440, sobra: 0 });
      await medida(390, 844);
      await s.abrir('editor', 'contenido/areas/familia');
      assert.equal(await visible('#vista-previa'), false);
      const alto = await js(
        "return document.querySelector('.acciones-editor').getBoundingClientRect().height",
      );
      assert.ok(alto <= 96, `barra de ${alto} px`);
      await (await s.css('#campo-titulo')).sendKeys(Key.TAB);
      await medida(1280);
    });
    it('con el texto al 175 % en 320 nada desborda ni queda fijo tapando', async () => {
      await medida(320, 640);
      const malas = [];
      for (const ruta of [
        'resumen',
        'contenido/articulos',
        'contenido/areas/familia',
        'contenido/portada',
        'usuarios',
        'reportes',
      ]) {
        await s.abrir('administrador', ruta);
        await js("document.documentElement.style.fontSize = '175%'");
        await s.driver.sleep(200);
        const { sobra } = await medirDesborde(s.driver);
        const estado = await js(
          `const p = document.querySelector('#barra-publicacion p');
           return { ancho: p ? p.getBoundingClientRect().width : 999,
             fija: getComputedStyle(document.querySelector('.barra')).position };`,
        );
        if (sobra || estado.ancho < 120 || estado.fija === 'sticky')
          malas.push({ ruta, sobra, ...estado });
      }
      assert.deepEqual(malas, []);
      await medida(1280);
    });
  },
  { sql: SQL },
);
