// Lo que el sitio avisa al medir, solo con permiso. No usa identificadores: para contar visitantes
// guarda en el navegador la fecha de la última visita.

import { permiteAnalisis } from '../consentimiento';
import { diaChile } from './dia';

export const CLAVE_DIA = 'visita-dia';
const DESTINO = '/api/visita';

/** Envía sin esperar respuesta. Un fallo no se nota. */
function avisar(datos: object) {
  const cuerpo = JSON.stringify(datos);
  if (navigator.sendBeacon?.(DESTINO, new Blob([cuerpo], { type: 'application/json' }))) return;
  void fetch(DESTINO, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: cuerpo,
    keepalive: true,
  }).catch(() => {});
}

/** Solo el dominio desde donde se llegó, nunca la dirección completa. */
function procedencia() {
  try {
    const { host, hostname } = new URL(document.referrer);
    return host === location.host ? undefined : hostname;
  } catch {
    return undefined;
  }
}

export function medirVisita() {
  if (!permiteAnalisis()) return;
  const hoy = diaChile();
  let nuevo = false;
  try {
    nuevo = localStorage.getItem(CLAVE_DIA) !== hoy;
    localStorage.setItem(CLAVE_DIA, hoy);
  } catch {
    // Sin almacenamiento la visita cuenta, pero no el visitante.
  }
  avisar({
    tipo: 'visita',
    ruta: location.pathname,
    procedencia: procedencia(),
    ancho: innerWidth,
    nuevo,
  });
}

export function avisarWhatsapp() {
  if (permiteAnalisis()) avisar({ tipo: 'whatsapp', ruta: location.pathname });
}

/** Al retirar el permiso se borra la marca. */
export function olvidar() {
  try {
    localStorage.removeItem(CLAVE_DIA);
  } catch {
    // No había nada que borrar.
  }
}

export function iniciarMedicion() {
  let contada = false;
  const contar = () => {
    if (contada || !permiteAnalisis()) return;
    contada = true;
    medirVisita();
  };
  contar();
  document.addEventListener('consentimiento', () => (permiteAnalisis() ? contar() : olvidar()));
  document.addEventListener('click', (evento) => {
    if ((evento.target as Element).closest?.('a[href^="https://wa.me/"]')) avisarWhatsapp();
  });
}
