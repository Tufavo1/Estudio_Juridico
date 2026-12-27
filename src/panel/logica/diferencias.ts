// Comparación simple entre una versión guardada y la actual.

import type { Coleccion, Datos } from '../../lib/d1/colecciones';
import { etiquetaDe, leerValor, todosLosCampos } from './campos';

export type Linea = { tipo: 'igual' | 'quitada' | 'agregada'; texto: string };

export function lineas(antes: string, ahora: string): Linea[] {
  const a = antes.split('\n');
  const b = ahora.split('\n');
  // Subsecuencia común más larga. Con textos enormes se muestra todo como cambiado.
  if (a.length * b.length > 4_000_000) {
    return [
      ...a.map((texto): Linea => ({ tipo: 'quitada', texto })),
      ...b.map((texto): Linea => ({ tipo: 'agregada', texto })),
    ];
  }
  const tabla = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      tabla[i]![j] =
        a[i] === b[j] ? tabla[i + 1]![j + 1]! + 1 : Math.max(tabla[i + 1]![j]!, tabla[i]![j + 1]!);
    }
  }
  const salida: Linea[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      salida.push({ tipo: 'igual', texto: a[i]! });
      i += 1;
      j += 1;
    } else if (j >= b.length || (i < a.length && tabla[i + 1]![j]! >= tabla[i]![j + 1]!)) {
      salida.push({ tipo: 'quitada', texto: a[i++]! });
    } else salida.push({ tipo: 'agregada', texto: b[j++]! });
  }
  return salida;
}

export function enPalabras(valor: unknown): string {
  if (Array.isArray(valor)) return valor.map(enPalabras).join('\n');
  if (valor && typeof valor === 'object') return Object.values(valor).map(enPalabras).join(', ');
  return valor === undefined || valor === null ? '' : String(valor);
}

type Version = { datos: Datos; cuerpo: string };

export function cambiosEntre(coleccion: Coleccion, antes: Version, ahora: Version) {
  const campos = todosLosCampos(coleccion).flatMap((campo) => {
    const de = enPalabras(leerValor(antes.datos, campo.clave));
    const a = enPalabras(leerValor(ahora.datos, campo.clave));
    return de === a ? [] : [{ campo: campo.etiqueta, antes: de, ahora: a }];
  });
  if (antes.cuerpo !== ahora.cuerpo) {
    campos.push({
      campo: etiquetaDe(coleccion, 'cuerpo'),
      antes: antes.cuerpo,
      ahora: ahora.cuerpo,
    });
  }
  return campos;
}
