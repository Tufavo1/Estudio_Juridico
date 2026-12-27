// Preferencias de lectura que la persona elige en el panel de accesibilidad.
// Cada una es un atributo data-* de <html>, que global.css usa para cambiar el aspecto.
// `public/preferencias-accesibilidad.js` repite estas reglas para aplicarlas antes del primer
// pintado, sin script en línea. Una prueba comprueba que ambas coinciden.

export const CLAVE = 'preferencias-accesibilidad';

/** Valores válidos de cada preferencia. El valor por defecto no se guarda: es la ausencia. */
export const OPCIONES = {
  texto: ['125', '150', '175'],
  contraste: ['alto'],
  espaciado: ['lectura'],
  subrayado: ['enlaces'],
  animaciones: ['detenidas'],
  foco: ['fuerte'],
} as const;

// Tipos derivados de la lista anterior, para que no puedan quedar desalineados.
export type Preferencia = keyof typeof OPCIONES;
export type Preferencias = { [P in Preferencia]?: (typeof OPCIONES)[P][number] };

/** Lee lo guardado. Lo que no es válido se descarta, nunca falla. */
export function normalizar(guardado: string | null): Preferencias {
  let crudo: unknown;
  try {
    crudo = JSON.parse(guardado ?? '');
  } catch {
    return {};
  }
  if (typeof crudo !== 'object' || crudo === null || Array.isArray(crudo)) return {};
  const lectura = crudo as Record<string, unknown>;
  const valida: Record<string, string> = {};
  for (const [nombre, validos] of Object.entries(OPCIONES)) {
    const valor = lectura[nombre];
    if (typeof valor === 'string' && (validos as readonly string[]).includes(valor)) {
      valida[nombre] = valor;
    }
  }
  return valida as Preferencias;
}

/** Texto que se guarda, o `null` si no hay nada que guardar (todo por defecto). */
export function serializar(preferencias: Preferencias): string | null {
  const activas = Object.entries(preferencias).filter(([, valor]) => valor !== undefined);
  return activas.length > 0 ? JSON.stringify(Object.fromEntries(activas)) : null;
}
