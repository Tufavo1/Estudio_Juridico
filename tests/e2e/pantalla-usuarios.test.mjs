// Panel: usuarios, roles, último administrador y actividad.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { abrirNavegador, fijarTamano, NAVEGADORES } from '../helpers/navegador.mjs';
import { enCadaNavegador } from '../helpers/pantalla.mjs';

const NUEVA = 'nueva@estudio.example';
const ADMIN = 'administrador@estudio.example';

enCadaNavegador(
  { describe, before, after },
  { abrirNavegador, NAVEGADORES, fijarTamano },
  'usuarios',
  (s) => {
    const buscar = async (correo) =>
      (await s.panel.leer('/api/admin/usuarios')).usuarios.find((u) => u.correo === correo);
    const fila = (correo) => `tr[data-correo="${correo}"]`;

    it('protege a la única persona administradora activa', async () => {
      await s.abrir('administrador', 'usuarios');
      await s.ver(fila(ADMIN), 'única persona administradora');
      assert.equal(await (await s.css(`${fila(ADMIN)} select`)).isEnabled(), false);
      assert.equal(await s.existe(`${fila(ADMIN)} button`), false);
    });

    it('da de alta, explica el estado pendiente y cambia el rol', async () => {
      await s.escribir('#alta-correo', NUEVA);
      await s.escribir('#alta-nombre', 'Persona ficticia nueva');
      await (await s.css('#alta-rol')).sendKeys('Editor');
      await s.pulsar('Agregar persona');
      assert.doesNotMatch(await s.texto('main'), /Cloudflare/);
      await s.pulsarElemento(await s.css('main details summary'));
      await s.ver('main details', 'Cloudflare Access');
      await s.ver(fila(NUEVA), 'Pendiente');
      await s.ver('#avisos', 'se activa sola en su primer ingreso');
      await s.ver('main', 'entra directo');
      // Se activa sola al entrar, así que no hay nada que marcar a mano.
      assert.equal(await s.existe(`${fila(NUEVA)} button[data-estado="activo"]`), false);
      await (await s.css(`${fila(NUEVA)} select`)).sendKeys('Lector');
      await s.ver('#avisos', 'Rol cambiado');
      assert.equal((await buscar(NUEVA)).rol, 'lector');
    });

    it('suspende, reactiva y quita con confirmación', async () => {
      await s.pulsarElemento(await s.css(`${fila(NUEVA)} button[data-estado="suspendido"]`));
      await s.enDialogo('Suspender');
      await s.ver(fila(NUEVA), 'Suspendida');
      await s.pulsarElemento(await s.css(`${fila(NUEVA)} button[data-estado="activo"]`));
      await s.ver(fila(NUEVA), 'Activa');
      assert.equal((await buscar(NUEVA)).estado, 'activo');
      await s.pulsarElemento(await s.css(`${fila(NUEVA)} button[data-quitar]`));
      await s.enDialogo('Quitar');
      await s.esperarQue(async () => !(await s.existe(fila(NUEVA))), 'fila quitada');
      assert.equal(await buscar(NUEVA), undefined);
    });

    it('avisa al cambiarse el rol a uno mismo', async () => {
      await s.panel.cambiar('POST', '/api/admin/usuarios', {
        correo: 'otra@estudio.example',
        rol: 'administrador',
      });
      await s.panel.cambiar('PATCH', '/api/admin/usuarios', {
        correo: 'otra@estudio.example',
        estado: 'activo',
      });
      await s.ir('cuenta');
      await s.ir('usuarios');
      await (await s.css(`${fila(ADMIN)} select`)).sendKeys('Editor');
      await s.ver('dialog[open]', 'tu propio');
      await s.enDialogo('Cancelar');
      assert.equal((await buscar(ADMIN)).rol, 'administrador');
    });

    it('la actividad dice quién hizo qué', async () => {
      await s.ir('actividad');
      await s.ver('main', 'Agregó a una persona');
      await s.ver('main', ADMIN);
      await s.ver('main', '12 meses');
    });
  },
);
