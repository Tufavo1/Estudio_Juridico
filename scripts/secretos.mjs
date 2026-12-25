/** Formas conocidas de claves. No reemplaza a una herramienta dedicada como gitleaks. */
const PATRONES = [
  ['clave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['token de GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{40,})/],
  ['clave de AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['clave de Google', /\bAIza[\w-]{35}/],
  ['clave de Resend', /\bre_(?=\w*\d)\w{20,}/],
  [
    'secreto asignado',
    /(?:secret|token|api[_-]?key|passw(?:or)?d)\w*["']?\s*[:=]\s*["']?(?=[\w\-/+]*\d)[\w\-/+]{20,}/i,
  ],
  ['token de portador', /\bBearer\s+[\w\-.]{30,}/],
];

/** Devuelve la línea y el tipo de cada posible clave encontrada. */
export function buscarSecretos(texto) {
  return texto.split('\n').flatMap((linea, i) => {
    const hallado = PATRONES.find(([, patron]) => patron.test(linea));
    return hallado ? [{ linea: i + 1, tipo: hallado[0] }] : [];
  });
}
