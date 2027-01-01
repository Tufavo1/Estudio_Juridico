// Dibuja el formulario de una sección a partir de la descripción de sus campos, y marca los errores
// junto a cada uno.

import type { Coleccion, Datos } from '../../lib/d1/colecciones';
import type { Problema } from '../api';
import { boton, el, opciones, porId, type Hijo } from '../dom';
import {
  destinoDeProblema,
  etiquetaDe,
  idDe,
  leerValor,
  ponerValor,
  SECCIONES,
  type Campo,
} from '../logica/campos';
import { mover } from '../logica/orden';
import { urlImagen, elegirImagen } from './selector-imagen';

export type Relacion = { value: string; label: string };
export type Formulario = {
  coleccion: Coleccion;
  datos: Datos;
  lectura: boolean;
  relaciones: Record<'areas' | 'equipo', Relacion[]>;
};

type Poner = (valor: unknown) => void;

/** Control con su etiqueta, ayuda, contador y lugar para el error. */
function envolver(id: string, campo: Campo, control: HTMLElement, valor: string, lectura: boolean) {
  const descrito: string[] = [];
  const ayuda = campo.ayuda ? el('p', { class: 'ayuda', id: `${id}-ayuda` }, campo.ayuda) : null;
  if (ayuda) descrito.push(ayuda.id);
  let contador: HTMLElement | null = null;
  if (campo.largo && !lectura) {
    const texto = (largo: number) => `${largo} de ${campo.largo} letras`;
    contador = el('p', { class: 'contador', id: `${id}-contador` }, texto(valor.length));
    descrito.push(contador.id);
    control.addEventListener('input', () => {
      const largo = (control as HTMLInputElement).value.length;
      contador!.textContent = texto(largo);
      contador!.classList.toggle('pasado', largo > campo.largo!);
    });
  }
  if (descrito.length) control.setAttribute('aria-describedby', descrito.join(' '));
  const marca = campo.opcional ? el('span', { class: 'opcional' }, ' (opcional)') : null;
  return el(
    'div',
    { class: 'campo' },
    el('label', { for: id }, campo.etiqueta, marca),
    ayuda,
    control,
    contador,
  );
}

function texto(f: Formulario, id: string, campo: Campo, valor: string, poner: Poner) {
  const atributos = {
    id,
    readonly: f.lectura,
    oninput: (e: Event) => poner((e.target as HTMLInputElement).value),
  };
  const control =
    campo.tipo === 'parrafo'
      ? el('textarea', { ...atributos, rows: 3 })
      : el('input', { ...atributos, type: campo.tipo === 'fecha' ? 'date' : 'text' });
  control.value = valor;
  return envolver(id, campo, control, valor, f.lectura);
}

function desplegable(f: Formulario, id: string, campo: Campo, valor: string, poner: Poner) {
  const lista =
    campo.tipo === 'relacion'
      ? [{ value: '', label: 'Elige una opción' }, ...f.relaciones[campo.de!]]
      : campo.opciones!;
  const control = el(
    'select',
    {
      id,
      disabled: f.lectura,
      onchange: (e: Event) => poner((e.target as HTMLSelectElement).value),
    },
    opciones(lista, valor),
  );
  return envolver(id, campo, control, valor, f.lectura);
}

function casillas(f: Formulario, id: string, campo: Campo) {
  const elegidas = new Set((leerValor(f.datos, campo.clave) as string[] | undefined) ?? []);
  return el(
    'fieldset',
    { class: 'campo', id, tabindex: '-1' },
    el('legend', {}, campo.etiqueta),
    el('p', { class: 'ayuda' }, campo.ayuda),
    f.relaciones[campo.de!].map(({ value, label }) =>
      el(
        'label',
        { class: 'casilla' },
        el('input', {
          type: 'checkbox',
          value,
          checked: elegidas.has(value),
          disabled: f.lectura,
          onchange: (e: Event) => {
            if ((e.target as HTMLInputElement).checked) elegidas.add(value);
            else elegidas.delete(value);
            ponerValor(f.datos, campo.clave, [...elegidas]);
          },
        }),
        label,
      ),
    ),
  );
}

