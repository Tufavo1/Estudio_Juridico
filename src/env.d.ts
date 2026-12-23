// Lo único que el servidor usa del runtime de Workers: los archivos publicados.
declare module 'cloudflare:workers' {
  export const env: { ASSETS: { fetch(direccion: URL): Promise<Response> } };
}
