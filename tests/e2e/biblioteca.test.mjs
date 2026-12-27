// Comprueba la paginación con archivos ficticios en una base exclusiva del panel local.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By } from 'selenium-webdriver';
import sharp from 'sharp';
import { capturar } from '../helpers/captura.mjs';
import {
  abrirNavegador,
  fijarTamano,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { BASE, enCadaNavegador } from '../helpers/pantalla.mjs';

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, fijarTamano, NAVEGADORES },
  'biblioteca',
  (s, navegador) => {
    it('busca por nombre o descripción y conserva lo escrito al cambiar de página', async () => {
      for (let i = 0; i < 13; i++) {
        const body = await sharp({
          create: { width: 80, height: 60, channels: 3, background: '#406080' },
        })
          .png()
          .toBuffer();
        const r = await s.panel.pedir(
          '/api/admin/imagenes?nombre=ficticia-' +
            i +
            '&alt=' +
            encodeURIComponent('Ilustración ficticia ' + i),
          'editor',
          {
            method: 'POST',
            headers: {
              'content-type': 'image/png',
              origin: BASE,
              'sec-fetch-site': 'same-origin',
              'x-panel': '1',
            },
            body,
          },
        );
        assert.equal(r.status, 201);
      }
      await s.abrir('editor', 'imagenes');
      if (process.env.CAPTURAS_PANEL && navegador === 'chrome') {
        for (const ancho of [390, 1920])
          await capturar(s.driver, null, ancho, process.env.CAPTURAS_PANEL + '-' + ancho + '.png');
      }
      await fijarTamano(s.driver, 1920, 900);
      const filas = () => s.driver.findElements(By.css('[data-lista-biblioteca] li[data-ruta]'));
      assert.equal((await filas()).length, 12);
      const campo = '.biblioteca li input';
      await s.escribir(campo, 'Borrador ficticio');
      // El cambio de ancho reduce el lote sin perder la descripción que se está editando.
      await fijarTamano(s.driver, 390, 844);
      await s.driver.wait(
        async () => (await filas()).length === 4,
        1500,
        'Cuatro imágenes en móvil',
      );
      assert.equal(await s.valor(campo), 'Borrador ficticio');
      const pie = '[data-lista-biblioteca] [data-pie] button';
      await (await s.css(pie + ':last-child')).click();
      assert.equal(
        await s.driver.executeScript("return document.activeElement.getAttribute('role')"),
        'status',
      );
      assert.equal(await (await s.css(pie + ':first-child')).isEnabled(), true);
      await s.ver('[data-lista-biblioteca] [role=status]', 'Página 2');
      await s.pulsar('Anterior');
      assert.equal(await s.valor(campo), 'Borrador ficticio');
      await s.escribir('#buscar-imagen', 'sin coincidencias ficticias');
      assert.equal((await filas()).length, 0);
      await s.escribir('#buscar-imagen', 'ilustración ficticia 12');
      assert.equal((await filas()).length, 1);
      await s.escribir('#buscar-imagen', 'ficticia-12');
      assert.equal((await filas()).length, 1);
      await s.escribir('#buscar-imagen', ' ');
      assert.equal(await s.valor(campo), 'Borrador ficticio');
      assert.deepEqual(await revisarAccesibilidad(s.driver), []);
    });
  },
);
