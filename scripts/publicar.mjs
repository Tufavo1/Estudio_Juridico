// Respaldo por si Cloudflare no compila solo: compila el sitio con el contenido de la base y deja
// listo el despliegue, que ejecuta el propietario. Este script no publica nada.

import { execFileSync } from 'node:child_process';

const NECESARIAS = [
  'CLOUDFLARE_ACCOUNT_ID',
  'D1_BASE_ID',
  'D1_TOKEN',
  'PUBLIC_TURNSTILE_CLAVE_SITIO',
];
const faltan = NECESARIAS.filter((nombre) => !process.env[nombre]);
// D1_LOCAL permite ensayar con una base local.
if (faltan.length > 0 && !process.env.D1_LOCAL) {
  console.error(`Faltan variables: ${faltan.join(', ')}. Ver docs/tecnico/publicacion.md.`);
  process.exit(1);
}

execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'], {
  stdio: 'inherit',
  env: { ...process.env, ORIGEN_CONTENIDO: 'd1' },
});

console.log('\nCompilación lista. Todavía no se publicó nada.');
if (!process.env.D1_BASE_ID) console.log('Sin D1_BASE_ID el panel quedará cerrado.');
console.log('Para publicar: npx cf deploy --prebuilt');
