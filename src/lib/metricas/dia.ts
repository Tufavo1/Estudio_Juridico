// Días en hora de Chile, con su cambio de horario. Los usan el sitio al medir y el panel.

const FORMATO = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Santiago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** El día de Chile de un instante, como AAAA-MM-DD. */
export function diaChile(momento = Date.now()): string {
  const partes = Object.fromEntries(FORMATO.formatToParts(momento).map((p) => [p.type, p.value]));
  return `${partes['year']}-${partes['month']}-${partes['day']}`;
}

const iso = (fecha: Date) => fecha.toISOString().slice(0, 10);

export const sumarDias = (dia: string, cantidad: number) =>
  iso(new Date(Date.parse(dia) + cantidad * 86_400_000));

/** El mismo día de meses atrás, o el último de ese mes si no existe. */
export function restarMeses(dia: string, meses: number): string {
  const [anio, mes, numero] = dia.split('-').map(Number) as [number, number, number];
  const ultimo = new Date(Date.UTC(anio, mes - meses, 0)).getUTCDate();
  return iso(new Date(Date.UTC(anio, mes - 1 - meses, Math.min(numero, ultimo))));
}
