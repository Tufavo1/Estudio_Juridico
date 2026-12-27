// Panel: biblioteca de imágenes, subida con reducción, selector del formulario y punto de interés.

import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { By } from 'selenium-webdriver';
import sharp from 'sharp';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

// Foto grande con datos de cámara, para comprobar que se reduce y queda limpia.
const carpeta = mkdtempSync(join(tmpdir(), 'fotos-'));
const FOTO = join(carpeta, 'Foto de prueba.jpg');
await sharp({ create: { width: 3600, height: 2400, channels: 3, background: '#406080' } })
  .withExif({ IFD0: { Copyright: 'Ficticio' } })
  .jpeg()
  .toFile(FOTO);
after(() => rmSync(carpeta, { recursive: true, force: true }));

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'imágenes',
  (s) => {
    const subida = async () =>
      (await s.panel.leer('/api/admin/imagenes')).imagenes.find((i) =>
        i.ruta.startsWith('panel/foto-de-prueba'),
      );

    it('pide el texto alternativo y reduce antes de subir', async () => {
      await s.abrir('editor', 'imagenes');
      await (await s.css('main #archivo')).sendKeys(FOTO);
      await s.pulsar('Subir imagen');
      const alt = await s.css('#alt-nuevo');
      assert.equal(await alt.getAttribute('aria-invalid'), 'true');
      await s.escribir('#alt-nuevo', 'Fondo azul ficticio');
      await s.pulsar('Subir imagen');
      await s.ver('#avisos', 'subida');
      const imagen = await subida();
      assert.equal(imagen.ancho, 2400);
      assert.equal(imagen.alto, 1600);
      assert.ok(imagen.bytes <= 400 * 1024);
      assert.equal(imagen.miniatura, true);
      assert.equal(imagen.alt, 'Fondo azul ficticio');
    });

    it('se elige desde el formulario y muestra dónde se usa', async () => {
      await s.ir('contenido/areas/familia');
      await s.pulsarElemento(await s.css('#campo-imagen'));
      await s.pulsarElemento(await s.css('dialog[open] button[data-ruta^="panel/foto-de-prueba"]'));
      await s.pulsar('Guardar cambios');
      await s.ver('#avisos', 'Guardado');
      assert.deepEqual((await subida()).usos, ['areas/familia']);
      await s.ir('imagenes');
      const ruta = (await subida()).ruta;
      await s.ver(`li[data-ruta="${ruta}"]`, 'Áreas: Familia');
      assert.equal(await s.existe(`li[data-ruta="${ruta}"] button[data-borrar]`), false);
      assert.equal(await s.existe(`li[data-ruta="${ruta}"] button[data-apartar]`), false);
    });

    it('cambia la descripción, aparta lo que no se usa y solo quien administra lo borra', async () => {
      await s.ir('contenido/areas/familia');
      await s.pulsar('Quitar imagen');
      // Se quita el aviso anterior para esperar el de este guardado.
      await s.driver.executeScript("document.querySelector('#avisos').textContent = ''");
      await s.pulsar('Guardar cambios');
      await s.ver('#avisos', 'Guardado');
      // Nunca llegó a publicarse, así que al quitarla queda libre.
      await s.ir('imagenes');
      const libre = await subida();
      assert.deepEqual(libre.usos, []);
      const fila = `li[data-ruta="${libre.ruta}"]`;
      const apartada = `[data-lista-papelera] ${fila}`;
      await s.escribir(`${fila} input`, 'Nueva descripción ficticia');
      await s.pulsarElemento(await s.css(`${fila} button[data-guardar]`));
      await s.ver('#avisos', 'Descripción guardada');
      assert.equal((await subida()).alt, 'Nueva descripción ficticia');
      assert.equal(await s.existe(`${fila} button[data-borrar]`), false);
      await s.pulsarElemento(await s.css(`${fila} button[data-apartar]`));
      await s.css(apartada);
      // Quien edita puede recuperarla, pero no borrarla.
      assert.equal(await s.existe(`${apartada} button[data-borrar]`), false);
      // Apartada no se ofrece para elegirla.
      await s.ir('contenido/areas/familia');
      await s.pulsarElemento(await s.css('#campo-imagen'));
      await s.css('dialog[open] button[data-ruta]');
      assert.equal(await s.existe(`dialog[open] button[data-ruta="${libre.ruta}"]`), false);
      await s.enDialogo('Cancelar');
      await s.ir('imagenes');
      await s.pulsarElemento(await s.css(`${apartada} button[data-restaurar]`));
      await s.css(`[data-lista-biblioteca] ${fila} button[data-apartar]`);
      await s.pulsarElemento(await s.css(`${fila} button[data-apartar]`));
      await s.css(apartada);

      await s.abrir('administrador', 'imagenes');
      await s.pulsarElemento(await s.css(`${apartada} button[data-borrar]`));
      await s.enDialogo('Borrar para siempre');
      await s.ver('#avisos', 'borrada');
      assert.equal((await s.driver.findElements(By.css(fila))).length, 0);
      await s.abrir('editor', 'imagenes');
    });

    it('acepta una imagen arrastrada', async () => {
      await s.abrir('editor', 'imagenes');
      await s.driver.executeAsyncScript(
        `const listo = arguments[arguments.length - 1];
         const hoja = Object.assign(document.createElement('canvas'), { width: 40, height: 30 });
         hoja.getContext('2d').fillRect(0, 0, 20, 30);
         hoja.toBlob((b) => {
           const datos = new DataTransfer();
           datos.items.add(new File([b], 'arrastrada.png', { type: 'image/png' }));
           document.querySelector('.subidor').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: datos }));
           listo();
         });`,
      );
      await s.escribir('#alt-nuevo', 'Cuadro ficticio');
      await s.pulsar('Subir imagen');
      await s.ver('#avisos', 'subida');
      await s.ver('.biblioteca', '40 × 30');
    });

    it('una foto muy detallada se reduce hasta caber en 400 KB', async () => {
      const ruido = join(carpeta, `Ruido ${Math.random().toString(36).slice(2)}.png`);
      await sharp(randomBytes(1600 * 1200 * 3), {
        raw: { width: 1600, height: 1200, channels: 3 },
      })
        .png()
        .toFile(ruido);
      await s.abrir('editor', 'imagenes');
      await (await s.css('main #archivo')).sendKeys(ruido);
      await s.escribir('#alt-nuevo', 'Ruido ficticio');
      await s.pulsar('Subir imagen');
      await s.ver('#avisos', 'subida');
      const { imagenes } = await s.panel.leer('/api/admin/imagenes');
      const subida = imagenes.find((x) => x.alt === 'Ruido ficticio');
      assert.ok(subida.bytes <= 400 * 1024, `${subida.bytes}`);
    });

    it('el punto de interés se elige tocando la foto o con los números', async () => {
      await s.abrir('administrador', 'contenido/portada');
      await s.escribir('#campo-enfoque-x', '20');
      await s.pulsarElemento(await s.css('.enfoque-foto img'));
      assert.equal(await s.valor('#campo-enfoque-x'), '50');
      assert.equal(await s.valor('#campo-enfoque-y'), '50');
    });
  },
);
