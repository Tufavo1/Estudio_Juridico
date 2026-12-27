// Títulos por dirección, para que la pantalla nombre las cosas como las conoce el estudio. La
// actividad y los reportes guardan solo direcciones, sin contenido.

import { pedir } from './api';
import { listarBiblioteca } from './componentes/selector-imagen';

type Pagina = { entradas: { coleccion: string; slug: string; titulo: string }[]; hayMas: boolean };

/** Por `coleccion/slug`, y por ruta las imágenes con descripción. Incluye la papelera. */
export async function titulosPorObjeto(conImagenes = false) {
  const titulos = new Map<string, string>();
  for (const filtro of ['', '&estado=papelera']) {
    for (let pagina = 0, hayMas = true; hayMas; pagina += 1) {
      const r = await pedir<Pagina>(`/api/admin/contenido?pagina=${pagina}${filtro}`);
      for (const e of r.entradas) titulos.set(`${e.coleccion}/${e.slug}`, e.titulo);
      hayMas = r.hayMas;
    }
  }
  if (conImagenes) {
    const { imagenes } = await listarBiblioteca();
    for (const { ruta, alt } of imagenes) if (alt) titulos.set(ruta, alt);
  }
  return titulos;
}
