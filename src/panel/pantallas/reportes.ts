// Reportes de 7, 30 y 90 días comparados con el período anterior.

import { descargar, ErrorApi, pedir } from '../api';
import { barrasPorDia, cifra, ranking, type Cantidad } from '../componentes/graficos';
import type { Contexto } from '../contexto';
import { boton, el } from '../dom';
import { SECCIONES } from '../logica/campos';
import { fechaCorta } from '../logica/fechas';
import { comparar, nombreDeMateria, nombreDePagina, sinMediciones } from '../logica/reportes';
import { titulosPorObjeto } from '../titulos';
import { fallar, intentar, vacio } from '../ui';

type Cifras = { visitas: number; visitantes: number; consultas: number; whatsapp: number };
type Reporte = {
  desde: string;
  hasta: string;
  medicionDesde: string | null;
  actual: Cifras;
  anterior: Cifras;
  porDia: (Cifras & { dia: string })[];
  paginas: Cantidad[];
  articulos: Cantidad[];
  procedencia: Cantidad[];
  dispositivos: Cantidad[];
  materias: Cantidad[];
  publicaciones: { publicadas: number; porSeccion: Cantidad[] };
  ingresos?: { correo: string; nombre: string; dias: number }[];
};

export const NO_DISPONIBLE = 'Esta información todavía no está disponible.';

const tabla = (columnas: string[], filas: (string | number)[][]) =>
  el(
    'table',
    { class: 'tabla-datos' },
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        columnas.map((t) => el('th', { scope: 'col' }, t)),
      ),
    ),
    el(
      'tbody',
      {},
      filas.map(([primero, ...resto]) =>
        el(
          'tr',
          {},
          el('th', { scope: 'row' }, primero),
          resto.map((v) => el('td', {}, v)),
        ),
      ),
    ),
  );

/** Con la sesión vencida el enlace suelto guardaría la respuesta de error: se revisa antes. */
function bajarCsv(evento: Event) {
  evento.preventDefault();
  const { href } = evento.currentTarget as HTMLAnchorElement;
  void intentar(async () => {
    const { archivo, nombre } = await descargar(href);
    const enlace = el('a', {
      href: URL.createObjectURL(archivo),
      download: nombre ?? 'reporte.csv',
    });
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000);
  });
}

export async function reportes(c: Contexto) {
  // Los reportes nombran las páginas por su dirección pública, con la barra inicial.
  const titulos = new Map([...(await titulosPorObjeto())].map(([k, v]) => [`/${k}`, v]));
  const paginas = (lista: Cantidad[]) =>
    lista.map((d) => ({ ...d, nombre: nombreDePagina(d.clave, titulos) }));
  const periodo = el('div', { class: 'periodo', role: 'group', 'aria-label': 'Período' });
  const cuerpo = el('div');
  let turno = 0;

  async function cargar(dias: number) {
    const mio = ++turno;
    periodo.replaceChildren(
      ...[7, 30, 90].map((d) =>
        boton(
          `${d} días`,
          async () => {
            await cargar(d);
            periodo.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
          },
          { 'aria-pressed': String(d === dias) },
        ),
      ),
    );
    // Sin las cifras del período anterior a la vista mientras llegan las nuevas.
    cuerpo.replaceChildren(el('p', { role: 'status' }, 'Cargando'));
    let r: Reporte;
    try {
      r = await pedir<Reporte>(`/api/admin/reportes?dias=${dias}`);
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 404) {
        cuerpo.replaceChildren(vacio(NO_DISPONIBLE));
      } else fallar(error);
      return;
    }
    if (mio !== turno) return;
    if (sinMediciones(r)) {
      cuerpo.replaceChildren(
        vacio(
          'Todavía no hay mediciones. Aparecerán cuando el sitio reciba visitas que las acepten.',
        ),
      );
      return;
    }
    const { actual, anterior } = r;
    cuerpo.replaceChildren(
      el(
        'p',
        { class: 'ayuda' },
        `Del ${fechaCorta(r.desde)} al ${fechaCorta(r.hasta)}, comparado con los ${dias} días anteriores. Las visitas solo se cuentan de quien aceptó las mediciones, así que las reales son más. Las consultas se cuentan todas.`,
      ),
      el(
        'dl',
        { class: 'cifras' },
        cifra('Visitas', actual.visitas, comparar(actual.visitas, anterior.visitas)),
        cifra(
          'Visitantes aproximados',
          actual.visitantes,
          comparar(actual.visitantes, anterior.visitantes),
        ),
        cifra('Consultas', actual.consultas, comparar(actual.consultas, anterior.consultas)),
        cifra('Clics en WhatsApp', actual.whatsapp, comparar(actual.whatsapp, anterior.whatsapp)),
        cifra('Publicaciones', r.publicaciones.publicadas),
      ),
      el(
        'section',
        {},
        el('h2', {}, 'Visitas por día'),
        barrasPorDia(r.porDia),
        el(
          'details',
          {},
          el('summary', {}, 'Ver como tabla'),
          tabla(
            ['Día', 'Visitas', 'Visitantes', 'Consultas', 'WhatsApp'],
            r.porDia.map((d) => [
              fechaCorta(d.dia),
              d.visitas,
              d.visitantes,
              d.consultas,
              d.whatsapp,
            ]),
          ),
        ),
      ),
      el(
        'div',
        { class: 'rankings' },
        ranking('Páginas más vistas', 'Página', paginas(r.paginas)),
        ranking('Artículos más leídos', 'Artículo', paginas(r.articulos)),
        ranking('De dónde llegan', 'Origen', r.procedencia),
        ranking('Desde qué aparato', 'Aparato', r.dispositivos),
        ranking(
          'Consultas por materia',
          'Materia',
          r.materias.map((m) => ({ ...m, nombre: nombreDeMateria(m.clave, titulos) })),
        ),
        ranking(
          'Publicado por sección',
          'Sección',
          r.publicaciones.porSeccion.map((p) => ({
            ...p,
            clave: SECCIONES[p.clave as keyof typeof SECCIONES]?.nombre ?? p.clave,
          })),
        ),
      ),
      r.ingresos
        ? el(
            'section',
            {},
            el('h2', {}, 'Ingresos al panel'),
            tabla(
              ['Persona', 'Días con ingreso'],
              r.ingresos.map((i) => [i.nombre || i.correo, i.dias]),
            ),
          )
        : '',
      el(
        'p',
        {},
        el(
          'a',
          {
            class: 'boton',
            href: `/api/admin/reportes/csv?dias=${dias}`,
            download: true,
            onclick: bajarCsv,
          },
          'Descargar CSV',
        ),
      ),
    );
  }

  c.vista.replaceChildren(el('h1', {}, 'Reportes'), periodo, cuerpo);
  await cargar(30);
}
