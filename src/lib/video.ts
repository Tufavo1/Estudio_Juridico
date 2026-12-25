// Resultado del análisis y formatos aceptados.
// Reconoce enlaces de YouTube y Vimeo y arma la dirección para incrustarlos.

export type Video = { proveedor: 'youtube' | 'vimeo'; id: string; incrustacion: string };

const HOSTS_YOUTUBE = ['youtube.com', 'www.youtube.com', 'm.youtube.com'];
const ID_YOUTUBE = /^[\w-]{11}$/;

// Acepta los distintos formatos de YouTube y usa el dominio sin cookies.
function youtube(url: URL): Video | null {
  const [primero, segundo, ...resto] = url.pathname.split('/').filter(Boolean);
  let id: string | undefined | null;

  if (url.hostname === 'youtu.be') {
    id = segundo === undefined ? primero : undefined;
  } else if (url.hostname === 'www.youtube-nocookie.com') {
    id = primero === 'embed' && resto.length === 0 ? segundo : undefined;
  } else if (HOSTS_YOUTUBE.includes(url.hostname)) {
    if (primero === 'watch' && segundo === undefined) id = url.searchParams.get('v');
    else if ((primero === 'shorts' || primero === 'embed') && resto.length === 0) id = segundo;
  }

  if (!id || !ID_YOUTUBE.test(id)) return null;
  return {
    proveedor: 'youtube',
    id,
    incrustacion: `https://www.youtube-nocookie.com/embed/${id}`,
  };
}

// Acepta los enlaces de Vimeo, con su clave si el video no está listado.
function vimeo(url: URL): Video | null {
  const partes = url.pathname.split('/').filter(Boolean);
  let id: string | undefined;
  // Los videos no listados de Vimeo necesitan además una clave.
  let clave: string | null | undefined;

  if (url.hostname === 'player.vimeo.com') {
    if (partes[0] !== 'video' || partes.length !== 2) return null;
    id = partes[1];
    clave = url.searchParams.get('h');
  } else if (url.hostname === 'vimeo.com' || url.hostname === 'www.vimeo.com') {
    if (partes.length > 2) return null;
    [id, clave] = partes;
  }

  if (!id || !/^\d+$/.test(id) || (clave && !/^[\da-f]+$/i.test(clave))) return null;
  const parametros = clave ? `h=${clave}&dnt=1` : 'dnt=1';
  return {
    proveedor: 'vimeo',
    id,
    incrustacion: `https://player.vimeo.com/video/${id}?${parametros}`,
  };
}

/** Solo acepta enlaces https de hosts conocidos, comparados completos. */
export function analizarVideo(enlace: string): Video | null {
  const url = URL.parse(enlace.trim());
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  return youtube(url) ?? vimeo(url);
}
