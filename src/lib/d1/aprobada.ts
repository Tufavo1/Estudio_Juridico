// La versión aprobada para el sitio: la última que se pidió publicar o la que ya está en línea.
// La usan la compilación y el panel, para que ambos miren lo mismo. Vale 0 si nunca hubo ninguna.

const aprobadaSegun = (solicitudes: string) =>
  `(SELECT MAX(a.publicada, COALESCE((SELECT MAX(version) FROM publicaciones
  WHERE ${solicitudes}), 0)) FROM sitio a WHERE a.id = 1)`;

export const APROBADA = aprobadaSegun("estado IN ('pedida', 'publicada')");

/**
 * Sin las solicitudes que el servicio de compilación aún no contesta, porque pueden fallar. Con ella
 * se decide si lo reservado ya está aprobado.
 */
export const APROBADA_FIRME = aprobadaSegun(
  "estado = 'publicada' OR (estado = 'pedida' AND detalle <> '')",
);

/** Último cambio copiado de cada entrada que no pasa de ese nivel. */
export const cambioHasta = (nivel: string) =>
  `(SELECT MAX(cambio) FROM copias WHERE contenido_id = c.id AND cambio <= ${nivel})`;
