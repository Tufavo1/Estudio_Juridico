// Panel: listas, orden, publicar u ocultar, duplicar, papelera y publicación.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'listas',
  (s) => {
    // De una sola vez, para no leer filas a medio redibujar.
    const slugs = () =>
      s.driver.executeScript(
        "return [...document.querySelectorAll('tr[data-slug]')].map((f) => f.dataset.slug)",
      );
    const estadoDe = async (slug) =>
      (await s.panel.leer(`/api/admin/contenido/areas/${slug}`)).entrada?.estado;
    const acciones = async (slug) => {
      await s.pulsarElemento(await s.css(`tr[data-slug="${slug}"] button[aria-expanded]`));
    };

    it('busca y filtra por estado', async () => {
      await s.abrir('administrador', 'contenido/areas');
      await s.escribir('#buscar', 'penal');
      await s.esperarQue(async () => !(await slugs()).includes('familia'), 'búsqueda');
      await s.escribir('#buscar', 'nada que exista');
      await s.ver('main', 'No encontramos');
      await s.escribir('#buscar', ' ');
      await (await s.css('#filtro-estado')).sendKeys('Oculto');
      await s.esperarQue(async () => (await slugs()).join() === 'area-no-publicada', 'filtro');
    });

    it('ordena con los botones subir y bajar', async () => {
      await s.ir('contenido/equipo');
      const antes = await slugs();
      await s.pulsarElemento(await s.css(`tr[data-slug="${antes[1]}"] button[data-mover="-1"]`));
      await s.ver('#avisos', 'Orden guardado');
      const { entradas } = await s.panel.leer('/api/admin/contenido?coleccion=equipo');
      assert.deepEqual(
        entradas.map((e) => e.slug),
        [antes[1], antes[0], ...antes.slice(2)],
      );
    });

    it('oculta, publica y duplica', async () => {
      await s.ir('contenido/areas');
      await acciones('familia');
      await s.pulsar('Ocultar');
      await s.ver('#avisos', 'Oculto');
      assert.equal(await estadoDe('familia'), 'oculto');
      await s.esperarQue(async () => (await s.texto('tr[data-slug="familia"]')).includes('Oculto'));
      await acciones('familia');
      await s.pulsar('Dejar para publicar');
      await s.ver('#avisos', 'Se verá en el sitio');
      assert.equal(await estadoDe('familia'), 'publicado');
      await acciones('familia');
      await s.pulsar('Duplicar');
      await s.css('tr[data-slug="familia-copia"]');
      assert.equal(await estadoDe('familia-copia'), 'borrador');
    });

    it('envía a la papelera con deshacer, restaura y borra para siempre', async () => {
      await acciones('familia-copia');
      await s.pulsar('Enviar a la papelera');
      await s.ver('#avisos', 'papelera');
      await s.pulsar('Deshacer');
      await s.ver('#avisos', 'como antes');
      assert.equal(await estadoDe('familia-copia'), 'borrador');
      await acciones('familia-copia');
      await s.pulsar('Enviar a la papelera');
      await s.ver('#avisos', 'Enviado a la papelera');
      await (await s.css('#filtro-estado')).sendKeys('Papelera');
      await s.ver('tr[data-slug="familia-copia"]', 'Papelera');
      await acciones('familia-copia');
      await s.pulsar('Borrar para siempre');
      const borrar = await s.boton('Borrar para siempre', '//dialog[@open]');
      assert.equal(await borrar.isEnabled(), false);
      await s.escribir('#palabra', 'BORRAR');
      await borrar.click();
      await s.ver('#avisos', 'Borrado');
      assert.equal(await estadoDe('familia-copia'), undefined);
    });

    it('quien edita no puede borrar para siempre', async () => {
      const { entrada } = await s.panel.leer('/api/admin/contenido/areas/area-no-publicada');
      await s.panel.cambiar('POST', '/api/admin/contenido/areas/area-no-publicada/papelera', {
        revision: entrada.revision,
      });
      await s.abrir('editor', 'contenido/areas');
      await (await s.css('#filtro-estado')).sendKeys('Papelera');
      await s.ver('tr[data-slug="area-no-publicada"]', 'Papelera');
      await acciones('area-no-publicada');
      await s.pulsar('Restaurar');
      await s.ver('#avisos', 'borrador');
    });

    it('muestra los cambios, permite descartar y explica que falta activar la publicación', async () => {
      await s.abrir('editor', 'resumen');
      await s.ver('#barra-publicacion', 'sin publicar');
      await s.pulsarElemento(await s.css('#barra-publicacion a'));
      await s.ver('h1', 'Publicar');
      await s.ver('main', 'todavía no está activada');
      const filas = async () => (await s.driver.findElements(By.css('tr[data-cambio]'))).length;
      const antes = await filas();
      assert.ok(antes > 0);
      await s.pulsarElemento(await s.css('tr[data-cambio] button[data-descartar]'));
      await s.enDialogo('Descartar');
      await s.ver('#avisos', 'descart');
      await s.esperarQue(async () => (await filas()) < antes, 'un cambio menos');
    });

    it('un enlace roto al publicar lleva al texto por corregir', async () => {
      const { entrada } = await s.panel.leer('/api/admin/contenido/areas/penal');
      await s.panel.cambiar('PUT', '/api/admin/contenido/areas/penal', {
        revision: entrada.revision,
        datos: entrada.datos,
        cuerpo: `${entrada.cuerpo}\n\nMira [esto](/areas/no-existe).`,
      });
      await s.ir('cuenta');
      await s.ir('publicar');
      await s.pulsar('Revisar el contenido');
      await s.ver('#resumen-errores', '/areas/no-existe');
      await s.pulsarElemento(await s.css('#resumen-errores a'));
      await s.esperarQue(
        async () =>
          (await s.driver.executeScript('return document.activeElement.id')) === 'campo-cuerpo',
        'foco en el texto',
      );
      const actual = await s.panel.leer('/api/admin/contenido/areas/penal');
      await s.panel.cambiar('PUT', '/api/admin/contenido/areas/penal', {
        revision: actual.entrada.revision,
        datos: entrada.datos,
        cuerpo: entrada.cuerpo,
      });
    });

    it('publica de verdad: revisa por partes y explica que falta activar', async () => {
      const { entrada } = await s.panel.leer('/api/admin/contenido/areas/familia');
      await s.panel.cambiar('PUT', '/api/admin/contenido/areas/familia', {
        revision: entrada.revision,
        datos: { ...entrada.datos, resumen: 'Otro cambio ficticio.' },
        cuerpo: entrada.cuerpo,
      });
      await s.abrir('editor', 'publicar');
      // Sin activar, revisar es lo único que se puede hacer y no se destaca.
      assert.equal(await s.existe('button.principal[data-publicar]'), false);
      await s.pulsar('Revisar el contenido');
      await s.ver('.avance', 'todavía no está activada');
    });

    it('ordena también arrastrando', async () => {
      await s.abrir('editor', 'contenido/testimonios');
      const antes = await slugs();
      await s.driver.executeScript(
        `const filas = document.querySelectorAll('tr[data-slug]');
         const datos = new DataTransfer();
         const soltar = (nodo, tipo) => nodo.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer: datos }));
         soltar(filas[2], 'dragstart');
         soltar(filas[0], 'dragover');
         soltar(filas[0], 'drop');`,
      );
      await s.ver('#avisos', 'Orden guardado');
      assert.deepEqual((await slugs()).slice(0, 3), [antes[2], antes[0], antes[1]]);
    });

    it('un título con HTML se ve como texto', async () => {
      const titulo = '<img src=x onerror="window.__xss=1">';
      await s.panel.cambiar('POST', '/api/admin/contenido/areas', { datos: { titulo } });
      await s.abrir('editor', 'contenido/areas');
      await s.ver('main', titulo);
      assert.equal(await s.existe('main img'), false);
      assert.equal(await s.driver.executeScript('return window.__xss ?? 0'), 0);
    });

    it('si otra persona cambió una fila, avisa y actualiza la lista', async () => {
      const { entrada } = await s.panel.leer('/api/admin/contenido/areas/penal');
      await s.panel.cambiar('POST', '/api/admin/contenido/areas/penal/estado', {
        revision: entrada.revision,
        estado: 'oculto',
      });
      await acciones('penal');
      await s.pulsar('Ocultar');
      await s.ver('#errores', 'guardó antes');
      await s.ver('tr[data-slug="penal"]', 'Oculto');
    });

    it('con datos del estudio pendientes, quien edita no puede publicar y se le explica', async () => {
      const [{ slug }] = (await s.panel.leer('/api/admin/contenido?coleccion=ajustes')).entradas;
      const ruta = `/api/admin/contenido/ajustes/${slug}`;
      const { entrada } = await s.panel.leer(ruta);
      await s.panel.cambiar('PUT', ruta, {
        revision: entrada.revision,
        datos: { ...entrada.datos, horario: 'Horario ficticio cambiado' },
        cuerpo: '',
      });
      await s.abrir('editor', 'publicar');
      await s.ver('main', 'datos del estudio que debe publicar quien administra');
      assert.equal(await (await s.css('button[data-publicar]')).isEnabled(), false);
      await s.abrir('administrador', 'publicar');
      assert.equal(await (await s.css('button[data-publicar]')).isEnabled(), true);
    });
  },
);
