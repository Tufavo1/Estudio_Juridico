// Seguro de publicación: el sitio real no se compila con datos de ejemplo, y las cabeceras deben
// decir lo mismo que la marca de maqueta.

type Archivo = { ruta: string; texto: string };

// Cómo se reconoce un dato ficticio o sin completar.
const MARCAS = [
  /ficti[cv]i\w*/i,
  /example\.(?:com|org|net)/i,
  /\[Por definir\]/,
  /\b00\.000\.000-0\b/,
  /\bEjemplo\b/,
  /\bde ejemplo\b/i,
];

// Entradas que el sitio no publica.
const OCULTA = /^(?:publicada: false|visible: false|estado: ['"]?borrador['"]?)\s*$/m;

/** Cada marca de ejemplo presente en el texto, una vez. */
export function marcasDeEjemplo(texto: string): string[] {
  return MARCAS.flatMap((marca) => marca.exec(texto)?.[0] ?? []);
}

/** En Workers Builds la clave es obligatoria: sin ella el formulario publicado no podría enviar. */
export function faltaClaveSitio(env: Record<string, string | undefined>): string | null {
  if (!env['WORKERS_CI'] || env['PUBLIC_TURNSTILE_CLAVE_SITIO']) return null;
  return 'falta PUBLIC_TURNSTILE_CLAVE_SITIO, y sin ella el formulario no envía';
}

/** Motivos por los que no se puede publicar. Vacío si todo está en orden. */
export function problemasDePublicacion({
  maqueta,
  cabeceras,
  archivos,
}: {
  maqueta: boolean;
  cabeceras: string;
  archivos: Archivo[];
}): string[] {
  const problemas = [];
  const pideNoIndexar = /^\s*X-Robots-Tag:\s*noindex/im.test(cabeceras);
  if (pideNoIndexar !== maqueta) {
    problemas.push(
      maqueta
        ? 'public/_headers: falta «X-Robots-Tag: noindex» mientras el sitio es maqueta'
        : 'public/_headers: quita «X-Robots-Tag: noindex» para publicar el sitio',
    );
  }
  if (maqueta) return problemas;
  for (const { ruta, texto } of archivos) {
    if (OCULTA.test(texto)) continue;
    const marcas = marcasDeEjemplo(texto);
    if (marcas.length > 0) problemas.push(`${ruta}: ${marcas.join(', ')}`);
  }
  return problemas;
}
