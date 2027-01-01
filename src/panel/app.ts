// Entrada de la pantalla: sesión, navegación por la parte # de la dirección, estado de la
// publicación y aviso cuando la sesión termina.

import './panel.css';
import type { Permiso } from '../lib/panel/permisos';
import { alPerderAcceso, ErrorApi, pedir, type Perdida, type Problema } from './api';
import {
  olvidarPublicacion,
  pedirPublicacion,
  publicacionPedida,
  type Publicacion,
} from './componentes/estado';
import type { Contexto, Usuario } from './contexto';
import { boton, el, porId } from './dom';
import { mensajeDePublicacion, plural } from './logica/textos';
import { dibujarMarco, enlaceSalida, iniciarMarco, ubicar } from './marco';
import { actividad } from './pantallas/actividad';
import { cuenta } from './pantallas/cuenta';
import { editor } from './pantallas/editor';
import { imagenes } from './pantallas/imagenes';
import { lista } from './pantallas/lista';
import { publicar } from './pantallas/publicar';
import { reportes } from './pantallas/reportes';
import { respaldo } from './pantallas/respaldo';
import { resumen } from './pantallas/resumen';
import { usuarios } from './pantallas/usuarios';
import { cargando, confirmar, dialogo, fallar } from './ui';

type Pantalla = (contexto: Contexto) => Promise<void>;

const PANTALLAS: Record<string, { dibujar: Pantalla; permiso?: Permiso }> = {
  resumen: { dibujar: resumen },
  contenido: {
    dibujar: (c) =>
      c.partes[2] || ['portada', 'ajustes'].includes(c.partes[1]!) ? editor(c) : lista(c),
  },
  publicar: { dibujar: publicar },
  imagenes: { dibujar: imagenes },
  usuarios: { dibujar: usuarios, permiso: 'administrar' },
  reportes: { dibujar: reportes },
  actividad: { dibujar: actividad, permiso: 'administrar' },
  respaldo: { dibujar: respaldo, permiso: 'administrar' },
  cuenta: { dibujar: cuenta },
};

const principal = porId('principal');

let usuario: Usuario;
let permisos: string[] = [];
let actual = '';
let sucio: (() => boolean) | null = null;
let limpiezas: (() => void)[] = [];
let turno = 0;
const pendientes: Problema[] = [];

const puede = (permiso: Permiso) => permisos.includes(permiso);

/** Las pantallas que se escriben mantienen un ancho de lectura. El resto usa todo el ancho. */
const esFormulario = ([pantalla, seccion, entrada]: string[]) =>
  pantalla === 'cuenta' ||
  pantalla === 'respaldo' ||
  (pantalla === 'contenido' && !!(entrada || ['portada', 'ajustes'].includes(seccion!)));

const ACCESO_DENEGADO =
  'Tu cuenta no tiene acceso al panel. Pide a quien administra el panel que la active.';

/** Un solo aviso aunque fallen varios pedidos. Lo escrito queda en pantalla. */
function avisarPerdida(tipo: Perdida) {
  if (document.querySelector('dialog[data-sesion]')) return;
  const sesion = tipo === 'sesion';
  const { ventana } = dialogo({
    titulo: sesion ? 'Sesión terminada' : 'Acceso denegado',
    cuerpo: [
      el(
        'p',
        {},
        sesion
          ? 'Vuelve a entrar en otra pestaña y luego sigue aquí. Lo que escribiste no se ha borrado.'
          : `${ACCESO_DENEGADO} Lo que escribiste sigue en pantalla por si necesitas copiarlo.`,
      ),
    ],
    botones: [{ texto: 'Seguir aquí' }],
  });
  ventana.dataset['sesion'] = tipo;
  const enlace = sesion
    ? el(
        'a',
        { class: 'boton principal', href: '/admin', target: '_blank', rel: 'noopener' },
        'Volver a entrar',
      )
    : enlaceSalida('boton principal');
  ventana.querySelector('.acciones')!.append(enlace);
}
alPerderAcceso(avisarPerdida);

// Estados cuyo mensaje importa más que la cuenta de cambios.
const DESTACADOS = ['publicando', 'demorada', 'revertida', 'sin_verificar'];

const recargar = () =>
  el(
    'p',
    {},
    boton('Recargar', () => location.reload(), { class: 'principal' }),
  );

