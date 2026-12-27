// Cómo se guarda cada colección en la base y cómo vuelve a ser un archivo de contenido.

export type Coleccion = 'areas' | 'equipo' | 'articulos' | 'testimonios' | 'portada' | 'ajustes';
export type Datos = Record<string, unknown>;

export type Entrada = {
  coleccion: Coleccion;
  slug: string;
  orden: number;
  datos: Datos;
  cuerpo: string;
};

/** Extensión del archivo, campo que lo publica y campos que guardan una imagen. */
export const COLECCIONES: Record<
  Coleccion,
  { extension: 'md' | 'yaml'; marca?: 'publicada' | 'visible' | 'estado'; imagenes: string[] }
> = {
  areas: { extension: 'md', marca: 'publicada', imagenes: ['imagen'] },
  equipo: { extension: 'md', marca: 'visible', imagenes: ['foto'] },
  articulos: { extension: 'md', marca: 'estado', imagenes: ['imagen'] },
  testimonios: { extension: 'yaml', marca: 'visible', imagenes: [] },
  portada: {
    extension: 'yaml',
    imagenes: ['imagenHero', 'imagenNosotros', 'entrevista.imagen'],
  },
  ajustes: { extension: 'yaml', imagenes: [] },
};

/** Las colecciones que se ordenan a mano. Los artículos van por fecha. */
export const CON_ORDEN: Coleccion[] = ['areas', 'equipo', 'testimonios'];

/** Desde un archivo de `content/<colección>/` hasta la carpeta de imágenes. */
export const PREFIJO_IMAGEN = '../../assets/contenido/';

/** Carpetas y nombre de archivo simples: sin puntos sueltos ni barras de más. */
// Máximo de una imagen, el mismo al subir, cargar y restaurar para no pasar el límite de CPU.
export const IMAGEN_INICIAL = { bytes: 400 * 1024, lado: 20_000 };

export const RUTA_IMAGEN = /^(?:[\w-]+\/)+[\w-]+\.(?:jpe?g|png|webp|avif)$/i;

/** Aplica `cambio` a cada campo de imagen que tenga valor, sobre una copia. */
export function conImagenes(
  coleccion: Coleccion,
  datos: Datos,
  cambio: (valor: string) => string,
): Datos {
  const copia = structuredClone(datos);
  for (const campo of COLECCIONES[coleccion].imagenes) {
    const [primero, segundo] = campo.split('.') as [string, string?];
    const padre = (segundo ? copia[primero] : copia) as Datos | null | undefined;
    const nombre = segundo ?? primero;
    const valor = padre?.[nombre];
    if (padre && typeof valor === 'string' && valor.trim() !== '') padre[nombre] = cambio(valor);
  }
  return copia;
}
