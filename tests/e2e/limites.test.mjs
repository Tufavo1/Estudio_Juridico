import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { Browser } from 'selenium-webdriver';
import { LARGO_RESUMEN } from '../../src/lib/contenido/limites.ts';
import { leer } from '../helpers/compilado.mjs';
import { crearCopia } from '../helpers/copia.mjs';
import { capturar } from '../helpers/captura.mjs';
import {
  abrirNavegador,
  fijarTamano,
  medirDesborde,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const CAPTURAS = 'reports/pruebas';
const LARGA = 'Supercalifragilisticoespialidoso'.repeat(3);
const TITULO = `Título muy largo de prueba ${'con muchas palabras seguidas '.repeat(5)}y ${LARGA}`;
const RESUMEN = `${LARGA} `.padEnd(LARGO_RESUMEN, 'resumen al máximo ').slice(0, LARGO_RESUMEN);

const carpeta = (copia, nombre) => copia.ruta(`src/content/${nombre}`);
const editar = (ruta, cambios) => {
  let texto = readFileSync(ruta, 'utf8');
  for (const [campo, valor] of Object.entries(cambios)) {
    texto = texto.replace(new RegExp(`^${campo}:.*$`, 'm'), () => `${campo}: ${valor}`);
  }
  writeFileSync(ruta, texto);
};
const comillas = (texto) => JSON.stringify(texto);

/** Deja `cantidad` entradas, todas copias de la primera con los cambios que correspondan. */
function repetir(copia, nombre, modelo, cantidad, cambios) {
  const base = readFileSync(`${carpeta(copia, nombre)}/${modelo}.md`, 'utf8');
  for (const archivo of readdirSync(carpeta(copia, nombre))) {
    rmSync(`${carpeta(copia, nombre)}/${archivo}`);
  }
  for (let i = 1; i <= cantidad; i += 1) {
    const ruta = `${carpeta(copia, nombre)}/${i === 1 ? modelo : `${nombre}-${i}`}.md`;
    writeFileSync(ruta, base);
    editar(ruta, cambios(i));
  }
}

function sinEntrevista(copia) {
  const ruta = copia.ruta('src/content/portada/index.yaml');
  writeFileSync(
    ruta,
    readFileSync(ruta, 'utf8').replace(/^entrevista:[\s\S]*$/m, 'preguntas: []\n'),
  );
}

// La imagen de la entrevista ya está en la copia, así que se reutiliza como portada.
function conImagenHero(copia) {
  const ruta = copia.ruta('src/content/portada/index.yaml');
  const imagen = '../../assets/contenido/portada/entrevista/imagen.webp';
  writeFileSync(ruta, `imagenHero: '${imagen}'\n${readFileSync(ruta, 'utf8')}`);
}

const vaciar = (copia, nombre) => {
  rmSync(carpeta(copia, nombre), { recursive: true });
  mkdirSync(carpeta(copia, nombre));
};

const CASOS = {
  vacio(copia) {
    for (const nombre of ['areas', 'equipo', 'articulos', 'testimonios']) vaciar(copia, nombre);
    sinEntrevista(copia);
  },
  uno(copia) {
    repetir(copia, 'areas', 'familia', 1, () => ({}));
    repetir(copia, 'equipo', 'socio-a', 1, () => ({ areas: "['familia']" }));
    vaciar(copia, 'articulos');
    vaciar(copia, 'testimonios');
    sinEntrevista(copia);
    conImagenHero(copia);
  },
  muchos(copia) {
    repetir(copia, 'areas', 'familia', 12, (i) => ({
      titulo: comillas(i === 1 ? TITULO : `Área de prueba ${i}`),
      resumen: comillas(RESUMEN),
      orden: i,
    }));
    repetir(copia, 'equipo', 'socio-a', 6, (i) => ({
      nombre: comillas(i === 1 ? `Nombre ${LARGA}` : `Persona de prueba ${i}`),
      cargo: comillas(i === 1 ? LARGA : 'Socio'),
      areas: "['familia']",
      orden: i,
    }));
    repetir(copia, 'articulos', 'articulo-de-ejemplo-1', 3, () => ({
      titulo: comillas(TITULO),
      autor: "'socio-a'",
      area: "'familia'",
    }));
  },
};

const RUTAS = {
  vacio: ['/', '/areas', '/equipo', '/articulos', '/contacto'],
  uno: ['/', '/areas', '/areas/familia', '/equipo', '/equipo/socio-a', '/contacto'],
  muchos: [
    '/',
    '/areas',
    '/areas/familia',
    '/equipo',
    '/equipo/socio-a',
    '/articulos',
    '/articulos/articulo-de-ejemplo-1',
    '/contacto',
  ],
};

mkdirSync(CAPTURAS, { recursive: true });

for (const [caso, preparar] of Object.entries(CASOS)) {
  describe(`Contenido límite: ${caso}`, () => {
    let copia;
    let detener;
    let driver;
    before(async () => {
      copia = crearCopia();
      preparar(copia);
      copia.compilar();
      detener = await iniciarVistaPrevia({ raiz: copia.raiz });
      driver = await abrirNavegador(Browser.CHROME);
    });
    after(async () => {
      await driver?.quit();
      detener?.();
      copia?.eliminar();
    });

    it('no se desborda ni rompe la accesibilidad en ninguna página', async () => {
      for (const ruta of RUTAS[caso]) {
        await fijarTamano(driver, 320);
        await driver.get(URL_BASE + ruta);
        for (const ancho of [320, 768, 1280]) {
          await fijarTamano(driver, ancho);
          assert.deepEqual(await medirDesborde(driver), { ancho, sobra: 0 }, `${ruta} ${ancho}`);
        }
        assert.deepEqual(await revisarAccesibilidad(driver), [], ruta);
      }
      for (const [nombre, ruta] of [
        ['portada', '/'],
        ['areas', '/areas'],
      ]) {
        for (const ancho of [375, 1440]) {
          await capturar(
            driver,
            URL_BASE + ruta,
            ancho,
            `${CAPTURAS}/${caso}-${nombre}-${ancho}.png`,
          );
        }
      }
    });

    if (caso === 'uno') {
      it('F3 con imagen de portada el hero la muestra con medidas reservadas y prioridad', () => {
        const inicio = leer('index.html', copia.raiz);
        const hero = inicio.slice(
          inicio.indexOf('<section id="inicio"'),
          inicio.indexOf('</section>'),
        );
        const [imagen] = hero.match(/<img\b[^>]*>/) ?? [];
        assert.ok(imagen, 'el hero no tiene imagen');
        assert.match(imagen, /fetchpriority="high"/);
        assert.match(imagen, /loading="eager"/);
        assert.match(imagen, /width="\d+"/);
        assert.match(imagen, /height="\d+"/);
      });
    }

    if (caso === 'vacio') {
      it('F3 sin imagen ni áreas el hero no deja imagen rota ni columna vacía', () => {
        const inicio = leer('index.html', copia.raiz);
        const hero = inicio.slice(
          inicio.indexOf('<section id="inicio"'),
          inicio.indexOf('</section>'),
        );
        assert.doesNotMatch(hero, /<img\b/);
        assert.doesNotMatch(hero, /Áreas de práctica/);
        assert.doesNotMatch(hero, /hero-lateral/);
      });

      it('PE-25 la portada no muestra secciones vacías y los listados lo explican', () => {
        const pagina = (ruta) => leer(ruta, copia.raiz);
        const secciones = [...pagina('index.html').matchAll(/<section id="([^"]+)"/g)];
        assert.deepEqual(
          secciones.map(([, id]) => id),
          ['inicio', 'nosotros', 'contacto'],
        );
        assert.match(pagina('areas.html'), /Todavía no hay áreas publicadas/);
        assert.match(pagina('equipo.html'), /Todavía no hay perfiles publicados/);
        assert.match(pagina('articulos.html'), /Todavía no hay artículos publicados/);
      });
    }
  });
}
