// Cálculos de los reportes. Sin mediciones no se muestran ceros como si fueran resultados.

const numero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });
export const enNumero = (valor: number) => numero.format(valor);

// Con menos casos que esto, o si la cifra se multiplicó, un porcentaje exagera: se muestra el
// número anterior.
const BASE_MINIMA = 20;
const SALTO_MAXIMO = 4;

export function comparar(actual: number, anterior: number): string {
  if (actual === anterior) return 'Igual que antes';
  if (!anterior) return 'Antes no hubo';
  if (anterior < BASE_MINIMA || actual > anterior * SALTO_MAXIMO)
    return `Antes: ${enNumero(anterior)}`;
  const cambio = Math.round((Math.abs(actual - anterior) / anterior) * 100);
  return `${enNumero(cambio)} % ${actual > anterior ? 'más' : 'menos'} que antes`;
}

/** Tope del eje: 4, 10, 20, 40, 100, 200 y así. */
export function escala(maximo: number): number {
  for (let base = 1; ; base *= 10) {
    for (const paso of [4, 10, 20]) if (paso * base >= maximo) return paso * base;
  }
}

const NOMBRES: Record<string, string> = {
  '': 'Entrada directa',
  directo: 'Entrada directa',
  movil: 'Teléfono',
  telefono: 'Teléfono',
  tableta: 'Tableta',
  tablet: 'Tableta',
  escritorio: 'Computador',
  computador: 'Computador',
};
export const nombreDeClave = (clave: string) => NOMBRES[clave] ?? clave;

const PAGINAS: Record<string, string> = {
  '/': 'Inicio',
  '/areas': 'Lista de áreas',
  '/equipo': 'Lista del equipo',
  '/articulos': 'Lista de artículos',
  '/contacto': 'Contacto',
  '/privacidad': 'Privacidad',
  '/aviso-legal': 'Aviso legal',
};

/** El nombre de una página, o su dirección si ya no existe. `titulos` va por dirección. */
export const nombreDePagina = (ruta: string, titulos: Map<string, string>) =>
  PAGINAS[ruta] ?? titulos.get(ruta) ?? ruta;

/** La materia de una consulta es un área, o "otra". */
export const nombreDeMateria = (clave: string, titulos: Map<string, string>) =>
  clave === 'otra' ? 'Otra consulta' : (titulos.get(`/areas/${clave}`) ?? clave);

export const sinMediciones = ({ medicionDesde }: { medicionDesde: string | null }) =>
  !medicionDesde;
