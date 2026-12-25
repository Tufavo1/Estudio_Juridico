// Elección de la persona sobre cookies: qué permite cada botón, cómo se guarda en el navegador y
// cuándo se vuelve a preguntar.

export const CLAVE = 'consentimiento-cookies';
// Se sube cuando cambian las categorías o lo que hace cada una, para volver a preguntar.
export const VERSION = 1;
const MESES = 6;

/** Lo que se puede permitir además de lo necesario, que siempre funciona. */
export type Categorias = { analisis: boolean; externo: boolean };
export type Eleccion = 'todas' | 'analisis' | 'rechazadas';

export const categoriasDe = (eleccion: Eleccion): Categorias => ({
  analisis: eleccion !== 'rechazadas',
  externo: eleccion === 'todas',
});

export const eleccionDe = ({ analisis, externo }: Categorias): Eleccion =>
  externo ? 'todas' : analisis ? 'analisis' : 'rechazadas';

export const serializar = (categorias: Categorias, ahora: Date): string =>
  JSON.stringify({ version: VERSION, categorias, fecha: ahora.toISOString() });

/**
 * Devuelve lo permitido, o `null` si hay que preguntar: nada guardado, otra versión, más de seis
 * meses o un valor que no se entiende.
 */
export function leer(texto: string | null, ahora: Date): Categorias | null {
  try {
    const { version, categorias, fecha } = JSON.parse(texto ?? 'null') ?? {};
    const { analisis, externo } = categorias ?? {};
    if (version !== VERSION || typeof analisis !== 'boolean' || typeof externo !== 'boolean') {
      return null;
    }
    const vence = new Date(fecha);
    if (typeof fecha !== 'string' || !(vence <= ahora)) return null;
    vence.setUTCMonth(vence.getUTCMonth() + MESES);
    return ahora < vence ? { analisis, externo } : null;
  } catch {
    return null;
  }
}

/** Lo guardado en este navegador. Con el almacenamiento bloqueado cuenta como sin permiso. */
export function eleccionGuardada(): Categorias | null {
  try {
    return leer(localStorage.getItem(CLAVE), new Date());
  } catch {
    return null;
  }
}

/**
 * Si la persona permite medir el uso del sitio. Hoy no hay medición: quien la agregue debe
 * preguntar aquí antes de contar nada.
 */
export const permiteAnalisis = (): boolean => eleccionGuardada()?.analisis === true;
