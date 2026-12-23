import { z } from 'zod';
import { normalizarTelefono } from '../whatsapp';

export type Consulta = {
  nombre: string;
  correo?: string;
  telefono?: string;
  tipo: string;
  mensaje: string;
};
export type Errores = Record<string, string>;
export type Validacion =
  { ok: true; consulta: Consulta; pase: string } | { ok: false; errores: Errores };

const ERROR_CORREO = 'Escribe un correo válido.';
const SIN_CONTACTO = 'Escribe un correo o un teléfono para responderte.';
const ERROR_NOMBRE = 'Escribe tu nombre, entre 2 y 80 caracteres.';

const vacioComoAusente = (valor: unknown) =>
  typeof valor === 'string' && valor.trim() === '' ? undefined : valor;

const telefono = z.string({ error: 'Escribe un teléfono válido.' }).transform((valor, ctx) => {
  const numero = normalizarTelefono(valor);
  if (!numero) {
    ctx.addIssue({ code: 'custom', message: 'Escribe un celular chileno, como +56 9 1234 5678.' });
    return z.NEVER;
  }
  return numero;
});

function esquemaContacto(tipos: string[]) {
  return z.object(
    {
      nombre: z
        .string({ error: ERROR_NOMBRE })
        .transform((v) => v.trim().replace(/ +/g, ' '))
        .pipe(
          z
            .string()
            .min(2, ERROR_NOMBRE)
            .max(80, ERROR_NOMBRE)
            // Sin saltos de línea: el nombre puede terminar en el asunto del correo.
            .regex(/^\P{Cc}*$/u, ERROR_NOMBRE),
        ),
      correo: z.preprocess(
        vacioComoAusente,
        z
          .string({ error: ERROR_CORREO })
          .trim()
          .max(254, ERROR_CORREO)
          .pipe(z.email(ERROR_CORREO))
          .optional(),
      ),
      telefono: z.preprocess(vacioComoAusente, telefono.optional()),
      tipo: z.enum([...tipos, 'otra'], { error: 'Elige el tipo de consulta.' }),
      mensaje: z
        .string({ error: 'Escribe tu mensaje.' })
        .transform((v) => v.replace(/\r\n?/g, '\n').trim())
        .pipe(
          z
            .string()
            .min(10, 'Escribe un mensaje de al menos 10 caracteres.')
            .max(1000, 'El mensaje puede tener hasta 1.000 caracteres.'),
        ),
      consentimiento: z.literal(true, { error: 'Acepta la política de privacidad.' }),
      // Si falta o es inválido queda vacío, y el servicio lo rechaza como no verificado.
      turnstileToken: z.string().max(2048).catch(''),
    },
    { error: 'No pudimos leer tu consulta.' },
  );
}

export function validarContacto(datos: unknown, tipos: string[]): Validacion {
  const resultado = esquemaContacto(tipos).safeParse(datos);
  const errores: Errores = {};

  for (const problema of resultado.error?.issues ?? []) {
    errores[String(problema.path[0] ?? 'general')] ??= problema.message;
  }

  // Se revisa fuera del esquema para informarlo junto con los demás errores.
  if (!errores['general']) {
    const { correo, telefono: fono } = datos as Record<string, unknown>;
    if (vacioComoAusente(correo) === undefined && vacioComoAusente(fono) === undefined) {
      errores['contacto'] = SIN_CONTACTO;
    }
  }

  if (!resultado.success || Object.keys(errores).length > 0) return { ok: false, errores };

  const { nombre, correo, telefono: fono, tipo, mensaje, turnstileToken } = resultado.data;
  const consulta: Consulta = {
    nombre,
    ...(correo && { correo }),
    ...(fono && { telefono: fono }),
    tipo,
    mensaje,
  };
  return { ok: true, pase: turnstileToken, consulta };
}
