// Capturas de la guía del panel, con datos ficticios. Uso: npm run build && node tests/capturas-panel.mjs

import sharp from 'sharp';
import { Browser } from 'selenium-webdriver';
import { abrirNavegador, fijarTamano } from './helpers/navegador.mjs';
import { iniciarPanel, manejar } from './helpers/pantalla.mjs';

const DESTINO = 'docs/estudio/capturas-panel';
const VISTAS = {
  resumen: 'resumen',
  articulo: 'contenido/articulos/articulo-de-ejemplo-1',
  imagenes: 'imagenes',
  publicar: 'publicar',
  usuarios: 'usuarios',
  reportes: 'reportes',
};

// Treinta días de visitas inventadas, un cambio sin publicar y dos solicitudes anteriores.
const dias = Array.from({ length: 30 }, (_, i) => i + 1);
const sumar = (tipo, clave, cantidad) =>
  dias.map((d) => `(date('now','-${d} days'),'${tipo}','${clave}',${cantidad(d)})`);
const SQL = [
  `INSERT INTO metricas (dia,tipo,clave,cantidad) VALUES ${[
    ...sumar('pagina', '/', (d) => 20 + ((d * 7) % 13)),
    ...sumar('pagina', '/areas/familia', (d) => 6 + (d % 5)),
    ...sumar('pagina', '/contacto', (d) => 3 + (d % 4)),
    ...sumar('visitante', '', (d) => 12 + ((d * 5) % 9)),
    ...sumar('consulta', 'familia', (d) => (d % 3 === 0 ? 1 : 0)),
  ].join(',')};`,
  `INSERT INTO publicaciones (version,estado,pedida,terminada,pedida_por,detalle) VALUES
   (1,'publicada','2026-12-20 14:00:00','2026-12-20 14:03:00','administrador@estudio.example',
   '{"build":"0f8fad5b-d9cb-469f-a165-70867728950e"}'),
   (1,'fallida','2026-12-20 13:50:00','2026-12-20 13:50:10','administrador@estudio.example',
   '{"motivo":"sin_respuesta"}');`,
  "UPDATE contenido SET cuerpo = cuerpo || ' Texto ficticio agregado.' WHERE slug = 'familia';",
].join('');

const panel = await iniciarPanel({ sql: SQL });
const driver = await abrirNavegador(Browser.CHROME);
try {
  const { abrir } = manejar(driver);
  await fijarTamano(driver, 1280, 885);
  for (const [nombre, ruta] of Object.entries(VISTAS)) {
    await abrir('administrador', ruta);
    // Las imágenes y las letras terminan de llegar antes de la foto.
    await driver.executeAsyncScript(
      `const listo = arguments[arguments.length - 1];
       Promise.all([document.fonts.ready,
         ...[...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode().catch(() => null))]).then(() => listo());`,
    );
    const foto = Buffer.from(await driver.takeScreenshot(), 'base64');
    await sharp(foto).webp({ quality: 82 }).toFile(`${DESTINO}/${nombre}.webp`);
  }
} finally {
  await driver.quit();
  await panel.cerrar();
}