function imagen(f: Formulario, id: string, campo: Campo) {
  const caja = el('div', { class: 'campo campo-imagen' });
  const dibujar = () => {
    const ruta = (leerValor(f.datos, campo.clave) as string | undefined) ?? '';
    const cambiar = (nueva: string) => {
      ponerValor(f.datos, campo.clave, nueva);
      dibujar();
      caja.dispatchEvent(new Event('cambio-imagen', { bubbles: true }));
      porId(id).focus();
    };
    caja.replaceChildren(
      el('p', { class: 'rotulo' }, campo.etiqueta),
      campo.ayuda ? el('p', { class: 'ayuda', id: `${id}-ayuda` }, campo.ayuda) : '',
      ruta
        ? el('img', { class: 'muestra', src: urlImagen(ruta, true), alt: 'Imagen elegida' })
        : el('p', { class: 'sin-imagen' }, 'Sin imagen'),
    );
    if (f.lectura) return;
    caja.append(
      el(
        'div',
        { class: 'acciones' },
        boton(
          ruta ? 'Cambiar imagen' : 'Elegir imagen',
          async () => {
            const nueva = await elegirImagen();
            if (nueva) cambiar(nueva);
          },
          { id, ...(campo.ayuda && { 'aria-describedby': `${id}-ayuda` }) },
        ),
        ruta ? boton('Quitar imagen', () => cambiar(''), { class: 'discreto' }) : null,
      ),
    );
  };
  dibujar();
  return caja;
}

/** Punto de la foto de portada que se conserva al recortarla. */
function enfoque(f: Formulario, id: string, campo: Campo) {
  const punto = () =>
    (leerValor(f.datos, campo.clave) ?? { x: 50, y: 50 }) as Record<string, number>;
  const foto = el('div', { class: 'enfoque-foto' });
  const marca = el('span', { class: 'enfoque-marca', 'aria-hidden': 'true' });
  const numeros = (['x', 'y'] as const).map((eje) => {
    const rotulo = eje === 'x' ? 'De izquierda (0) a derecha (100)' : 'De arriba (0) a abajo (100)';
    const entrada = el('input', {
      id: `${id}-${eje}`,
      type: 'number',
      min: '0',
      max: '100',
      readonly: f.lectura,
      oninput: () => {
        const valor = Math.min(100, Math.max(0, Math.round(Number(entrada.value) || 0)));
        ponerValor(f.datos, `${campo.clave}.${eje}`, valor);
        situar();
      },
    });
    entrada.value = String(punto()[eje] ?? 50);
    return {
      eje,
      entrada,
      nodo: el('div', { class: 'campo' }, el('label', { for: entrada.id }, rotulo), entrada),
    };
  });
  const situar = () => {
    marca.style.left = `${punto()['x']}%`;
    marca.style.top = `${punto()['y']}%`;
  };
  const dibujar = () => {
    const ruta = (f.datos['imagenHero'] as string | undefined) ?? '';
    foto.hidden = !ruta;
    if (!ruta) return foto.replaceChildren();
    const vista = el('img', { src: urlImagen(ruta), alt: 'Foto de portada' });
    vista.addEventListener('click', (e) => {
      if (f.lectura) return;
      const caja = vista.getBoundingClientRect();
      const valores = {
        x: Math.round(((e.clientX - caja.left) / caja.width) * 100),
        y: Math.round(((e.clientY - caja.top) / caja.height) * 100),
      };
      for (const { eje, entrada } of numeros) {
        entrada.value = String(valores[eje]);
        ponerValor(f.datos, `${campo.clave}.${eje}`, valores[eje]);
      }
      situar();
    });
    foto.replaceChildren(vista, marca);
    situar();
  };
  dibujar();
  const caja = el(
    'fieldset',
    { class: 'campo', id, tabindex: '-1' },
    el('legend', {}, campo.etiqueta),
    el('p', { class: 'ayuda' }, campo.ayuda),
    foto,
    el(
      'div',
      { class: 'par' },
      numeros.map((n) => n.nodo),
    ),
  );
  // Si se cambia la foto de arriba, se vuelve a dibujar.
  queueMicrotask(() => caja.closest('form')?.addEventListener('cambio-imagen', dibujar));
  return caja;
}

