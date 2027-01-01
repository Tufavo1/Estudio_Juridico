// Datos ficticios al límite y sitio sin contenido, escritos sobre una copia del proyecto. Los usan
// las pruebas de páginas secundarias y sus capturas.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const relleno = 'Texto ficticio de prueba. ';

// Nombres y textos en el largo que se quiere revisar.
export const NOMBRE_ESTUDIO = 'Consultores Jurídicos Fernández-Echeverría y Asociados, SpA.';
export const AREA_LARGA = 'Responsabilidad penal de las empresas y delitos informáticos';
export const PERSONA_CORTA = 'O';
export const PERSONA_LARGA = 'María de los Ángeles Etxeberría-Goikoetxea Santibáñez-Larraín';
export const CORREO_LARGO =
  'bartholomew.fitzgerald.consultas@estudiojuridicofernandezecheverria.example.com';
export const TITULO_ARTICULO =
  'Qué revisar antes de firmar un acuerdo de pensión de alimentos, cuidado personal y relación directa y regular cuando las partes viven en regiones distintas del país';
export const TESTIMONIO = `Texto de ejemplo, no es un testimonio real. ${relleno.repeat(30)}`
  .slice(0, 599)
  .concat('.');

export const RUTAS_EXTREMAS = {
  area: '/areas/area-extrema',
  persona: '/equipo/persona-larga',
  inicial: '/equipo/persona-corta',
  articulo: '/articulos/articulo-extremo',
};

const editar = (copia, ruta, cambio) => {
  const archivo = copia.ruta(`src/content/${ruta}`);
  writeFileSync(archivo, cambio(readFileSync(archivo, 'utf8')));
};
const leer = (copia, ruta) => readFileSync(copia.ruta(`src/content/${ruta}`), 'utf8');
const crear = (copia, ruta, texto) => writeFileSync(copia.ruta(`src/content/${ruta}`), texto);
const campo = (texto, nombre, valor) => {
  const patron = new RegExp(`^${nombre}:.*(\\r?\\n {2,}.*)*$`, 'm');
  assert.match(texto, patron, nombre);
  return texto.replace(patron, `${nombre}: ${valor}`);
};
const sinFoto = (texto) =>
  texto.replace(/^ *(imagen|foto|imagenHero|imagenNosotros):.*\r?\n/gm, '');
const lista = (carpeta, copia) => readdirSync(copia.ruta(`src/content/${carpeta}`));

/** Nueve áreas, doce personas, sin fotos propias y textos en su largo máximo. */
export function escribirExtremos(copia) {
  assert.deepEqual([NOMBRE_ESTUDIO.length, AREA_LARGA.length, TESTIMONIO.length], [60, 60, 600]);
  assert.ok(TITULO_ARTICULO.length >= 160);

  editar(copia, 'ajustes/index.yaml', (t) =>
    campo(campo(t, 'nombre', `'${NOMBRE_ESTUDIO}'`), 'correo', `'${CORREO_LARGO}'`),
  );

  const modeloArea = sinFoto(leer(copia, 'areas/familia.md'));
  const areas = [AREA_LARGA, 'Laboral', 'Consumidor', 'Arrendamiento', 'Herencias', 'Tránsito'];
  areas.forEach((titulo, i) => {
    const id = i === 0 ? 'area-extrema' : `area-extra-${i}`;
    crear(copia, `areas/${id}.md`, campo(campo(modeloArea, 'titulo', titulo), 'orden', 10 + i));
  });
  for (const archivo of lista('areas', copia)) editar(copia, `areas/${archivo}`, sinFoto);

  const modeloPersona = sinFoto(leer(copia, 'equipo/socio-a.md'));
  const persona = (id, nombre, orden) =>
    crear(copia, `equipo/${id}.md`, campo(campo(modeloPersona, 'nombre', nombre), 'orden', orden));
  persona('persona-corta', PERSONA_CORTA, 0);
  persona('persona-larga', PERSONA_LARGA, 1);
  for (let i = 4; i <= 10; i += 1) persona(`persona-${i}`, `Persona Ficticia ${i}`, 10 + i);
  for (const archivo of lista('equipo', copia)) {
    editar(copia, `equipo/${archivo}`, (t) => sinFoto(campo(t, 'visible', true)));
  }

  // Un artículo siempre lleva foto, así que conserva la de su modelo.
  const articulo = leer(copia, 'articulos/articulo-de-ejemplo-1.md');
  crear(
    copia,
    'articulos/articulo-extremo.md',
    campo(
      campo(campo(articulo, 'titulo', TITULO_ARTICULO), 'fecha', '2026-12-30'),
      'area',
      'area-extrema',
    ),
  );

  editar(copia, 'testimonios/cliente-de-ejemplo-1.yaml', (t) =>
    campo(t, 'texto', `'${TESTIMONIO}'`),
  );
  editar(copia, 'portada/index.yaml', sinFoto);
}

/** Sin áreas, equipo, artículos, testimonios, preguntas ni número de WhatsApp. */
export function escribirVacio(copia) {
  for (const [carpeta, nombre, valor] of [
    ['areas', 'publicada', false],
    ['equipo', 'visible', false],
    ['articulos', 'estado', 'borrador'],
    ['testimonios', 'visible', false],
  ]) {
    for (const archivo of lista(carpeta, copia)) {
      editar(copia, `${carpeta}/${archivo}`, (t) => campo(t, nombre, valor));
    }
  }
  editar(copia, 'ajustes/index.yaml', (t) => campo(t, 'whatsapp', `'[Por definir]'`));
  editar(copia, 'portada/index.yaml', (t) => campo(t, 'preguntas', '[]'));
}
