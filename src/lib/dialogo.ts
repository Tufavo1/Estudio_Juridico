// Ayuda de accesibilidad para ventanas modales.

/** Mantiene el foco dentro de un <dialog> modal: Tab en el último control vuelve al primero. */
export function atraparFoco(dialogo: HTMLDialogElement): void {
  dialogo.addEventListener('keydown', (evento) => {
    // Cerrado no atrapa nada: el menú del teléfono es en escritorio la barra del encabezado.
    if (evento.key !== 'Tab' || !dialogo.open) return;
    const controles = [
      ...dialogo.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea'),
    ].filter((control) => control.getClientRects().length > 0);
    const primero = controles[0];
    const ultimo = controles.at(-1);
    // El propio diálogo puede tener el foco, y retroceder desde ahí también debe quedarse dentro.
    const alInicio = [primero, dialogo].includes(document.activeElement as HTMLElement);
    if (evento.shiftKey && alInicio) {
      evento.preventDefault();
      ultimo?.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primero?.focus();
    }
  });
}
