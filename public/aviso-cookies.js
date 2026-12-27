// Muestra el aviso de cookies antes del primer pintado cuando falta una elección. En Contacto móvil
// va al comienzo de la página, y si apareciera después empujaría todo lo que ya se ve.
// Va como archivo propio porque la política de contenido no admite scripts en línea. La vigencia de
// la elección repite la de src/lib/consentimiento.ts. Lo demás sigue en el componente del aviso.
/* global document */
(function () {
  try {
    var guardado = JSON.parse(localStorage.getItem('consentimiento-cookies'));
    var vence = new Date(guardado.fecha);
    var ahora = new Date();
    if (
      guardado.version === 2 &&
      typeof guardado.categorias.analisis === 'boolean' &&
      typeof guardado.categorias.externo === 'boolean' &&
      typeof guardado.fecha === 'string' &&
      vence <= ahora
    ) {
      vence.setUTCMonth(vence.getUTCMonth() + 6);
      if (ahora < vence) return;
    }
  } catch {
    // Sin almacenamiento, sin elección o con datos dañados se pregunta.
  }
  document.getElementById('aviso-cookies').hidden = false;
  document.documentElement.dataset.aviso = '';
})();
