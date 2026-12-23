# Sistema de diseño

Todos los valores visuales están en `src/styles/global.css`. Para cambiar la marca se edita la
paleta base (`--paleta-*`); los componentes usan solo nombres por función.

## Dirección

Azul marino y blanco, sobrio y editorial. Fraunces en titulares e Inter en textos. Aire amplio,
filetes finos en vez de sombras, acento con moderación y una acción principal por vista.

## Color

| Nombre                                                         | Uso                                               |
| -------------------------------------------------------------- | ------------------------------------------------- |
| `superficie`, `superficie-suave`, `superficie-inversa`         | Fondos                                            |
| `texto`, `texto-suave`, `texto-inverso`, `texto-inverso-suave` | Textos                                            |
| `borde`                                                        | Filetes decorativos                               |
| `borde-control`                                                | Borde de campos y botones                         |
| `accion`, `accion-activa`, `accion-texto`                      | Enlaces y botones                                 |
| `acento`                                                       | Detalle puntual, como la línea de los testimonios |
| `foco`, `foco-inverso`                                         | Contorno de foco                                  |
| `error`, `exito` y sus superficies                             | Estados                                           |

`tests/unit/diseno.test.ts` comprueba los contrastes (4,5:1 en texto, 3:1 en controles y foco) y
que ningún componente escriba colores, medidas sueltas ni estilos en línea. `borde` no se mide
porque es decorativo. Un par nuevo de colores debe agregarse a la prueba.

## Medidas

| Grupo     | Nombres                                                         |
| --------- | --------------------------------------------------------------- |
| Texto     | `menor`, `cuerpo`, `bajada`, `titulo-3`, `titulo-2`, `titulo-1` |
| Espaciado | `margen`, `seccion`, `toque` (44 px), `flotante`                |
| Anchos    | `texto`, `titulo`, `pagina`                                     |
| Radios    | `control`, `panel`, `redondo`                                   |
| Sombra    | `flotante`                                                      |

Las transiciones duran 150 ms y se anulan con la preferencia de movimiento reducido. El menú se
pliega bajo 48 rem.

## Componentes

Están en `src/components` y se ven en `/muestra` durante el desarrollo: `Base`, `Encabezado`,
`Pie`, `Boton`, `BloqueWhatsapp`, `WhatsappFlotante`, `TarjetaArea`, `TarjetaPersona`,
`TarjetaArticulo`, `Testimonio`, `Preguntas`, `Video`, `Mapa`, `CargaAlClic`, `Campo`, `Aviso`,
`Notificacion`, `Migas`, `EncabezadoPagina`, `ComposicionHero`, `LlamadoAccion`, `DatosContacto` y
`FormularioContacto`.

Sobre fondos oscuros se usan las variantes `inversa` e `inversaSecundaria` de `Boton`.

El texto visible trata de tú, en tono neutro.
