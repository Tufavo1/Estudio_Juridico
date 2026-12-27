// Teléfono chileno, enlace de WhatsApp y código QR.

import QRCode from 'qrcode';

import { normalizarTelefono } from './contacto/telefono';
export { normalizarTelefono };

/** Enlace wa.me con el mensaje inicial codificado en la dirección. */
export function enlaceWhatsapp(numero: string, mensaje: string): string | null {
  const telefono = normalizarTelefono(numero);
  if (!telefono) return null;
  return `https://wa.me/${telefono.slice(1)}?text=${encodeURIComponent(mensaje)}`;
}

/** Código QR del enlace como imagen vectorial (SVG), con margen para que la cámara lo lea. */
export function qrSvg(enlace: string): Promise<string> {
  return QRCode.toString(enlace, { type: 'svg', errorCorrectionLevel: 'M', margin: 4 });
}
