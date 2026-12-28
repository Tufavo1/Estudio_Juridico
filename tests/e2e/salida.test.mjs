// Revisa los archivos que se publican.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import sharp from 'sharp';
import { detectarFrasesProhibidas } from '../../src/lib/etica.ts';
import { limiteDe } from '../../src/lib/peso-imagenes.ts';
import { archivos, leer, paginasHtml, rutasDelSitio } from '../helpers/compilado.mjs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Rutas que deben existir, las que no, y lo que nunca puede aparecer.
const RUTAS_ESPERADAS = [
  '/',
  '/areas',
  '/areas/familia',
  '/areas/penal',
  '/areas/penal-economico',
  '/articulos',
  '/articulos/articulo-de-ejemplo-1',
  '/articulos/articulo-de-ejemplo-2',
  '/articulos/articulo-de-ejemplo-3',
  '/aviso-legal',
  '/contacto',
  '/equipo',
  '/equipo/socia-b',
  '/equipo/socio-a',
  '/privacidad',
];

const NO_EXISTEN = [
  '/no-existe',
  '/areas/no-existe',
  '/areas/area-no-publicada',
  '/equipo/socio-c',
  '/articulos/articulo-de-ejemplo-borrador',
  '/muestra',
];

const OCULTOS = [
  'Bruno Ejemplo Lagos',
  'socio-c',
  'Recursos ante tribunales superiores',
  'area-no-publicada',
  'Cómo es un juicio oral',
  'articulo-de-ejemplo-borrador',
  'Cliente de ejemplo 4',
];

const PAGINAS_DE_ERROR = ['404.html', '500.html'];
// Las que no se indexan nunca, fuera también del mapa del sitio: los errores y la entrada al panel.
const SIN_INDICE = [...PAGINAS_DE_ERROR, 'ingresar.html'];
// Ayudantes para extraer datos del HTML.
const uno = (html, patron) => {
  const hallados = [...html.matchAll(patron)];
  assert.equal(hallados.length, 1, `${patron} aparece ${hallados.length} veces`);
  return hallados[0][1];
};
const texto = (html) =>
  html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

let detener;
let paginas;
before(async () => {
  paginas = paginasHtml();
  detener = await iniciarVistaPrevia();
});
after(() => detener?.());

