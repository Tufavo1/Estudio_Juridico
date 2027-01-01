// Pruebas del contexto que viaja: el área y la situación elegidas llegan al formulario y a WhatsApp
// sin que la persona las repita.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { Browser, By, logging } from 'selenium-webdriver';
import LogInspector from 'selenium-webdriver/bidi/logInspector.js';
import { parse } from 'yaml';
import {
  abrirNavegador,
  fijarTamano,
  NAVEGADORES,
  revisarAccesibilidad,
} from '../helpers/navegador.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Los textos salen del contenido, así la prueba sigue lo que se escriba en el panel.
const { mensajeInicial: BASE } = parse(readFileSync('src/content/ajustes/index.yaml', 'utf8'));
const AREAS = new Map(
  readdirSync('src/content/areas').map((archivo) => {
    const texto = readFileSync(`src/content/areas/${archivo}`, 'utf8');
    return [
      archivo.replace('.md', ''),
      {
        titulo: /^titulo: (.+)$/m.exec(texto)[1],
        publicada: /^publicada: true/m.test(texto),
        situaciones: [...texto.matchAll(/^[-*] +(.+)$/gm)].map(([, t]) =>
          t.trim().replace(/\.$/, ''),
        ),
      },
    ];
  }),
);
const { titulo: FAMILIA, situaciones: SITUACIONES } = AREAS.get('familia');
const [PRIMERA, SEGUNDA] = SITUACIONES;
const SLUG = 'consulta-familia--pension-de-alimentos';
const OTRA = 'consulta-familia--cuidado-personal-y-relacion-directa-y-regular';

const conArea = `${BASE}\nÁrea: ${FAMILIA}`;
const conSituacion = `${conArea}\nSituación: ${PRIMERA}`;
const PAGINAS = ['/', '/contacto', '/areas/familia'];

