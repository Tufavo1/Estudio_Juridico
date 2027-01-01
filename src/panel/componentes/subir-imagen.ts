// Subir una imagen: se reduce en el navegador (lo que además quita los datos de la cámara) y se
// pide su descripción.

import { pedir } from '../api';
import { boton, el } from '../dom';
import { encajar, LIMITES, reducir } from '../logica/imagen';
import { avisar, intentar } from '../ui';

const lienzo =
  (foto: ImageBitmap) => (ancho: number, alto: number, tipo: string, calidad: number) =>
    new Promise<Blob>((listo, falla) => {
      const hoja = el('canvas', { width: ancho, height: alto });
      const pincel = hoja.getContext('2d')!;
      // JPG no tiene transparencia: el fondo queda blanco.
      if (tipo === 'image/jpeg') {
        pincel.fillStyle = 'white';
        pincel.fillRect(0, 0, ancho, alto);
      }
      pincel.imageSmoothingQuality = 'high';
      pincel.drawImage(foto, 0, 0, ancho, alto);
      hoja.toBlob(
        (b) => (b ? listo(b) : falla(new Error('No pudimos leer la imagen.'))),
        tipo,
        calidad,
      );
    });

async function subir(archivo: File, alt: string): Promise<string> {
  const foto = await createImageBitmap(archivo, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('Ese archivo no es una imagen que podamos leer. Prueba con JPG o PNG.');
  });
  const dibujar = lienzo(foto);
  const grande = await reducir(foto.width, foto.height, LIMITES.original, dibujar);
  const nombre = archivo.name.replace(/\.\w+$/, '');
  const { imagen } = await pedir<{ imagen: { ruta: string } }>(
    `/api/admin/imagenes?${new URLSearchParams({ nombre, alt })}`,
    { metodo: 'POST', archivo: grande.archivo },
  );
  if (encajar(grande.ancho, grande.alto, LIMITES.miniatura.lado).ancho < grande.ancho) {
    const chica = await reducir(grande.ancho, grande.alto, LIMITES.miniatura, dibujar);
    // Si la misma foto ya estaba, ya tiene su miniatura.
    await pedir(`/api/admin/imagenes/miniatura?${new URLSearchParams({ ruta: imagen.ruta })}`, {
      metodo: 'POST',
      archivo: chica.archivo,
    }).catch((e: { estado?: number }) => {
      if (e.estado !== 409) throw e;
    });
  }
  foto.close();
  return imagen.ruta;
}

export function subidor(ids: { archivo: string; alt: string }, alSubir: (ruta: string) => unknown) {
  const entrada = el('input', {
    id: ids.archivo,
    type: 'file',
    accept: 'image/jpeg,image/png,image/webp,image/avif',
  });
  const alt = el('input', {
    id: ids.alt,
    type: 'text',
    maxlength: '300',
    'aria-describedby': `${ids.alt}-ayuda`,
  });
  const error = el('p', { class: 'error-campo', role: 'alert', id: `${ids.archivo}-error` });
  const enviar = boton(
    'Subir imagen',
    () =>
      intentar(async () => {
        const archivo = entrada.files?.[0];
        entrada.toggleAttribute('aria-invalid', !archivo);
        alt.setAttribute('aria-invalid', String(!alt.value.trim()));
        error.textContent = !archivo
          ? 'Elige un archivo.'
          : !alt.value.trim()
            ? 'Describe la imagen en pocas palabras.'
            : '';
        // El mensaje queda ligado al campo que falta, para que se lea al llegar a él.
        const ayuda = `${ids.alt}-ayuda`;
        alt.setAttribute(
          'aria-describedby',
          archivo && error.textContent ? `${ayuda} ${error.id}` : ayuda,
        );
        if (archivo) entrada.removeAttribute('aria-describedby');
        else entrada.setAttribute('aria-describedby', error.id);
        if (error.textContent) return (archivo ? alt : entrada).focus();
        enviar.disabled = true;
        enviar.textContent = 'Subiendo';
        try {
          const ruta = await subir(archivo!, alt.value.trim());
          entrada.value = '';
          alt.value = '';
          alt.removeAttribute('aria-invalid');
          avisar('Imagen subida.');
          await alSubir(ruta);
        } finally {
          enviar.disabled = false;
          enviar.textContent = 'Subir imagen';
        }
      }),
    { class: 'principal' },
  );
  const zona = el(
    'div',
    { class: 'subidor' },
    el(
      'div',
      { class: 'campo' },
      el('label', { for: ids.archivo }, 'Archivo, o arrástralo aquí'),
      entrada,
    ),
    el(
      'div',
      { class: 'campo' },
      el('label', { for: ids.alt }, 'Descripción de la imagen'),
      el(
        'p',
        { class: 'ayuda', id: `${ids.alt}-ayuda` },
        'Di en pocas palabras lo que se ve, para reconocerla aquí. En el sitio las fotos acompañan al texto. Por ejemplo, Reunión en una oficina.',
      ),
      alt,
    ),
    error,
    enviar,
  );
  zona.addEventListener('dragover', (e) => {
    e.preventDefault();
    zona.classList.add('encima');
  });
  zona.addEventListener('dragleave', () => zona.classList.remove('encima'));
  zona.addEventListener('drop', (e) => {
    e.preventDefault();
    zona.classList.remove('encima');
    if (!e.dataTransfer?.files.length) return;
    entrada.files = e.dataTransfer.files;
    alt.focus();
  });
  return zona;
}
