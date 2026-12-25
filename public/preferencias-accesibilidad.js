// Aplica las preferencias de accesibilidad guardadas antes del primer pintado.
// Va como archivo propio y síncrono en <head> porque la política de contenido no admite scripts en
// línea. Las reglas repiten las de src/lib/accesibilidad.ts.
/* global document */
(function () {
  // Lista blanca de preferencias y de los valores que admite cada una.
  var opciones = {
    texto: ['125', '150', '175'],
    contraste: ['alto'],
    espaciado: ['lectura'],
    subrayado: ['enlaces'],
    animaciones: ['detenidas'],
    foco: ['fuerte'],
  };
  // Lee lo guardado en localStorage y lo aplica como atributos data-* de la etiqueta html.
  try {
    var guardado = JSON.parse(localStorage.getItem('preferencias-accesibilidad'));
    if (typeof guardado !== 'object' || guardado === null || Array.isArray(guardado)) return;
    Object.keys(opciones).forEach(function (nombre) {
      if (opciones[nombre].indexOf(guardado[nombre]) !== -1) {
        document.documentElement.dataset[nombre] = guardado[nombre];
      }
    });
  } catch {
    // Sin almacenamiento o con datos dañados la página queda con su aspecto normal.
  }
})();
