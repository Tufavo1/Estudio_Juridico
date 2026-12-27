// Ejecuta colecciones de Postman con lo justo que usan las de este proyecto. Las colecciones se
// pueden seguir abriendo en Postman. Lo que no se reconoce cuenta como fallo, nunca se omite.

import { request } from 'node:http';
import { performance } from 'node:perf_hooks';
import vm from 'node:vm';
import { assert, expect } from 'chai';

const ESPERA = 10_000;

/** Lo que se sabe hacer. Cualquier otra clave de la colección se anota como fallo. */
const CONOCIDAS = {
  solicitud: ['name', 'request', 'event'],
  pedido: ['method', 'url', 'header', 'body'],
  cuerpo: ['mode', 'raw'],
};
function soloConocidas(donde, objeto) {
  const otra = Object.keys(objeto).find((clave) => !CONOCIDAS[donde].includes(clave));
  if (otra) throw new Error(`no se admite ${otra}`);
}

/** Hace la solicitud sin agregar cabeceras propias de un navegador. */
function enviar(url, { method, headers, cuerpo }) {
  const inicio = performance.now();
  return new Promise((listo, falla) => {
    const solicitud = request(url, { method, headers, timeout: ESPERA }, (respuesta) => {
      const partes = [];
      respuesta.on('data', (parte) => partes.push(parte));
      respuesta.on('error', falla);
      respuesta.on('end', () =>
        listo({
          estado: respuesta.statusCode,
          cabeceras: respuesta.headers,
          texto: Buffer.concat(partes).toString('utf8'),
          tiempo: performance.now() - inicio,
        }),
      );
    });
    solicitud.on('timeout', () => solicitud.destroy(new Error('sin respuesta a tiempo')));
    solicitud.on('error', falla);
    solicitud.end(cuerpo);
  });
}

/** La respuesta como la ven los guiones de la colección. */
function respuestaPm({ estado, cabeceras, texto, tiempo }) {
  const leer = (nombre) => {
    const valor = cabeceras[nombre.toLowerCase()];
    return Array.isArray(valor) ? valor.join(', ') : valor;
  };
  const have = {
    status: (esperado) => assert.strictEqual(estado, esperado, 'estado'),
    header(nombre, ...esperado) {
      assert.isDefined(leer(nombre), `falta la cabecera ${nombre}`);
      if (esperado.length > 0) assert.strictEqual(leer(nombre), esperado[0], nombre);
    },
  };
  return {
    headers: { get: leer, has: (nombre) => leer(nombre) !== undefined },
    json: () => JSON.parse(texto),
    text: () => texto,
    responseTime: tiempo,
    to: { have },
  };
}

export async function ejecutarColeccion(coleccion, iniciales) {
  const fallos = [];
  let solicitudes = 0;
  let comprobaciones = 0;

  for (const solicitud of coleccion.item) {
    const { name: nombre, request: pedido, event: propios = [] } = solicitud;
    const variables = { ...iniciales };
    const anotar = (donde, error) => fallos.push(`${nombre}. ${donde}: ${error.message}`);
    const completar = (texto) =>
      texto.replace(/\{\{([^}]+)\}\}/g, (_todo, clave) => {
        if (variables[clave] === undefined) throw new Error(`falta la variable ${clave}`);
        return variables[clave];
      });
    const correr = (momento, pm) => {
      for (const evento of [...(coleccion.event ?? []), ...propios]) {
        if (evento.listen !== momento) continue;
        vm.runInNewContext(evento.script.exec.join('\n'), { pm }, { timeout: ESPERA });
      }
    };
    const antes = comprobaciones;
    const comunes = { expect, variables: { set: (clave, valor) => (variables[clave] = valor) } };
    try {
      soloConocidas('solicitud', solicitud);
      soloConocidas('pedido', pedido);
      soloConocidas('cuerpo', pedido.body ?? {});
      if (pedido.body && pedido.body.mode !== 'raw') throw new Error('no se admite ese cuerpo');
      correr('prerequest', comunes);
      const cuerpo = pedido.body && completar(pedido.body.raw);
      const cabeceras = (pedido.header ?? []).map(({ key, value }) => [key, completar(value)]);
      if (cuerpo !== undefined) cabeceras.push(['Content-Length', Buffer.byteLength(cuerpo)]);
      solicitudes += 1;
      const respuesta = await enviar(completar(pedido.url), {
        method: pedido.method,
        headers: Object.fromEntries(cabeceras),
        cuerpo,
      });
      const test = (titulo, comprobar) => {
        comprobaciones += 1;
        try {
          // Solo se admiten comprobaciones inmediatas: las demás podrían fallar sin que se note.
          if (comprobar.length > 0) throw new Error('no se admite esperar un aviso');
          const resultado = comprobar();
          if (typeof resultado?.then === 'function') {
            resultado.then(null, () => {});
            throw new Error('no se admite una comprobación asíncrona');
          }
        } catch (error) {
          anotar(titulo, error);
        }
      };
      correr('test', { ...comunes, test, response: respuestaPm(respuesta) });
      if (comprobaciones === antes) throw new Error('no comprueba nada');
    } catch (error) {
      anotar('solicitud', error);
    }
  }
  return { solicitudes, comprobaciones, fallos };
}
