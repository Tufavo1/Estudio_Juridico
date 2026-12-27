// El ejecutor de colecciones debe hacer cada solicitud tal como está escrita y, sobre todo, fallar
// cuando algo no se cumple.

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ejecutarColeccion } from '../api/ejecutor.mjs';

let servidor: Server;
let baseUrl = '';
beforeAll(async () => {
  // Devuelve lo que recibió, para comprobar que nada se pierde en el camino.
  servidor = createServer((solicitud, respuesta) => {
    let cuerpo = '';
    solicitud.on('data', (parte) => (cuerpo += parte));
    solicitud.on('end', () => {
      respuesta.writeHead(solicitud.url === '/no' ? 404 : 200, { 'X-Prueba': 'valor' });
      const { method: metodo, headers: cabeceras } = solicitud;
      respuesta.end(JSON.stringify({ metodo, cabeceras, cuerpo }));
    });
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  baseUrl = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
afterAll(() => new Promise((listo) => servidor.close(listo)));

const guion = (listen: string, ...exec: string[]) => ({ listen, script: { exec } });
const correr = (item: object, resto: object = {}) =>
  ejecutarColeccion({ item: [item], ...resto }, { baseUrl });
const probar = (...exec: string[]) =>
  correr({
    name: 'Caso',
    request: { method: 'GET', url: '{{baseUrl}}/' },
    event: [guion('test', ...exec)],
  });

describe('ejecutor de colecciones', () => {
  it('envía método, cabeceras y cuerpo, con las variables del guion previo', async () => {
    const r = await correr({
      name: 'Envío',
      request: {
        method: 'POST',
        url: '{{baseUrl}}/',
        header: [
          { key: 'Origin', value: '{{baseUrl}}' },
          { key: 'Content-Type', value: 'text/plain' },
        ],
        body: { mode: 'raw', raw: 'hola {{largo}}' },
      },
      event: [
        guion('prerequest', 'pm.variables.set("largo", "a".repeat(3));'),
        guion(
          'test',
          'const r = pm.response.json();',
          `pm.test("todo", () => pm.expect([r.metodo, r.cabeceras.origin, r.cabeceras["content-type"], r.cuerpo]).to.eql(["POST", ${JSON.stringify(baseUrl)}, "text/plain", "hola aaa"]));`,
        ),
      ],
    });
    expect(r).toEqual({ solicitudes: 1, comprobaciones: 1, fallos: [] });
  });

  it('acepta las comprobaciones de estado, cabecera, texto y tiempo', async () => {
    const r = await probar(
      'pm.test("a", () => pm.response.to.have.status(200));',
      'pm.test("b", () => { pm.response.to.have.header("x-prueba"); pm.response.to.have.header("X-Prueba", "valor"); });',
      'pm.test("c", () => pm.expect(pm.response.headers.get("X-PRUEBA")).to.eql("valor"));',
      'pm.test("d", () => pm.expect(pm.response.headers.has("no")).to.eql(false));',
      'pm.test("e", () => pm.expect(pm.response.text()).to.include("metodo"));',
      'pm.test("f", () => pm.expect(pm.response.responseTime).to.be.below(5000));',
    );
    expect(r).toEqual({ solicitudes: 1, comprobaciones: 6, fallos: [] });
  });

  it.each([
    ['un estado distinto', 'pm.response.to.have.status(201)'],
    ['una cabecera ausente', 'pm.response.to.have.header("No-Existe")'],
    ['una cabecera con otro valor', 'pm.response.to.have.header("X-Prueba", "otro")'],
    ['una comparación falsa', 'pm.expect(1).to.eql(2)'],
  ])('detecta %s', async (_nombre, comprobacion) => {
    const r = await probar(`pm.test("mal", () => ${comprobacion});`);
    expect(r.fallos).toEqual([expect.stringMatching(/^Caso\. mal: /)]);
  });

  it('un guion roto, una función desconocida o un servidor caído también son fallos', async () => {
    expect((await probar('esto no es un guion')).fallos).toHaveLength(1);
    expect((await probar('pm.noExiste();')).fallos).toHaveLength(1);
    const caido = await ejecutarColeccion(
      { item: [{ name: 'Caído', request: { method: 'GET', url: 'http://127.0.0.1:1/' } }] },
      {},
    );
    expect(caido.fallos).toHaveLength(1);
  });

  it.each([
    ['una comprobación que espera un aviso', 'pm.test("a", (listo) => {});'],
    ['una comprobación asíncrona', 'pm.test("a", async () => {});'],
  ])('%s no se admite y cuenta como fallo', async (_nombre, texto) => {
    expect((await probar(texto)).fallos).toHaveLength(1);
  });

  it('lo que la colección pide y no se sabe hacer es un fallo', async () => {
    const request = { method: 'GET', url: '{{baseUrl}}/' };
    const event = [guion('test', 'pm.test("a", () => {});')];
    for (const caso of [
      { name: 'Clave', request: { ...request, auth: { type: 'basic' } }, event },
      { name: 'Cuerpo', request: { ...request, body: { mode: 'urlencoded' } }, event },
      { name: 'Carpeta', item: [], request, event },
    ]) {
      expect((await correr(caso)).fallos, caso.name).toHaveLength(1);
    }
  });

  it('una variable sin valor y una solicitud sin comprobaciones son fallos', async () => {
    const request = { method: 'GET', url: '{{baseUrl}}/' };
    const sinValor = await correr({
      name: 'Variable',
      request: { ...request, url: '{{otra}}/' },
      event: [guion('test', 'pm.test("a", () => {});')],
    });
    expect(sinValor.fallos[0]).toContain('otra');
    expect((await correr({ name: 'Vacía', request })).fallos).toHaveLength(1);
  });

  it('las comprobaciones comunes corren en cada solicitud', async () => {
    const r = await correr(
      {
        name: 'Caso',
        request: { method: 'GET', url: '{{baseUrl}}/no' },
        event: [guion('test', 'pm.test("404", () => pm.response.to.have.status(404));')],
      },
      { event: [guion('test', 'pm.test("común", () => pm.expect(true).to.eql(false));')] },
    );
    expect(r.comprobaciones).toBe(2);
    expect(r.fallos).toEqual([expect.stringMatching(/^Caso\. común: /)]);
  });
});
