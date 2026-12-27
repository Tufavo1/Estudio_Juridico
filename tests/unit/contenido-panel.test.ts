// El servidor del panel acepta y rechaza lo mismo que la compilación.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COLECCIONES as TIPOS, type Coleccion } from '../../src/lib/d1/colecciones';
import {
  esquemaAbogado,
  esquemaAjustes,
  esquemaArea,
  esquemaArticulo,
  esquemaPortada,
  esquemaTestimonio,
} from '../../src/lib/contenido/esquemas';
import { comprobarForma, problemasDe } from '../../src/lib/panel/validar';
import { crearD1 } from '../helpers/d1.mjs';

const imagen = 'x/imagen.webp';
const pendiente = '[Por definir]';

// Entradas con la forma de los archivos del contenido.
// Una entrada válida de cada colección.
const BASE = {
  areas: {
    titulo: 'Área',
    icono: 'scale',
    resumen: 'Lorem.',
    imagen,
    orden: 1,
    publicada: true,
  },
  equipo: {
    nombre: 'Socio A',
    tituloProfesional: pendiente,
    cargo: 'Socio',
    bioBreve: 'Lorem.',
    areas: [],
    orden: 1,
    visible: true,
  },
  articulos: {
    titulo: 'Artículo',
    fecha: '2026-12-01',
    autor: 'socio-a',
    area: 'familia',
    resumen: 'Lorem.',
    imagen,
    estado: 'publicado',
  },
  testimonios: {
    autor: 'Cliente de ejemplo',
    detalle: 'Lorem',
    texto: 'Lorem.',
    fechaAutorizacion: '2026-12-01',
    orden: 1,
    visible: true,
  },
  portada: {
    titulo: 'Lorem',
    bajada: 'Lorem.',
    nosotros: 'Lorem.',
    valores: ['Lorem'],
    preguntas: [{ pregunta: '¿Lorem?', respuesta: 'Ipsum.' }],
  },
  ajustes: {
    nombre: 'Estudio',
    razonSocial: pendiente,
    rut: pendiente,
    domicilio: pendiente,
    correo: pendiente,
    whatsapp: '+56 9 0000 0000',
    mensajeInicial: 'Hola.',
    horario: pendiente,
    mapa: pendiente,
    redes: [],
  },
};

type Nombre = keyof typeof BASE;

const ESQUEMAS = {
  areas: esquemaArea,
  equipo: esquemaAbogado,
  articulos: esquemaArticulo,
  testimonios: esquemaTestimonio,
  portada: esquemaPortada,
  ajustes: esquemaAjustes,
};

let base: Awaited<ReturnType<typeof crearD1>>;
beforeAll(async () => {
  base = await crearD1();
  await base.consultar("INSERT INTO imagenes (ruta) VALUES ('x/imagen.webp')");
}, 60_000);
afterAll(() => base.cerrar());

/** El panel no escribe el orden ni la marca de publicado: los lleva el estado de la entrada. */
function comoEntrada(coleccion: Coleccion, campos: object) {
  const datos = { ...campos } as Record<string, unknown>;
  const { marca, extension } = TIPOS[coleccion];
  delete datos['orden'];
  if (marca) delete datos[marca];
  const cuerpo = extension === 'md' ? 'Lorem ipsum.' : '';
  return { coleccion, slug: 'prueba', orden: 0, estado: 'publicado' as const, datos, cuerpo };
}

/** Lo que hace el servidor antes de publicar. */
async function loAceptaElPanel(nombre: Nombre, datos: object) {
  const entrada = comoEntrada(nombre, datos);
  try {
    await comprobarForma(base.db as never, entrada);
  } catch {
    return false;
  }
  return problemasDe(entrada).length === 0;
}

// Casos límite de cada campo.
const largo = (n: number) => 'a'.repeat(n);
const sin = undefined;

