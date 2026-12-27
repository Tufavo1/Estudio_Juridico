// Prepara las fotografías de la maqueta a partir de los originales de Pexels y de los retratos del
// panel. No sobrescribe ningún original. Uso: node scripts/preparar-fotos.mjs <carpeta de originales>.

import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const origen = process.argv[2];
const CONTENIDO = 'src/assets/contenido';
const foto = (id) => `${origen}/${id}.jpeg`;
const ARENA = [235, 229, 217];
const jpg = { quality: 82, mozjpeg: true };

// Se guardan con nombre propio, así las fotos originales del panel quedan intactas. El desenfoque y
// el recorte de teléfono de la portada se generan solos al compilar.
await sharp(foto(8112178)).jpeg(jpg).toFile(`${CONTENIDO}/portada/imagenHero-muestra.jpg`);
await sharp(foto(8112231)).jpeg(jpg).toFile(`${CONTENIDO}/portada/imagenNosotros-muestra.jpg`);
// Familia: el rostro del abogado y la espalda de quien consulta, para que se vea la conversación.
await sharp(foto(8112166))
  .extract({ left: 1000, top: 40, width: 1400, height: 1220 })
  .jpeg(jpg)
  .toFile(`${CONTENIDO}/areas/familia/imagen-muestra.jpg`);
// Penal: manos, libreta y mesa, sin rostros cortados.
await sharp(foto(5668858))
  .extract({ left: 204, top: 610, width: 1530, height: 990 })
  .jpeg(jpg)
  .toFile(`${CONTENIDO}/areas/penal/imagen-muestra.jpg`);
await sharp(foto(8112180))
  .extract({ left: 400, top: 470, width: 840, height: 465 })
  .webp({ quality: 82 })
  .toFile(`${CONTENIDO}/areas/penal-economico/imagen-muestra.webp`);
await sharp(foto(8112158))
  .extract({ left: 1030, top: 760, width: 980, height: 653 })
  .jpeg(jpg)
  .toFile(`${CONTENIDO}/articulos/articulo-de-ejemplo-1/imagen-muestra.jpg`);

// Retratos: se separa la persona del fondo, se iguala la altura de la cabeza y se apoya en arena.
// `arriba` y `menton` son las filas del pelo y del mentón medidas en el original. `eje` es el
// centro de la cara.
const retratos = [
  { ruta: 'equipo/socio-a/foto.avif', arriba: 28, menton: 228, eje: 298, umbral: 14 },
  {
    ruta: 'equipo/socia-b/foto.avif',
    arriba: 16,
    menton: 196,
    eje: 266,
    umbral: 16,
    pelo: [272, 52],
    limpiar: [82, 336, 55, 30],
  },
  { ruta: 'equipo/socio-c/foto.jpg', arriba: 18, menton: 150, eje: 212, umbral: 12 },
];
const [ANCHO, ALTO, CABEZA, AIRE] = [600, 750, 240, 72];

// Recorre desde los bordes los puntos parecidos al fondo de su misma fila.
function separar(datos, w, h, umbral, [hombro, amplio] = [0, 0]) {
  const fondo = new Uint8Array(w * h);
  const borde = (y, desde) =>
    [0, 1, 2].map((c) => {
      let suma = 0;
      for (let x = desde; x < desde + 8; x += 1) suma += datos[(y * w + x) * 3 + c];
      return suma / 8;
    });
  const filas = Array.from({ length: h }, (_, y) => [borde(y, 0), borde(y, w - 8)]);
  // Donde la persona toca un borde, esa fila usa la última muestra limpia de más arriba.
  for (const lado of [0, 1]) {
    for (let y = 1; y < h; y += 1) {
      const salto = filas[y][lado].some((v, c) => Math.abs(v - filas[y - 1][lado][c]) > 8);
      if (salto) filas[y][lado] = filas[y - 1][lado];
    }
  }
  const pila = [];
  const probar = (x, y) => {
    const p = y * w + x;
    if (fondo[p]) return;
    const [izq, der] = filas[y];
    const t = x / (w - 1);
    let distancia = 0;
    for (let c = 0; c < 3; c += 1) {
      distancia = Math.max(distancia, Math.abs(datos[p * 3 + c] - (izq[c] * (1 - t) + der[c] * t)));
    }
    // Sobre los hombros solo hay pelo oscuro contra un fondo claro y se admite más diferencia.
    if (distancia > (y < hombro ? amplio : umbral)) return;
    fondo[p] = 1;
    pila.push(p);
  };
  for (let x = 0; x < w; x += 1) probar(x, 0);
  for (let y = 0; y < h; y += 1) {
    probar(0, y);
    probar(w - 1, y);
  }
  while (pila.length) {
    const p = pila.pop();
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) probar(x - 1, y);
    if (x < w - 1) probar(x + 1, y);
    if (y > 0) probar(x, y - 1);
    if (y < h - 1) probar(x, y + 1);
  }
  return Buffer.from(fondo.map((esFondo) => (esFondo ? 0 : 255)));
}

