// Panel: el ancho que ocupa cada pantalla, las tablas en monitores grandes y las capturas.

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const CAPTURAS = 'reports/ciclo-12/despues';
const ANCHOS = [390, 768, 1024, 1440, 1920, 2560];
// Cada pantalla de datos con lo que debe llenar el ancho, además de su caja.
const DATOS = {
  resumen: ['.resumen'],
  'contenido/articulos': ['main table'],
  imagenes: ['.biblioteca'],
  usuarios: ['main table'],
  actividad: ['.actividad'],
  reportes: ['.rankings', '.grafico svg'],
  publicar: ['main table'],
};
const FORMULARIOS = [
  'contenido/articulos/nuevo',
  'contenido/areas/familia',
  'contenido/portada',
  'contenido/ajustes',
  'cuenta',
  'respaldo',
];

const medir = (hace, tipo, clave, cantidad) =>
  `INSERT INTO metricas (dia, tipo, clave, cantidad) VALUES (date('now', '-${hace} days'), '${tipo}', '${clave}', ${cantidad});\n\n`;
const sql = [
  ...[1, 2, 3, 5, 8, 13, 21].map((d) => medir(d, 'pagina', '/', 20 + d * 3)),
  medir(1, 'pagina', '/areas/familia', 40),
  medir(1, 'pagina', '/articulos/articulo-de-ejemplo-1', 15),
  medir(1, 'visitante', '', 80),
  medir(1, 'whatsapp', '', 9),
  medir(1, 'consulta', 'familia', 2),
  medir(1, 'origen', 'sitio.example', 4),
  medir(1, 'dispositivo', 'movil', 70),
].join('');

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'ancho',
  (s, navegador) => {
    const js = (guion, ...datos) => s.driver.executeScript(guion, ...datos);
    const medidas = (selectores) =>
      js(
        `const m = document.querySelector('main');
         const e = getComputedStyle(m);
         const util = m.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight);
         const vista = document.querySelector('main .vista');
         return { util, tipo: vista.dataset.tipo, vista: vista.getBoundingClientRect().width,
           principal: arguments[0].map((s) => [s, document.querySelector(s)?.getBoundingClientRect().width ?? 0]) };`,
        selectores,
      );
    const ver = async (ruta, ancho) => {
      await fijarTamano(s.driver, ancho, 900);
      await s.ir('cuenta');
      await s.ir(ruta);
    };
    const capturar = async (ruta, ancho) => {
      if (navegador !== 'chrome') return;
      mkdirSync(CAPTURAS, { recursive: true });
      const alto = await js('return document.documentElement.scrollHeight');
      await fijarTamano(s.driver, ancho, Math.max(900, Math.min(alto, 2600)));
      await s.driver.sleep(250);
      writeFileSync(
        `${CAPTURAS}/${ruta.replaceAll('/', '-')}-${ancho}.png`,
        Buffer.from(await s.driver.takeScreenshot(), 'base64'),
      );
      await fijarTamano(s.driver, ancho, 900);
    };

    before(async () => {
      const ruta = '/api/admin/contenido/areas/familia';
      const { entrada } = await s.panel.leer(ruta);
      await s.panel.cambiar('PUT', ruta, {
        revision: entrada.revision,
        datos: { ...entrada.datos, resumen: 'Cambio ficticio.' },
        cuerpo: entrada.cuerpo,
      });
      await s.abrir('administrador', 'resumen');
    });

    for (const [ruta, selectores] of Object.entries(DATOS)) {
      it(`${ruta} usa el ancho disponible y no desborda`, async () => {
        for (const ancho of ANCHOS) {
          await ver(ruta, ancho);
          const m = await medidas(selectores);
          assert.equal(m.tipo, 'datos', ruta);
          assert.deepEqual(await medirDesborde(s.driver), { ancho, sobra: 0 }, `${ancho}`);
          if (ancho >= 1920) {
            assert.ok(m.vista >= m.util * 0.9, `${ancho} vista ${m.vista} de ${m.util}`);
            for (const [selector, medida] of m.principal) {
              assert.ok(medida >= m.util * 0.9, `${ancho} ${selector} ${medida} de ${m.util}`);
            }
            console.log(
              `${navegador} ${ruta} ${ancho}: útil ${Math.round(m.util)}, vista ${Math.round(m.vista)}, ${m.principal.map(([sel, a]) => `${sel} ${Math.round(a)}`).join(', ')}`,
            );
          }
          await capturar(ruta, ancho);
        }
      });
    }

    for (const ruta of FORMULARIOS) {
      it(`${ruta} no se estira y no desborda`, async () => {
        for (const ancho of ANCHOS) {
          await ver(ruta, ancho);
          const m = await medidas([]);
          assert.equal(m.tipo, 'formulario', ruta);
          // Desde 100rem el editor suma la previa al lado y por eso puede llegar a 94rem.
          const tope = ancho >= 100 * 16 && ruta.startsWith('contenido/') ? 94 : 68;
          assert.ok(m.vista <= tope * 16 + 1, `${ancho}: ${m.vista}`);
          const grupo = await js(
            "return Math.max(0, ...[...document.querySelectorAll('main .grupo-campos')].map((g) => g.getBoundingClientRect().width))",
          );
          assert.ok(grupo <= 44 * 16 + 1, `${ancho}: campos ${grupo}`);
          assert.deepEqual(await medirDesborde(s.driver), { ancho, sobra: 0 }, `${ancho}`);
          if (ruta === 'contenido/areas/familia') await capturar(ruta, ancho);
        }
      });
    }

    it('en 2560 px el título es la columna flexible y las demás miden lo razonable', async () => {
      for (const ruta of ['contenido/articulos', 'usuarios', 'publicar']) {
        await ver(ruta, 2560);
        const [primera, ...resto] = await js(
          "return [...document.querySelectorAll('main thead th')].map((t) => t.getBoundingClientRect().width)",
        );
        assert.ok(
          resto.every((a) => a <= 30 * 16 && a < primera),
          `${ruta}: ${primera} y ${resto}`,
        );
        const sobra = await js(
          `const t = document.querySelector('main table').getBoundingClientRect().right;
           const b = [...document.querySelectorAll('main tbody tr:first-child td:last-child button')]
             .filter((x) => x.getClientRects().length).at(-1);
           return b ? t - b.getBoundingClientRect().right : 0;`,
        );
        assert.ok(sobra <= 16, `${ruta}: acciones a ${sobra} px del final`);
      }
    });

    it('usa columnas en monitores grandes', async () => {
      await ver('reportes', 1920);
      const porFila = await js(
        `const cajas = [...document.querySelectorAll('.rankings > section')].map((r) => r.getBoundingClientRect());
         return cajas.filter((c) => Math.abs(c.top - cajas[0].top) < 2).length;`,
      );
      assert.equal(porFila, 3);
      for (const [ancho, zonas] of [
        [390, false],
        [1024, false],
        [1440, true],
        [2560, true],
      ]) {
        await ver('resumen', ancho);
        const lado = await js(
          `const a = document.querySelector('.resumen-principal').getBoundingClientRect();
           const b = document.querySelector('.resumen-publicacion').getBoundingClientRect();
           return b.left >= a.right;`,
        );
        assert.equal(lado, zonas, `${ancho}`);
      }
    });

    it('el gráfico se vuelve a dibujar al cambiar el ancho, sin deformar el texto', async () => {
      await ver('reportes', 1920);
      for (const ancho of [1920, 390, 2560]) {
        await fijarTamano(s.driver, ancho, 900);
        await s.esperarQue(
          () =>
            js(
              `const svg = document.querySelector('.grafico svg');
               const real = svg.getBoundingClientRect().width;
               return Math.abs(real - svg.viewBox.baseVal.width) <= 1
                 && real >= document.querySelector('.grafico').clientWidth - 1;`,
            ),
          `gráfico a ${ancho}`,
        );
      }
    });
  },
  { sql },
);
