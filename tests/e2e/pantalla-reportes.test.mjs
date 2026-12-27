// Panel: resumen, reportes y respaldo contra el servidor real. Las mediciones de días pasados son
// ficticias y se cargan en la base local, porque la interfaz no puede crearlas.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const medir = (hace, tipo, clave, cantidad) =>
  `INSERT INTO metricas (dia, tipo, clave, cantidad) VALUES (date('now', '-${hace} days'), '${tipo}', '${clave}', ${cantidad});\n\n`;
const MEDICIONES = [
  medir(1, 'pagina', '/', 60),
  medir(1, 'pagina', '/areas/familia', 40),
  medir(1, 'pagina', '/articulos/articulo-de-ejemplo-1', 15),
  medir(1, 'pagina', '/articulos/ya-no-existe', 5),
  medir(1, 'visitante', '', 80),
  medir(1, 'whatsapp', '', 9),
  medir(1, 'consulta', 'familia', 2),
  medir(1, 'consulta', 'otra', 1),
  medir(1, 'origen', '<b>sitio.example</b>', 4),
  medir(1, 'dispositivo', 'movil', 70),
  medir(35, 'pagina', '/', 100),
].join('');

const entorno = [
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
];

enCadaNavegador(
  ...entorno,
  'reportes',
  (s) => {
    const titulo = async (ruta) => (await s.panel.leer(ruta)).entrada.datos.titulo;

    it('el resumen muestra cifras, accesos y actividad a quien administra', async () => {
      await s.abrir('administrador', 'resumen');
      await s.ver('main', 'Visitas en 7 días');
      await s.ver('main', '120');
      await s.ver('main', 'Clics en WhatsApp');
      await s.ver('main', 'Entró al panel');
      await s.ver('main a', 'Escribir un artículo');
    });

    it('compara períodos, dibuja gráficos con tabla y muestra todo como texto', async () => {
      await s.ir('reportes');
      await s.ver('main', '20 % más que antes');
      await s.ver('main', 'aceptó');
      await s.ver('main', 'Las consultas se cuentan todas');
      await s.ver('main', 'Clics en WhatsApp');
      const texto = await s.texto('main');
      assert.doesNotMatch(texto, /Toques|que consultan/);
      await s.ver('main', '<b>sitio.example</b>');
      await s.css('main svg[role="img"]');
      await s.pulsarElemento(await s.css('main details summary'));
      await s.css('main details table');
      await s.ver('main', 'Persona ficticia administrador');
      await s.pulsar('7 días');
      await s.ver('button[aria-pressed="true"]', '7 días');
      await s.ver('main', 'Antes no hubo');
    });

    it('muestra nombres y deja la dirección como dato secundario', async () => {
      await s.pulsar('30 días');
      const articulo = await titulo('/api/admin/contenido/articulos/articulo-de-ejemplo-1');
      for (const nombre of ['Inicio', 'Familia', articulo, 'Otra consulta']) {
        await s.ver('.ranking .nombre', nombre);
      }
      await s.ver('.ranking .quien', '/areas/familia');
      await s.ver('.ranking .nombre', '/articulos/ya-no-existe');
    });

    it('el encabezado Cantidad queda sobre sus cifras', async () => {
      for (const ancho of [390, 1440, 1920]) {
        await fijarTamano(s.driver, ancho, 900);
        const desvio = await s.driver.executeScript(
          `const derecha = (celda) => {
             const r = document.createRange();
             r.selectNodeContents(celda);
             return r.getBoundingClientRect().right;
           };
           return Math.max(...[...document.querySelectorAll('.ranking table')].map((tabla) =>
             Math.abs(derecha(tabla.querySelector('thead th:last-child')) -
               derecha(tabla.querySelector('tbody td')))));`,
        );
        assert.ok(desvio <= 1, `${ancho}: ${desvio} px`);
      }
    });

    it('descarga el CSV del período elegido', async () => {
      const enlace = await (await s.css('main a[download]')).getAttribute('href');
      assert.match(enlace, /\/api\/admin\/reportes\/csv\?dias=30$/);
      const csv = await s.driver.executeAsyncScript(
        'fetch(arguments[0]).then((r) => r.text()).then(arguments[1])',
        enlace,
      );
      assert.match(csv, /"Página","\/areas\/familia","40"/);
    });

    it('descarga un solo archivo y lo restaura con confirmación escrita', async () => {
      const { entrada } = await s.panel.leer('/api/admin/contenido/areas/familia');
      await s.ir('respaldo');
      // Se guarda el archivo que el navegador habría descargado.
      await s.driver.executeScript(
        `URL.createObjectURL = (blob) => { blob.text().then((t) => (window.__descarga = t)); return 'blob:prueba'; };`,
      );
      await s.pulsar('Descargar respaldo');
      await s.ver('#avisos', 'Respaldo descargado');
      const archivo = await s.driver.executeScript('return window.__descarga');
      const copia = JSON.parse(archivo);
      assert.equal(copia.formato, 1);
      assert.ok(copia.imagenes.length > 0);
      assert.ok(copia.entradas.some((e) => e.coleccion === 'areas' && e.slug === 'familia'));
      await s.panel.cambiar('PUT', '/api/admin/contenido/areas/familia', {
        revision: entrada.revision,
        datos: { ...entrada.datos, titulo: 'Cambiado después del respaldo' },
        cuerpo: entrada.cuerpo,
      });
      await s.driver.executeScript(
        `const t = new DataTransfer();
         t.items.add(new File([arguments[0]], 'respaldo.json', { type: 'application/json' }));
         document.querySelector('#archivo-respaldo').files = t.files;`,
        archivo,
      );
      await s.pulsar('Restaurar respaldo');
      await s.escribir('#palabra', 'RESTAURAR');
      await s.enDialogo('Restaurar');
      await s.driver.wait(
        async () => (await s.texto('#avisos')).includes('Respaldo restaurado'),
        90_000,
        'restauración completa',
      );
      assert.equal(await titulo('/api/admin/contenido/areas/familia'), entrada.datos.titulo);
    });
  },
  { sql: MEDICIONES },
);

enCadaNavegador(...entorno, 'reportes sin mediciones', (s) => {
  it('lo dice en vez de mostrar ceros', async () => {
    await s.abrir('lector', 'reportes');
    await s.ver('main', 'Todavía no hay mediciones');
    assert.equal(await s.existe('main svg[role="img"]'), false);
    await s.ir('resumen');
    await s.ver('main', 'Todavía no hay mediciones');
  });

  it('si el servidor no tiene la función muestra un aviso sobrio', async () => {
    await s.abrir('lector', 'cuenta');
    await s.driver.executeScript(
      `const real = window.fetch;
       window.fetch = (ruta, o) => /reportes|resumen/.test(ruta)
         ? Promise.resolve(new Response('{"ok":false,"mensaje":"No existe."}', { status: 404 }))
         : real(ruta, o);`,
    );
    await s.ir('reportes');
    await s.ver('main', 'todavía no está disponible');
    await s.ir('resumen');
    await s.ver('main', 'todavía no está disponible');
  });
});