/** Listas de textos o de grupos, con agregar, subir, bajar y quitar. */
function repetidos(f: Formulario, id: string, campo: Campo) {
  const caja = el('fieldset', { class: 'campo repetidos', id, tabindex: '-1' });
  const lista = () => {
    let valor = leerValor(f.datos, campo.clave) as unknown[] | undefined;
    if (!Array.isArray(valor)) ponerValor(f.datos, campo.clave, (valor = []));
    return valor;
  };
  const dibujar = (foco?: string) => {
    const filas = lista();
    const cambiar = (nuevas: unknown[], enfocar: string) => {
      ponerValor(f.datos, campo.clave, nuevas);
      dibujar(enfocar);
    };
    const nombre = campo.etiqueta;
    const agregarTexto = `Agregar a ${nombre}`;
    const control = (accion: string, i: number) => `[aria-label="${accion} ${nombre} ${i + 1}"]`;
    caja.replaceChildren(
      el('legend', {}, nombre),
      el('p', { class: 'ayuda' }, campo.ayuda),
      el(
        'ol',
        {},
        filas.map((fila, i) => {
          const partes = campo.partes
            ? campo.partes.map((parte) =>
                control2(
                  f,
                  `${id}-${i}-${parte.clave}`,
                  { ...parte, etiqueta: `${parte.etiqueta} ${i + 1}` },
                  fila as Datos,
                  parte.clave,
                ),
              )
            : [
                control2(
                  f,
                  `${id}-${i}`,
                  {
                    ...campo,
                    tipo: 'texto',
                    etiqueta: `${campo.uno ?? nombre} ${i + 1}`,
                    ayuda: undefined,
                  },
                  filas,
                  String(i),
                ),
              ];
          const acciones: Hijo = f.lectura
            ? null
            : el(
                'div',
                { class: 'acciones menores' },
                i > 0
                  ? boton(
                      'Subir',
                      () => cambiar(mover(lista(), i, i - 1), control('Subir', i - 1)),
                      {
                        'aria-label': `Subir ${nombre} ${i + 1}`,
                      },
                    )
                  : null,
                i < filas.length - 1
                  ? boton(
                      'Bajar',
                      () => cambiar(mover(lista(), i, i + 1), control('Bajar', i + 1)),
                      {
                        'aria-label': `Bajar ${nombre} ${i + 1}`,
                      },
                    )
                  : null,
                boton(
                  'Quitar',
                  () =>
                    cambiar(
                      lista().filter((_, j) => j !== i),
                      '.agregar',
                    ),
                  { class: 'discreto', 'aria-label': `Quitar ${nombre} ${i + 1}` },
                ),
              );
          return el('li', {}, partes, acciones);
        }),
      ),
    );
    if (!f.lectura && (!campo.maximo || filas.length < campo.maximo)) {
      caja.append(
        boton(
          'Agregar',
          () => {
            const nueva = campo.partes
              ? Object.fromEntries(campo.partes.map((p) => [p.clave, '']))
              : '';
            const i = filas.length;
            const primera = campo.partes ? `-${campo.partes[0]!.clave}` : '';
            cambiar([...lista(), nueva], `#${id}-${i}${primera}`);
          },
          { class: 'agregar', 'aria-label': agregarTexto },
        ),
      );
    }
    if (foco) {
      (
        caja.querySelector<HTMLElement>(foco) ?? caja.querySelector<HTMLElement>('.agregar')
      )?.focus();
    }
  };
  dibujar();
  return caja;
}

/** Control simple sobre un objeto o una fila de una lista. */
function control2(f: Formulario, id: string, campo: Campo, padre: unknown, clave = campo.clave) {
  const objeto = padre as Record<string, unknown>;
  return texto(f, id, campo, String(objeto[clave] ?? ''), (valor) => (objeto[clave] = valor));
}

