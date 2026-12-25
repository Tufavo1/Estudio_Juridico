// Comprueba que el panel y la compilación acepten y rechacen los mismos datos.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createReader } from '@keystatic/core/reader';
import { afterAll, describe, expect, it } from 'vitest';
import panel from '../../keystatic.config';
import {
  esquemaAbogado,
  esquemaAjustes,
  esquemaArea,
  esquemaArticulo,
  esquemaPortada,
  esquemaTestimonio,
} from '../../src/lib/contenido/esquemas';

const imagen = '../../assets/contenido/x/imagen.webp';
const pendiente = '[Por definir]';

// Entradas con la forma que escribe el panel. JSON también es YAML válido.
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

// Relaciona cada colección del panel con su esquema.
const COLECCIONES = {
  areas: { esquema: esquemaArea, cuerpo: 'contenido' },
  equipo: { esquema: esquemaAbogado, cuerpo: 'curriculum' },
  articulos: { esquema: esquemaArticulo, cuerpo: 'contenido' },
  testimonios: { esquema: esquemaTestimonio, cuerpo: undefined },
  portada: { esquema: esquemaPortada, cuerpo: undefined },
  ajustes: { esquema: esquemaAjustes, cuerpo: undefined },
};

const definiciones = { ...panel.collections, ...panel.singletons } as unknown as Record<
  string,
  { schema: Record<string, unknown> }
>;

const raiz = mkdtempSync(join(tmpdir(), 'panel-'));
afterAll(() => rmSync(raiz, { recursive: true, force: true }));
const lector = createReader(raiz, panel);

// Escribe la entrada en una carpeta temporal y la lee con el lector del panel.
async function loAceptaElPanel(nombre: Nombre, datos: object): Promise<boolean> {
  const esSingleton = nombre === 'portada' || nombre === 'ajustes';
  const cuerpo = COLECCIONES[nombre].cuerpo;
  const archivo = esSingleton
    ? `${nombre}/index.yaml`
    : `${nombre}/prueba.${cuerpo ? 'md' : 'yaml'}`;
  const ruta = join(raiz, 'src/content', archivo);
  mkdirSync(dirname(ruta), { recursive: true });
  const yaml = JSON.stringify(datos, null, 2);
  writeFileSync(ruta, cuerpo ? `---\n${yaml}\n---\nLorem ipsum.\n` : yaml);
  const origen = esSingleton
    ? (lector.singletons as Record<string, { readOrThrow(): Promise<unknown> }>)[nombre]
    : undefined;
  const coleccion = (
    lector.collections as unknown as Record<string, { readOrThrow(s: string): Promise<unknown> }>
  )[nombre];
  try {
    await (origen ? origen.readOrThrow() : coleccion?.readOrThrow('prueba'));
    return true;
  } catch {
    return false;
  }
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
  ['areas', 'orden', sin, false],
  ['areas', 'orden', -1, false],
  ['areas', 'orden', 1.5, false],
  ['equipo', 'nombre', sin, false],
  ['equipo', 'tituloProfesional', sin, false],
  ['equipo', 'cargo', '  ', false],
  ['equipo', 'bioBreve', sin, false],
  ['equipo', 'foto', sin, true],
  ['articulos', 'fecha', sin, false],
  // Una fecha inexistente no se incluye: el lector del panel no la revisa y su selector no
  // permite escribirla. El rechazo del esquema se prueba en contenido-esquemas.
  ['articulos', 'autor', sin, false],
  ['articulos', 'area', sin, false],
  ['articulos', 'resumen', sin, false],
  ['articulos', 'imagen', sin, false],
  ['articulos', 'estado', 'listo', false],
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

// Recorre los casos con ambos validadores.
describe('el panel y los esquemas dicen lo mismo', () => {
  it.each(Object.keys(COLECCIONES) as Nombre[])('PU-24 %s declara los mismos campos', (nombre) => {
    const { esquema, cuerpo } = COLECCIONES[nombre];
    const esperados = [...Object.keys(esquema.shape), ...(cuerpo ? [cuerpo] : [])];
    expect(Object.keys(definiciones[nombre]?.schema ?? {}).sort()).toEqual(esperados.sort());
  });

  it.each(Object.keys(COLECCIONES) as Nombre[])('PU-24 %s: ambos aceptan la base', async (n) => {
    expect(COLECCIONES[n].esquema.safeParse(BASE[n]).error).toBeUndefined();
    expect(await loAceptaElPanel(n, BASE[n])).toBe(true);
  });

  it.each(CASOS)('PU-24 %s.%s = %j', async (nombre, campo, valor, valido) => {
    const datos = { ...BASE[nombre], [campo]: valor };
    // Se pasa por JSON para que un valor ausente no quede como clave con undefined.
    const escrito = JSON.parse(JSON.stringify(datos)) as object;
    expect(COLECCIONES[nombre].esquema.safeParse(escrito).success, 'esquema').toBe(valido);
    expect(await loAceptaElPanel(nombre, escrito), 'panel').toBe(valido);
  });
});
