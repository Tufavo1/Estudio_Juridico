// Declaraciones de tipos (TypeScript) que no vienen de ningún paquete.

// Lo único que el servidor usa del runtime de Workers: los archivos publicados y los secretos del
// correo, que existen solo si se publicaron con `--secrets-file`.
declare module 'cloudflare:workers' {
  export const env: {
    ASSETS: { fetch(direccion: URL): Promise<Response> };
    RESEND_API_KEY?: string;
    CORREO_DESTINO?: string;
  };
}
