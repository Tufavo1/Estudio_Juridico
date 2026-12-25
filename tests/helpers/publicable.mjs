// Deja una copia del proyecto como quedaría al publicar el sitio real: marca, cabecera y contenido
// sin datos de ejemplo. Los valores que se escriben solo sirven para las pruebas.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const CAMBIOS = [
  [/ficti[cv]i\w*/gi, 'probado'],
  [/example\.(com|org|net)/gi, 'estudio-de-prueba.cl'],
  [/\[Por definir\]/g, 'Dato de prueba'],
  [/\b00\.000\.000-0\b/g, '11.111.111-1'],
  [/\bde ejemplo\b/gi, 'de prueba'],
  [/\bEjemplo\b/g, 'Prueba'],
];

const limpiar = (ruta) => {
  const texto = CAMBIOS.reduce((t, [de, a]) => t.replace(de, a), readFileSync(ruta, 'utf8'));
  writeFileSync(ruta, texto);
};

export function prepararPublicacion(copia) {
  const sitio = copia.ruta('src/lib/sitio.ts');
  const original = readFileSync(sitio, 'utf8');
  const cambiado = original.replace('maqueta: true', 'maqueta: false');
  if (cambiado === original) throw new Error('No se encontró la marca de maqueta.');
  writeFileSync(sitio, cambiado);

  const cabeceras = copia.ruta('public/_headers');
  writeFileSync(
    cabeceras,
    readFileSync(cabeceras, 'utf8').replace(/ {2}X-Robots-Tag: noindex\n/, ''),
  );

  const contenido = copia.ruta('src/content');
  for (const e of readdirSync(contenido, { recursive: true, withFileTypes: true })) {
    if (e.isFile()) limpiar(`${e.parentPath}/${e.name}`);
  }
  for (const pagina of ['privacidad', 'aviso-legal']) {
    limpiar(copia.ruta(`src/pages/${pagina}.astro`));
  }
}
