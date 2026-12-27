// Markdown del editor: se lee como una estructura que la vista previa dibuja con nodos, nunca como
// HTML, y las ayudas de la barra cambian el texto escrito.

export type Trozo =
  | { texto: string }
  | { fuerte: Trozo[] }
  | { enfasis: Trozo[] }
  | { enlace: string; trozos: Trozo[] };

export type Bloque =
  | { tipo: 'titulo'; nivel: 2 | 3; trozos: Trozo[] }
  | { tipo: 'parrafo' | 'cita'; trozos: Trozo[] }
  | { tipo: 'lista'; ordenada: boolean; puntos: Trozo[][] };

const BASE = 'https://sitio.invalid';

/** La misma regla del sitio: rutas propias, web, correo y teléfono. */
export function enlaceSeguro(destino: string): boolean {
  let url: URL;
  try {
    url = new URL(destino, BASE);
  } catch {
    return false;
  }
  if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) return false;
  return /^[a-z]+:/i.test(destino) || (url.origin === BASE && !/^[/\\]{2}|^\/%5c/i.test(destino));
}

const MARCAS =
  /\\([\\`*_{}[\]()#+\-.!>])|\*\*(.+?)\*\*|__(.+?)__|\*([^*]+)\*|\b_([^_]+)_\b|\[([^\]]*)\]\(\s*([^()\s]*(?:\([^()\s]*\))?[^()\s]*)\s*\)/;

function trozos(texto: string): Trozo[] {
  const lista: Trozo[] = [];
  const agregar = (valor: string) => {
    if (!valor) return;
    const ultimo = lista.at(-1);
    if (ultimo && 'texto' in ultimo) ultimo.texto += valor;
    else lista.push({ texto: valor });
  };
  let resto = texto;
  for (;;) {
    const hallado = MARCAS.exec(resto);
    if (!hallado) break;
    agregar(resto.slice(0, hallado.index));
    const [completo, escape, fuerte, fuerte2, enfasis, enfasis2, rotulo, destino] = hallado;
    if (escape) agregar(escape);
    else if (fuerte ?? fuerte2) lista.push({ fuerte: trozos((fuerte ?? fuerte2)!) });
    else if (enfasis ?? enfasis2) lista.push({ enfasis: trozos((enfasis ?? enfasis2)!) });
    else if (enlaceSeguro(destino!)) lista.push({ enlace: destino!, trozos: trozos(rotulo!) });
    else agregar(rotulo!);
    resto = resto.slice(hallado.index + completo.length);
  }
  agregar(resto);
  return lista;
}

const PUNTO = /^\s{0,3}(?:([-*+])|\d{1,9}[.)])\s+(.*)$/;

export function analizar(texto: string): Bloque[] {
  const bloques: Bloque[] = [];
  let abierto: { tipo: 'parrafo' | 'cita'; lineas: string[] } | null = null;
  let lista: { ordenada: boolean; puntos: string[] } | null = null;
  const cerrar = () => {
    if (abierto) bloques.push({ tipo: abierto.tipo, trozos: trozos(abierto.lineas.join(' ')) });
    if (lista) {
      bloques.push({ tipo: 'lista', ordenada: lista.ordenada, puntos: lista.puntos.map(trozos) });
    }
    abierto = null;
    lista = null;
  };
  for (const linea of texto.replace(/\r\n?/g, '\n').split('\n')) {
    const titulo = /^(#{1,6})\s+(.*)$/.exec(linea);
    const punto = PUNTO.exec(linea);
    const cita = /^>\s?(.*)$/.exec(linea);
    if (!linea.trim()) cerrar();
    else if (titulo) {
      cerrar();
      const nivel = titulo[1]!.length > 2 ? 3 : 2;
      bloques.push({ tipo: 'titulo', nivel, trozos: trozos(titulo[2]!) });
    } else if (punto) {
      const ordenada = !punto[1];
      if (abierto || (lista && lista.ordenada !== ordenada)) cerrar();
      lista ??= { ordenada, puntos: [] };
      lista.puntos.push(punto[2]!);
    } else if (lista && /^\s+/.test(linea)) {
      lista.puntos[lista.puntos.length - 1] += ` ${linea.trim()}`;
    } else {
      const tipo = cita ? 'cita' : 'parrafo';
      if (lista || (abierto && abierto.tipo !== tipo)) cerrar();
      abierto ??= { tipo, lineas: [] };
      abierto.lineas.push((cita ? cita[1]! : linea).trim().replace(/\\$/, ''));
    }
  }
  cerrar();
  return bloques;
}

export type Edicion = { texto: string; inicio: number; fin: number };

const reemplazar = (texto: string, desde: number, hasta: number, nuevo: string) =>
  texto.slice(0, desde) + nuevo + texto.slice(hasta);

export function alternarNegrita(texto: string, inicio: number, fin: number): Edicion {
  const elegido = texto.slice(inicio, fin);
  if (texto.slice(inicio - 2, inicio) === '**' && texto.slice(fin, fin + 2) === '**') {
    return {
      texto: reemplazar(texto, inicio - 2, fin + 2, elegido),
      inicio: inicio - 2,
      fin: fin - 2,
    };
  }
  const nuevo = elegido || 'texto en negrita';
  return {
    texto: reemplazar(texto, inicio, fin, `**${nuevo}**`),
    inicio: inicio + 2,
    fin: inicio + 2 + nuevo.length,
  };
}

export function alternarCursiva(texto: string, inicio: number, fin: number): Edicion {
  const elegido = texto.slice(inicio, fin);
  // Con dos asteriscos es negrita: hay cursiva solo si a cada lado queda un número impar.
  const antes = /\**$/.exec(texto.slice(0, inicio))![0].length;
  const despues = /^\**/.exec(texto.slice(fin))![0].length;
  if (antes % 2 && despues % 2) {
    return {
      texto: reemplazar(texto, inicio - 1, fin + 1, elegido),
      inicio: inicio - 1,
      fin: fin - 1,
    };
  }
  const nuevo = elegido || 'texto en cursiva';
  return {
    texto: reemplazar(texto, inicio, fin, `*${nuevo}*`),
    inicio: inicio + 1,
    fin: inicio + 1 + nuevo.length,
  };
}

/** Cambia las líneas completas que toca la selección. */
function porLineas(
  texto: string,
  inicio: number,
  fin: number,
  cambio: (lineas: string[]) => string[],
): Edicion {
  const desde = texto.lastIndexOf('\n', inicio - 1) + 1;
  const corte = texto.indexOf('\n', fin);
  const hasta = corte < 0 ? texto.length : corte;
  const nuevo = cambio(texto.slice(desde, hasta).split('\n')).join('\n');
  return {
    texto: reemplazar(texto, desde, hasta, nuevo),
    inicio: desde,
    fin: desde + nuevo.length,
  };
}

export const alternarTitulo = (texto: string, inicio: number, fin: number, nivel: 2 | 3) =>
  porLineas(texto, inicio, fin, (lineas) => {
    const marca = `${'#'.repeat(nivel)} `;
    return lineas.map((linea) => {
      const limpia = linea.replace(/^#{1,6}\s+/, '');
      return linea.startsWith(marca) ? limpia : marca + limpia;
    });
  });

export const alternarLista = (texto: string, inicio: number, fin: number, ordenada: boolean) =>
  porLineas(texto, inicio, fin, (lineas) => {
    const propia = ordenada ? /^\d+\.\s+/ : /^-\s+/;
    const quitar = lineas.every((linea) => propia.test(linea));
    return lineas.map((linea, i) => {
      const limpia = linea.replace(/^(?:-|\d+\.)\s+/, '');
      return quitar ? limpia : `${ordenada ? `${i + 1}.` : '-'} ${limpia}`;
    });
  });

export const alternarCita = (texto: string, inicio: number, fin: number) =>
  porLineas(texto, inicio, fin, (lineas) => {
    const quitar = lineas.every((linea) => linea.startsWith('>'));
    return lineas.map((linea) => (quitar ? linea.replace(/^>\s?/, '') : `> ${linea}`));
  });

export function insertarEnlace(
  texto: string,
  inicio: number,
  fin: number,
  destino: string,
): Edicion {
  const rotulo = texto.slice(inicio, fin) || 'texto del enlace';
  return {
    texto: reemplazar(texto, inicio, fin, `[${rotulo}](${destino})`),
    inicio: inicio + 1,
    fin: inicio + 1 + rotulo.length,
  };
}
