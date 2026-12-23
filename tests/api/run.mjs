import newman from 'newman';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const detener = await iniciarVistaPrevia();

const correr = (nombre) =>
  new Promise((listo) => {
    newman.run(
      {
        collection: `postman/${nombre}.postman_collection.json`,
        envVar: [{ key: 'baseUrl', value: URL_BASE }],
        reporters: 'cli',
      },
      (error, resumen) => listo(!error && resumen.run.failures.length === 0),
    );
  });

try {
  for (const nombre of ['humo', 'contacto']) {
    if (!(await correr(nombre))) process.exitCode = 1;
  }
} finally {
  detener();
}
