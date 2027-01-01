// Punto de acceso al contenido del sitio para las páginas y componentes.

import { getCollection, getEntry } from 'astro:content';
import { mensajeConContexto } from './lib/contacto/contexto';
import {
  areasDe,
  areasPublicadas,
  articulosPublicados,
  soloVisibles,
} from './lib/contenido/filtros';
import { esNumeroDeEjemplo, estadoEnlace } from './lib/presentacion';
import { enlaceWhatsapp } from './lib/whatsapp';

// Las páginas leen el contenido solo desde aquí, así los filtros se aplican siempre.

/** Datos del Estudio. Si falta el archivo, la compilación se detiene. */
export async function obtenerAjustes() {
  const entrada = await getEntry('ajustes', 'index');
  if (!entrada) throw new Error('Faltan los ajustes del sitio.');
  return entrada.data;
}

/** Textos de la portada. */
export async function obtenerPortada() {
  const entrada = await getEntry('portada', 'index');
  if (!entrada) throw new Error('Falta el contenido de la portada.');
  return entrada.data;
}

/**
 * Área a la que se refiere una página: la suya en la de un área, la del texto en un artículo y en
 * un perfil la única en que trabaja la persona. Con varias o ninguna no se supone nada.
 */
export async function obtenerAreaDeRuta(ruta: string) {
  const { areas, equipo, articulos } = await obtenerContenido();
  const area = areas.find(({ id }) => estadoEnlace(ruta, `/areas/${id}`) === 'page');
  if (area) return area;
  const articulo = articulos.find(({ id }) => estadoEnlace(ruta, `/articulos/${id}`) === 'page');
  if (articulo) return areas.find(({ id }) => id === articulo.area?.id);
  const persona = equipo.find(({ id }) => estadoEnlace(ruta, `/equipo/${id}`) === 'page');
  const suyas = persona ? areasDe(areas, persona.data.areas) : [];
  return suyas.length === 1 ? suyas[0] : undefined;
}

/**
 * Enlace de WhatsApp con el mensaje inicial, o null si el número no es válido. Si la página, dada
 * por su ruta, se refiere a un área, el mensaje la nombra.
 */
export async function obtenerWhatsapp(ruta?: string) {
  const ajustes = await obtenerAjustes();
  const area = ruta ? await obtenerAreaDeRuta(ruta) : undefined;
  const mensaje = mensajeConContexto(ajustes.mensajeInicial, { area: area?.data.titulo });
  const enlace = enlaceWhatsapp(ajustes.whatsapp, mensaje);
  return enlace ? { enlace, esEjemplo: esNumeroDeEjemplo(ajustes.whatsapp) } : null;
}

/** Áreas, equipo, artículos y testimonios ya filtrados y ordenados. */
export async function obtenerContenido() {
  const [areas, equipo, articulos, testimonios] = await Promise.all([
    getCollection('areas'),
    getCollection('equipo'),
    getCollection('articulos'),
    getCollection('testimonios'),
  ]);
  return {
    areas: areasPublicadas(areas),
    equipo: soloVisibles(equipo),
    articulos: articulosPublicados(articulos, equipo, areas),
    testimonios: soloVisibles(testimonios),
  };
}

/** Lo que necesita el servicio de contacto: los tipos del selector y la alternativa si falla. */
export async function obtenerOpcionesContacto() {
  const [{ areas }, whatsapp] = await Promise.all([obtenerContenido(), obtenerWhatsapp()]);
  return { tipos: areas.map((area) => area.id), whatsapp: whatsapp?.enlace ?? null };
}
