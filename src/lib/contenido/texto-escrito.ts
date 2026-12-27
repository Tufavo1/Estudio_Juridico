// Distingue un texto escrito de las marcas vacías que puede dejar un editor.

const RELLENO = /<br\s*\/?>|&nbsp;|[\s\\]/g;

export const tieneTexto = (cuerpo: string | undefined): boolean => !!cuerpo?.replace(RELLENO, '');
