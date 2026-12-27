// Comprueba que los registros del servidor no guarden datos personales.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { iniciarVistaPrevia, URL_BASE } from '../helpers/servidor.mjs';

// Marca única que se busca después en la salida.
const MARCA = 'zzdatounico';
const salida = [];
let detener;
before(async () => {
  detener = await iniciarVistaPrevia({ salida });
});
after(() => detener?.());

const enviar = (cuerpo) =>
  fetch(`${URL_BASE}/api/contacto`, {
    method: 'POST',
    headers: { Origin: URL_BASE, 'Content-Type': 'application/json' },
    body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  });

const consulta = {
  nombre: `Persona ${MARCA}`,
  correo: `${MARCA}@example.com`,
  telefono: '+56 9 7777 1234',
  tipo: 'familia',
  mensaje: `Mensaje con ${MARCA} dentro.`,
  consentimiento: true,
  turnstileToken: 'pase-simulado',
};

// Envía consultas y revisa lo registrado.
describe('Registros del servidor', () => {
  it('PU-13 ningún dato de la consulta queda en la salida del servidor', async () => {
    assert.equal((await enviar(consulta)).status, 200);
    assert.equal((await enviar({ ...consulta, turnstileToken: MARCA })).status, 403);
    assert.equal((await enviar({ ...consulta, tipo: MARCA })).status, 400);
    assert.equal((await enviar({ ...consulta, sitio_web: MARCA })).status, 200);
    assert.equal((await enviar(`{"${MARCA}`)).status, 400);
    // Plazo para que el servidor escriba. Se comprueba que ningún dato aparece.
    await esperar(1500);

    const texto = salida.join('');
    assert.doesNotMatch(texto, /7777 ?1234/);
    for (const dato of [MARCA, '7777 1234', '+56977771234']) {
      assert.ok(!texto.includes(dato), dato);
    }
    const registros = [...texto.matchAll(/\{"id":.*?\}/g)].map(([linea]) => JSON.parse(linea));
    assert.equal(registros.length, 5, texto);
    for (const registro of registros) {
      assert.deepEqual(Object.keys(registro), ['id', 'estado', 'resultado', 'duracionMs']);
    }
  });
});
