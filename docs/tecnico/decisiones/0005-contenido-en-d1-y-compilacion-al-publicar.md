# 0005. Contenido en D1 y compilación al publicar

Fecha: 2026-12-25. Estado: Aceptada. Reemplaza a la 0003. Está hecha la etapa 1: base, datos
iniciales, compilación desde D1 y panel cerrado.

## Contexto

El propietario pidió un panel propio que funcione en producción, con todo dentro de los planes
gratuitos. Generar páginas con Astro dentro del Worker cuesta de 25 a 40 ms de CPU en la primera
solicitud de cada aislado y el plan gratuito admite 10 ([ciclo 11](../ciclos/ciclo-11.md)).

## Decisión

1. El contenido vive en D1, con migraciones numeradas en `migrations/`.
2. El sitio sigue estático. Al publicar, un deploy hook compila en Workers Builds, que lee D1 por
   su API con un token de solo lectura. Si no puede leer o el contenido no es válido, la
   compilación falla y sigue en línea la versión anterior.
3. Una sola frontera: la variable `ORIGEN_CONTENIDO` elige entre los datos iniciales del
   repositorio (`iniciales`, el valor por defecto) y la base (`d1`). En Workers Builds hay que
   declararla. Lo leído de D1 se escribe en `src/generado/d1` y pasa por las mismas colecciones,
   esquemas e integraciones que los datos iniciales.
4. El Worker tiene entrada propia (`src/worker.ts`) para `/api/contacto`, `/admin` y `/api/admin`,
   sin ejecutar Astro. El panel y su API responden 404 hasta que exista el acceso.
5. El panel usará Cloudflare Access y validará el JWT en cada solicitud. No habrá contraseñas
   propias.

## Imágenes

La base guarda cada original, con su ancho, alto, tamaño y huella. Los anchos publicados los genera
sharp al compilar, como hasta ahora. Motivos:

- El sitio queda idéntico y se mantienen AVIF, el recorte de portada y los topes de peso.
- Guardar cada variante multiplicaría el peso en la base sin ahorrar tiempo apreciable: una
  compilación limpia tarda 19 s en el equipo de desarrollo, de los 3.000 minutos al mes gratis.

Se guardan como texto en base64, porque la API de D1 solo recibe texto como parámetro. Una fila
admite 2 MB, o sea un original de hasta 1,4 MB. El navegador entregará como máximo 300 KB por
ancho.

## Consecuencias

- Publicar tarda lo que tarda una compilación. Guardar no publica.
- Las visitas no leen D1 ni gastan CPU. Cada compilación lee la versión dos veces, una vez el
  contenido publicado y una vez cada imagen que usa.
- El token `D1 Read` alcanza a todas las bases de la cuenta.
- El texto enriquecido pasa por una lista cerrada (`src/lib/texto-seguro.ts`) al compilar, con
  cualquiera de los dos orígenes.
