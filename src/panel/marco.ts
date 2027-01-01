// El marco del panel: barra lateral que se pliega, panel superpuesto en el teléfono, rótulos, barra
// superior con la ubicación y menú de cuenta.

import archive from 'lucide-static/icons/archive.svg?raw';
import building from 'lucide-static/icons/building-2.svg?raw';
import chart from 'lucide-static/icons/chart-column.svg?raw';
import circleUser from 'lucide-static/icons/circle-user.svg?raw';
import fileText from 'lucide-static/icons/file-text.svg?raw';
import history from 'lucide-static/icons/history.svg?raw';
import house from 'lucide-static/icons/house.svg?raw';
import image from 'lucide-static/icons/image.svg?raw';
import layout from 'lucide-static/icons/layout-template.svg?raw';
import logOut from 'lucide-static/icons/log-out.svg?raw';
import menuIcono from 'lucide-static/icons/menu.svg?raw';
import quote from 'lucide-static/icons/quote.svg?raw';
import scale from 'lucide-static/icons/scale.svg?raw';
import send from 'lucide-static/icons/send.svg?raw';
import userCog from 'lucide-static/icons/user-cog.svg?raw';
import users from 'lucide-static/icons/users.svg?raw';
import cerrar from 'lucide-static/icons/x.svg?raw';
import { atraparFoco } from '../lib/dialogo';
import type { Permiso } from '../lib/panel/permisos';
import { urlSalida } from '../lib/panel/salida';
import type { Usuario } from './contexto';
import { el, porId } from './dom';
import { ROLES } from './logica/textos';

type Enlace = { ruta: string; nombre: string; icono: string; permiso?: Permiso };

const de = (ruta: string, nombre: string, icono: string, permiso?: Permiso): Enlace => ({
  ruta,
  nombre,
  icono,
  ...(permiso && { permiso }),
});

const MENU: [string, Enlace[]][] = [
  ['', [de('resumen', 'Resumen', house), de('publicar', 'Publicar', send)]],
  [
    'Contenido',
    [
      de('contenido/articulos', 'Artículos', fileText),
      de('contenido/areas', 'Áreas', scale),
      de('contenido/equipo', 'Equipo', users),
      de('contenido/testimonios', 'Testimonios', quote),
      de('contenido/portada', 'Portada', layout),
      de('contenido/ajustes', 'Datos del estudio', building),
      de('imagenes', 'Imágenes', image),
    ],
  ],
  [
    'Administración',
    [
      de('reportes', 'Reportes', chart),
      de('usuarios', 'Usuarios', userCog, 'administrar'),
      de('actividad', 'Actividad', history, 'administrar'),
      de('respaldo', 'Respaldo', archive, 'administrar'),
      de('cuenta', 'Cuenta', circleUser),
    ],
  ],
];

/** Los iconos son dibujos propios de la biblioteca, incorporados al compilar. */
function icono(dibujo: string) {
  const nodo = new DOMParser().parseFromString(
    dibujo.slice(dibujo.indexOf('<svg')),
    'image/svg+xml',
  ).documentElement as Element;
  nodo.removeAttribute('class');
  nodo.setAttribute('aria-hidden', 'true');
  nodo.setAttribute('focusable', 'false');
  return document.importNode(nodo, true);
}

const CLAVE = 'panel-menu';
// Los mismos cortes que usa la hoja de estilo.
const movil = matchMedia('(width < 60rem)');
const amplia = matchMedia('(min-width: 80rem)');

function preferencia() {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

function recordar(valor: string) {
  try {
    localStorage.setItem(CLAVE, valor);
  } catch {
    // Sin almacenamiento la elección dura hasta recargar.
  }
}

/** Barra lateral: abierta o compacta en el computador y superpuesta en el teléfono. */
function lateral() {
  const nav = porId('menu-lateral');
  const cajon = porId<HTMLDialogElement>('cajon');
  const boton = porId<HTMLButtonElement>('menu');
  const rotulo = porId('rotulo');
  const equis = porId<HTMLButtonElement>('cajon-cerrar');
  boton.prepend(icono(menuIcono));
  equis.prepend(icono(cerrar));

  let elegida = preferencia();
  const compacta = () => (elegida ? elegida === 'compacta' : !amplia.matches);

  function pintar() {
    document.body.dataset['lateral'] = compacta() ? 'compacta' : 'abierta';
    boton.setAttribute('aria-expanded', String(movil.matches ? cajon.open : !compacta()));
  }

  let ocultar: ReturnType<typeof setTimeout>;
  const quitarRotulo = () => {
    clearTimeout(ocultar);
    rotulo.hidden = true;
  };
  const enlaceDe = (e: Event) => (e.target as Element).closest<HTMLAnchorElement>('#secciones a');
  function mostrarRotulo(e: Event) {
    const enlace = enlaceDe(e);
    if (!enlace || movil.matches || !compacta()) return;
    clearTimeout(ocultar);
    const caja = enlace.getBoundingClientRect();
    rotulo.textContent = enlace.querySelector('.texto')!.textContent;
    rotulo.hidden = false;
    // Se ubica por fuera de la barra para que su desplazamiento no lo recorte.
    rotulo.style.top = `${caja.top + caja.height / 2}px`;
    rotulo.style.left = `${caja.right + 6}px`;
  }
  // Se puede llevar el cursor hasta el rótulo sin que desaparezca.
  const esperarSalida = () => (ocultar = setTimeout(quitarRotulo, 150));
  nav.addEventListener('mouseover', mostrarRotulo);
  nav.addEventListener('focusin', mostrarRotulo);
  nav.addEventListener('mouseout', (e) => enlaceDe(e) && esperarSalida());
  nav.addEventListener('focusout', quitarRotulo);
  nav.addEventListener('scroll', quitarRotulo);
  rotulo.addEventListener('mouseover', () => clearTimeout(ocultar));
  rotulo.addEventListener('mouseout', esperarSalida);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && quitarRotulo());
  addEventListener('scroll', quitarRotulo, { passive: true });

  // En el teléfono la navegación pasa a una ventana modal y al ensancharse vuelve a su columna.
  function acomodar() {
    quitarRotulo();
    if (movil.matches) cajon.append(nav);
    else {
      if (cajon.open) cajon.close();
      cajon.before(nav);
    }
    pintar();
  }
  movil.addEventListener('change', acomodar);
  amplia.addEventListener('change', pintar);

  boton.addEventListener('click', () => {
    quitarRotulo();
    if (movil.matches) {
      cajon.showModal();
      equis.focus();
    } else {
      elegida = compacta() ? 'abierta' : 'compacta';
      recordar(elegida);
    }
    pintar();
  });
  equis.addEventListener('click', () => cajon.close());
  cajon.addEventListener('click', (e) => {
    // El toque sobre el fondo oscurecido llega a la ventana misma.
    if (e.target === cajon || (e.target as Element).closest('a')) cajon.close();
  });
  // El aviso de cierre llega un instante tarde: con Escape el botón se marca de inmediato.
  cajon.addEventListener('cancel', () => boton.setAttribute('aria-expanded', 'false'));
  cajon.addEventListener('close', () => {
    pintar();
    if (movil.matches) boton.focus();
  });
  atraparFoco(cajon);
  acomodar();
}

