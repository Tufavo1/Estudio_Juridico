// Panel: escribir, guardar, vista previa, historial, cambios sin guardar y edición simultánea.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const ATAQUE = '<img src=x onerror="window.__xss=1">';

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'editor',
  (s) => {
    it('crea un borrador, incompleto, y sigue editando la misma entrada', async () => {
      await s.abrir('editor', 'contenido/articulos');
      await s.pulsarElemento(await s.css('a[href="#/contenido/articulos/nuevo"]'));
      await s.escribir('#campo-titulo', 'Artículo de la prueba');
      await s.pulsar('Guardar borrador');
      await s.ver('#avisos', 'Guardado');
      assert.match(await s.driver.getCurrentUrl(), /articulos\/articulo-de-la-prueba$/);
      const { entrada } = await s.panel.leer(
        '/api/admin/contenido/articulos/articulo-de-la-prueba',
      );
      assert.equal(entrada.estado, 'borrador');
      assert.equal(entrada.datos.titulo, 'Artículo de la prueba');
    });

    it('al dejar listo para publicar muestra cada error junto a su campo', async () => {
      await s.pulsar('Guardar y dejar listo para publicar');
      await s.css('#resumen-errores');
      const activo = await s.driver.executeScript('return document.activeElement.id');
      assert.equal(activo, 'resumen-errores');
      const campo = await s.css('#campo-resumen');
      assert.equal(await campo.getAttribute('aria-invalid'), 'true');
      const describe = await campo.getAttribute('aria-describedby');
      assert.match(describe, /campo-resumen-error/);
      await s.ver('#campo-resumen-error', 'Falta');
      await s.pulsarElemento(await s.css('#resumen-errores a[data-destino="campo-resumen"]'));
      assert.equal(
        await s.driver.executeScript('return document.activeElement.id'),
        'campo-resumen',
      );
    });

    it('la barra da formato y la vista previa nunca interpreta HTML', async () => {
      await s.escribir('#campo-cuerpo', `Parte uno${Key.ENTER}${Key.ENTER}${ATAQUE}`);
      const texto = await s.css('#campo-cuerpo');
      await s.driver.executeScript('arguments[0].setSelectionRange(0, 9)', texto);
      await s.pulsar('Negrita');
      assert.match(await s.valor('#campo-cuerpo'), /^\*\*Parte uno\*\*/);
      await s.escribir('#campo-resumen', ATAQUE);
      await s.pulsar('Guardar borrador');
      await s.ver('#avisos', 'Guardado');
      await s.pulsar('Vista previa');
      await s.ver('#vista-previa strong', 'Parte uno');
      await s.ver('#vista-previa', 'onerror');
      assert.equal(await s.existe('#vista-previa img[src="x"]'), false);
      assert.equal(await s.driver.executeScript('return window.__xss ?? 0'), 0);
      await s.pulsar('Volver a editar');
    });

    it('pone cursiva y cita desde la barra', async () => {
      await s.escribir('#campo-cuerpo', 'frase');
      const texto = await s.css('#campo-cuerpo');
      await s.driver.executeScript('arguments[0].setSelectionRange(0, 5)', texto);
      await s.pulsar('Cursiva');
      assert.equal(await s.valor('#campo-cuerpo'), '*frase*');
      await s.pulsar('Cita');
      assert.equal(await s.valor('#campo-cuerpo'), '> *frase*');
      await s.pulsar('Vista previa');
      await s.ver('#vista-previa blockquote em', 'frase');
      await s.pulsar('Volver a editar');
    });

    it('la barra se recorre con flechas y hay atajo para negrita', async () => {
      const primero = await s.css('[role="toolbar"] button');
      await s.driver.executeScript('arguments[0].focus()', primero);
      await primero.sendKeys(Key.ARROW_RIGHT);
      const rotulo = await s.driver.executeScript(
        'return document.activeElement.textContent.trim()',
      );
      assert.equal(rotulo, 'Subtítulo');
      await s.escribir('#campo-cuerpo', 'hola');
      await (await s.css('#campo-cuerpo')).sendKeys(Key.chord(Key.CONTROL, 'a'));
      await (await s.css('#campo-cuerpo')).sendKeys(Key.chord(Key.CONTROL, 'b'));
      assert.equal(await s.valor('#campo-cuerpo'), '**hola**');
    });

    it('avisa antes de salir con cambios sin guardar', async () => {
      await s.escribir('#campo-titulo', 'Título sin guardar');
      await s.driver.executeScript('location.hash = "#/resumen"');
      await s.ver('dialog[open]', 'sin guardar');
      await s.enDialogo('Seguir editando');
      assert.equal(await s.valor('#campo-titulo'), 'Título sin guardar');
      assert.match(await s.driver.getCurrentUrl(), /articulo-de-la-prueba$/);
      await s.driver.executeScript('location.hash = "#/resumen"');
      await s.enDialogo('Salir sin guardar');
      await s.ver('h1', 'Resumen');
    });

    it('si otra persona guardó antes no se pierde lo escrito y se puede copiar', async () => {
      await s.ir('contenido/areas/familia');
      const { entrada } = await s.panel.leer('/api/admin/contenido/areas/familia');
      await s.panel.cambiar('PUT', '/api/admin/contenido/areas/familia', {
        revision: entrada.revision,
        datos: { ...entrada.datos, titulo: 'Familia cambiada por otra persona' },
        cuerpo: entrada.cuerpo,
      });
      await s.escribir('#campo-resumen', 'Lo que yo escribí');
      await s.pulsar('Guardar cambios');
      await s.ver('dialog[open]', 'Otra persona guardó');
      assert.ok(await s.boton('Copiar lo escrito', '//dialog[@open]'));
      await s.enDialogo('Seguir aquí');
      assert.equal(await s.valor('#campo-resumen'), 'Lo que yo escribí');
      await s.pulsar('Guardar cambios');
      await s.enDialogo('Ver la versión guardada');
      await s.esperarQue(
        async () => (await s.valor('#campo-titulo')) === 'Familia cambiada por otra persona',
        'versión nueva',
      );
    });

    it('el historial compara y recupera una versión', async () => {
      await s.pulsar('Historial');
      await s.pulsarElemento(await s.css('#historial button[data-revision]'));
      await s.ver('#comparacion', 'Título');
      await s.pulsar('Recuperar esta versión');
      await s.enDialogo('Recuperar');
      await s.ver('#avisos', 'recuperó');
      await s.esperarQue(
        async () => (await s.valor('#campo-titulo')) === 'Familia',
        'título anterior',
      );
    });

    it('los datos del estudio son de solo lectura para quien edita', async () => {
      await s.ir('contenido/ajustes');
      assert.equal(await (await s.css('#campo-nombre')).getAttribute('readonly'), 'true');
      assert.equal(await s.existe('main .acciones-editor button'), false);
    });

    it('la portada agrega, ordena y quita preguntas', async () => {
      await s.abrir('administrador', 'contenido/portada');
      const contar = async () =>
        (await s.driver.findElements(By.css('[id^="campo-preguntas-"][id$="-pregunta"]'))).length;
      const antes = await contar();
      await s.pulsar('Agregar a Preguntas frecuentes');
      assert.equal(await contar(), antes + 1);
      await s.escribir(`#campo-preguntas-${antes}-pregunta`, '¿Pregunta de la prueba?');
      await s.escribir(`#campo-preguntas-${antes}-respuesta`, 'Respuesta ficticia.');
      await s.pulsar(`Subir Preguntas frecuentes ${antes + 1}`);
      assert.equal(
        await s.valor(`#campo-preguntas-${antes - 1}-pregunta`),
        '¿Pregunta de la prueba?',
      );
      await s.pulsar('Guardar cambios');
      await s.ver('#avisos', 'Guardado');
      await s.pulsar(`Quitar Preguntas frecuentes ${antes}`);
      assert.equal(await contar(), antes);
    });
  },
);
