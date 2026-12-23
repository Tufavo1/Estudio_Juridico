type Entrada<T> = { id: string; data: T };
type Ordenable = { orden: number };

export function areasPublicadas<T extends Ordenable & { publicada: boolean }>(
  _areas: Entrada<T>[],
): Entrada<T>[] {
  throw new Error('sin implementar');
}

export function soloVisibles<T extends Ordenable & { visible: boolean }>(
  _entradas: Entrada<T>[],
): Entrada<T>[] {
  throw new Error('sin implementar');
}

export function articulosPublicados<
  T extends { estado: string; fecha: Date; autor: string; area: string },
>(
  _articulos: Entrada<T>[],
  _equipo: Entrada<{ nombre: string; visible: boolean }>[],
  _areas: Entrada<{ titulo: string; publicada: boolean }>[],
): {
  id: string;
  data: Omit<T, 'autor' | 'area'>;
  autor: { id: string; nombre: string } | null;
  area: { id: string; titulo: string } | null;
}[] {
  throw new Error('sin implementar');
}
