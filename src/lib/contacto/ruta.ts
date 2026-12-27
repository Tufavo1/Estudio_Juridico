// Atiende el envío de contacto con lo que entrega el Worker. La usan su entrada y la ruta de Astro.

import { SITIO } from '../sitio';
import { contar } from '../metricas/contar';
import type { Base } from '../panel/base';
import { CLAVE_SITIO } from './clave-sitio';
import { tomarCupo } from './cupo';
import { atenderContacto, type Claves, type Opciones } from './servicio';

export type EntornoContacto = Claves & {
  ASSETS: { fetch: (url: URL) => Promise<Response> };
  // Sin base el contacto funciona igual, sin tope y sin contar consultas.
  BD?: Base | undefined;
};

/** Las áreas y el WhatsApp salen del archivo que se genera al compilar. */
async function leerOpciones(env: EntornoContacto, origen: URL): Promise<Opciones> {
  const respuesta = await env.ASSETS.fetch(new URL('/contacto-opciones.json', origen));
  if (!respuesta.ok) throw new Error('Sin opciones de contacto.');
  return respuesta.json();
}

/** El registro no lleva datos personales. */
export const registrar = (evento: unknown) => console.log(JSON.stringify(evento));

export function contactoEnWorker(solicitud: Request, url: URL, env: EntornoContacto) {
  const bd = env.BD;
  return atenderContacto(solicitud, {
    maqueta: SITIO.maqueta,
    claves: env,
    claveSitio: CLAVE_SITIO,
    leerOpciones: () => leerOpciones(env, url),
    registrar,
    ...(bd && {
      tomarCupo: () => tomarCupo(bd),
      // Solo la materia, sin contenido ni datos de quien escribe.
      alEnviar: ({ tipo }) => contar(bd, [['consulta', tipo]], { conTope: false }),
    }),
  });
}
