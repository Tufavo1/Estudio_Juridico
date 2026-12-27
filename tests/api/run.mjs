// Pruebas de la API con las colecciones de Postman, sobre la compilación local.

import { readFileSync } from 'node:fs';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';
import { ejecutarColeccion } from './ejecutor.mjs';

const detener = await iniciarVistaPrevia();

try {
  for (const nombre of ['humo', 'contacto']) {
    const archivo = `postman/${nombre}.postman_collection.json`;
    const coleccion = JSON.parse(readFileSync(archivo, 'utf8'));
    const { solicitudes, comprobaciones, fallos } = await ejecutarColeccion(coleccion, {
      baseUrl: URL_BASE,
    });
    console.log(
      `${nombre}: ${solicitudes} solicitudes, ${comprobaciones} comprobaciones, ${fallos.length} fallos`,
    );
    for (const fallo of fallos) console.error(`  ${fallo}`);
    if (fallos.length > 0) process.exitCode = 1;
  }
} finally {
  detener();
}
