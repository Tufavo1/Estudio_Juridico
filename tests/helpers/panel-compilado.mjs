// Ejecuta el Worker compilado, tal como se publicaría, con una base local, claves de acceso de
// prueba y la red simulada.

import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare';
import { leerIniciales, sembrar } from '../../src/lib/d1/semilla.ts';
import { consultaLocal, migrar } from '../../scripts/d1-local.mjs';

export const COMPILADO = resolve('.cloudflare/output/v1/workers/default');
export const EQUIPO = 'https://estudio.cloudflareaccess.com';
const AUD = 'aplicacion-de-prueba';
export const CORREO = 'administradora@estudio.example';

export const modulos = () => {
  const bundle = join(COMPILADO, 'bundle');
  const lista = readdirSync(bundle, { recursive: true })
    .filter((archivo) => archivo.endsWith('.mjs'))
    .sort((a, b) => (b === 'entry.mjs') - (a === 'entry.mjs'));
  return lista.map((archivo) => join(bundle, archivo));
};

const par = generateKeyPairSync('rsa', { modulusLength: 2048 });
const publica = { ...par.publicKey.export({ format: 'jwk' }), kid: 'clave-1' };
const b64 = (valor) => Buffer.from(JSON.stringify(valor)).toString('base64url');

export function token(correo = CORREO) {
  const ahora = Math.floor(Date.now() / 1000);
  const datos = `${b64({ alg: 'RS256', kid: 'clave-1' })}.${b64({
    iss: EQUIPO,
    aud: [AUD],
    email: correo,
    nbf: ahora - 5,
    exp: ahora + 3600,
  })}`;
  return `${datos}.${sign('sha256', Buffer.from(datos), par.privateKey).toString('base64url')}`;
}

/** Opciones de Miniflare, también para medir el consumo. */
export const opciones = (carpeta, extra = {}) =>
  convertV4MiniflareOptions({
    resourcePersistencePath: carpeta,
    workers: [
      {
        modules: modulos().map((path) => ({ type: 'ESModule', path })),
        modulesRoot: join(COMPILADO, 'bundle'),
        compatibilityDate: '2026-12-01',
        d1Databases: { BD: 'contenido' },
        bindings: { ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, DEPLOY_HOOK: `${EQUIPO}/gancho` },
        serviceBindings: {
          ASSETS: (solicitud) =>
            solicitud.url.endsWith('/contacto-opciones.json')
              ? Response.json({ tipos: ['familia'], whatsapp: null })
              : Response.json({ version: 0 }),
        },
        outboundService: (solicitud) =>
          solicitud.url.endsWith('/certs')
            ? Response.json({ keys: [publica] })
            : new Response('{}'),
      },
    ],
    ...extra,
  });

export async function prepararBase(mf, { sembrada = true, migrada = false } = {}) {
  const consultar = consultaLocal(await mf.getD1Database('BD'));
  if (migrada) return consultar;
  await migrar(consultar);
  if (sembrada) await sembrar(consultar, leerIniciales('src'));
  await consultar(
    `INSERT OR IGNORE INTO usuarios (correo, rol, estado) VALUES (?1, 'administrador', 'activo')`,
    [CORREO],
  );
  return consultar;
}

export async function iniciarCompilado(base) {
  // Con `carpeta` se vuelve a abrir la base de una vez anterior.
  const carpeta = base?.carpeta ?? mkdtempSync(join(tmpdir(), 'compilado-'));
  const mf = new Miniflare(opciones(carpeta));
  const consultar = await prepararBase(mf, base);
  let abierto = true;
  const soltar = async () => {
    if (abierto) await mf.dispose();
    abierto = false;
  };
  return {
    consultar,
    carpeta,
    soltar,
    pedir: (ruta, { correo = CORREO, headers = {}, ...resto } = {}) =>
      mf.dispatchFetch(`https://estudio.example${ruta}`, {
        redirect: 'manual',
        ...resto,
        headers: { ...(correo && { 'cf-access-jwt-assertion': token(correo) }), ...headers },
      }),
    async cerrar() {
      await soltar();
      rmSync(carpeta, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}
