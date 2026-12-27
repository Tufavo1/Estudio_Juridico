// Fechas del servidor, en hora universal, mostradas en hora de Chile.

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const partes = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Santiago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function fechaCorta(dia: string): string {
  const [, anio, mes, numero] = /^(\d{4})-(\d{2})-(\d{2})/.exec(dia) ?? [];
  return anio ? `${Number(numero)} ${MESES[Number(mes) - 1]} ${anio}` : '';
}

export function fechaHora(valor: string): string {
  const texto = valor.includes('T') ? valor : `${valor.replace(' ', 'T')}Z`;
  const fecha = new Date(texto);
  if (Number.isNaN(fecha.getTime())) return '';
  const p = Object.fromEntries(partes.formatToParts(fecha).map((x) => [x.type, x.value]));
  return `${fechaCorta(`${p['year']}-${p['month']}-${p['day']}`)}, ${p['hour']}:${p['minute']}`;
}
