import QRCode from 'qrcode';

/** Celular chileno en formato +569XXXXXXXX, o null si no lo es. */
export function normalizarTelefono(telefono: string): string | null {
  const limpio = telefono.replace(/[\s().-]/g, '');
  const numero = /^(?:\+?56)?(9\d{8})$/.exec(limpio)?.[1];
  return numero ? `+56${numero}` : null;
}

export function enlaceWhatsapp(numero: string, mensaje: string): string | null {
  const telefono = normalizarTelefono(numero);
  if (!telefono) return null;
  return `https://wa.me/${telefono.slice(1)}?text=${encodeURIComponent(mensaje)}`;
}

export function qrSvg(enlace: string): Promise<string> {
  return QRCode.toString(enlace, { type: 'svg', errorCorrectionLevel: 'M', margin: 4 });
}