// [colección, campo, valor, si ambos deben aceptarlo]
const CASOS: [Nombre, string, unknown, boolean][] = [
  ['areas', 'titulo', sin, false],
  ['areas', 'titulo', '   ', false],
  ['areas', 'resumen', largo(160), true],
  ['areas', 'resumen', largo(161), false],
  ['areas', 'resumen', sin, false],
  ['areas', 'icono', 'otro', false],
  ['areas', 'imagen', sin, true],
  ['areas', 'video', 'https://youtu.be/w5wtpKbwqE8', true],
  ['areas', 'video', 'https://www.youtube.com/watch?v=w5wtpKbwqE8&t=5', true],
  ['areas', 'video', 'https://vimeo.com/123456', true],
  ['areas', 'video', 'https://youtube.com.otro.cl/watch?v=w5wtpKbwqE8', false],
  ['areas', 'video', 'http://youtu.be/w5wtpKbwqE8', false],
  ['equipo', 'nombre', sin, false],
  ['equipo', 'tituloProfesional', sin, false],
  ['equipo', 'cargo', '  ', false],
  ['equipo', 'bioBreve', sin, false],
  ['equipo', 'foto', sin, true],
  ['articulos', 'fecha', sin, false],
  ['articulos', 'fecha', '2026-02-30', false],
  ['articulos', 'autor', sin, false],
  ['articulos', 'area', sin, false],
  ['articulos', 'resumen', sin, false],
  ['articulos', 'imagen', sin, false],
  ['articulos', 'video', sin, true],
  ['testimonios', 'autor', sin, false],
  ['testimonios', 'texto', '  ', false],
  ['testimonios', 'fechaAutorizacion', sin, false],
  ['portada', 'titulo', sin, false],
  ['portada', 'valores', [], false],
  ['portada', 'valores', ['  '], false],
  ['portada', 'preguntas', [{ pregunta: '¿Lorem?', respuesta: '' }], false],
  ['portada', 'enfoque', sin, true],
  ['portada', 'enfoque', {}, true],
  ['portada', 'enfoque', { x: 0, y: 100 }, true],
  ['portada', 'enfoque', { x: 101, y: 50 }, false],
  ['portada', 'imagenNosotros', sin, true],
  ['portada', 'pasos', [], true],
  ['portada', 'pasos', [{ titulo: largo(40), texto: largo(120) }], true],
  ['portada', 'pasos', [{ titulo: largo(41), texto: 'x' }], false],
  ['portada', 'despues', [largo(90)], true],
  ['portada', 'despues', [largo(91)], false],
  ['portada', 'entrevista', {}, true],
  ['portada', 'entrevista', { titulo: 'x', texto: 'x', enlace: '/articulos/x' }, true],
  ['portada', 'entrevista', { titulo: 'x', texto: 'x', imagen, enlace: '/articulos/x' }, true],
  [
    'portada',
    'entrevista',
    { titulo: 'x', texto: 'x', imagen, enlace: 'javascript:alert(1)' },
    false,
  ],
  ['ajustes', 'razonSocial', sin, false],
  ['ajustes', 'correo', 'contacto@example.com', true],
  ['ajustes', 'correo', 'correo', false],
  ['ajustes', 'whatsapp', pendiente, true],
  ['ajustes', 'whatsapp', '912345678', true],
  ['ajustes', 'whatsapp', '123', false],
  ['ajustes', 'mapa', 'https://www.google.com/maps?q=Santiago&output=embed', true],
  ['ajustes', 'mapa', 'https://otro.cl/maps', false],
  ['ajustes', 'primeraConsulta', { modalidad: 'no' }, true],
  ['ajustes', 'primeraConsulta', { modalidad: 'gratis' }, true],
  ['ajustes', 'redes', [{ nombre: 'x', url: 'http://example.com' }], false],
];

describe('el panel y los esquemas dicen lo mismo', () => {
  const nombres = Object.keys(ESQUEMAS) as Nombre[];

  it.each(nombres)('PU-24 %s admite los campos de su esquema y ninguno más', async (nombre) => {
    const { marca } = TIPOS[nombre];
    const propios = Object.keys(ESQUEMAS[nombre].shape).filter((c) => c !== marca && c !== 'orden');
    for (const campo of propios) {
      const entrada = { ...comoEntrada(nombre, {}), datos: { [campo]: '' } };
      await expect(comprobarForma(base.db as never, entrada), campo).resolves.toBeUndefined();
    }
    for (const campo of ['orden', marca ?? 'rol', 'inventado']) {
      const entrada = { ...comoEntrada(nombre, {}), datos: { [campo]: '' } };
      await expect(comprobarForma(base.db as never, entrada), campo).rejects.toThrow('no existe');
    }
  });

  it.each(nombres)('PU-24 %s: ambos aceptan la base', async (nombre) => {
    expect(ESQUEMAS[nombre].safeParse(BASE[nombre]).error).toBeUndefined();
    expect(await loAceptaElPanel(nombre, BASE[nombre])).toBe(true);
  });

  it.each(CASOS)('PU-24 %s.%s = %j', async (nombre, campo, valor, valido) => {
    const datos = { ...BASE[nombre], [campo]: valor };
    // Se pasa por JSON para que un valor ausente no quede como clave con undefined.
    const escrito = JSON.parse(JSON.stringify(datos)) as object;
    expect(ESQUEMAS[nombre].safeParse(escrito).success, 'esquema').toBe(valido);
    expect(await loAceptaElPanel(nombre, escrito), 'panel').toBe(valido);
  });
});