// Mapa del sitio, metadatos, privacidad y contenido oculto.
describe('Salida compilada', () => {
  it('PA-15 entrega el mapa del sitio con todas las rutas públicas y ninguna otra', async () => {
    const indice = await fetch(`${URL_BASE}/sitemap-index.xml`);
    assert.equal(indice.status, 200);
    assert.match(await indice.text(), /sitemap-0\.xml/);
    assert.deepEqual(rutasDelSitio().sort(), RUTAS_ESPERADAS);
  });

  it('PA-15 robots.txt permite rastrear y apunta al mapa del sitio', async () => {
    const respuesta = await fetch(`${URL_BASE}/robots.txt`);
    assert.equal(respuesta.status, 200);
    const robots = await respuesta.text();
    assert.match(robots, /^User-agent: \*$/m);
    assert.match(robots, /^Allow: \/$/m);
    // Solo los rastreadores de IA nombrados quedan bloqueados (ver indexacion.test.mjs).
    assert.doesNotMatch(robots, /^User-agent: \*\n(?:Allow: \/\n)?Disallow:/m);
    assert.match(
      robots,
      /^Sitemap: https:\/\/mockup-estudio-juridico\.dinovance\.cl\/sitemap-index\.xml$/m,
    );
  });

  it('cada ruta responde 200 sin redirección y con encabezados de seguridad', async () => {
    for (const ruta of RUTAS_ESPERADAS) {
      const respuesta = await fetch(URL_BASE + ruta, { redirect: 'manual' });
      assert.equal(respuesta.status, 200, ruta);
      assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff', ruta);
    }
  });

  it('los llamados a la acción llegan a un formulario y no hay dos en una página', () => {
    assert.match(leer('contacto.html'), /<section id="formulario"/);
    for (const { archivo, html } of paginas) {
      assert.ok([...html.matchAll(/<form\b/g)].length <= 1, archivo);
    }
    // La portada y las áreas traen su propia consulta.
    for (const archivo of ['contacto.html', 'index.html', 'areas/familia.html']) {
      assert.equal([...leer(archivo).matchAll(/<form\b/g)].length, 1, archivo);
    }
    for (const archivo of ['index.html', 'areas.html', 'equipo.html']) {
      assert.match(leer(archivo), /href="\/contacto#formulario"/, archivo);
    }
  });

  it('el panel no existe y las rutas de la API responden como corresponde', async () => {
    for (const [ruta, estado] of [
      ['/keystatic', 404],
      ['/api/keystatic/tree', 404],
      ['/api/no-existe', 404],
      ['/api', 404],
      ['/api/contacto', 405],
    ]) {
      const respuesta = await fetch(URL_BASE + ruta);
      assert.equal(respuesta.status, estado, ruta);
      assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff', ruta);
    }
  });

  it('PE-05 lo inexistente y lo oculto responde 404 con enlaces de ayuda', async () => {
    for (const ruta of NO_EXISTEN) {
      const respuesta = await fetch(URL_BASE + ruta);
      assert.equal(respuesta.status, 404, ruta);
      const html = await respuesta.text();
      assert.match(html, /<h1[^>]*>No encontramos esta página<\/h1>/, ruta);
      const principal = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      assert.match(principal, /href="\/"/, ruta);
      assert.match(principal, /href="\/contacto"/, ruta);
    }
  });

  it('cada página tiene título y descripción propios', () => {
    for (const patron of [
      /<title>([^<]*)<\/title>/g,
      /<meta name="description" content="([^"]*)"/g,
    ]) {
      const valores = paginas.map(({ html }) => uno(html, patron));
      assert.ok(valores.every((v) => v.length > 0));
      assert.equal(new Set(valores).size, valores.length, valores.join('\n'));
    }
  });

  it('cada página declara canónica, Open Graph y los datos del estudio', () => {
    for (const { archivo, html } of paginas) {
      // Estas no declaran canónica: no deben indexarse como una página más.
      if (SIN_INDICE.includes(archivo)) {
        assert.doesNotMatch(html, /rel="canonical"/, archivo);
        assert.ok(uno(html, /<meta property="og:url" content="([^"]*)"/g), archivo);
      } else {
        const canonica = uno(html, /<link rel="canonical" href="([^"]*)"/g);
        assert.equal(uno(html, /<meta property="og:url" content="([^"]*)"/g), canonica, archivo);
        const ruta = new URL(canonica).pathname;
        assert.ok(RUTAS_ESPERADAS.includes(ruta), `${archivo}: ${ruta}`);
      }
      const datos = JSON.parse(
        uno(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
      );
      assert.equal(datos['@type'], 'LegalService', archivo);
    }
  });

  it('cada página tiene un solo h1 y no salta niveles de encabezado', () => {
    for (const { archivo, html } of paginas) {
      const niveles = [...html.matchAll(/<h([1-6])\b/g)].map(([, n]) => Number(n));
      assert.equal(niveles.filter((n) => n === 1).length, 1, archivo);
      assert.equal(niveles[0], 1, `${archivo} empieza en h${niveles[0]}`);
      niveles.forEach((n, i) => {
        if (i > 0) assert.ok(n - niveles[i - 1] <= 1, `${archivo}: ${niveles.join(' ')}`);
      });
    }
  });

  it('la maqueta pide no indexar y avisa que el contenido es de ejemplo', () => {
    for (const { archivo, html } of paginas) {
      assert.equal(uno(html, /<meta name="robots" content="([^"]*)"/g), 'noindex', archivo);
      assert.equal([...html.matchAll(/Maqueta con contenido de ejemplo/g)].length, 1, archivo);
    }
  });

  it('PE-14 el pie lleva los datos legales, el crédito y los enlaces legales', () => {
    for (const { archivo, html } of paginas) {
      const pie = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
      for (const dato of [
        'Razón social',
        'RUT',
        'Domicilio',
        'Correo',
        'Sitio desarrollado por Dinovance',
      ]) {
        assert.ok(pie.includes(dato), `${archivo}: falta ${dato}`);
      }
      assert.match(pie, /href="\/privacidad"/, archivo);
      assert.match(pie, /href="\/aviso-legal"/, archivo);
    }
  });

  it('el pie no repite ningún dato y lleva el año de la compilación', () => {
    const anio = new Date().getFullYear();
    for (const { archivo, html } of paginas) {
      const pie = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
      // Los dos rótulos salen del mismo ajuste. RF-26 exige el de Domicilio.
      const rotulos = [...pie.matchAll(/<dt[^>]*>([^<]*)<\/dt>/g)].map(([, v]) => v.trim());
      assert.deepEqual(
        rotulos,
        ['Razón social:', 'RUT:', 'Domicilio:', 'Horario:', 'Correo:'],
        archivo,
      );
      assert.ok(
        texto(pie).includes(`© ${anio} Dinovance. Todos los derechos reservados.`),
        `${archivo}: falta la línea de derechos de ${anio}`,
      );
    }
  });

  it('PE-15 cada página tiene sus acciones con WhatsApp y el código QR está solo en contacto', () => {
    for (const { archivo, html } of paginas) {
      const barra = uno(html, /<aside id="barra-accion"([\s\S]*?)<\/aside>/g);
      assert.equal(barra.match(/href="https:\/\/wa\.me\//g)?.length, 1, archivo);
      assert.match(barra, /Agenda tu consulta/, archivo);
      const qr = html.match(/aria-label="Código QR que abre el chat de WhatsApp"/g) ?? [];
      assert.equal(qr.length, archivo === 'contacto.html' ? 1 : 0, archivo);
    }
  });

  it('los enlaces y recursos internos existen', async () => {
    const enlaces = new Set();
    for (const { html } of paginas) {
      for (const [, ruta] of html.matchAll(/(?:href|src)="(\/[^"#]*)"/g)) enlaces.add(ruta);
    }
    for (const ruta of enlaces) {
      const respuesta = await fetch(URL_BASE + ruta);
      // El panel lo atiende el Worker y sin acceso responde como si no existiera.
      assert.equal(respuesta.status, ruta === '/admin' ? 404 : 200, ruta);
    }
  });

  it('el favicon responde y es cuadrado', async () => {
    for (const ruta of [
      '/favicon.ico',
      '/favicon.svg',
      '/favicon-96.png',
      '/apple-touch-icon.png',
    ]) {
      const respuesta = await fetch(URL_BASE + ruta);
      assert.equal(respuesta.status, 200, ruta);
      if (!ruta.endsWith('.png')) continue;
      const { width, height } = await sharp(Buffer.from(await respuesta.arrayBuffer())).metadata();
      assert.equal(width, height, ruta);
    }
  });

  it('cada ancla apunta a un elemento que existe', () => {
    const porRuta = new Map(
      paginas.map(({ archivo, html }) => [
        archivo === 'index.html' ? '/' : `/${archivo.replace(/\.html$/, '')}`,
        html,
      ]),
    );
    for (const [ruta, html] of porRuta) {
      for (const [, destino, ancla] of html.matchAll(/href="([^"#]*)#([^"]+)"/g)) {
        if (/^https?:/.test(destino)) continue;
        const pagina = porRuta.get(destino || ruta);
        assert.ok(pagina?.includes(`id="${ancla}"`), `${ruta}: ${destino}#${ancla}`);
      }
    }
  });

  it('cada imagen publicada existe, es lo que dice, pesa lo permitido y no lleva metadatos', async () => {
    const usadas = new Set();
    for (const { html } of paginas) {
      for (const [ruta] of html.matchAll(/\/_astro\/[\w.-]+\.(?:avif|webp|jpe?g|png)/g)) {
        usadas.add(ruta);
      }
    }
    assert.ok(usadas.size > 20);
    const formatos = { avif: 'heif', webp: 'webp', jpg: 'jpeg', jpeg: 'jpeg', png: 'png' };
    for (const ruta of usadas) {
      const respuesta = await fetch(URL_BASE + ruta);
      assert.equal(respuesta.status, 200, ruta);
      const contenido = Buffer.from(await respuesta.arrayBuffer());
      assert.ok(
        contenido.length <= limiteDe(ruta.split('/').at(-1)),
        `${ruta}: ${contenido.length}`,
      );
      const { format, exif, xmp, iptc } = await sharp(contenido).metadata();
      assert.equal(format, formatos[ruta.split('.').at(-1)], ruta);
      assert.deepEqual([exif, xmp, iptc], [undefined, undefined, undefined], ruta);
    }
  });

  it('cada fotografía se ofrece también en AVIF', () => {
    for (const { archivo, html } of paginas) {
      for (const [bloque] of html.matchAll(/<picture[\s\S]*?<\/picture>/g)) {
        assert.match(bloque, /type="image\/avif"/, archivo);
      }
      const fueraDePicture = html.replace(/<picture[\s\S]*?<\/picture>/g, '');
      assert.doesNotMatch(fueraDePicture, /<img[^>]+\/_astro\//, archivo);
    }
  });

  it('declara tarjeta para compartir, con imagen y texto alternativo', () => {
    for (const { archivo, html } of paginas) {
      assert.equal(
        uno(html, /<meta name="twitter:card" content="([^"]*)"/g),
        'summary_large_image',
        archivo,
      );
      assert.ok(uno(html, /<meta property="og:image:alt" content="([^"]*)"/g), archivo);
      const tipo = archivo.startsWith('articulos/') ? 'article' : 'website';
      assert.equal(uno(html, /<meta property="og:type" content="([^"]*)"/g), tipo, archivo);
      if (tipo === 'article') {
        assert.match(html, /property="article:published_time" content="\d{4}-\d{2}-\d{2}"/);
        assert.match(html, /property="article:author" content="[^"]+"/);
      }
    }
  });

  it('la imagen que se comparte en redes existe', async () => {
    for (const { archivo, html } of paginas) {
      const imagen = html.match(/<meta property="og:image" content="([^"]*)"/)?.[1];
      if (!imagen) continue;
      const respuesta = await fetch(URL_BASE + new URL(imagen).pathname);
      assert.equal(respuesta.status, 200, archivo);
    }
  });

  it('RF-07 el contenido oculto no aparece en ningún archivo compilado', () => {
    for (const ruta of archivos()) {
      const contenido = readFileSync(ruta, 'utf8');
      for (const oculto of OCULTOS) assert.ok(!contenido.includes(oculto), `${ruta}: ${oculto}`);
      assert.ok(!OCULTOS.some((oculto) => ruta.includes(oculto)), ruta);
    }
  });

  it('RF-07 el código del servidor tampoco lleva contenido oculto', () => {
    const raiz = '.cloudflare/output/v1/workers';
    const publicados = readdirSync(raiz, { recursive: true, withFileTypes: true }).filter((e) =>
      e.isFile(),
    );
    assert.ok(publicados.some((e) => e.name.endsWith('.mjs') || e.name.endsWith('.js')));
    for (const archivo of publicados) {
      const contenido = readFileSync(`${archivo.parentPath}/${archivo.name}`, 'utf8');
      for (const oculto of OCULTOS) {
        assert.ok(!contenido.includes(oculto), `${archivo.name}: ${oculto}`);
      }
    }
  });

  it('lo compilado no lleva mapas de código, rutas locales ni comentarios propios', () => {
    const todos = readdirSync('.cloudflare/output/v1/workers', {
      recursive: true,
      withFileTypes: true,
    }).filter((e) => e.isFile());
    for (const e of todos) {
      const ruta = `${e.parentPath}/${e.name}`;
      assert.ok(!ruta.endsWith('.map'), ruta);
      const contenido = readFileSync(ruta, 'utf8');
      assert.doesNotMatch(contenido, /\/home\/|\/Users\/|sourceMappingURL/, ruta);
      // Comentarios de este proyecto, tanto en el código del servidor como en la página.
      assert.doesNotMatch(contenido, /Único punto de control|\/\/ src\/|<!-- (?!@license)/, ruta);
    }
  });

  it('el formulario ocupa su lugar desde el primer dibujo y no envía sin su código', () => {
    const html = leer('contacto.html');
    const [formulario] = /<form[^>]*id="formulario-contacto"[^>]*>/.exec(html);
    assert.doesNotMatch(formulario, /\shidden/);
    const [boton] = /<button[^>]*id="enviar"[^>]*>/.exec(html);
    assert.match(boton, /\sdisabled/);
  });

  it('cada página pide por adelantado las dos fuentes latinas', () => {
    // Si llegan tarde, el texto cambia de ancho y empuja el contenido de los artículos.
    for (const { archivo, html } of paginas) {
      const precargas = [...html.matchAll(/<link rel="preload"[^>]*>/g)].map(([l]) => l);
      for (const fuente of ['figtree-latin-400-normal', 'source-serif-4-latin-600-normal']) {
        const enlace = precargas.find((l) => l.includes(`/_astro/${fuente}.`));
        assert.ok(enlace, `${archivo}: ${fuente}`);
        assert.match(enlace, /as="font"/);
        assert.match(enlace, /crossorigin/);
      }
    }
  });

  it('la compilación no lleva claves ni direcciones de correo que no sean de ejemplo', () => {
    const compilados = readdirSync('.cloudflare/output/v1', {
      recursive: true,
      withFileTypes: true,
    }).filter((e) => e.isFile() && /\.(html|js|mjs|json|txt|xml|css)$/.test(e.name));
    assert.ok(compilados.length > 0);
    for (const e of compilados) {
      const contenido = readFileSync(`${e.parentPath}/${e.name}`, 'utf8');
      assert.doesNotMatch(contenido, /\bre_(?=\w*\d)\w{20,}/, e.name);
      assert.doesNotMatch(contenido, /[\w.+-]+@(gmail|hotmail|outlook|yahoo)\.[a-z]+/i, e.name);
    }
  });

  it('las imágenes publicadas no llevan metadatos', async () => {
    const emitidas = archivos().filter((ruta) => /\.(webp|png|jpe?g|avif)$/.test(ruta));
    for (const ruta of emitidas) {
      const { exif, xmp, iptc } = await sharp(ruta).metadata();
      assert.deepEqual([exif, xmp, iptc], [undefined, undefined, undefined], ruta);
    }
  });

  it('RF-07 las imágenes de contenido oculto no se publican', () => {
    const raiz = 'src/assets/contenido';
    const ocultas = [
      'areas/area-no-publicada/imagen',
      'articulos/articulo-de-ejemplo-borrador/imagen',
    ];
    const emitidas = archivos().filter((ruta) => /\.(webp|png|jpe?g|avif)$/.test(ruta));
    assert.ok(emitidas.length > 0);
    for (const carpeta of ocultas) {
      // Se compara lo publicado con cada imagen de la carpeta, cualquiera que sea su formato.
      const originales = readdirSync(`${raiz}/${carpeta.replace('/imagen', '')}`);
      assert.ok(originales.length > 0);
      for (const nombre of originales) {
        const bytes = readFileSync(`${raiz}/${carpeta.replace('/imagen', '')}/${nombre}`);
        for (const ruta of emitidas) assert.ok(!readFileSync(ruta).equals(bytes), ruta);
      }
    }
  });

  it('RNF-18 ninguna página publica frases prohibidas', () => {
    for (const { archivo, html } of paginas) {
      assert.deepEqual(detectarFrasesProhibidas(texto(html)), [], archivo);
    }
  });

  it('las páginas legales se presentan como texto por revisar', () => {
    for (const archivo of ['privacidad.html', 'aviso-legal.html']) {
      const html = leer(archivo);
      assert.match(html, /Texto de ejemplo, por revisar por el Estudio/, archivo);
      assert.match(html, /\[Por definir\]/, archivo);
    }
    assert.match(leer('privacidad.html'), /21\.719/);
    const privacidad = texto(leer('privacidad.html'));
    for (const dicho of [
      /nombre, un correo o un teléfono, el tipo de consulta y el mensaje/,
      /no llega al Estudio ni se guarda/,
      /Si el envío está activo, se envía por correo a Dinovance/,
      /llegará[n]? al correo del Estudio sin guardarse en el sitio/,
      /Turnstile/,
    ]) {
      assert.match(privacidad, dicho);
    }
    assert.doesNotMatch(privacidad, /no tiene formulario/);
    assert.match(texto(leer('aviso-legal.html')), /no llega al Estudio/);
    for (const archivo of ['privacidad.html', 'aviso-legal.html', 'contacto.html']) {
      assert.doesNotMatch(leer(archivo), /no se envía/, archivo);
    }
  });
});
