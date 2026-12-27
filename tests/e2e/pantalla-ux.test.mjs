// Panel: incumplimientos de uso y accesibilidad hallados en la auditoría, para que no vuelvan.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, Key } from 'selenium-webdriver';
import sharp from 'sharp';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { BASE, enCadaNavegador } from '../helpers/pantalla.mjs';

// Datos ficticios: una solicitud fallida para el historial, visitas para poder descargar y un cambio
// sin publicar.
const SQL = [
  `INSERT INTO publicaciones (version,estado,pedida,terminada,pedida_por,detalle)
   VALUES (2,'fallida','2026-12-21 10:00:00','2026-12-21 10:00:05',
   'administrador@estudio.example','{"motivo":"sin_respuesta"}');`,
  `INSERT INTO metricas (dia,tipo,clave,cantidad) VALUES (date('now','-1 days'),'pagina','/',20);`,
  "UPDATE contenido SET cuerpo = cuerpo || ' Ficticio.' WHERE slug = 'familia';",
].join('');

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'auditoría de uso',
  (s) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);

    it('el foco del editor no queda tapado por las barras fijas', async () => {
      for (const [ancho, alto] of [
        [1280, 720],
        [640, 450],
        [390, 700],
      ]) {
        await fijarTamano(s.driver, ancho, alto);
        await s.abrir('editor', 'contenido/areas/familia');
        const tapados = [];
        for (let i = 0; i < 20; i += 1) {
          await s.driver.actions().sendKeys(Key.TAB).perform();
          const visto = await js(
            `const e = document.activeElement;
             if (!e.closest('main form') || e.closest('.acciones-editor')) return null;
             const r = e.getBoundingClientRect();
             const fija = (n) => n && getComputedStyle(n).position === 'sticky' ? n.getBoundingClientRect() : null;
             const arriba = fija(document.querySelector('.barra'))?.bottom ?? 0;
             const abajo = fija(document.querySelector('.acciones-editor'))?.top ?? innerHeight;
             const alto = Math.min(r.bottom, abajo, innerHeight) - Math.max(r.top, arriba, 0);
             const libre = e.tagName === 'TEXTAREA' ? 72 : 0.9 * Math.min(r.height, abajo - arriba);
             return { id: e.id || e.textContent, alto: Math.round(alto), libre: Math.round(libre) };`,
          );
          // En un área de varios renglones basta ver dos: el navegador la sube hasta donde se escribe.
          if (visto && visto.alto < visto.libre) tapados.push(visto);
        }
        assert.deepEqual(tapados, [], `${ancho}x${alto}`);
      }
      await fijarTamano(s.driver, 1280, 900);
    });

    it('las insignias de estado van en un solo renglón', async () => {
      await fijarTamano(s.driver, 768, 900);
      await s.abrir('administrador', 'publicar');
      await s.ver('[data-historial]', 'No se pudo pedir');
      const altos = await js(
        `return [...document.querySelectorAll('[data-historial] .insignia')]
           .map((i) => Math.round(i.getBoundingClientRect().height));`,
      );
      assert.ok(Math.max(...altos) <= 30, String(altos));
    });

    it('al vencer la sesión, descargar el CSV avisa en vez de bajar un error', async () => {
      await fijarTamano(s.driver, 1280, 900);
      await s.abrir('lector', 'reportes');
      await js(
        `window.__descargas = 0;
         URL.createObjectURL = () => { window.__descargas += 1; return 'blob:prueba'; };`,
      );
      const enlace = await s.css('a[download]');
      await s.pulsarElemento(enlace);
      await s.esperarQue(async () => (await js('return window.__descargas')) === 1, 'descarga');
      await s.driver.manage().deleteCookie('panel_rol');
      await s.pulsarElemento(enlace);
      await s.ver('dialog[open]', 'Sesión terminada');
      assert.equal(await js('return window.__descargas'), 1);
      assert.match(await s.driver.getCurrentUrl(), new RegExp(`^${BASE}/admin#/reportes`));
    });

    it('un correo mal escrito se marca junto a su campo y recibe el foco', async () => {
      await s.abrir('administrador', 'usuarios');
      await s.pulsar('Agregar persona');
      await s.ver('#alta-correo-error', 'correo válido');
      const correo = await s.css('#alta-correo');
      assert.equal(await correo.getAttribute('aria-invalid'), 'true');
      assert.match(await correo.getAttribute('aria-describedby'), /alta-correo-error/);
      assert.equal(await js('return document.activeElement.id'), 'alta-correo');
      await s.escribir('#alta-correo', 'persona.ficticia@estudio.example');
      await s.pulsar('Agregar persona');
      await s.ver('#avisos', 'agregada');
      assert.equal(await correo.getAttribute('aria-invalid'), null);
      assert.equal(await s.existe('#alta-correo-error'), false);
    });

    it('al subir sin archivo, el error queda ligado a su campo', async () => {
      await s.abrir('editor', 'imagenes');
      await s.pulsar('Subir imagen');
      const archivo = await s.css('#archivo');
      const id = await archivo.getAttribute('aria-describedby');
      assert.ok(id, 'sin descripción del error');
      await s.ver(`#${id}`, 'Elige un archivo');
    });

    it('borrar una imagen para siempre se confirma con el botón de peligro', async () => {
      const bytes = await sharp({
        create: { width: 40, height: 30, channels: 3, background: '#14233f' },
      })
        .jpeg()
        .toBuffer();
      const subida = await s.panel.pedir(
        '/api/admin/imagenes?nombre=ficticia&alt=Ficticia',
        'administrador',
        {
          method: 'POST',
          body: bytes,
          headers: {
            'content-type': 'image/jpeg',
            origin: BASE,
            'sec-fetch-site': 'same-origin',
            'x-panel': '1',
          },
        },
      );
      const { imagen } = await subida.json();
      await s.panel.cambiar('POST', '/api/admin/imagenes/papelera', { ruta: imagen.ruta });
      await s.abrir('administrador', 'imagenes');
      await s.pulsarElemento(await s.css('[data-lista-papelera] [data-borrar]'));
      const aceptar = await s.driver.findElement(
        By.css('dialog[open] .acciones button:last-child'),
      );
      assert.equal(await aceptar.getAttribute('class'), 'peligro');
      await s.enDialogo('Cancelar');
    });

    it('ningún texto corrido pasa de 80 letras por renglón', async () => {
      await fijarTamano(s.driver, 1440, 900);
      await s.abrir('administrador', 'resumen');
      const largas = [];
      for (const ruta of ['publicar', 'reportes', 'respaldo', 'usuarios', 'contenido/portada']) {
        await s.ir(ruta);
        largas.push(
          ...(await js(
            `return [...document.querySelectorAll('main p')].filter((p) => p.getClientRects().length)
               .map((p) => {
                 const r = document.createRange();
                 r.selectNodeContents(p);
                 const renglones = new Set([...r.getClientRects()].map((c) => Math.round(c.top / 8))).size;
                 return [Math.round(p.textContent.trim().length / renglones), p.textContent.slice(0, 40)];
               })
               .filter(([letras]) => letras > 80);`,
          )),
        );
      }
      assert.deepEqual(largas, []);
    });

    it('agregar una persona no se envía dos veces y dice que está en curso', async () => {
      await s.abrir('administrador', 'usuarios');
      await js(
        `const original = window.fetch;
         window.__altas = 0;
         window.fetch = async (ruta, opciones) => {
           if (opciones?.method === 'POST') {
             window.__altas += 1;
             await new Promise((listo) => setTimeout(listo, 600));
           }
           return original(ruta, opciones);
         };`,
      );
      await s.escribir('#alta-correo', 'doble.ficticia@estudio.example');
      const rotulo = await js(
        `const formulario = document.querySelector('form.alta');
         formulario.requestSubmit();
         formulario.requestSubmit();
         return formulario.querySelector('[type=submit]').textContent;`,
      );
      assert.equal(rotulo, 'Agregando');
      await s.ver('#avisos', 'agregada');
      assert.equal(await js('return window.__altas'), 1);
      assert.equal(await s.texto('form.alta [type=submit]'), 'Agregar persona');
    });

    it('quitar el acceso a alguien se confirma con el botón de peligro', async () => {
      await s.abrir('administrador', 'usuarios');
      await s.pulsarElemento(await s.css('[data-quitar]'));
      const aceptar = await s.driver.findElement(
        By.css('dialog[open] .acciones button:last-child'),
      );
      assert.equal(await aceptar.getAttribute('class'), 'peligro');
      await s.enDialogo('Cancelar');
    });

    it('con la sesión vencida hay un solo aviso', async () => {
      await s.abrir('administrador', 'usuarios');
      await s.driver.manage().deleteCookie('panel_rol');
      await s.escribir('#alta-correo', 'otra.ficticia@estudio.example');
      await s.pulsar('Agregar persona');
      await s.ver('dialog[open]', 'Sesión terminada');
      await s.enDialogo('Seguir aquí');
      assert.equal(await js("return document.querySelector('#errores').textContent"), '');
      assert.equal(await s.valor('#alta-correo'), 'otra.ficticia@estudio.example');
    });

    it('la barra superior nunca corta el nombre de la pantalla', async () => {
      const cortados = [];
      for (const ancho of [1024, 1280, 1440]) {
        await fijarTamano(s.driver, ancho, 900);
        for (const ruta of ['usuarios', 'reportes', 'contenido/ajustes']) {
          await s.abrir('administrador', ruta);
          await s.css('#barra-publicacion a');
          const corta = await js(
            `const zona = document.querySelector('.ubicacion').getBoundingClientRect();
             const r = document.createRange();
             r.selectNodeContents(document.querySelector('.ubicacion > :last-child'));
             return r.getBoundingClientRect().right > zona.right + 1;`,
          );
          if (corta) cortados.push(`${ruta} a ${ancho}`);
        }
      }
      assert.deepEqual(cortados, []);
    });

    // Demora los envíos para poder escribir mientras el servidor responde.
    const demorar = (metodo) =>
      js(
        `const original = window.fetch;
         window.fetch = async (ruta, opciones) => {
           if (opciones?.method === arguments[0]) await new Promise((l) => setTimeout(l, 1500));
           return original(ruta, opciones);
         };`.replace('arguments[0]', JSON.stringify(metodo)),
      );

    it('lo escrito mientras se guarda no se da por guardado', async () => {
      await s.abrir('administrador', 'contenido/areas/familia');
      await s.escribir('#campo-titulo', 'Título ficticio uno');
      await demorar('PUT');
      await s.pulsar('Guardar cambios');
      await s.escribir('#campo-titulo', 'Título ficticio dos');
      await s.ver('#avisos', 'Guardado');
      await js('location.hash = "#/resumen"');
      await s.ver('dialog[open]', 'sin guardar');
      await s.enDialogo('Seguir editando');
      assert.equal(await s.valor('#campo-titulo'), 'Título ficticio dos');
    });

    it('una entrada nueva no admite cambios mientras se guarda', async () => {
      await s.abrir('administrador', 'contenido/areas/nuevo');
      await s.escribir('#campo-titulo', 'Área ficticia');
      await demorar('POST');
      await s.pulsar('Guardar borrador');
      assert.equal(await js("return document.querySelector('main form').inert"), true);
      await s.ver('#avisos', 'Guardado');
      assert.equal(await js("return document.querySelector('main form').inert"), false);
      assert.equal(await s.valor('#campo-titulo'), 'Área ficticia');
    });

    it('los enlaces de las tablas miden al menos 44 px', async () => {
      await fijarTamano(s.driver, 1440, 900);
      for (const ruta of ['resumen', 'contenido/areas']) {
        await s.abrir('administrador', ruta);
        const chicos = await js(
          `return [...document.querySelectorAll('main tbody th a')]
             .map((a) => [a.textContent, a.getBoundingClientRect()])
             .filter(([, c]) => c.width < 43.5 || c.height < 43.5).map(([t]) => t);`,
        );
        assert.deepEqual(chicos, [], ruta);
      }
    });

    it('con el texto al doble, el resumen y la portada no desbordan en el teléfono', async () => {
      await fijarTamano(s.driver, 390, 900);
      for (const ruta of ['resumen', 'contenido/portada']) {
        await s.abrir('administrador', ruta);
        await js("document.documentElement.style.fontSize = '200%'");
        assert.deepEqual(await medirDesborde(s.driver), { ancho: 390, sobra: 0 }, ruta);
      }
      await fijarTamano(s.driver, 1280, 900);
    });
  },
  { sql: SQL },
);
