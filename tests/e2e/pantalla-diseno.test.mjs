// Panel: orden visual y los casos de paridad que antes cubría el panel anterior.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'diseño',
  (s) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);
    const ajustes = async () =>
      (await s.panel.leer('/api/admin/contenido/ajustes/index')).entrada.datos;

    it('lleva el nombre del estudio, agrupa las secciones y no usa términos internos', async () => {
      await fijarTamano(s.driver, 1440, 900);
      await s.abrir('administrador', 'resumen');
      await s.ver('.marca', (await ajustes()).nombre);
      await s.ver('#menu-lateral', 'CONTENIDO');
      await s.ver('#menu-lateral', 'ADMINISTRACIÓN');
      const textos = [];
      for (const ruta of ['resumen', 'contenido/areas', 'contenido/areas/familia', 'publicar']) {
        await s.ir(ruta);
        textos.push(await s.texto('body'));
      }
      assert.doesNotMatch(
        textos.join(' '),
        /\b(slug|commit|branch|deploy|dashboard|draft|singleton|collection|settings)\b/i,
      );
    });

    it('el título recibe el foco sin recuadro y queda con aire debajo', async () => {
      for (const ruta of ['resumen', 'publicar', 'reportes', 'usuarios']) {
        await s.abrir('administrador', 'cuenta');
        await s.ir(ruta);
        const { foco, contorno, aire } = await js(
          `const h = document.querySelector('main h1');
           const bloque = h.closest('.titulo-pantalla') ?? h;
           const siguiente = bloque.nextElementSibling;
           return { foco: document.activeElement === h, contorno: getComputedStyle(h).outlineStyle,
             aire: siguiente.getBoundingClientRect().top - bloque.getBoundingClientRect().bottom };`,
        );
        assert.deepEqual({ foco, contorno }, { foco: true, contorno: 'none' }, ruta);
        assert.ok(aire >= 16, `${ruta}: ${aire} px`);
      }
    });

    it('la insignia Oculto se ve', async () => {
      await s.abrir('administrador', 'contenido/areas');
      const ancho = await js(
        'return document.querySelector(\'tr[data-slug="area-no-publicada"] .insignia\').getBoundingClientRect().width',
      );
      assert.ok(ancho > 40, `${ancho} px`);
    });

    it('las celdas de una fila comparten la línea base', async () => {
      for (const ruta of ['resumen', 'contenido/areas', 'usuarios']) {
        await s.abrir('administrador', ruta);
        const desvio = await js(
          `const arriba = (nodo) => {
             const textos = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT);
             const t = textos.nextNode();
             if (!t) return null;
             const r = document.createRange(); r.selectNodeContents(t);
             const caja = r.getClientRects()[0];
             return caja ? caja.bottom : null;
           };
           return Math.max(...[...document.querySelectorAll('main tbody tr')].map((fila) => {
             const bajos = [...fila.children].slice(0, 2)
               .map((c) => arriba(c)).filter((v) => v !== null);
             return Math.max(...bajos) - Math.min(...bajos);
           }));`,
        );
        assert.ok(desvio <= 4, `${ruta}: ${desvio} px`);
      }
    });

    it('el resumen ofrece un solo acceso a publicar además de la barra', async () => {
      const { entrada } = await s.panel.leer('/api/admin/contenido/areas/familia');
      await s.panel.cambiar('PUT', '/api/admin/contenido/areas/familia', {
        revision: entrada.revision,
        datos: { ...entrada.datos, resumen: 'Cambio ficticio.' },
        cuerpo: entrada.cuerpo,
      });
      await s.abrir('editor', 'resumen');
      await s.ver('#barra-publicacion', 'sin publicar');
      assert.equal((await s.driver.findElements(By.css('main a[href="#/publicar"]'))).length, 1);
      assert.doesNotMatch(await s.texto('main'), /sin publicar/);
    });

    it('usuarios muestra primero la lista y no corta los correos', async () => {
      await s.abrir('administrador', 'usuarios');
      const { orden, renglones } = await js(
        `const tabla = document.querySelector('main table');
         const alta = document.querySelector('#alta-correo');
         return {
           orden: !!(tabla.compareDocumentPosition(alta) & Node.DOCUMENT_POSITION_FOLLOWING),
           renglones: [...document.querySelectorAll('tbody th .quien')].map((c) => {
             const r = document.createRange(); r.selectNodeContents(c); return r.getClientRects().length;
           }),
         };`,
      );
      assert.equal(orden, true);
      assert.deepEqual(renglones, [1, 1, 1]);
    });

    it('en el teléfono el encabezado no repite quién entró', async () => {
      await fijarTamano(s.driver, 390, 900);
      await s.abrir('editor', 'resumen');
      assert.equal(await (await s.driver.findElement(By.id('sesion'))).isDisplayed(), false);
      await s.ir('cuenta');
      await s.ver('main', 'editor@estudio.example');
    });

    it('las cifras del gráfico miden lo mismo que sus fechas', async () => {
      await js('return 1');
      await s.abrir('administrador', 'cuenta');
      // Una visita real de hoy basta para que haya gráfico.
      await js(
        `window.__dibujo = null;
         const real = window.fetch;
         window.fetch = async (ruta, o) => {
           const r = await real(ruta, o);
           if (!String(ruta).startsWith('/api/admin/reportes?')) return r;
           const d = await r.json();
           return new Response(JSON.stringify({ ...d, medicionDesde: d.desde }));
         };`,
      );
      for (const ancho of [390, 1440]) {
        await fijarTamano(s.driver, ancho, 900);
        await s.ir('cuenta');
        await s.ir('reportes');
        const [eje, fechas] = await js(
          `const svg = document.querySelector('.grafico svg');
           const escala = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
           return [parseFloat(getComputedStyle(svg.querySelector('text')).fontSize) * escala,
             parseFloat(getComputedStyle(document.querySelector('.extremos span')).fontSize)];`,
        );
        assert.ok(Math.abs(eje - fechas) <= 1, `${ancho}: ${eje} frente a ${fechas}`);
      }
      await fijarTamano(s.driver, 1440, 900);
    });

    it('la lista del equipo muestra nombres, no direcciones', async () => {
      await s.abrir('editor', 'contenido/equipo');
      const { entradas } = await s.panel.leer('/api/admin/contenido?coleccion=equipo');
      const enlaces = await js(
        "return [...document.querySelectorAll('tbody th a')].map((a) => a.textContent)",
      );
      assert.deepEqual(
        enlaces,
        entradas.map((e) => e.titulo),
      );
      assert.ok(enlaces.every((nombre) => nombre.includes(' ')));
    });

    it('dice títulos y no direcciones internas en imágenes y actividad', async () => {
      const { entrada } = await s.panel.leer('/api/admin/contenido/areas/area-no-publicada');
      await s.panel.cambiar('PUT', '/api/admin/contenido/areas/area-no-publicada', {
        revision: entrada.revision,
        datos: entrada.datos,
        cuerpo: entrada.cuerpo,
      });
      const { titulo } = entrada.datos;
      await s.abrir('administrador', 'imagenes');
      await s.ver('.biblioteca .usos', 'Usada en');
      assert.doesNotMatch(await s.texto('.biblioteca'), /area-no-publicada|articulo-de-ejemplo/);
      // Se busca la imagen porque el orden por fecha de creación puede dejarla en otra página.
      await s.escribir('#buscar-imagen', 'area-no-publicada');
      await s.ver('.biblioteca .usos', titulo);
      assert.doesNotMatch(await s.texto('.biblioteca'), /area-no-publicada|articulo-de-ejemplo/);
      await s.ir('actividad');
      await s.ver('main', `en Áreas: ${titulo}`);
      await s.ir('resumen');
      await s.ver('main', `en Áreas: ${titulo}`);
    });

    it('crea un artículo completo y al borrarlo ofrece borrar su imagen', async () => {
      await s.abrir('administrador', 'contenido/articulos/nuevo');
      await s.escribir('#campo-titulo', 'Artículo completo ficticio');
      await s.escribir('#campo-resumen', 'Resumen ficticio.');
      await js(
        `const c = document.querySelector('#campo-fecha');
         c.value = '2026-11-03'; c.dispatchEvent(new Event('input', { bubbles: true }));`,
      );
      const elegir = async (selector) => {
        const opcion = await s.css(`${selector} option:nth-child(2)`);
        const nombre = await opcion.getText();
        await (await s.css(selector)).sendKeys(nombre);
        return opcion.getAttribute('value');
      };
      const autor = await elegir('#campo-autor');
      const area = await elegir('#campo-area');
      await s.pulsarElemento(await s.css('#campo-imagen'));
      await s.pulsarElemento(await s.css('dialog[open] summary'));
      await js(
        `const hoja = Object.assign(document.createElement('canvas'), { width: 600, height: 400 });
         hoja.getContext('2d').fillRect(0, 0, 300, 400);
         return new Promise((listo) => hoja.toBlob((b) => {
           const t = new DataTransfer();
           t.items.add(new File([b], 'portada-ficticia.png', { type: 'image/png' }));
           document.querySelector('#archivo-selector').files = t.files;
           listo();
         }));`,
      );
      await s.escribir('#alt-selector', 'Figura ficticia');
      await s.enDialogo('Subir imagen');
      await s.css('.campo-imagen img');
      await s.escribir('#campo-video', 'https://youtu.be/dQw4w9WgXcQ');
      await s.escribir('#campo-cuerpo', 'Texto ficticio del artículo.');
      await s.pulsar('Guardar y dejar listo para publicar');
      await s.ver('#avisos', 'Guardado');
      const ruta = '/api/admin/contenido/articulos/articulo-completo-ficticio';
      const { entrada } = await s.panel.leer(ruta);
      assert.equal(entrada.estado, 'publicado');
      assert.equal(entrada.cuerpo, 'Texto ficticio del artículo.');
      const { datos } = entrada;
      assert.deepEqual(
        [datos.fecha, datos.autor, datos.area, datos.video],
        ['2026-11-03', autor, area, 'https://youtu.be/dQw4w9WgXcQ'],
      );
      assert.match(datos.imagen, /^panel\/portada-ficticia-/);

      await s.ir('contenido/articulos');
      const fila = 'tr[data-slug="articulo-completo-ficticio"]';
      await s.pulsarElemento(await s.css(`${fila} button[aria-expanded]`));
      await s.pulsar('Enviar a la papelera');
      await s.ver('#avisos', 'papelera');
      await (await s.css('#filtro-estado')).sendKeys('Papelera');
      await s.ver(fila, 'Papelera');
      await s.pulsarElemento(await s.css(`${fila} button[aria-expanded]`));
      await s.pulsar('Borrar para siempre');
      await s.escribir('#palabra', 'BORRAR');
      await s.enDialogo('Borrar para siempre');
      await s.ver('dialog[open]', 'ya no se usa');
      await s.enDialogo('Borrar imagen');
      await s.ver('#avisos', 'Imagen borrada');
      const { imagenes } = await s.panel.leer('/api/admin/imagenes');
      assert.equal(
        imagenes.some((i) => i.ruta === datos.imagen),
        false,
      );
    });

    it('en los datos del estudio las redes se agregan, ordenan y quitan', async () => {
      await s.abrir('administrador', 'contenido/ajustes');
      const antes = (await ajustes()).redes?.length ?? 0;
      for (const [i, nombre] of ['Red uno', 'Red dos'].entries()) {
        await s.pulsar('Agregar a Redes sociales');
        await s.escribir(`#campo-redes-${antes + i}-nombre`, nombre);
        await s.escribir(`#campo-redes-${antes + i}-url`, `https://red${i}.example`);
      }
      await s.pulsar(`Subir Redes sociales ${antes + 2}`);
      await s.pulsar('Guardar cambios');
      await s.ver('#avisos', 'Guardado');
      assert.deepEqual(
        (await ajustes()).redes.slice(antes).map((r) => r.nombre),
        ['Red dos', 'Red uno'],
      );
      await s.pulsar(`Quitar Redes sociales ${antes + 1}`);
      await s.pulsar('Guardar cambios');
      await s.esperarQue(async () => (await ajustes()).redes.length === antes + 1, 'una menos');
    });
  },
);
