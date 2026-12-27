// Cómo se cierra la sesión. La usan la pantalla del panel y la página de cuenta sin acceso, para que
// las dos vuelvan al mismo lugar.

/** Cierra la sesión de Cloudflare Access y vuelve a la página de ingreso con su aviso. */
export const urlSalida = (origen: string) =>
  `/cdn-cgi/access/logout?returnTo=${encodeURIComponent(`${origen}/ingresar#salida`)}`;
