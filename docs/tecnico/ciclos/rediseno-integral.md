# Rediseño integral

Dirección «La ruta como margen»: hay un solo borde izquierdo para la marca, el título, el texto y el
pie, y en ese margen vive la línea que dice en qué parte del recorrido está la persona. Este
documento reúne los doce ciclos, del 0 al 11.

## Ciclo 0. Partida

Parte de `main` en `4c8b028`. No cambia el código del sitio.

### Prueba intermitente de interiores

Fallaban dos casos de `tests/e2e/interiores.test.mjs` que pulsan una situación en la página del área.
El resumen aparece por CSS (`:target`) apenas cambia el fragmento, antes de que el navegador entregue
el `hashchange` que escucha el sitio. La prueba podía seguir antes de que se procesara el cambio, y el
evento atrasado reponía el área anterior. En el caso del mensaje sin espacio, además, el área ya venía
elegida y la espera no esperaba nada.

Con la entrega del evento retrasada 1,5 s, los pasos anteriores eligen Penal y luego vuelve Familia en
Chrome y Firefox. Esperando una marca puesta después del oyente del sitio, se mantiene Penal. La prueba
usa esa marca en los tres casos que cambian el fragmento, sin quitar afirmaciones.

El archivo completo pasó 20 veces seguidas, 33 de 33 en cada una, con Chrome y Firefox.

### Capturas de partida

Las herramientas admiten ahora otra carpeta de salida y limitar rutas y tamaños. Se agregaron la
llegada a Contacto con una situación, el aviso de cookies en cada tamaño, la comparación lado a lado y
la separación del trabajo en bloques para entregarlo en solicitudes chicas.

La referencia de `main` tiene 14 rutas en 7 tamaños (320×568, 360×740, 390×844, 768×1024, 1024×768,
1440×900 y 2560×1440), los estados, el panel y el rendimiento de la portada.

### Evidencias

Las carpetas de `reports/` son locales y no se versionan.

- `reports/excelencia-visual/ciclos/0/causa-intermitencia.log`
- `reports/excelencia-visual/ciclos/0/interiores-20.log`
- `reports/excelencia-visual/ciclos/0/` con `sitio/`, `estados/`, `panel/`, `medidas/` y `hojas/`
- `reports/excelencia-visual/ciclos/0/verificar.log`

### Verificación

`npm run verificar` terminó con «Todo correcto»: 1380 pruebas unitarias en 68 archivos, 1019 en
navegador y las del servicio de contacto. La auditoría de dependencias, que es informativa, avisa 8
vulnerabilidades (2 moderadas y 6 altas). Este ciclo no toca las dependencias.
