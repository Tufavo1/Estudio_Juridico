// Lo que se hace en el panel llega al sitio: se escribe por el Worker compilado y se compila desde
// esa base.

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import sharp from 'sharp';
import { SALIDA } from '../helpers/compilado.mjs';
import { crearCopia } from '../helpers/copia.mjs';
import { iniciarCompilado } from '../helpers/panel-compilado.mjs';

const TITULO = 'Entrada creada por la prueba';
const SLUG = 'entrada-creada-por-la-prueba';

let copia;
let ruta;
// Nombre con el que la imagen subida sale publicada.
const publicada = () => {
  const nombre = ruta.split('/').pop().split('.')[0];
  return readdirSync(salida('_astro')).some((archivo) => archivo.startsWith(nombre));
};
before(() => {
  copia = crearCopia();
});
after(() => {
  copia?.eliminar();
  if (carpeta) rmSync(carpeta, { recursive: true, force: true, maxRetries: 3 });
});

const salida = (archivo) => copia.ruta(`${SALIDA}/${archivo}`);
const pagina = (archivo) => readFileSync(salida(archivo), 'utf8');
const texto = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

/** Cada paso abre la base, pide lo que haya que pedir, la suelta y compila desde ella. */
let carpeta;
async function enElPanel(pasos) {
  const panel = await iniciarCompilado(carpeta ? { carpeta, migrada: true } : undefined);
  carpeta = panel.carpeta;
  const pedir = async (metodo, rutaApi, json, extra = {}) => {
    const respuesta = await panel.pedir(rutaApi, {
      method: metodo,
      body: extra.body ?? (json === undefined ? undefined : JSON.stringify(json)),
      headers: {
        ...(metodo !== 'GET' && {
          'content-type': extra.tipo ?? 'application/json',
          origin: 'https://estudio.example',
          'sec-fetch-site': 'same-origin',
          'x-panel': '1',
        }),
      },
    });
    const datos = await respuesta.json();
    assert.ok(respuesta.status < 300, `${metodo} ${rutaApi}: ${JSON.stringify(datos)}`);
    return datos;
  };
  await pasos(pedir);
  await panel.soltar();
  copia.compilar({ ORIGEN_CONTENIDO: 'd1', D1_LOCAL: carpeta });
}

describe('del panel al sitio', () => {
  it('un artículo nuevo sale con fecha, autor, área, imagen, video y texto', async () => {
    const foto = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: '#406080' },
    })
      .webp()
      .toBuffer();
    await enElPanel(async (pedir) => {
      const subida = await pedir('POST', '/api/admin/imagenes?nombre=prueba.webp', undefined, {
        body: foto,
        tipo: 'image/webp',
      });
      ruta = subida.imagen.ruta;
      await pedir('POST', '/api/admin/contenido/articulos', {
        estado: 'publicado',
        cuerpo: 'Texto escrito desde el panel.',
        datos: {
          titulo: TITULO,
          fecha: '2026-12-22',
          autor: 'socia-b',
          area: 'penal',
          resumen: 'Resumen escrito por la prueba.',
          video: 'https://youtu.be/w5wtpKbwqE8',
          imagen: ruta,
        },
      });
    });
    const html = pagina(`articulos/${SLUG}.html`);
    for (const esperado of [
      TITULO,
      '22 de diciembre de 2026',
      'Penal',
      'Elena Ejemplo Salas',
      'Texto escrito desde el panel.',
    ]) {
      assert.ok(texto(html).toLowerCase().includes(esperado.toLowerCase()), `falta ${esperado}`);
    }
    assert.match(html, /w5wtpKbwqE8/);
    const [, imagen] = /<img[^>]+src="\/(_astro\/[^"]+\.webp)"/.exec(html);
    assert.ok(existsSync(salida(imagen)));
    assert.equal(publicada(), true);
    assert.match(pagina('articulos.html'), new RegExp(`href="/articulos/${SLUG}"`));
  });

  it('editarlo cambia el sitio', async () => {
    await enElPanel(async (pedir) => {
      const { entrada } = await pedir('GET', `/api/admin/contenido/articulos/${SLUG}`);
      await pedir('PUT', `/api/admin/contenido/articulos/${SLUG}`, {
        revision: entrada.revision,
        cuerpo: entrada.cuerpo,
        datos: { ...entrada.datos, resumen: 'Resumen editado por la prueba.' },
      });
    });
    assert.match(pagina(`articulos/${SLUG}.html`), /Resumen editado por la prueba\./);
  });

  it('borrarlo lo saca del sitio junto con su imagen', async () => {
    await enElPanel(async (pedir) => {
      const base = `/api/admin/contenido/articulos/${SLUG}`;
      const { entrada } = await pedir('GET', base);
      const { entrada: enPapelera } = await pedir('POST', `${base}/papelera`, {
        revision: entrada.revision,
      });
      assert.equal(enPapelera.estado, 'papelera');
    });
    assert.equal(existsSync(salida(`articulos/${SLUG}.html`)), false);
    assert.doesNotMatch(pagina('articulos.html'), new RegExp(SLUG));
    // Sin entradas que la usen, la imagen no se publica.
    assert.equal(publicada(), false);
  });

  it('guardar la portada y los datos del estudio cambia la portada', async () => {
    await enElPanel(async (pedir) => {
      for (const [coleccion, campo, valor] of [
        ['portada', 'bajada', 'Texto guardado desde el panel.'],
        ['ajustes', 'domicilio', 'Domicilio ficticio guardado desde el panel'],
      ]) {
        const [{ slug }] = (await pedir('GET', `/api/admin/contenido?coleccion=${coleccion}`))
          .entradas;
        const base = `/api/admin/contenido/${coleccion}/${slug}`;
        const { entrada } = await pedir('GET', base);
        await pedir('PUT', base, {
          revision: entrada.revision,
          cuerpo: '',
          datos: { ...entrada.datos, [campo]: valor },
        });
      }
    });
    const portada = texto(pagina('index.html'));
    assert.ok(portada.includes('Texto guardado desde el panel.'));
    assert.ok(portada.includes('Domicilio ficticio guardado desde el panel'));
  });
});
