import newman from 'newman';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

const detener = await iniciarVistaPrevia();

newman.run(
  {
    collection: 'postman/humo.postman_collection.json',
    envVar: [{ key: 'baseUrl', value: URL_BASE }],
    reporters: 'cli',
  },
  (error, resumen) => {
    detener();
    if (error || resumen.run.failures.length > 0) process.exitCode = 1;
  },
);