function dibujarCampo(f: Formulario, campo: Campo) {
  const id = idDe(campo.clave);
  switch (campo.tipo) {
    case 'casillas':
      return casillas(f, id, campo);
    case 'imagen':
      return imagen(f, id, campo);
    case 'enfoque':
      return enfoque(f, id, campo);
    case 'lista':
    case 'grupos':
      return repetidos(f, id, campo);
    default: {
      const valor = String(leerValor(f.datos, campo.clave) ?? '');
      const poner = (nuevo: unknown) => ponerValor(f.datos, campo.clave, nuevo);
      return campo.tipo === 'opciones' || campo.tipo === 'relacion'
        ? desplegable(f, id, campo, valor, poner)
        : texto(f, id, campo, valor, poner);
    }
  }
}

export const dibujarGrupos = (f: Formulario) =>
  SECCIONES[f.coleccion].grupos.map((grupo, i) =>
    el(
      'section',
      { class: 'grupo-campos', 'aria-labelledby': `titulo-grupo-${i}` },
      el('h2', { id: `titulo-grupo-${i}` }, grupo.titulo),
      grupo.ayuda ? el('p', { class: 'ayuda' }, grupo.ayuda) : null,
      grupo.campos.map((campo) => {
        if (!campo.sinUso) return dibujarCampo(f, campo);
        if (!leerValor(f.datos, campo.clave)) return null;
        return el('details', {}, el('summary', {}, campo.sinUso), dibujarCampo(f, campo));
      }),
    ),
  );

function limpiarErrores(raiz: HTMLElement) {
  raiz.querySelector('#resumen-errores')?.remove();
  for (const nodo of raiz.querySelectorAll('.error-campo')) nodo.remove();
  for (const nodo of raiz.querySelectorAll('[aria-invalid]')) {
    nodo.removeAttribute('aria-invalid');
    const descrito = (nodo.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter((id) => id && !id.endsWith('-error'));
    if (descrito.length) nodo.setAttribute('aria-describedby', descrito.join(' '));
    else nodo.removeAttribute('aria-describedby');
  }
}

export function enfocar(id: string) {
  const destino = document.getElementById(id);
  destino?.scrollIntoView({ block: 'center' });
  destino?.focus();
}

/** Resumen arriba, con enlaces, y el mensaje junto a cada campo. */
export function mostrarProblemas(
  raiz: HTMLElement,
  coleccion: Coleccion,
  problemas: Problema[],
  mensaje: string,
) {
  limpiarErrores(raiz);
  const enlaces = problemas.map((problema) => {
    const id = destinoDeProblema(coleccion, problema.campo);
    const control = raiz.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (control && !raiz.querySelector(`#${CSS.escape(`${id}-error`)}`)) {
      control.setAttribute('aria-invalid', 'true');
      const antes = control.getAttribute('aria-describedby');
      control.setAttribute('aria-describedby', `${antes ? `${antes} ` : ''}${id}-error`);
      const aviso = el('p', { class: 'error-campo', id: `${id}-error` }, problema.mensaje);
      (control.closest('.campo') ?? control.parentElement)!.append(aviso);
    }
    return el(
      'li',
      {},
      el(
        'a',
        {
          href: `#${id}`,
          'data-destino': id,
          onclick: (e: Event) => {
            e.preventDefault();
            enfocar(id);
          },
        },
        `${etiquetaDe(coleccion, problema.campo)}: ${problema.mensaje}`,
      ),
    );
  });
  const resumen = el(
    'div',
    {
      id: 'resumen-errores',
      class: 'errores',
      tabindex: '-1',
      role: 'group',
      'aria-labelledby': 'titulo-errores',
    },
    el('h2', { id: 'titulo-errores' }, mensaje),
    el('ul', {}, enlaces),
  );
  raiz.querySelector('h1')!.parentElement!.after(resumen);
  resumen.focus();
}
