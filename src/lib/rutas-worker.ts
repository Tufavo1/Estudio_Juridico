// Qué direcciones atiende el Worker con código propio, antes de llegar a Astro.

/** La dirección como la entiende el enrutador del sitio, con los códigos ya traducidos. */
function legible(ruta: string): string {
  try {
    return decodeURI(ruta);
  } catch {
    return ruta;
  }
}

/** El panel y su API, con cualquier combinación de mayúsculas, códigos o barras. */
export const esRutaPanel = (ruta: string) =>
  /^\/+(?:api\/+)?admin(?:\/|%2f|$)/i.test(legible(ruta));

export const esContacto = (ruta: string) => legible(ruta) === '/api/contacto';
export const esVisita = (ruta: string) => legible(ruta) === '/api/visita';
