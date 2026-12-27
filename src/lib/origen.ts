// De dónde sale el contenido al compilar: los datos iniciales del repositorio o la base D1.

type Entorno = Record<string, string | undefined>;

/** En Workers Builds hay que decirlo: un olvido publicaría los datos iniciales sin avisar. */
export function origenContenido(env: Entorno = process.env): 'iniciales' | 'd1' {
  const valor = env['ORIGEN_CONTENIDO'] ?? '';
  if (valor === 'd1' || valor === 'iniciales') return valor;
  if (valor === '' && !env['WORKERS_CI']) return 'iniciales';
  throw new Error('Define ORIGEN_CONTENIDO con el valor d1 o iniciales.');
}

/** Carpeta que contiene `content` y `assets/contenido`. La de D1 se genera y no se versiona. */
export const raizContenido = (env?: Entorno) =>
  origenContenido(env) === 'd1' ? 'src/generado/d1' : 'src';
