/** Único punto de control de lo que distingue la maqueta del sitio publicado. */
export const SITIO = {
  // Subdominio de la maqueta. cloudflare.config.ts debe publicar en este mismo nombre.
  url: 'https://mockup-estudio-juridico.dinovance.cl',
  // En true pide no indexar y avisa que el contenido es de ejemplo. En producción va en false.
  maqueta: true,
};
