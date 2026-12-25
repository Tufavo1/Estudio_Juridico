// Pruebas de la validación del formulario.

import { describe, expect, it } from 'vitest';
import { validarContacto } from '../../src/lib/contacto/esquema';

// Consulta correcta de la que parte cada caso.
const valida = {
  nombre: 'Persona de Prueba',
  correo: 'persona@example.com',
  tipo: 'familia',
  mensaje: 'Lorem ipsum dolor sit amet.',
  consentimiento: true,
  turnstileToken: 'pase',
  sitio_web: '',
};
const validar = (cambios: Record<string, unknown> = {}) =>
  validarContacto({ ...valida, ...cambios }, ['familia', 'penal']);
const errores = (cambios: Record<string, unknown>) => {
  const resultado = validar(cambios);
  return resultado.ok ? {} : resultado.errores;
};

// Reglas de cada campo y del par correo o teléfono.
describe('validación del formulario de contacto', () => {
  it('PU-01 acepta una consulta válida y entrega solo lo necesario', () => {
    expect(validar({ extra: 'ignorado' })).toEqual({
      ok: true,
      pase: 'pase',
      consulta: {
        nombre: 'Persona de Prueba',
        correo: 'persona@example.com',
        tipo: 'familia',
        mensaje: 'Lorem ipsum dolor sit amet.',
      },
    });
  });

  it('PU-01 normaliza espacios y saltos de línea, y acepta el tipo "otra"', () => {
    const resultado = validar({
      nombre: '  Persona    de  Prueba ',
      correo: ' persona@example.com ',
      telefono: '',
      tipo: 'otra',
      mensaje: '  Lorem ipsum\r\ndolor sit amet.  ',
    });
    expect(resultado).toMatchObject({
      ok: true,
      consulta: {
        nombre: 'Persona de Prueba',
        correo: 'persona@example.com',
        mensaje: 'Lorem ipsum\ndolor sit amet.',
      },
    });
  });

  it.each([undefined, '', '   ', 'A', 'a'.repeat(81), 123, 'Ana\r\nBcc: otro@example.com'])(
    'PU-02 rechaza el nombre %j',
    (nombre) => {
      expect(Object.keys(errores({ nombre }))).toEqual(['nombre']);
    },
  );

  it.each(['Al', 'a'.repeat(80)])('PU-02 acepta el límite de largo del nombre "%s"', (nombre) => {
    expect(validar({ nombre }).ok).toBe(true);
  });

  it('PU-03 exige correo o teléfono', () => {
    expect(errores({ correo: '' })).toEqual({
      contacto: 'Escribe un correo o un teléfono para responderte.',
    });
    expect(validar({ correo: undefined, telefono: '912345678' }).ok).toBe(true);
  });

  it('PU-03 avisa la falta de contacto junto con los demás errores', () => {
    expect(Object.keys(errores({ correo: '', nombre: '' })).sort()).toEqual(['contacto', 'nombre']);
  });

  it.each(['persona', 'persona@', '@example.com', 'a b@example.com', 'a@b.cl\r\nBcc:x@y.cl', 5])(
    'PU-04 rechaza el correo %j',
    (correo) => {
      expect(Object.keys(errores({ correo }))).toEqual(['correo']);
    },
  );

  it.each(['9 1234 5678', '+56912345678', '56 9 1234 5678'])(
    'PU-05 normaliza el teléfono "%s"',
    (telefono) => {
      expect(validar({ telefono })).toMatchObject({
        consulta: { telefono: '+56912345678' },
      });
    },
  );

  it.each(['12345678', '+54 9 1234 5678', 'llámeme', 912345678])(
    'PU-05 rechaza el teléfono %j',
    (telefono) => {
      expect(Object.keys(errores({ telefono }))).toEqual(['telefono']);
    },
  );

  it('PU-06 acepta un mensaje de 1.000 caracteres y rechaza uno de 1.001', () => {
    expect(validar({ mensaje: 'a'.repeat(1000) }).ok).toBe(true);
    expect(errores({ mensaje: 'a'.repeat(1001) })).toEqual({
      mensaje: 'El mensaje puede tener hasta 1.000 caracteres.',
    });
  });

  it.each([undefined, '', 'corto', '          '])('PU-06 rechaza el mensaje %j', (mensaje) => {
    expect(Object.keys(errores({ mensaje }))).toEqual(['mensaje']);
  });

  it.each([false, undefined, 'true', 1])(
    'PU-07 rechaza la consulta con consentimiento %j',
    (consentimiento) => {
      expect(Object.keys(errores({ consentimiento }))).toEqual(['consentimiento']);
    },
  );

  it('PU-01 trata de tú en todos los errores del formulario', () => {
    const vacio = validarContacto({ telefono: '1', correo: 'x' }, []);
    expect(vacio).toEqual({
      ok: false,
      errores: {
        nombre: 'Escribe tu nombre, entre 2 y 80 caracteres.',
        correo: 'Escribe un correo válido.',
        telefono: 'Escribe un celular chileno, como +56 9 1234 5678.',
        tipo: 'Elige el tipo de consulta.',
        mensaje: 'Escribe tu mensaje.',
        consentimiento: 'Acepta la política de privacidad.',
      },
    });
  });

  it.each([undefined, '', 'laboral'])('PU-01 rechaza el tipo de consulta %j', (tipo) => {
    expect(Object.keys(errores({ tipo }))).toEqual(['tipo']);
  });

  it.each([undefined, 5, 'a'.repeat(2049)])(
    'PU-09 deja sin pase la consulta con pase %#',
    (turnstileToken) => {
      expect(validar({ turnstileToken })).toMatchObject({ ok: true, pase: '' });
    },
  );

  it.each([null, undefined, 'texto', 5, []])('PU-01 rechaza el cuerpo %j', (cuerpo) => {
    const resultado = validarContacto(cuerpo, []);
    expect(resultado.ok).toBe(false);
  });
});
