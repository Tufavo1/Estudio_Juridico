// Pruebas del reconocimiento de enlaces de video.

import { describe, expect, it } from 'vitest';
import { analizarVideo } from '../../src/lib/video';

const YOUTUBE = 'https://www.youtube-nocookie.com/embed/abcDEF_-123';

// Formatos aceptados y rechazados.
describe('analizarVideo', () => {
  it.each([
    'https://www.youtube.com/watch?v=abcDEF_-123&t=20',
    'https://youtube.com/watch?v=abcDEF_-123',
    'https://m.youtube.com/watch?v=abcDEF_-123',
    'https://youtu.be/abcDEF_-123?si=xyz',
    'https://www.youtube.com/shorts/abcDEF_-123',
    'https://www.youtube.com/embed/abcDEF_-123',
    'https://www.youtube-nocookie.com/embed/abcDEF_-123',
    '  https://youtu.be/abcDEF_-123  ',
  ])('PU-22 acepta %s y usa el modo sin cookies', (enlace) => {
    expect(analizarVideo(enlace)).toEqual({
      proveedor: 'youtube',
      id: 'abcDEF_-123',
      incrustacion: YOUTUBE,
    });
  });

  it.each([
    ['https://vimeo.com/123456789', 'https://player.vimeo.com/video/123456789?dnt=1'],
    ['https://www.vimeo.com/123456789/', 'https://player.vimeo.com/video/123456789?dnt=1'],
    ['https://player.vimeo.com/video/123456789', 'https://player.vimeo.com/video/123456789?dnt=1'],
    [
      'https://vimeo.com/123456789/ab12cd34',
      'https://player.vimeo.com/video/123456789?h=ab12cd34&dnt=1',
    ],
    [
      'https://player.vimeo.com/video/123456789?h=ab12cd34',
      'https://player.vimeo.com/video/123456789?h=ab12cd34&dnt=1',
    ],
  ])('PU-22 acepta %s con dnt=1', (enlace, incrustacion) => {
    expect(analizarVideo(enlace)).toEqual({ proveedor: 'vimeo', id: '123456789', incrustacion });
  });

  it.each([
    'http://www.youtube.com/watch?v=abcDEF_-123',
    'https://youtube.com.otro.cl/watch?v=abcDEF_-123',
    'https://otroyoutube.com/watch?v=abcDEF_-123',
    'https://youtube.com@otro.cl/watch?v=abcDEF_-123',
    'https://usuario:clave@youtube.com/watch?v=abcDEF_-123',
    'https://youtube.com:8443/watch?v=abcDEF_-123',
    'https://otro.cl/?u=https://youtu.be/abcDEF_-123',
    'https://www.youtube.com/watch?v=corto',
    'https://www.youtube.com/watch?v=abcDEF_-123"><script>',
    'https://www.youtube.com/playlist?list=abcDEF_-123',
    'https://www.youtube.com/watch',
    'https://youtu.be/',
    'https://vimeo.com/canal',
    'https://vimeo.com/123456789/ab12/extra',
    'https://player.vimeo.com/123456789',
    'javascript:alert(1)',
    'no es un enlace',
    '',
  ])('PU-22 rechaza "%s"', (enlace) => {
    expect(analizarVideo(enlace)).toBeNull();
  });
});
