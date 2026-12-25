// Pruebas de la revisión de imágenes al compilar.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { revisarImagenes } from '../../src/integrations/revisar-imagenes.mjs';
import { PESO_MAXIMO_IMAGEN } from '../../src/lib/imagenes';

const JPG = [0xff, 0xd8, 0xff];

// Usa una carpeta temporal que se borra al terminar cada caso.
describe('imágenes subidas desde el panel', () => {
  let carpeta: string;
  const guardar = (nombre: string, bytes: Uint8Array) => {
    mkdirSync(join(carpeta, 'areas'), { recursive: true });
    writeFileSync(join(carpeta, 'areas', nombre), bytes);
  };
  beforeEach(() => {
    carpeta = mkdtempSync(join(tmpdir(), 'imagenes-'));
  });
  afterEach(() => rmSync(carpeta, { recursive: true, force: true }));

  it('acepta las que cumplen', () => {
    guardar('bien.jpg', new Uint8Array(JPG));
    expect(revisarImagenes(carpeta)).toEqual([]);
  });

  it('nombra la que pesa demasiado y la de otro tipo, con su motivo', () => {
    const pesada = new Uint8Array(PESO_MAXIMO_IMAGEN + 1);
    pesada.set(JPG);
    guardar('pesada.jpg', pesada);
    guardar('animada.gif', new Uint8Array([0x47, 0x49, 0x46]));
    expect(revisarImagenes(carpeta)).toEqual([
      `${join(carpeta, 'areas', 'animada.gif')}: Usa una imagen JPG, PNG, WebP o AVIF.`,
      `${join(carpeta, 'areas', 'pesada.jpg')}: La imagen no puede pesar más de 5 MB.`,
    ]);
  });
});
