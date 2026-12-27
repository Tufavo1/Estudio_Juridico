// Medidas de una imagen leídas de su encabezado, y aviso de datos que la cámara deja dentro.

const texto = (b: Uint8Array, desde: number, largo = 4) =>
  String.fromCharCode(...b.subarray(desde, desde + largo));
const vista = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Segmentos de un JPEG hasta donde empiezan los datos de la imagen. */
function segmentos(b: Uint8Array) {
  const lista: { marca: number; desde: number }[] = [];
  let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) {
    const marca = b[i + 1]!;
    if (marca === 0xda || marca === 0xd9) break;
    lista.push({ marca, desde: i + 4 });
    i += 2 + vista(b).getUint16(i + 2);
  }
  return lista;
}

/** Trozos de un PNG o de un WebP: nombre y posición de sus datos. */
function trozos(b: Uint8Array, formato: 'png' | 'webp') {
  const lista: { nombre: string; desde: number }[] = [];
  const png = formato === 'png';
  let i = png ? 8 : 12;
  while (i + 8 <= b.length) {
    const largo = vista(b).getUint32(png ? i : i + 4, !png);
    lista.push({ nombre: texto(b, png ? i + 4 : i), desde: i + 8 });
    i += png ? largo + 12 : 8 + largo + (largo % 2);
  }
  return lista;
}

const formatoDe = (b: Uint8Array) =>
  b[0] === 0xff && b[1] === 0xd8
    ? 'jpg'
    : texto(b, 1, 3) === 'PNG'
      ? 'png'
      : texto(b, 8) === 'WEBP'
        ? 'webp'
        : texto(b, 4) === 'ftyp'
          ? 'avif'
          : null;

function medir(b: Uint8Array): [number, number] | null {
  const v = vista(b);
  switch (formatoDe(b)) {
    case 'jpg': {
      const sof = segmentos(b).find(
        ({ marca }) => marca >= 0xc0 && marca <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marca),
      );
      return sof ? [v.getUint16(sof.desde + 3), v.getUint16(sof.desde + 1)] : null;
    }
    case 'png':
      return texto(b, 12) === 'IHDR' ? [v.getUint32(16), v.getUint32(20)] : null;
    case 'webp': {
      const tipo = texto(b, 12);
      if (tipo === 'VP8 ') return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
      if (tipo === 'VP8L') {
        const bits = v.getUint32(21, true);
        return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
      }
      const de24 = (i: number) => v.getUint16(i, true) + (b[i + 2]! << 16) + 1;
      return tipo === 'VP8X' ? [de24(24), de24(27)] : null;
    }
    case 'avif': {
      // La caja ispe guarda el tamaño. Puede haber varias: vale la mayor.
      let mayor: [number, number] | null = null;
      const tope = Math.min(b.length - 16, 4096);
      for (let i = 0; i < tope; i += 1) {
        if (b[i] !== 0x69 || texto(b, i) !== 'ispe') continue;
        const medida: [number, number] = [v.getUint32(i + 8), v.getUint32(i + 12)];
        if (!mayor || medida[0] * medida[1] > mayor[0] * mayor[1]) mayor = medida;
      }
      return mayor;
    }
    default:
      return null;
  }
}

export function dimensiones(b: Uint8Array): { ancho: number; alto: number } | null {
  try {
    const medida = medir(b);
    return medida && medida[0] > 0 && medida[1] > 0 ? { ancho: medida[0], alto: medida[1] } : null;
  } catch {
    return null;
  }
}

/** Datos de cámara o ubicación dentro de la foto. En AVIF no se revisa. */
export function llevaDatosDeCamara(b: Uint8Array): boolean {
  switch (formatoDe(b)) {
    case 'jpg':
      return segmentos(b).some(
        ({ marca, desde }) => marca === 0xe1 && /^(?:Exif|http)/.test(texto(b, desde)),
      );
    case 'png':
      return trozos(b, 'png').some(({ nombre }) => nombre === 'eXIf');
    case 'webp':
      return trozos(b, 'webp').some(({ nombre }) => nombre === 'EXIF' || nombre === 'XMP ');
    default:
      return false;
  }
}