async function barra(consulta: Promise<Publicacion> = pedirPublicacion()) {
  const zona = porId('barra-publicacion');
  try {
    const [{ cambios }, estado] = await Promise.all([
      pedir<{ cambios: unknown[] }>('/api/admin/cambios'),
      consulta,
    ]);
    const texto = DESTACADOS.includes(estado.estado)
      ? mensajeDePublicacion(estado)
      : cambios.length
        ? plural(cambios.length, 'cambio sin publicar', 'cambios sin publicar')
        : 'El sitio está al día';
    const pendiente = cambios.length || DESTACADOS.includes(estado.estado);
    zona.setAttribute('data-estado', pendiente ? 'pendiente' : 'al-dia');
    zona.replaceChildren(
      el('p', { role: 'status' }, texto),
      el(
        'a',
        { href: '#/publicar' },
        cambios.length && puede('editar') ? 'Revisar y publicar' : 'Ver',
      ),
    );
    vigilar(estado);
  } catch (error) {
    reintentar(error);
  }
}

// Mientras compila se consulta cada quince segundos, solo con la pestaña a la vista. Se consulta
// una sola ruta y el resto se vuelve a pedir cuando algo cambió.
const CADA = 15_000;
let reloj: ReturnType<typeof setTimeout>;
let enCurso = false;
let fallos = 0;

// La primera lectura puede fallar antes de que la barra sepa que hay un envío.
// Se repiten únicamente lecturas y se detiene el seguimiento si se pierde el acceso.
function reintentar(error: unknown) {
  clearTimeout(reloj);
  const sinPermiso = error instanceof ErrorApi && [401, 403].includes(error.estado);
  const repetir = !sinPermiso && ++fallos <= 3 && (enCurso || Boolean(alCambiar));
  const aviso = 'No pudimos consultar el estado de la publicación.';
  porId('barra-publicacion').replaceChildren(
    el(
      'p',
      { role: 'status' },
      repetir ? aviso + ' Volveremos a intentarlo.' : aviso + ' Recarga la página.',
    ),
  );
  enCurso = repetir;
  if (repetir && !document.hidden) reloj = setTimeout(() => void barra(), CADA);
}
let alCambiar: ((mensaje: string) => unknown) | null = null;

function vigilar(estado: Publicacion) {
  fallos = 0;
  const terminada = enCurso && estado.estado !== 'publicando';
  enCurso = estado.estado === 'publicando';
  clearTimeout(reloj);
  if (terminada) alCambiar?.(mensajeDePublicacion(estado));
  if (enCurso && !document.hidden) reloj = setTimeout(consultar, CADA);
}

async function consultar() {
  try {
    const estado = await pedirPublicacion();
    if (estado.estado === 'publicando') return vigilar(estado);
    await barra();
  } catch (error) {
    reintentar(error);
  }
}

document.addEventListener('visibilitychange', () => {
  if (!enCurso) return;
  clearTimeout(reloj);
  if (!document.hidden) void (fallos ? barra() : consultar());
});

/** La cabecera lleva el nombre del estudio, tomado de sus datos. */
async function nombrarEstudio() {
  const { entradas } = await pedir<{ entradas: { titulo: string }[] }>(
    '/api/admin/contenido?coleccion=ajustes',
  ).catch(() => ({ entradas: [] }));
  const nombre = entradas[0]?.titulo;
  if (nombre) document.querySelector('.marca')!.textContent = nombre;
}

