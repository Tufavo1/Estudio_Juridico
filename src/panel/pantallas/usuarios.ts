// Quién entra al panel y con qué rol. Siempre queda una persona administradora activa.

import { ErrorApi, pedir } from '../api';
import type { Contexto } from '../contexto';
import { boton, el, opciones } from '../dom';
import { fechaHora } from '../logica/fechas';
import { ROLES, type Rol } from '../logica/textos';
import { avisar, cargando, confirmar, detalleTecnico, intentar } from '../ui';

type Persona = {
  correo: string;
  nombre: string;
  rol: Rol;
  estado: 'activo' | 'pendiente' | 'suspendido';
  ultimoIngreso: string | null;
};
type Respuesta = { acceso?: { sincronizado: boolean; mensaje: string } };

const ESTADOS = { activo: 'Activa', pendiente: 'Pendiente', suspendido: 'Suspendida' };
const ROLES_LISTA = Object.entries(ROLES).map(([value, { nombre }]) => ({ value, label: nombre }));

const aviso = (hecho: string, { acceso }: Respuesta) =>
  avisar(acceso && !acceso.sincronizado ? `${hecho} ${acceso.mensaje}` : hecho);

export async function usuarios(c: Contexto) {
  const tabla = el('div', {}, cargando());
  let personas: Persona[] = [];

  async function cargar() {
    personas = (await pedir<{ usuarios: Persona[] }>('/api/admin/usuarios')).usuarios;
    dibujar();
  }

  /** Cambiar el propio acceso pide confirmar aparte. */
  async function enviar(
    persona: Persona,
    metodo: 'PATCH' | 'DELETE',
    datos: object,
    hecho: string,
    pregunta?: [string, string, string],
  ) {
    const propia = persona.correo === c.usuario.correo;
    const [titulo, texto, aceptar] = pregunta ?? [];
    const seguir = propia
      ? await confirmar(
          'Vas a cambiar tu propio acceso',
          'Puedes perder el acceso a esta pantalla en cuanto lo hagas.',
          'Continuar',
        )
      : !pregunta || (await confirmar(titulo!, texto!, aceptar!, { peligro: metodo === 'DELETE' }));
    if (!seguir) return dibujar();
    await intentar(async () => {
      const r = await pedir<Respuesta>('/api/admin/usuarios', {
        metodo,
        json: { correo: persona.correo, ...datos },
      });
      if (propia) return location.reload();
      await cargar();
      aviso(hecho, r);
    });
  }

  function fila(persona: Persona) {
    const { correo, estado } = persona;
    const unica =
      persona.rol === 'administrador' &&
      estado === 'activo' &&
      personas.filter((p) => p.rol === 'administrador' && p.estado === 'activo').length === 1;
    const rol = el(
      'select',
      {
        'aria-label': `Rol de ${correo}`,
        disabled: unica,
        onchange: (e: Event) =>
          enviar(persona, 'PATCH', { rol: (e.target as HTMLSelectElement).value }, 'Rol cambiado.'),
      },
      opciones(ROLES_LISTA, persona.rol),
    );
    const estadoNuevo = (
      texto: string,
      nuevo: string,
      hecho: string,
      pregunta?: [string, string, string],
    ) =>
      boton(texto, () => enviar(persona, 'PATCH', { estado: nuevo }, hecho, pregunta), {
        'data-estado': nuevo,
        'aria-label': `${texto} a ${correo}`,
      });
    return el(
      'tr',
      { 'data-correo': correo },
      el(
        'th',
        { scope: 'row' },
        persona.nombre || correo,
        persona.nombre ? el('span', { class: 'quien' }, correo) : null,
      ),
      el('td', { 'data-rotulo': 'Rol' }, rol),
      el(
        'td',
        { 'data-rotulo': 'Estado' },
        el('span', { class: `insignia ${estado}` }, ESTADOS[estado]),
        unica
          ? el(
              'p',
              { class: 'ayuda' },
              'Es la única persona administradora activa. Antes de cambiarla, nombra otra.',
            )
          : null,
      ),
      el(
        'td',
        { 'data-rotulo': 'Último ingreso', class: 'fecha' },
        persona.ultimoIngreso ? fechaHora(persona.ultimoIngreso) : 'Nunca',
      ),
      el(
        'td',
        { class: 'col-acciones' },
        unica
          ? null
          : el(
              'div',
              { class: 'acciones menores' },
              estado === 'suspendido' ? estadoNuevo('Reactivar', 'activo', 'Quedó activa.') : null,
              estado !== 'suspendido'
                ? estadoNuevo('Suspender', 'suspendido', 'Quedó suspendida.', [
                    'Suspender acceso',
                    `${correo} no podrá entrar hasta que la reactives.`,
                    'Suspender',
                  ])
                : null,
              boton(
                'Quitar',
                () =>
                  enviar(persona, 'DELETE', {}, 'Se quitó de la lista.', [
                    'Quitar del panel',
                    `${correo} dejará de tener acceso. Para volver habrá que agregarla de nuevo.`,
                    'Quitar',
                  ]),
                { 'data-quitar': true, class: 'discreto', 'aria-label': `Quitar a ${correo}` },
              ),
            ),
      ),
    );
  }

  function dibujar() {
    tabla.replaceChildren(
      el(
        'table',
        { class: 'tabla' },
        el('caption', { class: 'para-lectores' }, 'Personas con acceso'),
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            [
              ['Persona'],
              ['Rol', 'col-rol'],
              ['Estado', 'col-estado'],
              ['Último ingreso', 'col-fecha'],
              ['Opciones', 'col-acciones'],
            ].map(([t, clase]) => el('th', { scope: 'col', class: clase }, t)),
          ),
        ),
        el('tbody', {}, personas.map(fila)),
      ),
    );
  }

  const correo = el('input', {
    id: 'alta-correo',
    type: 'email',
    autocomplete: 'off',
    required: true,
  });
  const nombre = el('input', { id: 'alta-nombre', autocomplete: 'off', maxlength: '100' });
  const explicacion = el('p', { class: 'ayuda', id: 'alta-rol-ayuda' }, ROLES.editor.explicacion);
  const rol = el(
    'select',
    {
      id: 'alta-rol',
      'aria-describedby': 'alta-rol-ayuda',
      onchange: () => (explicacion.textContent = ROLES[rol.value as Rol].explicacion),
    },
    opciones(ROLES_LISTA, 'editor'),
  );
  /** El rechazo del correo se dice junto a su campo, no en un aviso lejano. */
  function marcarCorreo(mensaje: string) {
    document.getElementById('alta-correo-error')?.remove();
    correo.toggleAttribute('aria-invalid', false);
    correo.removeAttribute('aria-describedby');
    if (!mensaje) return;
    correo.setAttribute('aria-invalid', 'true');
    correo.setAttribute('aria-describedby', 'alta-correo-error');
    correo.after(el('p', { class: 'error-campo', id: 'alta-correo-error' }, mensaje));
    correo.focus();
  }

  const AGREGAR = 'Agregar persona';
  const agregar = el('button', { type: 'submit', class: 'principal' }, AGREGAR);
  const campo = (id: string, texto: string, control: HTMLElement, extra?: HTMLElement) =>
    el('div', { class: 'campo' }, el('label', { for: id }, texto), control, extra);

  // Se dibuja todo junto: si la lista llegara después, correría lo que está bajo ella.
  await cargar();
  c.vista.replaceChildren(
    el('h1', {}, 'Usuarios'),
    el('h2', {}, 'Personas con acceso'),
    el(
      'p',
      { class: 'nota' },
      'Una persona Pendiente no ha entrado todavía. Cuando su correo esté autorizado en el servicio de ingreso, entra directo y queda activa.',
    ),
    detalleTecnico(el('p', {}, 'El servicio que protege el ingreso es Cloudflare Access.')),
    tabla,
    el(
      'form',
      {
        class: 'grupo-campos alta',
        novalidate: true,
        'aria-labelledby': 'titulo-alta',
        onsubmit: (e: Event) => {
          e.preventDefault();
          // Mientras responde no se envía de nuevo.
          if (agregar.disabled) return;
          marcarCorreo('');
          agregar.disabled = true;
          agregar.textContent = 'Agregando';
          void intentar(async () => {
            let r: Respuesta;
            try {
              r = await pedir<Respuesta>('/api/admin/usuarios', {
                metodo: 'POST',
                json: { correo: correo.value, nombre: nombre.value, rol: rol.value },
              });
            } catch (error) {
              if (error instanceof ErrorApi && [409, 422].includes(error.estado)) {
                return marcarCorreo(error.message);
              }
              throw error;
            } finally {
              agregar.disabled = false;
              agregar.textContent = AGREGAR;
            }
            correo.value = '';
            nombre.value = '';
            await cargar();
            aviso('Persona agregada.', r);
          });
        },
      },
      el('h2', { id: 'titulo-alta' }, 'Agregar una persona'),
      campo('alta-correo', 'Correo', correo),
      campo('alta-nombre', 'Nombre', nombre),
      campo('alta-rol', 'Rol', rol, explicacion),
      agregar,
    ),
  );
}
