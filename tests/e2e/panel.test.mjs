// Prueba que lo guardado en el panel lo lea el sitio.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { Browser, By, Key, until } from 'selenium-webdriver';
import sharp from 'sharp';
import { crearCopia } from '../helpers/copia.mjs';
import { abrirNavegador, fijarTamano } from '../helpers/navegador.mjs';
import { iniciarDesarrollo, URL_DESARROLLO } from '../helpers/servidor.mjs';

// El panel escribe archivos, así que corre sobre una copia del proyecto.
const copia = crearCopia();

const TITULO = 'Entrada creada por la prueba';
const SLUG = 'entrada-creada-por-la-prueba';
const ARTICULO = copia.ruta(`src/content/articulos/${SLUG}.md`);
const IMAGEN = copia.ruta(`src/assets/contenido/articulos/${SLUG}/imagen.webp`);
// Imagen propia para subir, así no depende de las que haya en el contenido.
const PARA_SUBIR = copia.ruta('prueba.webp');
await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#406080' } })
  .webp()
  .toFile(PARA_SUBIR);

// Crea, edita y borra contenido desde el panel.
describe('El panel escribe lo que Astro lee', () => {
  let detener;
  let driver;

  before(async () => {
    detener = await iniciarDesarrollo({ raiz: copia.raiz });
    driver = await abrirNavegador(Browser.CHROME);
    await fijarTamano(driver, 1280, 1600);
  });

  after(async () => {
    await driver?.quit();
    detener?.();
    copia.eliminar();
  });

  // Ayudantes para manejar los campos y botones del panel.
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
  // Si Astro recarga a mitad de la lectura, el elemento caduca: ese intento vale como «todavía no».
  const sinCaducar = (paso) => async () => {
    try {
      return await paso();
    } catch (error) {
      if (error.name === 'StaleElementReferenceError') return false;
      throw error;
    }
  };
  // Astro tarda en releer el contenido: se recarga hasta que la página refleje el cambio.
  const muestra = async (lista) => {
    let texto = '';
    await esperarQue(
      sinCaducar(async () => {
        await driver.get(`${URL_DESARROLLO}/muestra`);
        // Mientras Astro recarga puede no haber página que leer.
        const [principal] = await driver.findElements(By.css('main'));
        if (!principal) return false;
        texto = await principal.getText();
        return lista(texto);
      }),
      'la muestra no refleja el cambio',
    );
    return texto;
  };

  it('el inicio se entiende: marca del Estudio, tres grupos y sin términos internos', async () => {
    await driver.get(`${URL_DESARROLLO}/keystatic`);
    const visible = async () => {
      // El texto va en un objeto para que una página vacía no se reintente aquí.
      const leido = await driver.wait(
        sinCaducar(async () => ({
          texto: await (await driver.findElement(By.css('body'))).getText(),
        })),
        30000,
        'no se pudo leer la página',
      );
      return leido.texto;
    };
    await driver.wait(async () => /Página de inicio/i.test(await visible()), 30000, 'sin grupos');
    const inicio = await visible();
    // Los encabezados de grupo se muestran en mayúsculas.
    for (const texto of [
      'Panel del Estudio',
      'Página de inicio',
      'Contenido',
      'Datos del estudio',
    ]) {
      assert.ok(inicio.toLowerCase().includes(texto.toLowerCase()), `falta "${texto}"`);
    }
    assert.doesNotMatch(inicio, /Collections|Singletons/i);

    await driver.get(`${URL_DESARROLLO}/keystatic/collection/equipo`);
    await driver.wait(async () => /socio-a/.test(await visible()), 30000, 'sin lista');
    assert.match(await visible(), /Tomás Ejemplo Rivas/);
  });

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
    await selector.sendKeys(PARA_SUBIR);

    await pulsar('Borrador');
    await (await buscar(By.xpath("//*[@role='option'][contains(., 'Publicado')]"))).click();
    const editor = await buscar(By.css('[contenteditable="true"]'));
    await editor.click();
    await editor.sendKeys('Texto escrito desde el panel.');
    // El editor entrega el texto al formulario con retraso y no lo anuncia.
    await esperar(500);
    await pulsar('Crear');

    await esperarQue(() => leer(ARTICULO).includes('Texto escrito'), 'no se escribió el archivo');
    const escrito = leer(ARTICULO);
    assert.match(escrito, /fecha: ['"]?2026-12-22/);
    assert.match(escrito, /autor: socia-b/);
    assert.match(escrito, /area: penal/);
    assert.ok(escrito.includes(`imagen: ../../assets/contenido/articulos/${SLUG}/imagen.webp`));
    assert.ok(existsSync(IMAGEN));

    const pagina = await muestra((texto) => texto.includes(TITULO));
    for (const texto of [TITULO, '22 de diciembre de 2026', 'Penal', 'Elena Ejemplo Salas']) {
      // La fecha y el área van en una etiqueta en mayúsculas, que getText devuelve ya transformada.
      assert.ok(
        pagina.toLowerCase().includes(texto.toLowerCase()),
        `la muestra no contiene "${texto}"`,
      );
    }
    // La medida va en un objeto para que un ancho 0 falle en la comprobación y no se reintente.
    const { ancho } = await driver.wait(
      sinCaducar(async () => {
        const enlace = await driver.findElement(By.css(`article a[href="/articulos/${SLUG}"]`));
        const medido = await driver.executeScript(
          `const i = arguments[0].closest('article').querySelector('img');
           i.scrollIntoView(); return i.decode().then(() => i.naturalWidth);`,
          enlace,
        );
        return { ancho: medido };
      }),
      15000,
      'no se pudo medir la imagen',
    );
    assert.ok(ancho > 0);
  });

  it('edita el artículo y Astro muestra el cambio', async () => {
    await driver.get(`${URL_DESARROLLO}/keystatic/collection/articulos/item/${SLUG}`);
    await campo('Resumen');
    // El panel puede volver a cargar la entrada después de mostrar el campo, sin avisarlo.
    await esperar(1000);
    await reemplazar('Resumen', 'Resumen editado por la prueba.');
    await pulsar('Guardar');
    await esperarQue(() => leer(ARTICULO).includes('Resumen editado'), 'no se guardó el cambio');
    await muestra((texto) => texto.includes('Resumen editado por la prueba.'));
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
    await muestra((texto) => !texto.includes(TITULO));
  });

  for (const [pagina, etiqueta, texto] of [
    ['portada', 'Texto de presentación', 'Texto guardado desde el panel.'],
    ['ajustes', 'Domicilio', 'Domicilio guardado desde el panel'],
  ]) {
    it(`guarda ${pagina} y la portada muestra el cambio`, async () => {
      const archivo = copia.ruta(`src/content/${pagina}/index.yaml`);
      await driver.get(`${URL_DESARROLLO}/keystatic/singleton/${pagina}`);
      await campo(etiqueta);
      // Igual que al editar un artículo: la carga del panel no se anuncia.
      await esperar(1000);
      await reemplazar(etiqueta, texto);
      await pulsar('Save');
      await esperarQue(() => leer(archivo).includes(texto), 'no se guardó');
      await esperarQue(
        sinCaducar(async () => {
          await driver.get(URL_DESARROLLO);
          return (await driver.findElement(By.css('body')).getText()).includes(texto);
        }),
        'la portada no muestra el cambio',
      );
    });
  }
});