const rutaActual = () => location.hash.replace(/^#\/?/, '') || 'resumen';

async function mostrar(conFoco: boolean) {
  const mio = ++turno;
  actual = location.hash;
  const [ruta = '', consulta] = rutaActual().split('?');
  const partes = ruta.split('/');
  let elegida = PANTALLAS[partes[0]!];
  if (!elegida || (elegida.permiso && !puede(elegida.permiso))) {
    history.replaceState(null, '', '#/resumen');
    actual = location.hash;
    elegida = PANTALLAS['resumen']!;
    partes.splice(0, partes.length, 'resumen');
  }
  sucio = null;
  limpiezas.forEach((limpiar) => limpiar());
  limpiezas = [];
  alCambiar = null;
  ubicar(partes.join('/'));
  document
    .querySelectorAll<HTMLDialogElement>('dialog:not([data-sesion])')
    .forEach((d) => d.close());
  principal.dataset['lista'] = 'no';
  const vista = el(
    'div',
    { class: 'vista', 'data-tipo': esFormulario(partes) ? 'formulario' : 'datos' },
    cargando(),
  );
  principal.replaceChildren(vista);
  olvidarPublicacion();
  const contexto: Contexto = {
    usuario,
    puede,
    vista,
    partes,
    consulta: new URLSearchParams(consulta),
    pendientes,
    cuidar: (prueba) => (sucio = prueba),
    alSalir: (limpiar) => limpiezas.push(limpiar),
    ir: (destino) => {
      location.hash = `#/${destino}`;
    },
    reemplazar: async (destino) => {
      history.replaceState(null, '', `#/${destino}`);
      await mostrar(false);
    },
    refrescarBarra: () => void barra(),
    alCambiarPublicacion: (avisar) => {
      if (mio === turno) alCambiar = avisar;
    },
  };
  try {
    await elegida.dibujar(contexto);
  } catch (error) {
    vista.replaceChildren(
      el('h1', { tabindex: '-1' }, 'No pudimos cargar esta pantalla'),
      el('p', { class: 'nota' }, error instanceof Error ? error.message : 'Recarga la página.'),
      recargar(),
    );
  }
  if (mio !== turno) return;
  vista.querySelector('.cargando')?.remove();
  principal.dataset['lista'] = 'si';
  const titulo = vista.querySelector('h1');
  document.title = `${titulo?.textContent ?? 'Inicio'}. Panel del estudio`;
  titulo?.setAttribute('tabindex', '-1');
  // Si la pantalla ya puso el foco en algo, se respeta.
  if (conFoco && !vista.contains(document.activeElement)) titulo?.focus();
  void barra(publicacionPedida());
}

window.addEventListener('hashchange', async () => {
  const destino = location.hash;
  if (destino === actual) return;
  if (sucio?.()) {
    history.replaceState(null, '', actual || '#/resumen');
    const salir = await confirmar(
      'Tienes cambios sin guardar',
      'Si sales ahora, lo que escribiste se pierde.',
      'Salir sin guardar',
      { cancelar: 'Seguir editando', quedarse: true },
    );
    if (!salir) return;
    sucio = null;
    location.hash = destino;
    return;
  }
  await mostrar(true);
});

window.addEventListener('beforeunload', (evento) => {
  if (sucio?.()) evento.preventDefault();
});

const conexion = () => (porId('conexion').hidden = navigator.onLine);
window.addEventListener('offline', () => (porId('conexion').hidden = false));
window.addEventListener('online', () => (porId('conexion').hidden = true));

// Salir con cambios sin guardar pide confirmación antes de cerrar la sesión.
document.addEventListener('click', async (e) => {
  const enlace = (e.target as Element).closest<HTMLAnchorElement>('a[data-salir]');
  if (!enlace || !sucio?.()) return;
  e.preventDefault();
  const salir = await confirmar(
    'Tienes cambios sin guardar',
    'Si cierras la sesión ahora, lo que escribiste se pierde.',
    'Salir sin guardar',
    { cancelar: 'Seguir editando', quedarse: true },
  );
  if (!salir) return;
  sucio = null;
  location.assign(enlace.href);
});
// El botón atrás puede devolver la pantalla guardada en memoria: se pide de nuevo al servidor.
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  sucio = null;
  document.body.hidden = true;
  location.reload();
});
document.querySelector('.saltar')!.addEventListener('click', (e) => {
  e.preventDefault();
  principal.focus();
});

iniciarMarco();
try {
  const sesion = await pedir<{ usuario: Usuario; permisos: string[]; simulado?: boolean }>(
    '/api/admin/sesion',
  );
  usuario = sesion.usuario;
  permisos = sesion.permisos;
  conexion();
  dibujarMarco(usuario, puede, sesion.simulado === true);
  void nombrarEstudio();
  await mostrar(false);
} catch (error) {
  const denegado = error instanceof ErrorApi && error.estado === 403;
  principal.replaceChildren(
    el('h1', {}, denegado ? 'Acceso denegado' : 'No pudimos abrir el panel'),
    denegado ? el('p', {}, ACCESO_DENEGADO) : '',
    denegado ? '' : recargar(),
    el('p', {}, enlaceSalida('boton')),
  );
  if (!denegado) fallar(error);
}