/** Menú de cuenta: se abre con su botón y se cierra con Escape, al tocar fuera o al salir. */
function menuCuenta() {
  const zona = porId('cuenta');
  const boton = porId<HTMLButtonElement>('cuenta-boton');
  const lista = porId('cuenta-menu');
  boton.prepend(icono(circleUser));
  const fijar = (abierto: boolean) => {
    lista.hidden = !abierto;
    boton.setAttribute('aria-expanded', String(abierto));
  };
  boton.addEventListener('click', () => fijar(Boolean(lista.hidden)));
  zona.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || lista.hidden) return;
    fijar(false);
    boton.focus();
  });
  zona.addEventListener('focusout', (e) => {
    const destino = e.relatedTarget as Node | null;
    if (destino && !zona.contains(destino)) fijar(false);
  });
  document.addEventListener('click', (e) => {
    const destino = e.target as Element;
    if (!zona.contains(destino) || destino.closest('a')) fijar(false);
  });
}

export const enlaceSalida = (clase = '') =>
  el('a', { class: clase, href: urlSalida(location.origin), 'data-salir': true }, 'Cerrar sesión');

/** Lo que mide la barra superior, para que nada quede detrás de ella. */
function medirBarra() {
  const barra = document.querySelector<HTMLElement>('.barra')!;
  new ResizeObserver(() =>
    document.documentElement.style.setProperty('--alto-barra', `${barra.offsetHeight}px`),
  ).observe(barra);
}

export function iniciarMarco() {
  medirBarra();
  lateral();
  menuCuenta();
}

export function dibujarMarco(
  usuario: Usuario,
  puede: (permiso: Permiso) => boolean,
  simulado: boolean,
) {
  porId('secciones').replaceChildren(
    ...MENU.map(([titulo, enlaces], i) =>
      el(
        'div',
        { class: 'seccion' },
        titulo ? el('p', { class: 'grupo', id: `grupo-${i}` }, titulo) : null,
        el(
          'ul',
          titulo ? { 'aria-labelledby': `grupo-${i}` } : {},
          enlaces
            .filter(({ permiso }) => !permiso || puede(permiso))
            .map(({ ruta, nombre, icono: dibujo }) =>
              el(
                'li',
                {},
                el(
                  'a',
                  { href: `#/${ruta}` },
                  icono(dibujo),
                  el('span', { class: 'texto' }, nombre),
                ),
              ),
            ),
        ),
      ),
    ),
  );
  const nombre = usuario.nombre || usuario.correo;
  const rol = ROLES[usuario.rol].nombre;
  porId('sesion').replaceChildren(
    el('span', { class: 'sesion-nombre' }, nombre),
    el('span', { class: 'sesion-rol' }, rol),
  );
  const salida = enlaceSalida();
  salida.prepend(icono(logOut));
  porId('cuenta-menu').replaceChildren(
    el('p', { class: 'cuenta-nombre' }, nombre),
    el('p', {}, usuario.correo),
    el('p', { class: 'cuenta-rol' }, `Rol: ${rol}`),
    el(
      'ul',
      {},
      el('li', {}, el('a', { href: '#/cuenta' }, icono(circleUser), 'Cuenta')),
      el('li', {}, salida),
    ),
  );
  porId('simulado').hidden = !simulado;
}

/** Marca el enlace de la pantalla abierta y la nombra en la barra superior. */
export function ubicar(ruta: string) {
  for (const enlace of porId('secciones').querySelectorAll('a')) {
    const destino = enlace.getAttribute('href')!.slice(2);
    const elegido = ruta === destino || ruta.startsWith(`${destino}/`);
    if (elegido) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  }
  const zona = document.querySelector('.ubicacion')!;
  for (const [grupo, enlaces] of MENU) {
    const enlace = enlaces.find((e) => ruta === e.ruta || ruta.startsWith(`${e.ruta}/`));
    if (!enlace) continue;
    zona.replaceChildren(
      ...(grupo ? [el('span', { class: 'ubicacion-grupo' }, grupo), ' '] : []),
      el('span', {}, enlace.nombre),
    );
  }
}
