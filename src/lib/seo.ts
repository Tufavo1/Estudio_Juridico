export type Pagina = { titulo?: string; descripcion: string; ruta: string; imagen?: string };
export type Sitio = { url: string; nombre: string };
export type Metadatos = {
  titulo: string;
  descripcion: string;
  canonica: string;
  openGraph: Record<string, string>;
};
export type DatosEstudio = {
  nombre: string;
  razonSocial: string;
  rut: string;
  domicilio: string;
  correo: string;
  whatsapp: string;
  redes: { url: string }[];
};

export function metadatos(_pagina: Pagina, _sitio: Sitio): Metadatos {
  throw new Error('sin implementar');
}

export function repetidos(_paginas: Metadatos[]): string[] {
  throw new Error('sin implementar');
}

export function datosEstructurados(_estudio: DatosEstudio, _url: string): Record<string, unknown> {
  throw new Error('sin implementar');
}

export function serializarJsonLd(_datos: unknown): string {
  throw new Error('sin implementar');
}
