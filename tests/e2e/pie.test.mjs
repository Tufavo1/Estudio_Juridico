// El pie: la marca lo abre en el borde común, el orden es el de lectura y en el teléfono las dos
// listas de enlaces comparten fila.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { parse } from 'yaml';
import { abrirNavegador, fijarTamano, medirDesborde, NAVEGADORES } from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const { nombre: NOMBRE } = parse(readFileSync('src/content/ajustes/index.yaml', 'utf8'));

// Bloques del pie con su posición, sus rótulos y los enlaces que se ven.
const PIE = `
const bloques = [...document.querySelectorAll('body > footer > .grid > *')];
const caja = (n) => n.getBoundingClientRect();
return {
  primero: bloques[0].querySelector('p').textContent.trim(),
  rotulos: bloques.slice(1).map((b) => b.querySelector('p').textContent.trim()),
  cajas: bloques.map((b) => ({ izquierda: Math.round(caja(b).left), arriba: Math.round(caja(b).top) })),
  marca: Math.round(caja(bloques[0].querySelector('p')).left),
  cabecera: Math.round(caja(document.querySelector('body > header a[href="/"] span')).left),
  bajos: [...document.querySelectorAll('body > footer :is(a, button)')]
    .filter((n) => n.checkVisibility({ visibilityProperty: true }) && caja(n).height < 44)
    .map((n) => n.textContent.trim()),
  ingresar: document.querySelectorAll('body > footer > .pie-final a[href="/ingresar"]').length,
  enLegal: document.querySelectorAll('body > footer nav a[href="/ingresar"]').length,
};`;

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

for (const navegador of NAVEGADORES) {
  describe(`Pie en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador);
    });
    after(() => driver?.quit());

    const abrir = async (ancho) => {
      await fijarTamano(driver, ancho, 800);
      await driver.get(`${URL_BASE}/equipo`);
      await driver.executeScript('return document.fonts.ready.then(() => true)');
      return driver.executeScript(PIE);
    };

    it('abre con la marca en el borde común y sigue contacto, áreas y legal', async () => {
      for (const ancho of [320, 390, 768, 1440, 2560]) {
        const pie = await abrir(ancho);
        assert.equal(pie.primero, NOMBRE, String(ancho));
        assert.deepEqual(pie.rotulos, ['Contacto', 'Áreas', 'Legal'], String(ancho));
        assert.ok(
          Math.abs(pie.marca - pie.cabecera) <= 1,
          `${ancho}: ${pie.marca} ${pie.cabecera}`,
        );
        assert.deepEqual(pie.bajos, [], String(ancho));
        assert.deepEqual([pie.ingresar, pie.enLegal], [1, 0], 'Ingresar va en la línea final');
        assert.equal((await medirDesborde(driver)).sobra, 0, String(ancho));
      }
    });

    it('en el teléfono áreas y legal comparten fila, y en escritorio van los cuatro', async () => {
      for (const ancho of [320, 390]) {
        const [marca, contacto, areas, legal] = (await abrir(ancho)).cajas;
        assert.ok(marca.arriba < contacto.arriba && contacto.arriba < areas.arriba, `${ancho}`);
        assert.equal(areas.arriba, legal.arriba, `${ancho}`);
        assert.equal(areas.izquierda, marca.izquierda, `${ancho}`);
      }
      const { cajas } = await abrir(1440);
      assert.equal(new Set(cajas.map((c) => c.arriba)).size, 1);
    });
  });
}
