// Levanta el sitio y el panel en este equipo, con una base local sembrada y sin cuenta. Uso:
//   npm run panel                      compila y queda en http://127.0.0.1:8788/entrar
//   npm run panel -- --sin-compilar    usa la compilación que ya existe
// PANEL_PUERTO cambia el puerto y PANEL_CARPETA dónde se guarda la base de prueba. PANEL_SQL es un
// archivo de sentencias con datos ficticios extra para las pruebas. PANEL_GANCHO activa publicar
// contra un servicio falso de este mismo equipo, nunca contra uno de fuera.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare';
import { build } from 'vite';
import { leerIniciales, sembrar } from '../src/lib/d1/semilla.ts';
import { pantallaPanel } from '../src/panel/compilar.mjs';
import { consultaLocal, migrar, sentencias } from './d1-local.mjs';

const ARCHIVOS = resolve('.cloudflare/output/v1/workers/default/assets');
const carpeta = resolve(process.env.PANEL_CARPETA ?? '.panel-local');
const puerto = Number(process.env.PANEL_PUERTO ?? 8788);
const gancho = process.env.PANEL_GANCHO;
if (gancho && new URL(gancho).hostname !== '127.0.0.1') {
  throw new Error('PANEL_GANCHO solo puede apuntar a 127.0.0.1.');
}
// El número que muestra el sitio local. Las pruebas lo cambian para imitar una compilación.
const VERSION = join(carpeta, 'version.json');

if (!process.argv.includes('--sin-compilar') || !existsSync(ARCHIVOS)) {
  execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'], {
    stdio: 'inherit',
  });
}

await build({
  configFile: false,
  logLevel: 'warn',
  plugins: [pantallaPanel()],
  ssr: { noExternal: true, target: 'webworker' },
  build: {
    ssr: 'src/dev/panel-local.ts',
    outDir: join(carpeta, 'worker'),
    rollupOptions: { external: [/^node:/], output: { entryFileNames: 'panel.mjs' } },
  },
});

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

/** Entrega la compilación como lo haría Cloudflare: sin extensión .html en la dirección. */
function archivos(solicitud) {
  const ruta = decodeURIComponent(new URL(solicitud.url).pathname);
  const base = join(ARCHIVOS, ruta === '/' ? 'index' : ruta);
  const archivo =
    ruta === '/version.json'
      ? VERSION
      : [base, `${base}.html`].find(
          (c) => c.startsWith(ARCHIVOS + sep) && existsSync(c) && statSync(c).isFile(),
        );
  const final = archivo ?? join(ARCHIVOS, '404.html');
  return new Response(readFileSync(final), {
    status: archivo ? 200 : 404,
    headers: { 'content-type': TIPOS[extname(final)] ?? 'application/octet-stream' },
  });
}

let listo = false;
const servidor = new Miniflare(
  convertV4MiniflareOptions({
    host: '127.0.0.1',
    port: puerto,
    resourcePersistencePath: join(carpeta, 'datos'),
    workers: [
      {
        modules: true,
        scriptPath: join(carpeta, 'worker', 'panel.mjs'),
        modulesRoot: join(carpeta, 'worker'),
        compatibilityDate: '2026-12-01',
        d1Databases: { BD: 'contenido' },
        ...(gancho && { bindings: { DEPLOY_HOOK: gancho } }),
        serviceBindings: {
          ASSETS: archivos,
          // El puerto atiende antes de que la base esté cargada: mientras, se pide esperar.
          LISTO: () => new Response(null, { status: listo ? 204 : 503 }),
        },
      },
    ],
  }),
);

const consultar = consultaLocal(await servidor.getD1Database('BD'));
await migrar(consultar);
const nueva = (await consultar('SELECT 1 FROM siembra LIMIT 1')).length === 0;
await sembrar(consultar, leerIniciales('src'));
// La compilación local ya muestra el contenido inicial.
if (nueva) await consultar('UPDATE sitio SET publicada = version');
for (const rol of ['administrador', 'editor', 'lector']) {
  await consultar(
    `INSERT OR IGNORE INTO usuarios (correo, nombre, rol, estado)
     VALUES (?1, ?2, ?3, 'activo')`,
    [`${rol}@estudio.example`, `Persona ficticia ${rol}`, rol],
  );
}

// La compilación local se hace desde archivos: su número es el que la base da por publicado.
const [sitio] = await consultar('SELECT publicada FROM sitio');
writeFileSync(VERSION, JSON.stringify({ version: Number(sitio.publicada) }));

if (process.env.PANEL_SQL) {
  for (const sql of sentencias(readFileSync(process.env.PANEL_SQL, 'utf8'))) await consultar(sql);
}

listo = true;
const direccion = await servidor.ready;
console.log(`\nSitio: ${direccion.origin}\nPanel: ${direccion.origin}/entrar\nCtrl+C para salir.`);
for (const senal of ['SIGINT', 'SIGTERM']) {
  process.on(senal, async () => {
    await servidor.dispose();
    process.exit(0);
  });
}
