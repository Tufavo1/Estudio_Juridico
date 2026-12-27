// Descargar todo en un archivo y volver a cargarlo, de a una parte por vez.

import { pedir } from '../api';
import type { Contexto } from '../contexto';
import { boton, el } from '../dom';
import { fechaHora } from '../logica/fechas';
import { leerRespaldo, type Respaldo } from '../logica/respaldo';
import { plural } from '../logica/textos';
import { avisar, confirmar, fallar, intentar } from '../ui';

type Indice = {
  formato: 1;
  fecha: string;
  entradas: { coleccion: string; slug: string }[];
  imagenes: string[];
};

/** La parte sin los datos propios de la respuesta. */
const parte = (respuesta: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(respuesta).filter(([c]) => c !== 'ok' && c !== 'codigo'));

export async function respaldo(c: Contexto) {
  const avance = el('progress', { hidden: true, 'aria-label': 'Avance' });
  const estado = el('p', { role: 'status', class: 'avance' });
  let ocupado = false;
  c.cuidar(() => ocupado);

  const paso = (hechos: number, total: number) => {
    avance.hidden = false;
    avance.max = total || 1;
    avance.value = hechos;
    estado.textContent = `${hechos} de ${total}`;
  };

  async function correr(tarea: () => Promise<void>) {
    ocupado = true;
    bajar.disabled = subir.disabled = true;
    await intentar(tarea);
    ocupado = false;
    bajar.disabled = subir.disabled = false;
    avance.hidden = true;
    estado.textContent = '';
  }

  async function descargar() {
    const indice = await pedir<Indice>('/api/admin/respaldo');
    const total = indice.entradas.length + indice.imagenes.length;
    const completo: Respaldo = { formato: 1, fecha: indice.fecha, entradas: [], imagenes: [] };
    let hechos = 0;
    for (const { coleccion, slug } of indice.entradas) {
      const r = await pedir(`/api/admin/respaldo/entrada/${coleccion}/${slug}`);
      completo.entradas.push(parte(r));
      paso((hechos += 1), total);
    }
    for (const ruta of indice.imagenes) {
      const r = await pedir(`/api/admin/respaldo/imagen?ruta=${encodeURIComponent(ruta)}`);
      completo.imagenes.push(parte(r));
      paso((hechos += 1), total);
    }
    const enlace = el('a', {
      href: URL.createObjectURL(new Blob([JSON.stringify(completo)], { type: 'application/json' })),
      download: `respaldo-estudio-${indice.fecha.slice(0, 10)}.json`,
    });
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000);
    avisar('Respaldo descargado. Guárdalo en un lugar seguro, tiene todo el contenido.');
  }

  async function restaurar() {
    const archivo = entrada.files?.[0];
    if (!archivo) return fallar(new Error('Elige primero el archivo de respaldo.'));
    let datos: Respaldo;
    try {
      datos = leerRespaldo(await archivo.text());
    } catch (error) {
      return fallar(error);
    }
    const si = await confirmar(
      'Restaurar respaldo',
      `Del ${fechaHora(datos.fecha) || datos.fecha}, con ${plural(datos.entradas.length, 'entrada', 'entradas')} y ${plural(datos.imagenes.length, 'imagen', 'imágenes')}. Reemplaza lo que exista y deja la versión anterior en el historial. No publica.`,
      'Restaurar',
      { palabra: 'RESTAURAR' },
    );
    if (!si) return;
    await correr(async () => {
      const total = datos.imagenes.length + datos.entradas.length;
      let hechos = 0;
      // Primero las imágenes, para que las entradas las encuentren.
      for (const [tipo, lista] of [
        ['imagen', datos.imagenes],
        ['entrada', datos.entradas],
      ] as const) {
        for (const uno of lista) {
          await pedir(`/api/admin/respaldo/restaurar/${tipo}`, { metodo: 'POST', json: uno });
          paso((hechos += 1), total);
        }
      }
      c.refrescarBarra();
      avisar('Respaldo restaurado. Revisa y publica cuando quieras.');
    });
  }

  const entrada = el('input', {
    id: 'archivo-respaldo',
    type: 'file',
    accept: '.json,application/json',
  });
  const bajar = boton('Descargar respaldo', () => correr(descargar), { class: 'principal' });
  const subir = boton('Restaurar respaldo', restaurar);

  c.vista.replaceChildren(
    el('h1', {}, 'Respaldo'),
    el(
      'p',
      {},
      'Un solo archivo con todo el contenido y las imágenes. No incluye usuarios ni reportes.',
    ),
    el('div', { class: 'acciones' }, bajar),
    avance,
    estado,
    el(
      'section',
      { class: 'grupo-campos', 'aria-labelledby': 'titulo-restaurar' },
      el('h2', { id: 'titulo-restaurar' }, 'Restaurar'),
      el(
        'div',
        { class: 'campo' },
        el('label', { for: 'archivo-respaldo' }, 'Archivo de respaldo'),
        entrada,
      ),
      el('div', { class: 'acciones' }, subir),
    ),
  );
}
