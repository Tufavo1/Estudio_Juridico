import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By, Key, until } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano } from '../helpers/navegador.mjs';
import { iniciarDesarrollo, URL_DESARROLLO } from '../helpers/servidor.mjs';

// El panel escribe en el repositorio. Se guarda una copia para dejarlo igual al terminar.
const CARPETAS = ['src/content', 'src/assets/contenido'];
const copia = mkdtempSync(join(tmpdir(), 'contenido-'));

const TITULO = 'Entrada creada por la prueba';
const SLUG = 'entrada-creada-por-la-prueba';
const ARTICULO = `src/content/articulos/${SLUG}.md`;
const IMAGEN = `src/assets/contenido/articulos/${SLUG}/imagen.webp`;

describe('El panel escribe lo que Astro lee', () => {
  let detener;
  let driver;

  before(async () => {
    CARPETAS.forEach((c, i) => cpSync(c, join(copia, String(i)), { recursive: true }));
    detener = await iniciarDesarrollo();
    driver = await abrirNavegador(Browser.CHROME);
    await fijarTamano(driver, 1280, 1600);
  });

  after(async () => {
    await driver?.quit();
    detener?.();
    CARPETAS.forEach((carpeta, i) => {
      rmSync(carpeta, { recursive: true, force: true });
      cpSync(join(copia, String(i)), carpeta, { recursive: true });
    });
    rmSync(copia, { recursive: true, force: true });
  });

  const buscar = (localizador) => driver.wait(until.elementLocated(localizador), 30000);
  const campo = async (etiqueta) => {
    const rotulo = await buscar(
      By.xpath(`//label[starts-with(normalize-space(.), '${etiqueta}')]`),
    );
    return driver.findElement(By.id(await rotulo.getAttribute('for')));
  };
  const reemplazar = async (etiqueta, texto) => {
    const entrada = await campo(etiqueta);
    await entrada.sendKeys(Key.chord(Key.CONTROL, 'a'), texto);
  };
  const pulsar = async (texto) => {
    const boton = await buscar(By.xpath(`//button[normalize-space(.)='${texto}']`));
    await driver.wait(until.elementIsEnabled(boton), 10000);
    await boton.click();
  };
  const elegir = async (etiqueta, opcion) => {
    await (await campo(etiqueta)).sendKeys(opcion);
    await (await buscar(By.xpath(`//*[@role='option'][contains(., '${opcion}')]`))).click();
  };
  const esperarQue = (condicion, motivo) => driver.wait(async () => condicion(), 15000, motivo);
  const leer = (ruta) => (existsSync(ruta) ? readFileSync(ruta, 'utf8') : '');
  const muestra = async () => {
    await esperar(1500);
    await driver.get(`${URL_DESARROLLO}/muestra`);
    return driver.findElement(By.css('main')).getText();
  };

  it('crea un artículo con fecha, relaciones, imagen, video y texto', async () => {
    await driver.get(`${URL_DESARROLLO}/keystatic/collection/articulos/create`);
    await (await campo('Título')).sendKeys(TITULO);
    // El selector de fecha depende del idioma del navegador, así que se fija su valor.
    await driver.executeScript(
      `Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
         .call(arguments[0], '2026-12-22');
       arguments[0].dispatchEvent(new Event('input', { bubbles: true }));`,
      await campo('Fecha'),
    );
    // Las relaciones se muestran con la dirección de la entrada.
    await elegir('Autor', 'socia-b');
    await elegir('Área', 'penal');
    await (await campo('Resumen')).sendKeys('Resumen escrito por la prueba.');
    await (await campo('Video')).sendKeys('https://youtu.be/w5wtpKbwqE8');

    // El selector de archivos se crea al vuelo: se agrega a la página para poder usarlo.
    await driver.executeScript(`
      HTMLInputElement.prototype.click = function () {
        if (this.type === 'file') document.body.append(this);
      };`);
    await pulsar('Choose file');
    const selector = await buscar(By.css('input[type="file"]'));
    await selector.sendKeys(resolve('src/assets/contenido/areas/familia/imagen.webp'));

    await pulsar('Borrador');
    await (await buscar(By.xpath("//*[@role='option'][contains(., 'Publicado')]"))).click();
    const editor = await buscar(By.css('[contenteditable="true"]'));
    await editor.click();
    await editor.sendKeys('Texto escrito desde el panel.');
    await esperar(500);
    await pulsar('Create');

    await esperarQue(() => leer(ARTICULO).includes('Texto escrito'), 'no se escribió el archivo');
    const escrito = leer(ARTICULO);
    assert.match(escrito, /fecha: ['"]?2026-12-22/);
    assert.match(escrito, /autor: socia-b/);
    assert.match(escrito, /area: penal/);
    assert.ok(escrito.includes(`imagen: ../../assets/contenido/articulos/${SLUG}/imagen.webp`));
    assert.ok(existsSync(IMAGEN));

    const pagina = await muestra();
    for (const texto of [TITULO, '22 de diciembre de 2026', 'Penal', 'Por Socia B']) {
      assert.ok(pagina.includes(texto), `la muestra no contiene "${texto}"`);
    }
    const imagen = await driver.findElement(By.css(`article a[href="/articulos/${SLUG}"]`));
    const ancho = await driver.executeScript(
      `const i = arguments[0].closest('article').querySelector('img');
       i.scrollIntoView(); return i.decode().then(() => i.naturalWidth);`,
      imagen,
    );
    assert.ok(ancho > 0);
  });

  it('edita el artículo y Astro muestra el cambio', async () => {
    await driver.get(`${URL_DESARROLLO}/keystatic/collection/articulos/item/${SLUG}`);
    await campo('Resumen');
    await esperar(1000);
    await reemplazar('Resumen', 'Resumen editado por la prueba.');
    await pulsar('Save');
    await esperarQue(() => leer(ARTICULO).includes('Resumen editado'), 'no se guardó el cambio');
    assert.ok((await muestra()).includes('Resumen editado por la prueba.'));
  });

  it('borra el artículo con su imagen', async () => {
    await driver.get(`${URL_DESARROLLO}/keystatic/collection/articulos/item/${SLUG}`);
    await campo('Resumen');
    await (
      await buscar(By.xpath("//button[contains(., 'Delete') or @aria-label='Delete']"))
    ).click();
    await (
      await buscar(By.xpath("//*[@role='alertdialog']//button[contains(., 'delete')]"))
    ).click();
    await esperarQue(() => !existsSync(ARTICULO), 'no se borró el archivo');
    assert.equal(existsSync(IMAGEN), false);
    assert.equal((await muestra()).includes(TITULO), false);
  });

  for (const [pagina, etiqueta, texto] of [
    ['portada', 'Bajada', 'Bajada guardada desde el panel.'],
    ['ajustes', 'Domicilio', 'Domicilio guardado desde el panel'],
  ]) {
    it(`guarda ${pagina} y la portada muestra el cambio`, async () => {
      const archivo = `src/content/${pagina}/index.yaml`;
      await driver.get(`${URL_DESARROLLO}/keystatic/singleton/${pagina}`);
      await campo(etiqueta);
      await esperar(1000);
      await reemplazar(etiqueta, texto);
      await pulsar('Save');
      await esperarQue(() => leer(archivo).includes(texto), 'no se guardó');
      await esperar(1500);
      await driver.get(URL_DESARROLLO);
      assert.ok((await driver.findElement(By.css('body')).getText()).includes(texto));
    });
  }
});