let detener;
before(async () => {
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

/** Intermediario que anota todo lo que el navegador pide al servidor. */
async function anotador() {
  const pedidos = [];
  const { host, hostname, port } = new URL(URL_BASE);
  const servidor = createServer((entrada, salida) => {
    const partes = [];
    entrada.on('data', (parte) => partes.push(parte));
    entrada.on('end', () => {
      const cuerpo = Buffer.concat(partes);
      pedidos.push(decodeURI(`${entrada.url} ${JSON.stringify(entrada.headers)} ${cuerpo}`));
      const destino = request(
        {
          hostname,
          port,
          path: entrada.url,
          method: entrada.method,
          headers: { ...entrada.headers, host },
        },
        (respuesta) => {
          salida.writeHead(respuesta.statusCode, respuesta.headers);
          respuesta.pipe(salida);
        },
      );
      destino.end(cuerpo);
    });
  });
  await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
  return {
    pedidos,
    base: `http://127.0.0.1:${servidor.address().port}`,
    cerrar: () => {
      servidor.closeAllConnections();
      servidor.close();
    },
  };
}

for (const navegador of NAVEGADORES) {
  describe(`El contexto viaja en ${navegador}`, () => {
    let driver;
    const errores = [];
    before(async () => {
      driver = await abrirNavegador(navegador);
      if (navegador !== Browser.CHROME) {
        const inspector = await LogInspector(driver);
        await inspector.onLog((entrada) => {
          if (entrada.level === 'error') errores.push(entrada.text);
        });
      }
    });
    after(() => driver?.quit());

    const js = (codigo, ...valores) => driver.executeScript(codigo, ...valores);
    const abrir = async (ruta, ancho = 390, base = URL_BASE) => {
      // Sin pasar por una página vacía, cambiar solo el fragmento no recarga.
      await driver.get('about:blank');
      await fijarTamano(driver, ancho, 844);
      await driver.get(base + ruta);
      await js('return document.fonts.ready.then(() => true)');
    };
    const pulsar = async (selector) => {
      const elemento = await driver.findElement(By.css(selector));
      await js('arguments[0].scrollIntoView({ block: "center" })', elemento);
      await elemento.click();
    };
    const campos = () =>
      js(`return { tipo: document.querySelector('#campo-tipo').value,
        mensaje: document.querySelector('#campo-mensaje').value,
        contador: document.querySelector('#contador').textContent.trim() };`);
    // La situación se anuncia sobre los campos y no se escribe en el mensaje.
    const esperarSituacion = (situacion) =>
      driver.wait(
        () =>
          js(
            `return !!document.querySelector('#formulario [data-actual]:not([data-distinto]) [data-resumen]')
               ?.textContent.includes(arguments[0])`,
            situacion,
          ),
        5000,
        `no se anuncia ${situacion}`,
      );
    const elegirTipo = (valor) =>
      js(
        `const tipo = document.querySelector('#campo-tipo');
         tipo.value = arguments[0];
         tipo.dispatchEvent(new Event('change', { bubbles: true }));`,
        valor,
      );
    const whatsapp = (selector = 'a[href^="https://wa.me/"]') =>
      js(
        `return [...document.querySelectorAll(arguments[0])]
           .map((a) => new URL(a.href).searchParams.get('text'));`,
        selector,
      );
    const todosDicen = async (esperado) => {
      const textos = await whatsapp();
      assert.ok(textos.length >= 3, `solo hay ${textos.length} enlaces`);
      assert.deepEqual(
        textos,
        textos.map(() => esperado),
      );
    };
    const formularioALaVista = () =>
      driver.wait(
        () =>
          js(`const c = document.querySelector('#formulario').getBoundingClientRect();
            return c.top >= -1 && c.top < innerHeight / 2;`),
        5000,
        'el formulario no quedó a la vista',
      );

    it('a 390 la portada lleva al formulario con área y situación en 2 toques', async () => {
      await abrir('/');
      await pulsar('#inicio details[name="situacion"]:nth-of-type(3) summary');
      await pulsar(`#inicio a[href="/contacto#${SLUG}"]`);
      await esperarSituacion(PRIMERA);
      assert.deepEqual(await campos(), {
        tipo: 'familia',
        mensaje: '',
        contador: `0 de ${1000 - `Situación: ${PRIMERA}\n`.length} caracteres`,
      });
      await formularioALaVista();
      assert.equal(await js('return document.activeElement.tagName'), 'BODY');
      await todosDicen(conSituacion);
    });

    it('con un área abierta los botones de la portada la llevan, y al cerrarla vuelven', async () => {
      await abrir('/');
      const acciones = () =>
        js(`return [...document.querySelectorAll('#inicio .hero-acciones a')]
          .map((a) => a.getAttribute('href'));`);
      const originales = await acciones();
      const fila = '#inicio details[name="situacion"]:nth-of-type(3) summary';
      await pulsar(fila);
      await driver.wait(
        async () => (await acciones())[0] === '/contacto#consulta-familia',
        5000,
        'Agenda no lleva el área',
      );
      assert.deepEqual(await whatsapp('#inicio .hero-acciones a[href^="https://wa.me/"]'), [
        conArea,
      ]);
      await pulsar(fila);
      await driver.wait(async () => (await acciones())[0] === originales[0], 5000);
      assert.deepEqual(await acciones(), originales);

      await pulsar(fila);
      await driver.wait(async () => (await acciones())[0] !== originales[0], 5000);
      await pulsar('#inicio .hero-acciones a');
      await driver.wait(async () => (await campos()).tipo === 'familia', 5000);
      assert.equal((await campos()).mensaje, '');
      await todosDicen(conArea);
    });

    it('en la página del área tocar una situación llena el formulario de esa página', async () => {
      await abrir('/areas/familia');
      await todosDicen(conArea);
      const altos = await js(`return [...document.querySelectorAll('.prosa a[href^="#consulta-"]')]
        .map((a) => [a.textContent.trim(), a.getBoundingClientRect().height >= 44]);`);
      assert.deepEqual(
        altos,
        SITUACIONES.map((s) => [`${s}.`, true]),
      );
      // La lista no se duplica.
      assert.equal(
        await js('return document.querySelectorAll(".prosa li").length'),
        SITUACIONES.length,
      );
      await pulsar(`.prosa a[href="#${SLUG}"]`);
      await esperarSituacion(PRIMERA);
      assert.equal(new URL(await driver.getCurrentUrl()).pathname, '/areas/familia');
      assert.equal((await campos()).tipo, 'familia');
      await formularioALaVista();
      await todosDicen(conSituacion);
    });

    it('lo escrito no se toca al elegir otra situación, y la situación se reemplaza', async () => {
      await abrir('/areas/familia');
      await pulsar(`.prosa a[href="#${SLUG}"]`);
      await esperarSituacion(PRIMERA);
      const escrito = 'Tengo dos hijos & "dudas" <varias>.';
      await driver.findElement(By.id('campo-mensaje')).sendKeys(escrito);
      await pulsar(`.prosa a[href="#${OTRA}"]`);
      await esperarSituacion(SEGUNDA);
      assert.equal((await campos()).mensaje, escrito);
      await todosDicen(`${conArea}\nSituación: ${SEGUNDA}`);
    });

    it('en Contacto, al elegir o cambiar el área, todos los enlaces de WhatsApp la siguen', async () => {
      await abrir('/contacto');
      await todosDicen(BASE);
      await elegirTipo('familia');
      await todosDicen(conArea);
      await abrir(`/contacto#${SLUG}`);
      await esperarSituacion(PRIMERA);
      await elegirTipo('penal');
      await todosDicen(`${BASE}\nÁrea: ${AREAS.get('penal').titulo}`);
      for (const vacio of ['otra', '']) {
        await elegirTipo(vacio);
        await todosDicen(BASE);
      }
    });

    it('tras un envío correcto el formulario queda limpio y WhatsApp con su mensaje base', async () => {
      await abrir(`/contacto#${SLUG}`);
      await esperarSituacion(PRIMERA);
      await driver.findElement(By.id('campo-nombre')).sendKeys('Persona de ejemplo');
      await driver.findElement(By.id('campo-correo')).sendKeys('persona@example.com');
      await driver.findElement(By.id('campo-mensaje')).sendKeys('Consulta de ejemplo.');
      await pulsar('#campo-consentimiento');
      await pulsar('#enviar');
      await driver.wait(async () => (await campos()).mensaje === '', 10000, 'no se limpió');
      assert.equal((await campos()).tipo, '');
      await driver.wait(async () => (await whatsapp())[0] === BASE, 5000);
      await todosDicen(BASE);
    });

    it('un fragmento inventado u hostil no cambia campos, no crea nodos ni deja errores', async () => {
      const contar = () => js('return document.querySelectorAll("*").length');
      await abrir('/contacto');
      const antes = { campos: await campos(), nodos: await contar() };
      if (navegador === Browser.CHROME) await driver.manage().logs().get(logging.Type.BROWSER);
      errores.length = 0;
      for (const fragmento of [
        'consulta-inexistente',
        `consulta-familia--${encodeURIComponent('<img src=x onerror=alert(1)>')}`,
        'consulta-familia--<img src=x onerror=alert(1)>',
        'formulario',
        'campo-tipo',
        '%',
      ]) {
        await js('location.hash = arguments[0]', fragmento);
        await driver.sleep(150);
        assert.deepEqual(await campos(), antes.campos, fragmento);
        assert.equal(await contar(), antes.nodos, fragmento);
        assert.deepEqual(
          await whatsapp(),
          (await whatsapp()).map(() => BASE),
          fragmento,
        );
        // También al cargar la página con ese fragmento.
        await abrir(`/contacto#${fragmento}`);
        assert.deepEqual(await campos(), antes.campos, fragmento);
      }
      if (navegador === Browser.CHROME) {
        const registros = await driver.manage().logs().get(logging.Type.BROWSER);
        errores.push(...registros.filter((r) => r.level.name === 'SEVERE').map((r) => r.message));
      }
      assert.deepEqual(errores, []);
    });

    it('no guarda nada en el navegador ni pide la situación al servidor antes de enviar', async () => {
      const intermediario = await anotador();
      try {
        const guardado = () =>
          js(`return { local: { ...localStorage }, sesion: { ...sessionStorage },
            galletas: document.cookie };`);
        await abrir('/', 390, intermediario.base);
        const antes = await guardado();
        await pulsar('#inicio details[name="situacion"]:nth-of-type(3) summary');
        await pulsar(`#inicio a[href="/contacto#${SLUG}"]`);
        await esperarSituacion(PRIMERA);
        await driver.sleep(500);
        assert.deepEqual(await guardado(), antes);
        assert.deepEqual(await driver.manage().getCookies(), []);
        assert.ok(intermediario.pedidos.some((p) => p.startsWith('/contacto ')));
        const delatores = intermediario.pedidos.filter((p) =>
          /pension|Pensión|consulta-familia|Situación/i.test(p),
        );
        assert.deepEqual(delatores, []);
      } finally {
        intermediario.cerrar();
      }
    });

    it('cada página tiene ids únicos y axe no encuentra problemas graves', async () => {
      for (const ruta of PAGINAS) {
        await abrir(ruta);
        const repetidos =
          await js(`const ids = [...document.querySelectorAll('[id]')].map((n) => n.id);
          return ids.filter((id, i) => ids.indexOf(id) !== i);`);
        assert.deepEqual(repetidos, [], ruta);
        assert.deepEqual(await revisarAccesibilidad(driver), [], ruta);
      }
      // Hay un destino por cada área publicada y por cada una de sus situaciones.
      await abrir('/contacto');
      const destinos = await js(`return [...document.querySelectorAll('#formulario > [data-area]')]
        .map((d) => d.id);`);
      const esperados = [...AREAS.values()]
        .filter((a) => a.publicada)
        .reduce((total, a) => total + 1 + a.situaciones.length, 0);
      assert.equal(destinos.length, esperados);
    });
  });

  describe(`El contexto sin JavaScript en ${navegador}`, () => {
    let driver;
    before(async () => {
      driver = await abrirNavegador(navegador, { sinJavaScript: true });
    });
    after(() => driver?.quit());

    it('la situación lleva a Contacto con el formulario a la vista', async () => {
      await fijarTamano(driver, 390, 844);
      await driver.get(URL_BASE);
      await driver.findElement(By.css('#inicio details:nth-of-type(3) summary')).click();
      await driver.findElement(By.css(`#inicio a[href="/contacto#${SLUG}"]`)).click();
      await driver.wait(
        async () => (await driver.getCurrentUrl()).endsWith(`/contacto#${SLUG}`),
        5000,
      );
      const titulo = await driver.findElement(By.css('#formulario h2'));
      await driver.wait(
        async () => {
          const { y } = await titulo.getRect();
          const desplazado = await driver.executeScript('return scrollY');
          return y - desplazado >= -1 && y - desplazado < 422;
        },
        5000,
        'el formulario no quedó a la vista',
      );
    });
  });
}
