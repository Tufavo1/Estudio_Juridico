// Panel: lo que encontró la auditoría final. El panel no afirma que algo está en el sitio cuando no
// lo sabe, guardar no pierde el foco ni arrastra a quien ya salió, y los avisos dicen qué hacer.
// Todos los datos son ficticios.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Key } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const SQL = `INSERT INTO publicaciones (version,estado,pedida,pedida_por,detalle)
   VALUES (1,'fallida','2026-12-20 13:50:00','administrador@estudio.example',
   '{"motivo":"rechazada"}');`;
const API = '/api/admin/contenido';

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'correcciones',
  (s) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);

    // El sitio de prueba no puede volver atrás de verdad, así que se simula la respuesta.
    const simular = (estado) =>
      js(
        `const [estado] = arguments;
         window.original ??= window.fetch;
         window.fetch = (ruta, opciones) => String(ruta).endsWith('/api/admin/publicacion')
           ? Promise.resolve(new Response(JSON.stringify(estado),
               { headers: { 'content-type': 'application/json' } }))
           : window.original(ruta, opciones);`,
        estado,
      );
    // Retrasa lo que guarda, para salir antes de que responda.
    const demorar = (metodo) =>
      js(
        `const [metodo] = arguments;
         window.original ??= window.fetch;
         window.respondidas = 0;
         window.fetch = async (ruta, opciones) => {
           if (opciones?.method !== metodo) return window.original(ruta, opciones);
           await new Promise((listo) => setTimeout(listo, 1500));
           const respuesta = await window.original(ruta, opciones);
           window.respondidas += 1;
           return respuesta;
         };`,
        metodo,
      );
    const respondio = () =>
      s.driver.wait(() => js('return window.respondidas === 1'), 10_000, 'no respondió');

    it('con el sitio revertido o sin verificar no dice «En el sitio»', async () => {
      for (const estado of [
        { estado: 'revertida', revertida: true, mensaje: 'Versión anterior.' },
        { estado: 'sin_verificar', revertida: false, mensaje: 'Sin verificar.' },
      ]) {
        await s.abrir('administrador', 'cuenta');
        await simular(estado);
        await s.ir('contenido/areas');
        const insignias = await js(
          "return [...document.querySelectorAll('tbody .insignia')].map((n) => n.textContent)",
        );
        assert.ok(insignias.includes('Sin confirmar'), `${estado.estado}: ${insignias}`);
        assert.ok(!insignias.includes('En el sitio'), `${estado.estado}: ${insignias}`);
        await s.ir('contenido/portada');
        assert.equal(await s.texto('.titulo-pantalla .insignia'), 'Sin confirmar');
        await s.ir('resumen');
        const resumen = await s.texto('main');
        assert.doesNotMatch(resumen, /En el sitio/, estado.estado);
        assert.match(resumen, /Sin confirmar/, estado.estado);
      }
    });

    it('una publicación que no se pudo pedir dice qué hacer', async () => {
      await s.abrir('administrador', 'publicar');
      await s.ver('[data-historial]', 'El pedido no se completó. Mira el sitio y prueba de nuevo.');
    });

    it('la foto de la entrevista queda plegada y no se pierde al guardar', async () => {
      const ruta = `${API}/portada`;
      const [{ slug }] = (await s.panel.leer(`${API}?coleccion=portada`)).entradas;
      const guardar = async (imagen) => {
        const { entrada } = await s.panel.leer(`${ruta}/${slug}`);
        await s.panel.cambiar('PUT', `${ruta}/${slug}`, {
          revision: entrada.revision,
          datos: { ...entrada.datos, entrevista: { ...entrada.datos.entrevista, imagen } },
          cuerpo: entrada.cuerpo,
        });
      };
      const foto = (await s.panel.leer(`${ruta}/${slug}`)).entrada.datos.entrevista.imagen;
      assert.ok(foto, 'la portada de ejemplo trae una foto de entrevista');
      // Sin foto guardada no se pide una que el sitio no muestra.
      await guardar('');
      await s.abrir('administrador', 'contenido/portada');
      assert.equal(await s.existe('#campo-entrevista-imagen'), false);
      await guardar(foto);
      await s.abrir('administrador', 'contenido/portada');
      const plegado = () =>
        js(`const d = document.querySelector('#campo-entrevista-imagen')?.closest('details');
          return d && [d.querySelector('summary').textContent, d.open];`);
      assert.deepEqual(await plegado(), ['Foto guardada que el sitio no usa', false]);
      await s.escribir('#campo-entrevista-titulo', 'Otra entrevista ficticia');
      await s.pulsar('Guardar cambios');
      await s.ver('.estado-guardado', 'Guardado.');
      const despues = (await s.panel.leer(`${ruta}/${slug}`)).entrada.datos.entrevista;
      assert.equal(despues.titulo, 'Otra entrevista ficticia');
      assert.equal(despues.imagen, foto);
    });

    it('al guardar con el teclado el foco sigue en el botón', async () => {
      await s.abrir('administrador', 'contenido/areas/familia');
      await s.escribir('#campo-resumen', 'Resumen ficticio nuevo.');
      const boton = await s.boton('Guardar cambios');
      await boton.sendKeys(Key.ENTER);
      await s.ver('.estado-guardado', 'Guardado.');
      assert.deepEqual(
        await js(
          "const e = document.activeElement; return [e.tagName, !!e.closest('.acciones-editor')]",
        ),
        ['BUTTON', true],
      );
    });

    it('salir mientras se guarda no devuelve al editor ni marca otra entrada', async () => {
      for (const [ruta, metodo] of [
        ['contenido/articulos/nuevo', 'POST'],
        ['contenido/areas/familia', 'PUT'],
      ]) {
        await s.abrir('administrador', ruta);
        await s.escribir('#campo-titulo', `Título ficticio ${metodo}`);
        await demorar(metodo);
        await s.pulsar(metodo === 'POST' ? 'Guardar borrador' : 'Guardar cambios');
        // Se marca el campo de la pantalla que se deja, para esperar el de la siguiente.
        await js("document.querySelector('#campo-titulo').dataset.anterior = ''");
        await js("location.hash = '#/contenido/areas/penal'");
        await s.enDialogo('Salir sin guardar');
        await s.css('#campo-titulo:not([data-anterior])');
        await respondio();
        await s.driver.sleep(1000);
        assert.equal(await js('return location.hash'), '#/contenido/areas/penal', metodo);
        const botones = await js(
          "return [...document.querySelectorAll('.acciones-editor button')].map((b) => b.textContent)",
        );
        assert.ok(!botones.includes('Guardado'), `${metodo}: ${botones}`);
      }
    });

    it('con colores forzados solo la sección actual lleva marca', async () => {
      // Solo Chrome permite simular los colores forzados.
      if ((await s.driver.getCapabilities()).getBrowserName() !== 'chrome') return;
      const forzar = (value) =>
        s.driver.sendDevToolsCommand('Emulation.setEmulatedMedia', {
          features: [{ name: 'forced-colors', value }],
        });
      await s.abrir('administrador', 'contenido/areas');
      await forzar('active');
      try {
        const [actual, otra, fondo] = await js(`
          const borde = (e) => getComputedStyle(e).borderLeftColor;
          return [borde(document.querySelector('#secciones a[aria-current]')),
            borde(document.querySelector('#secciones a:not([aria-current])')),
            getComputedStyle(document.body).backgroundColor];`);
        assert.equal(otra, fondo, 'las demás no muestran borde');
        assert.notEqual(actual, fondo);
      } finally {
        await forzar('none');
      }
    });
  },
  { sql: SQL },
);