/**
 * Afina el borde: en una franja de pocos puntos la opacidad depende del parecido con el fondo, y
 * al color se le resta la parte de fondo que traía mezclada. El interior no se toca.
 */
async function afinar(datos, w, h, mascara) {
  const cerca = await sharp(mascara, { raw: { width: w, height: h, channels: 1 } })
    .blur(2.5)
    .toColourspace('b-w')
    .raw()
    .toBuffer();
  const salida = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    // El fondo de la fila es el promedio de sus puntos marcados como fondo en cada mitad.
    const mitades = [0, 1].map((lado) => {
      const suma = [0, 0, 0, 0];
      for (let x = lado ? w >> 1 : 0; x < (lado ? w : w >> 1); x += 1) {
        const p = y * w + x;
        if (mascara[p] || cerca[p] > 8) continue;
        for (let c = 0; c < 3; c += 1) suma[c] += datos[p * 3 + c];
        suma[3] += 1;
      }
      return suma[3] ? suma.slice(0, 3).map((v) => v / suma[3]) : null;
    });
    const [izq, der] = [mitades[0] ?? mitades[1], mitades[1] ?? mitades[0]];
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      let alfa = mascara[p] / 255;
      const color = [datos[p * 3], datos[p * 3 + 1], datos[p * 3 + 2]];
      const borde = cerca[p] > 4 && cerca[p] < 250;
      if (borde && izq) {
        const fondo = [0, 1, 2].map((c) => izq[c] + ((der[c] - izq[c]) * x) / (w - 1));
        const distancia = Math.max(...color.map((v, c) => Math.abs(v - fondo[c])));
        const parecido = Math.min(1, Math.max(0, (distancia - 10) / 60));
        alfa = mascara[p] ? parecido : 0;
        if (alfa > 0 && alfa < 1) {
          for (let c = 0; c < 3; c += 1) {
            color[c] = Math.min(255, Math.max(0, (color[c] - (1 - alfa) * fondo[c]) / alfa));
          }
        }
      }
      salida.set([...color, Math.round(alfa * 255)], p * 4);
    }
  }
  return sharp(salida, { raw: { width: w, height: h, channels: 4 } })
    .png()
    .toBuffer();
}

for (const { ruta, arriba, menton, eje, umbral, pelo, limpiar } of retratos) {
  const archivo = `${CONTENIDO}/${ruta}`;
  const { data, info } = await sharp(archivo)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const persona = await afinar(data, w, h, separar(data, w, h, umbral, pelo));
  const escala = CABEZA / (menton - arriba);
  const grande = await sharp(persona)
    .resize(Math.round(w * escala), Math.round(h * escala))
    .extend({ top: 900, bottom: 900, left: 600, right: 600, background: '#00000000' })
    .png()
    .toBuffer();
  const recorte = await sharp(grande)
    .extract({
      left: Math.round(eje * escala - ANCHO / 2) + 600,
      top: Math.round(arriba * escala - AIRE) + 900,
      width: ANCHO,
      height: ALTO,
    })
    .png()
    .toBuffer();
  const salida = await sharp({
    create: {
      width: ANCHO,
      height: ALTO,
      channels: 3,
      background: { r: ARENA[0], g: ARENA[1], b: ARENA[2] },
    },
  })
    // `limpiar` borra un mechón suelto que quedaba separado de la silueta.
    .composite([
      { input: recorte },
      ...(limpiar
        ? [
            {
              input: {
                create: {
                  width: limpiar[2],
                  height: limpiar[3],
                  channels: 3,
                  background: { r: ARENA[0], g: ARENA[1], b: ARENA[2] },
                },
              },
              left: limpiar[0],
              top: limpiar[1],
            },
          ]
        : []),
    ])
    .jpeg(jpg)
    .toBuffer();
  await writeFile(archivo.replace(/\.\w+$/, '-muestra.jpg'), salida);
}
