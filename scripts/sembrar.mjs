// Carga los datos iniciales en la base. Uso:
//   node scripts/sembrar.mjs                 base de Cloudflare, con las variables de la API
//   node scripts/sembrar.mjs --local CARPETA base local de ensayo
// Se puede repetir: no pisa lo editado ni revive lo borrado.

import { consultaRest } from '../src/lib/d1/consulta.ts';
import { leerIniciales, sembrar } from '../src/lib/d1/semilla.ts';
import { abrirLocal, consultaLocal } from './d1-local.mjs';

const [opcion, carpeta] = process.argv.slice(2);
let local;
try {
  if (opcion && (opcion !== '--local' || !carpeta)) throw new Error('Uso: --local CARPETA');
  local = opcion ? await abrirLocal(carpeta) : null;
  const consultar = local ? consultaLocal(local.db) : consultaRest(process.env);
  const iniciales = leerIniciales('src');
  await sembrar(consultar, iniciales);
  console.log(
    `Listo: ${iniciales.entradas.length} entradas y ${iniciales.imagenes.length} imágenes.`,
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await local?.cerrar();
}
