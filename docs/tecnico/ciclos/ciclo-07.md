# Ciclo 07: cierre

- Identificador: CICLO-07
- Fecha: 2026-12-23
- Rama: `feat/ciclo-07-cierre`, creada desde `develop`
- Estado: Aprobado
- Aprobación: líder técnico, 2026-12-23. La auditoría repitió `npm run verificar` (54,5 s, correcto) y un fallo provocado, que terminó con error.

## Objetivo

Cerrar la versión 0.1.0 con verificación más rápida y documentación completa.

## Roles

- Líder técnico: define el alcance y audita.
- Desarrollo: implementa y prueba.

## Cambios

- Migas de pan con el mismo espacio a cada lado de la barra, sin reducir el área táctil.
- `npm run verificar` corre en paralelo: revisiones, una compilación, y luego cada archivo de
  pruebas en navegador y las del servicio, con su propio puerto y servidor. Hasta 4 a la vez, o la
  mitad de los hilos del equipo. `npm run test:e2e` usa lo mismo.
- La vista previa no abre puerto de depuración ni guarda estado en disco.
- La integración continua corre en las solicitudes de integración y en `main`, sin repetirse.
- Documentos de arquitectura, publicación, guía del panel, pendientes y cambios.

## Tiempos

Equipo de 16 hilos.

| Medición                            | Antes | Después       |
| ----------------------------------- | ----- | ------------- |
| `npm run verificar`                 | 158 s | 54 s          |
| Tres corridas seguidas              |       | 54, 54 y 54 s |
| Limitado a 4 hilos (2 a la vez)     |       | 95 s          |
| Copia recién clonada, tras `npm ci` |       | 57 s          |
| Pruebas en navegador                | 290   | 291           |
| Pruebas unitarias                   | 424   | 429           |

## Problemas encontrados al paralelizar

Los tres venían de que las vistas previas compartían recursos:

- Astro admite un servidor por proyecto. Las pruebas usan `--ignore-lock`.
- El puerto de depuración 9229 se repetía.
- El estado local de Workers quedaba bloqueado (`SQLITE_BUSY`). Falló 1 de las primeras 3
  corridas. Después de la corrección, las tres siguientes pasaron.

Un archivo de prueba con un fallo provocado hizo terminar el comando con error. Al interrumpirlo
no quedaron procesos ni carpetas temporales.

## Resultados desde una copia clonada

`npm ci` y `npm run verificar` correctos: 429 unitarias (líneas 100 %, ramas 98,67 %), 291 en
navegador, 22 solicitudes y 40 comprobaciones del servicio, sin claves detectadas y 20 avisos de
dependencias, informativos.

Capturas en `reports/ciclo-07/`: portada, área, perfil, artículo y contacto en 375, 768 y 1440.

## No comprobado

- Los pasos de publicación que necesitan una cuenta, marcados en `docs/tecnico/publicacion.md`.
- La integración continua en GitHub.
