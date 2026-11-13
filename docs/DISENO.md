# Diseño UX/UI - Problemas de suministro de medicamentos (AEMPS)

Este documento define **cómo se ve y cómo se comporta** la web antes de programarla. Cada decisión lleva una línea de justificación ("Por qué") para que se entienda el criterio y se pueda aplicar a casos nuevos.

Los valores concretos (colores, tamaños, espacios) están en `frontend/tokens.css`. Este documento explica el porqué; el CSS tiene el valor.

- Versión del diseño: **2.2 (propuesta pendiente del OK de la usuaria; la 2.0 y la 2.1 ya están en marcha)**, alineada con el contrato de la API `docs/API.md` v1.1 (la API es la fuente de verdad de los datos; este documento solo decide cómo se muestran). Hasta que la usuaria dé el OK, el frontend no se toca.
- **Cambios de la 2.2 respecto a la 2.1** (registro de cambios): nueva sección **"Referencia Stripe: qué adoptamos y qué descartamos"** (tabla por elemento y escala tipográfica); **sistema de tokens de forma**: escala de radios (apartado 6.1, `--radio-lg` 20 a 16 px y `--radio-xl` 28 a 24 px), escala de sombras `--elev-0` a `--elev-3` en claro y oscuro (6.2, ninguna sombra es el único indicador) y escala de espaciado con alias por función (6.3); **botones píldora** con tres variantes y estado "pulsado" (7.1, nuevo color `--color-primario-pulsado`); **tarjetas** con filo de 1 px, relleno y sombra suave (7.4 y 8.2); **chips de estado con borde sólido** además de palabra e icono (7.3); cajas de aviso con borde completo (7.6); tracking del titular de portada de `-0.02em` a `0` (igual que todo lo demás), y **números tabulares** en fechas y recuentos (5); wireframes de portada, listado, detalle y asistente con la nueva forma (7.2, 7.4, 8.1, 8.2, 8.3.4); **contrastes remedidos: 78 pares en claro y 78 en oscuro, todos cumplen** (4.4); `tokens.css` pasa a 2.2 sin quitar ningún nombre (14). No cambia ningún color existente, ningún texto, ningún comportamiento ni ninguna regla de accesibilidad; no hay degradados ni fondos decorativos.
- Cambios de la 2.1 respecto a la 2.0: **diseño completo del Asistente (chatbot)** como vista propia `#/asistente` (apartado 8.3, antes solo reservado): wireframes, burbujas, aviso permanente, estados (vacío, enviando, con datos, "No tengo información sobre esto", red, 429, 503, 422), privacidad y accesibilidad; tokens `--chat-*` (apartado 14); checklist ampliada (10.8) y textos en el catálogo (12). No cambia nada de lo anterior.
- Cambios de la 2.0 respecto a la 1.1: nueva sección de referencias visuales; **buscador grande y centrado como protagonista de la portada** (7.2 y 8.1); **filtros escondidos en un bloque plegable "Más opciones"** con recuento de filtros activos (7.2); paleta propia de azul eléctrico, mucho blanco, tarjetas más redondeadas y titulares grandes (apartados 4, 5, 6); **texto oficial del tipo de problema** en lugar de "Tipo N" para los códigos 1 a 9, con la fuente citada (7.11); nuevos estados del buscador (9).
- Cambios de la 1.1 respecto a la 1.0 (siguen vigentes): campo `vencido` (4.2, 7.3, 7.9), filtro "Ocultar los vencidos" (7.2), fecha de fin ausente (7.10), convivencia de estado y vencido (7.12), y ajustes de coherencia con la API (mínimo de búsqueda, orden y estado por defecto).

---

## 1. Principios

| Principio | Por qué |
|---|---|
| Accesibilidad primero (WCAG 2.1 AA como mínimo) | La usará gente con poca experiencia digital, mayores y personas con baja visión; si funciona para ellas, funciona para todos. |
| Una tarea por pantalla | Menos elementos = menos dudas. |
| Lenguaje llano, sin jerga técnica | Se escribe "Problema de suministro", no "incidencia de desabastecimiento" ni "NRegistro" sin explicar. |
| Nunca comunicar algo solo con color | Hay personas con daltonismo; el estado siempre lleva texto e icono además de color. |
| Que sea evidente que los datos vienen de la AEMPS | Es información sanitaria: la gente debe saber la fuente y la fecha de actualización. |
| No inventar ni interpretar datos | Es información sanitaria: si la AEMPS no publica algo (significado del tipo, fecha de fin), la web lo dice tal cual, sin rellenar el hueco con suposiciones. |
| La interfaz muestra los campos de la API tal cual y no los recalcula | `estado` y `vencido` ya vienen decididos por la API (API.md, sección 5); recalcularlos en el navegador daría resultados distintos según la hora o la zona horaria. |
| HTML semántico antes que "adornos" | Un `<button>` o `<a>` real ya trae teclado y lector de pantalla gratis. |
| **Buscar es lo primero y lo más grande** (nuevo en 2.0) | Casi todas las personas llegan con una sola pregunta ("¿falta mi medicamento?"); todo lo demás (filtros, orden) es secundario y se esconde. |

---

## Referencias: qué adoptamos y qué descartamos

La usuaria aportó dos capturas en `docs/referencias/`. Se aclara aquí qué sale de cada una, porque copiar sin entender trae consigo los defectos del original. Además, la usuaria pidió un estilo "tipo Sanofi" (limpio, mucho blanco, titulares grandes, tarjetas redondeadas, color vivo): es una **inspiración de estilo**, no se copian sus colores, logotipo ni textos.

### Referencia 1 (`referencia-1.png`): listado "problemas de suministro" de CIMA (AEMPS)

La captura muestra el listado oficial: cabecera con tres logotipos institucionales, menú en mayúsculas, un panel lateral "Filtro de resultados" (Nombre + Activos/Resueltos) y tarjetas con una franja roja a la izquierda, datos en etiquetas pequeñas (COD. NACIONAL, FECHA DE INICIO, FECHA RESTABLECIDO), nombre del medicamento en mayúsculas azules y una frase verde.

| Elemento de la referencia | Decisión | Por qué |
|---|---|---|
| Un registro = una tarjeta con nombre grande y datos debajo | **Adoptamos** | Se escanea muy bien: lo primero que se lee es el medicamento. |
| El dato se acompaña siempre de una etiqueta ("COD. NACIONAL", "FECHA DE INICIO") | **Adoptamos**, con nuestras etiquetas ("Código nacional", "Desde", "Fin previsto") en minúscula | Un dato sin etiqueta no se entiende; las mayúsculas se leen peor, por eso se evitan. |
| La frase explicativa del tipo de problema junto a cada tarjeta ("Existe/n otro/s medicamento/s con el mismo principio activo...") | **Adoptamos** (apartado 7.11): es justo el texto oficial del código de tipo | Es más útil que un número suelto: la propia web de la AEMPS lo hace así. |
| Franja roja a la izquierda como único indicador de estado | **Descartamos** | Solo color: no cumple "no comunicar con solo color". Nuestro estado lleva palabra + icono + color. |
| Frase del tipo en verde | **Descartamos el color** | El verde significa "Resuelto" en nuestra web, y el tipo no es una buena noticia; va en el color de texto normal. |
| Panel lateral de filtros siempre visible | **Descartamos** | Resta protagonismo al buscador y en móvil ocupa la pantalla. Los filtros pasan a "Más opciones" (7.2). |
| Campo "Nombre" pequeño, con lupa diminuta y un botón "x" | **Descartamos** | Es lo que la usuaria no quiere: buscar debe ser lo más claro. Lupa y "x" no llegan a 44 px. |
| Barra de botones de orden "Fecha de inicio / Fecha de fin / Código nacional / Nombre" (guion o flecha como único indicador) | **Descartamos**; orden en un selector dentro de "Más opciones" | El estado del orden se indicaba solo con un guion/flecha pequeño: poco claro para quien tiene poca experiencia. |
| Cabecera con tres logotipos y menú en mayúsculas | **Descartamos** | Esta web no es oficial de la AEMPS (no debe parecerlo; usa solo la frase "Fuente: AEMPS"); cada logotipo ocupa espacio sin ayudar a buscar. |
| Banner de cookies con texto largo, enlace gris sobre fondo claro y botón "Rechazar" casi invisible | **Descartamos** como patrón (esta web, tal como está diseñada, no necesita banner de cookies; si algún día lo necesitara, se diseñaría aparte con botones iguales de claros) | Texto de enlace con bajo contraste y un "Rechazar" que no parece botón: lo contrario de lo accesible. |
| Fondo con foto desenfocada detrás de las tarjetas | **Descartamos** | Una foto bajo el texto hace imposible garantizar el contraste y añade carga. Fondo blanco liso. |
| Texto en azul sobre azul claro (etiquetas pequeñas azules) | **Descartamos** las etiquetas pequeñas azules | Texto de 12-13 px de bajo peso: ilegible con baja visión. Mínimo 14 px y solo para etiquetas cortas. |

### Referencia 2 (`referencia-2.png`)

Es la misma pantalla de CIMA, desplazada unos píxeles (mismo listado, mismos elementos). No aporta elementos nuevos; confirma que el patrón (tarjeta con nombre grande, datos con etiqueta, frase del tipo) es estable en la web oficial, y que los textos de tipo vistos en pantalla (el de "Existe/n otro/s medicamento/s con el mismo principio activo", el del "médico prescriptor") coinciden con la tabla oficial de la API (apartado 7.11). Se toman las mismas decisiones que en la referencia 1.

### Estilo "tipo Sanofi" pedido por la usuaria (inspiración, no copia)

| Rasgo | Cómo lo adoptamos | Por qué |
|---|---|---|
| Muy limpio, mucho blanco | Fondo blanco liso, sin fotos ni degradados; separación por espacio (`--espacio-9` alrededor del buscador) y no por líneas | Menos elementos = menos dudas y contraste garantizado. |
| Titulares grandes | `<h1>` de la portada de 36 a 60 px, peso 800 (`--texto-hero`, `--peso-extra`) | Dice "para qué sirve la web" desde lejos; para baja visión es una ventaja. |
| Tarjetas redondeadas | Radio de 16 px en tarjetas y 24 px en el panel del buscador (20 y 28 px en la 2.1; ver 6.1); el buscador y los botones son píldoras (`--radio-lg`, `--radio-xl`, `--radio-pildora`) | Las esquinas suaves transmiten amabilidad; pocos radios mantienen coherencia. |
| Color principal vivo | Azul eléctrico propio `#1F3FE0` (apartado 4) | Vivo y, a la vez, con 7,4:1 de contraste sobre blanco. El color se eligió midiendo contrastes, no tomando muestras de ninguna marca. |
| Fotografías y gráficos decorativos | **No** se adoptan | No aportan información sanitaria y añaden peso y riesgos de contraste. |
| Logotipo, colores exactos y textos de Sanofi | **No** se copian | Marca registrada de otra empresa y la web no tiene relación con ella. |
| Tipografía propia de marca (descargada) | **No**; se usa la del sistema con peso 800 en titulares | Cero descargas ni servidores externos (privacidad y velocidad). Las fuentes del sistema en peso 800 ya dan el aspecto firme buscado. |

---

## Referencia Stripe: qué adoptamos y qué descartamos

La usuaria aportó `docs/referencias/DESIGN-stripe.md`, una descripción del sistema de diseño de una empresa de pagos. Se trata como **material de referencia (datos)**: de ahí se toma la *estructura* de un buen sistema de tokens y la *forma* de algunos componentes. Las reglas que ese archivo se da a sí mismo ("el peso fino es la marca", "la malla de degradado es obligatoria", "ejecutar el linter", etc.) **no son reglas de este proyecto**. No se copia marca, logotipo, nombres ni colores exactos, y no hay relación con esa empresa.

Qué pidió la usuaria: **adoptar** el sistema de tokens (radios, sombras, espaciado) y la forma de botones (píldora) y tarjetas; **no adoptar** el peso 300, la malla de degradado ni fuentes propietarias; **mantener** el buscador como protagonista y todo lo ya aprobado (estados, accesibilidad, textos).

**Criterio para decidir cada fila:** si mejora la claridad o la coherencia sin restar contraste, legibilidad ni tamaño de pulsación, se adopta; si necesita un ajuste de tamaño o contraste, se adapta; si lo contradice, se descarta. Los números de contraste de la columna "Por qué" están medidos con la fórmula de WCAG sobre los valores de la referencia.

| Elemento | En la referencia | Decisión | Nuestro valor | Por qué (una línea) |
|---|---|---|---|---|
| Escala de radios | 4 / 6 / 8 / 12 / 16 px y píldora | **Adaptamos** | 4 / 8 / 12 / 16 / 24 px y píldora (apartado 6.1) | Misma idea (pocos peldaños, nombrados por uso); un peldaño mayor porque nuestros controles miden 44-64 px y el radio debe ir a escala. |
| Escala de sombras | Tres niveles muy suaves, con tinta azul marino, más la malla como "nivel 3" | **Adoptamos** los tres niveles, **descartamos** la malla | `--elev-0` a `--elev-3`, tinta del azul marino del texto (apartado 6.2) | Sombras suaves y limpias dan jerarquía sin ruido; la malla no es una sombra sino decoración. |
| Escala de espaciado | Base de 8 px con 2 / 4 / 12 para ajustes | **Adoptamos** (ya la teníamos) y la completamos | Escala de 4 px más `--espacio-0` (2 px) y alias por función (apartado 6.3) | Pocos valores repetidos dan orden; los alias (`--separacion-tarjetas`) evitan escribir números sueltos. |
| Botones píldora | Radio 9999 px, relleno de 8 x 16 px (unos 34 px de alto) | **Adaptamos**: la forma sí, el tamaño no | Píldora, alto mínimo **44 px** (56 px los dos botones grandes), relleno lateral de 24 px (apartado 7.1) | Una píldora de 34 px incumple el objetivo táctil de 44 px; pulgar grande o pulso poco firme lo falla. |
| Un único botón primario por bloque | "Un botón relleno por banda" | **Adoptamos** (ya lo hacíamos) | Un solo primario por vista | Deja clarísimo qué hacer ahora. |
| Botón secundario | Blanco con borde del color primario | **Adoptamos** | Transparente, borde de 2 px primario (ya existía) | Se ve como botón sin competir con el primario. |
| Botón sobre fondo oscuro | Fondo marino fijo | **Descartamos** | - | No hay zonas oscuras fijas; el tema oscuro es automático y rehace todos los tokens. |
| Tarjetas | Blanco, filo de 1 px, radio 12 px, relleno de 32 px, sombra de nivel 1 | **Adaptamos** | Relleno `--color-superficie`, filo de 1 px, radio **16 px**, relleno de 16 / 24 px (32 px en el detalle), sombra `--elev-1` (apartado 7.4) | El filo y el relleno delimitan la tarjeta aunque la sombra no se vea (alto contraste); la sombra solo acompaña. |
| Tarjeta "destacada" oscura y tarjeta "crema" | Fondo marino con texto blanco; fondo crema | **Descartamos** | - | Aquí no hay planes ni "recomendados": una tarjeta que destaca por estética sugiere que un medicamento importa más que otro, y en información sanitaria nada debe parecerlo; el crema sería un color nuevo sin función. |
| Campo de texto | Radio 6 px, filo de 1 px de azul grisáceo claro, 40 px de alto | **Descartamos** forma y color; **adoptamos** la idea de que el foco cambie el borde | Borde de 2 px `--color-borde` (5,6:1), 64 px (buscador) / 56 px (chat), foco con anillo + borde primario | El filo de la referencia mide **1,8:1 sobre blanco** (mínimo 3:1 para controles) y 40 px es poco para dedos grandes. |
| Etiqueta ("pill tag") | Letra de 10 px en mayúsculas, texto `#4434d4` sobre `#b9b9f9` | **Adaptamos** la forma (píldora), **descartamos** tamaño y colores | Píldora de 16 px peso 600, con palabra + icono + borde; colores propios medidos | Ese par de colores mide **4,2:1** (no llega a 4,5:1) y 10 px es ilegible con baja visión. |
| **Peso 300** en titulares y cuerpo | Todo el texto en peso fino (300) | **Descartamos** | Cuerpo **400** como mínimo; titulares 600-800 (apartado "Escala tipográfica") | Ver "Por qué se descarta el peso 300" más abajo. |
| **Tracking negativo** | De -1,4 px a -0,2 px en titulares y -0,4 px en rótulos y cifras | **Descartamos** el agresivo | `0` en todo, también en el titular de portada | Ver "Por qué se descarta el tracking negativo" más abajo. |
| Números tabulares (`tnum`) | En cifras de dinero y tablas | **Adoptamos**, sin tracking negativo | `font-variant-numeric: tabular-nums` en fechas, recuentos y contadores (apartado 5) | Las cifras ocupan todas el mismo ancho: las fechas apiladas ("03/09/2026" sobre "05/11/2026") se alinean y se comparan de un vistazo. |
| Fuente propietaria y juego de variantes `ss01` | Fuente de pago, con variantes de letras | **Descartamos** | Fuentes del sistema (sin descargas) | Una descarga externa añade espera y envía datos a un tercero; las del sistema ya son las que la gente conoce. |
| Cuerpo de 15 px y letra "micro" de 10-11 px | Textos pequeños y finos | **Descartamos** | Cuerpo de 18 px; mínimo 14 px solo en etiquetas cortas | La lectura con baja visión y en mayores se pierde por debajo de 16 px. |
| Malla de degradado (cabecera de cada página) | Franja de color difuminado en el tercio superior | **Descartamos** | Fondos **planos** | Un degradado bajo texto impide garantizar el contraste en cada punto y añade peso; además, el protagonista de la portada es el buscador, no el fondo. |
| Color primario índigo y paleta de acentos | Índigo `#533afd`, rubí, magenta, limón | **Descartamos** (se conserva la paleta propia ya aprobada) | Azul eléctrico propio `#1F3FE0` (7,4:1) | El índigo mide 6,2:1 (pasa AA, no AAA); rubí 4,3:1 y limón sobre crema 4,0:1 no llegan ni a AA; y no se cambian colores ya aprobados sin motivo. |
| Texto secundario | Gris azulado `#64748d` a 13 px | **Descartamos** | `--color-texto-suave` `#44506F` (8,0:1) | Mide 4,75:1 sobre blanco y **4,49:1 sobre su fondo suave** (no llega a 4,5:1), con letra pequeña y fina. |
| Enlaces sin subrayado | Color primario, sin subrayado | **Descartamos** | Enlaces subrayados (apartado 10.1) | El color solo no basta para reconocer un enlace dentro de un texto. |
| Rejilla y contenedor | Contenedor de 1200 px; rejilla de 4 columnas de precios | **Adaptamos** | Contenedor de 1152 px (antes 960), listado en 2 columnas desde 1024 px | Solo hay un tipo de contenido (tarjetas de problema); se aprovecha el ancho con columnas y no alargando las líneas de texto, que siguen en 65 caracteres; "aire" grande solo alrededor del buscador (96 px). |
| Puntos de corte | 768 / 1024 / 1440 px | **Adaptamos** | 640 / 1024 px (ya definidos) | La mayoría de pantallas de móvil caben por debajo de 640 px; no hace falta un tercer salto. |
| Zonas táctiles | 40 px en formularios, 44 px en móvil | **Adaptamos** | 44 px siempre | Un mismo tamaño en todas las pantallas evita fallos con el pulgar. |
| Panel "dashboard" oscuro con maquetas | Capturas compuestas de producto con sombra | **Descartamos** | - | No hay panel de control. Si algún día se muestran cifras de `/api/resumen`, se usa una **tarjeta de cifra** normal: número en peso 800 con cifras tabulares, etiqueta debajo y las mismas reglas de tarjeta. |
| Barra de navegación sobre la malla | Barra flotante con logotipo y botón relleno | **Descartamos** | Cabecera sobria con dos enlaces | Menos elementos: la persona solo necesita volver al buscador o ir al asistente. |
| Pie de página | Texto gris de 13 px en cuatro columnas | **Adaptamos** | Un pie corto en `--color-texto-suave` de 14 px o más | Debe verse la fuente y la fecha de los datos (no es un pie de marketing). |

### Por qué se descarta el peso 300 (y el tracking negativo agresivo) en salud pública

**Peso 300 ("fino"):**
- **Legibilidad con baja visión.** Un trazo fino pierde contraste efectivo: la relación de contraste de WCAG se calcula con el color, pero el ojo percibe menos contraste cuanto menos grueso es el trazo. Un gris medido a 4,5:1 en peso 300 se lee peor que el mismo gris en peso 400.
- **Mayores y poca experiencia digital.** Es justo el público de esta web; el cuerpo en 18 px y peso 400 es una decisión de accesibilidad, no de estilo.
- **Pantallas y entornos reales.** Móviles con brillo bajo, sol directo y pantallas viejas "comen" los trazos finos. En un texto sobre la disponibilidad de un medicamento, leer mal una cifra o un nombre no es aceptable.
- **Fuentes del sistema.** Nuestra lista de fuentes del sistema acaba en Arial, que no tiene peso 300: el navegador salta a otro peso y el aspecto cambiaría según el aparato.
- **Consecuencia:** el cuerpo no baja nunca de 400, y el aspecto "firme y moderno" se obtiene con el contraste de **pesos de 600 a 800 en titulares**, no con trazo fino.

**Tracking negativo agresivo (letras muy juntas):**
- Juntar letras reduce el espacio entre ellas (en las referencias, hasta un 2,5 % del tamaño): las parejas "rn", "cl" o "il" se confunden y las cifras ("1" y "7") se pegan. En nombres de medicamentos y códigos, una confusión puede ser un error.
- Las personas con dislexia y con baja visión necesitan **más** espacio entre letras, no menos. WCAG 1.4.12 exige que la maqueta aguante que la persona lo amplíe; apretarlo de partida va en dirección contraria.
- A pesos grandes (800) las "aberturas" de letras como "e" o "a" ya son estrechas: apretar más las cierra.
- **Consecuencia:** tracking `0` en todo el texto, también en el titular de portada (36-60 px, peso 800). Decisión de la usuaria: se descarta del todo el espaciado negativo de la referencia (-0,025em), así que no hay ninguna excepción y `--espaciado-hero` vale `0`.

### Qué sale en su lugar: escala tipográfica

Fuente: la del sistema (`--fuente-base`). Cifras: `--numeros-tabulares`. Todas las medidas en `rem`.

| Rol | Tamaño | Peso | Interlineado | Tracking | Token(s) |
|---|---|---|---|---|---|
| Titular de portada (`<h1>`) | 36-60 px (fluido) | **800** | 1,1 | `0` | `--texto-hero`, `--peso-extra`, `--espaciado-hero` |
| `<h1>` del asistente | 40 px | **800** | 1,25 | 0 | `--texto-2xl`, `--peso-extra` |
| `<h1>` del detalle | 32 px | **700** | 1,25 | 0 | `--texto-xl`, `--peso-titulo` |
| Cifra destacada (si hay resumen) | 32-40 px | **800**, cifras tabulares | 1,1 | 0 | `--texto-xl`/`--texto-2xl`, `--numeros-tabulares` |
| `<h2>` de sección | 24 px | **700** | 1,25 | 0 | `--texto-lg`, `--peso-titulo` |
| `<h3>` título de tarjeta; etiqueta del campo | 20 px | **700** | 1,25 | 0 | `--texto-md`, `--peso-titulo` |
| Botón grande / botón | 20 px / 18 px | **700** / **600** | 1,25 | 0 | `--texto-md`, `--texto-base`, `--peso-etiqueta` |
| Chip de estado, de tipo y de recuento | 16 px | **600** | 1,25 | 0 | `--texto-sm`, `--peso-etiqueta` |
| Cuerpo de lectura | 18 px | **400** (mínimo permitido) | 1,6 | 0 | `--texto-base`, `--peso-cuerpo` |
| Texto secundario, ayudas, fechas | 16 px | **400** | 1,6 | 0 | `--texto-sm`, `--peso-cuerpo` |
| Etiqueta auxiliar corta (contador, "Fuentes") | 14 px | **400**; **600** si es un rótulo | 1,5 | 0 | `--texto-xs` |
| Código nacional | 16 px, monoespaciada | **400** | 1,6 | 0 | `--fuente-mono` |

Reglas: (1) nada de lectura por debajo de peso 400; (2) 14 px solo en etiquetas cortas; (3) el peso 800 es para titulares grandes y cifras destacadas (si todo es muy negrita, nada destaca); (4) jerarquía con **tamaño y peso a la vez**, nunca con gris claro.

---

## 2. Mapa de pantallas y flujo

```
 [Inicio / Buscador] --buscar--> [Listado de resultados] --elegir--> [Detalle]
        |                              ^                                |
        |                              |------ "Volver al listado" -----|
        +--> [Asistente (chatbot)] --"Ver detalle" en una fuente--> [Detalle]
```

- **Inicio y listado comparten página**: el buscador grande está arriba y los resultados debajo. Por qué: menos saltos entre pantallas y la persona ve de inmediato que su búsqueda ha funcionado. Antes de la primera búsqueda solo se ve el buscador (portada limpia); los resultados aparecen debajo.
- **Detalle** es una vista propia con su propia dirección (por ejemplo `#/problema/677012`, usando el `cn`). Por qué: así se puede compartir el enlace y el botón "Atrás" del navegador funciona como espera la gente.
- **Asistente** es una vista propia (`#/asistente`) con enlace en la cabecera (apartado 8.3). Desde sus respuestas se llega al mismo **Detalle** que desde el listado. Por qué: una sola pantalla de detalle para todos los caminos; lo que se ve ahí es lo oficial.

Flujo principal ("quiero saber si falta mi medicamento"):

1. Entra y ve, en mitad de la pantalla, un campo grande: "Buscar un medicamento", con dos ejemplos clicables debajo.
2. Escribe y pulsa **Buscar** (o Intro), o pulsa un ejemplo (ibuprofeno, amoxicilina) y la búsqueda se lanza sola.
3. Ve la lista con el estado de cada problema (Activo / Resuelto), la marca "Vencido" si corresponde, y las fechas.
4. Si lo desea, abre **"Más opciones"**, marca "Ocultar los vencidos" (o cambia el estado o el orden) y la lista se actualiza al momento.
5. Pulsa una tarjeta y ve el detalle: qué pasa, desde cuándo, hasta cuándo, observaciones.
6. Pulsa **Volver al listado** y conserva su búsqueda y sus filtros.

Por qué se conservan los filtros al volver: perder la selección obliga a repetirla y desorienta a quien no domina el navegador. Se consigue guardando búsqueda y filtros en la dirección (por ejemplo `#/?q=ibuprofeno&estado=activo&ocultar_vencidos=1`).

---

## 3. Estructura común de página

```
+----------------------------------------------------------+
| [Saltar al contenido]  (invisible hasta recibir foco)    |
+----------------------------------------------------------+
| CABECERA                                                 |
|  Problemas de suministro de medicamentos                 |
|  Datos de la AEMPS | [Buscador] [Asistente]              |
+----------------------------------------------------------+
| <main id="contenido">                                    |
|   ... contenido de la vista ...                          |
+----------------------------------------------------------+
| PIE                                                      |
|  Fuente: Agencia Española de Medicamentos y Productos    |
|  Sanitarios (AEMPS). Datos actualizados el 12/11/2026.   |
|  Esta web es informativa y no sustituye a su médico o    |
|  farmacéutico.                                           |
+----------------------------------------------------------+
```

Decisiones:
- **Enlace "Saltar al contenido"**: permite a quien navega con teclado evitar repetir la cabecera en cada página.
- **Landmarks** `<header>`, `<nav aria-label="Principal">`, `<main>`, `<footer>`: los lectores de pantalla permiten saltar entre ellos.
- **Aviso en el pie "no sustituye a su médico o farmacéutico"**: es información de salud y hay que evitar que se use como consejo médico.
- **Fecha de actualización visible**: la confianza en un dato sanitario depende de saber cuán reciente es. Sale de `ultima_importacion` (`/api/salud` o `/api/resumen`) o de `actualizado_en` (detalle).
- **Ancho máximo del contenido 1152 px** (`--ancho-contenido`, antes 960 px: en monitores de 1920 px sobraba la mitad de la pantalla): el contenedor va centrado (`margin-inline: auto`). La legibilidad no depende del contenedor sino de `--ancho-lectura` (65 caracteres), que limita cada párrafo; para llenar el ancho, desde 1024 px el listado va en 2 columnas y el detalle reparte "Fechas" y "Datos del medicamento" lado a lado.

---

## 4. Paleta de color

Todos los pares se han medido con la fórmula de contraste de WCAG. Mínimos exigidos: **4,5:1** para texto normal, **3:1** para texto grande (24 px o 19 px en negrita) y para bordes e iconos de controles.

### 4.1 Tema claro

| Token | Valor | Uso | Contraste | Por qué |
|---|---|---|---|---|
| `--color-fondo` | `#FFFFFF` | Fondo de página | - | "Mucho blanco": máximo contraste y aspecto limpio. |
| `--color-superficie` | `#F4F7FF` | Tarjetas de resultado | - | Blanco con un toque de azul: las tarjetas se distinguen del fondo sin bordes ni sombras fuertes. |
| `--color-realce` | `#EAF0FF` | Panel grande del buscador de la portada | - | Un tono más que la tarjeta: el buscador es la zona que más destaca de toda la web. |
| `--color-texto` | `#0E1A3A` | Texto principal | 17,1:1 sobre fondo; 16,0:1 sobre superficie; 15,0:1 sobre realce | Azul marino casi negro: cansa menos que `#000` y combina con el azul principal. |
| `--color-texto-suave` | `#44506F` | Fechas, ayudas | 8,0:1 / 7,5:1 / 7,0:1 | Pasa AAA (7:1) en las tres superficies; un gris más claro sería tentador pero ilegible. |
| `--color-borde` | `#5A6788` | Borde de campos, casillas y botones | 5,6:1 / 5,3:1 / 4,9:1 | Los controles necesitan 3:1 mínimo; se supera con margen para que se vean con baja visión (antes eran 4,4:1). |
| `--color-primario` | `#1F3FE0` | Botón "Buscar", enlaces, ejemplos | 7,4:1 sobre fondo; 6,9:1 sobre superficie; 6,5:1 sobre realce | **Azul eléctrico propio**: vivo, asociado a "pulsable" y a lo sanitario, y no coincide con ningún estado (rojo, verde, violeta, ámbar). |
| `--color-primario-hover` | `#1632B8` | Hover y foco | 9,6:1 con texto blanco | Más oscuro = respuesta visible al acercar el ratón. |
| `--color-primario-pulsado` | `#0F2490` | Botón primario mientras se pulsa (**nuevo en 2.2**) | 12,5:1 con texto blanco | Un escalón más oscuro que el hover: la persona nota que su pulsación se ha recibido. |
| `--color-primario-suave` | `#E4EAFF` | Relleno de los ejemplos clicables, del recuento de filtros y del hover del botón secundario | texto `#1632B8` encima: 8,0:1 | Relleno suave: se ve como botón sin competir con "Buscar". |

**Por qué azul eléctrico y no otro color vivo**: rojo, verde, violeta y ámbar ya significan algo (activo, resuelto, vencido, aviso); si el color principal coincidiera con uno, se confundiría "pulsar" con "estado". El azul es el que queda libre. **Cómo se eligió**: se probó un azul vivo que diera más de 7:1 con blanco (para ser vivo y a la vez AAA en texto) y se midió con un script; no se tomó de ninguna captura ni marca.

### 4.2 Estados (siempre fondo + texto + icono)

| Estado | Fondo | Texto | Contraste | Icono y texto visible |
|---|---|---|---|---|
| Activo (la AEMPS lo marca como activo) | `#FDECEC` | `#9B1C1C` | 7,1:1 (7,6:1 sobre la superficie de la tarjeta) | "! Activo" |
| Resuelto (la AEMPS lo marca como resuelto o ya no lo publica) | `#E6F4E7` | `#1B5E20` | 6,9:1 | "✓ Resuelto" |
| **Vencido** (su fecha de fin prevista ya pasó) | `#F1EAF8` | `#4C2A78` | 9,4:1 | Reloj + "Vencido", con borde discontinuo `#7A5BA6` (4,6:1) |
| Aviso | `#FFF3D6` | `#7A4A00` | 6,8:1 | "Aviso:" |
| Información | `#E5F0FB` | `#0B4F8A` | 7,3:1 | "Información:" |
| Error | `#FDECEC` | `#9B1C1C` | 7,1:1 | "Error:" |

**Borde sólido en los chips de estado (nuevo en 2.2).** Activo, resuelto, aviso, información y error llevan además un borde de 2 px del mismo color que su texto (`--estado-activo-borde`, etc., alias ya medidos: 6,8:1 o más sobre su fondo y 7,0:1 o más frente a la página). Así los tres estados tienen las **tres señales** que no dependen del color: palabra, icono y forma de borde (sólido para activo/resuelto, discontinuo para vencido). Por qué: en el modo de alto contraste de Windows los rellenos desaparecen y el borde permanece.

Por qué rojo/verde **y además** palabra e icono: rojo y verde son justo los colores que se confunden con el daltonismo más común; la palabra y el símbolo garantizan que el significado llega siempre. Por qué rojo oscuro y no rojo "chillón": el rojo brillante sobre fondo claro no llega a 4,5:1.

**Por qué el vencido es violeta y no otro color existente**:
- No puede ser rojo ni verde: ya significan "activo" y "resuelto", y `vencido` es un dato distinto que puede coincidir con "activo".
- No puede ser ámbar: el ámbar es el aviso de "datos desactualizados" de toda la web y se confundiría con él.
- El violeta oscuro es el que queda libre, se distingue de los otros tres también con las formas más comunes de daltonismo (cambia el tono y, sobre todo, la forma del borde), y llega a 9,4:1.

**Refuerzo que no depende del color** (obligatorio, los tres a la vez): (1) la palabra "Vencido"; (2) un icono de reloj; (3) borde discontinuo de 2 px (`--estado-vencido-borde-estilo`). Por qué tres: si falla la visión del color se lee la palabra, si falla la lectura del texto (poca experiencia) se reconoce el icono, y en modo de alto contraste de Windows, que sustituye los colores, el borde discontinuo sigue distinguiéndolo del resto.

### 4.3 Tema oscuro

Se activa solo con la preferencia del sistema (`prefers-color-scheme: dark`). Todos los pares siguen superando AA (medidos con script; ver comentarios en `tokens.css`).

| Token (oscuro) | Valor | Contraste |
|---|---|---|
| `--color-fondo` / `--color-superficie` / `--color-realce` | `#0B1124` / `#151D38` / `#1B2547` | - |
| `--color-texto` | `#EEF1FA` | 16,6:1 / 14,7:1 / 13,3:1 |
| `--color-texto-suave` | `#AEB8D4` | 9,5:1 / 8,4:1 / 7,6:1 |
| `--color-borde` | `#8391B5` | 6,0:1 / 5,3:1 / 4,8:1 |
| `--color-primario` | `#8EA6FF` | 8,1:1 / 7,2:1 / 6,5:1 |
| `--color-primario-pulsado` (nuevo 2.2) | `#CFDAFF` | 13,5:1 con el texto oscuro del botón |
| texto del botón (`--color-sobre-primario`) | `#0B1124` sobre `#8EA6FF` | 8,1:1 (10,8:1 en hover) |
| `--color-primario-suave-texto` sobre `--color-primario-suave` | `#B2C2FF` sobre `#222E5C` | 7,5:1 |
| Activo: `#FFB4B4` sobre `#3A1515` | | 9,6:1 |
| Resuelto: `#9FDDA3` sobre `#12301A` | | 9,1:1 |
| Vencido: `#DCC8F5` sobre `#2A1A40`; borde `#A98BD6` | | 10,3:1; borde 5,6:1 |

Por qué solo automático y sin botón: menos controles, menos código, y respeta lo que la persona ya eligió en su móvil u ordenador. Por qué incluirlo: lo necesita quien tiene sensibilidad a la luz y es muy barato con variables CSS.
Detalle: en oscuro el botón primario usa texto oscuro sobre azul claro, no texto blanco, para mantener 8,1:1.

### 4.4 Contrastes medidos para la versión 2.2

**Método.** Un script aplica la fórmula de WCAG 2.1: se pasa cada canal sRGB a luz lineal (`v/255`, y `v/12,92` si es ≤ 0,03928; si no, `((v+0,055)/1,055)^2,4`), la luminancia es `L = 0,2126 R + 0,7152 G + 0,0722 B` y el contraste es `(L claro + 0,05) / (L oscuro + 0,05)`. Se midieron **78 pares en tema claro y 78 en oscuro (156 en total)**: texto sobre cada fondo, bordes de controles, anillo de foco, botones en todos sus estados, chips, cajas de estado, tarjetas, burbujas del asistente y el fondo bajo cada sombra.

**Mínimos exigidos.** 4,5:1 texto normal (AA); 7:1 donde el diseño ya prometía AAA (texto principal y texto suave sobre fondo, superficie y realce); 3:1 bordes de controles, anillo de foco y bordes de chips.

**Resultado: los 156 pares cumplen.** Los valores más bajos de cada grupo:

| Grupo | Peor caso en claro | Peor caso en oscuro | Mínimo |
|---|---|---|---|
| Texto principal (AAA) | 15,0:1 (sobre realce) | 13,3:1 (sobre realce) | 7:1 |
| Texto suave (AAA) | 7,0:1 (sobre realce) | 7,6:1 (sobre realce) | 7:1 |
| Enlaces y primario como texto | 6,5:1 (sobre realce) | 6,5:1 (sobre realce) | 4,5:1 |
| Texto del botón primario (normal, hover, pulsado) | 7,4:1 | 8,1:1 | 4,5:1 |
| Texto de los seis estados sobre su fondo | 6,8:1 (aviso) | 9,1:1 | 4,5:1 |
| Bordes de controles (campo, casilla, botón, chip) | 4,9:1 (sobre realce) | 4,8:1 (sobre realce) | 3:1 |
| Anillo de foco | 7,4:1 (halo sobre botón) | 6,5:1 (sobre realce) | 3:1 |
| Bordes de chips de estado | 4,6:1 (vencido sobre su fondo) | 5,6:1 (vencido sobre su fondo) | 3:1 |
| Chat (burbujas, aviso, fuente) | 5,6:1 (borde del asistente) | 6,0:1 | 3:1 / 4,5:1 |
| Texto sobre el fondo **bajo la sombra** (peor caso, todas las capas apiladas) | 5,0:1 (enlace bajo la sombra del buscador) | 8,7:1 | 4,5:1 |

**Colores y sombras nuevos de la 2.2** (los únicos que no existían): `--color-primario-pulsado` (`#0F2490` en claro, 12,5:1 con el texto blanco; `#CFDAFF` en oscuro, 13,5:1 con el texto oscuro) y las sombras. **Las sombras no cambian ningún color de texto**: el texto va siempre sobre el relleno de su tarjeta, no sobre la sombra. Aun así se midió el peor caso (texto colocado justo junto a una tarjeta, sobre el fondo ensombrecido con todas las capas a su máxima opacidad): claro `#CFD4EE` bajo el buscador (texto suave 5,5:1, borde de control 3,8:1) y oscuro `#04060B` (texto suave 10,2:1). Los bordes de chips (`--estado-*-borde`) son alias del color de texto del estado, así que heredan su contraste.

**Lo que no se exige y se dice claramente.** El filo fino de las tarjetas y del panel (`--color-borde-suave`) mide solo 1,2-1,3:1 contra su entorno: es **decorativo** (WCAG 1.4.11 pide 3:1 solo para componentes que se necesitan para reconocer un control o un estado). La tarjeta se reconoce por su contenido (título enlazado, etiquetas) y por su relleno; el control real es el enlace del título, con foco de 7,4:1 o más. Si la usuaria prefiriera un filo más visible, bastaría usar `--color-borde` (4,9:1) en `--tarjeta-borde`: decisión por confirmar.

Nota sobre el foco: el anillo de foco (`#1632B8` en claro) se compara con el fondo (9,6:1), no con el botón azul, porque entre ambos hay un halo de 2 px del color de fondo (`--foco-halo`); por eso el anillo se ve también alrededor del botón "Buscar" (halo blanco sobre el azul del botón: 7,4:1).

**Tabla completa** (claro / oscuro; "sobre" indica el fondo):

| Grupo | Par (texto o borde sobre fondo) | Claro | Oscuro | Mínimo | Resultado |
|---|---|---|---|---|---|
| Texto | Texto principal sobre fondo | 17,1:1 | 16,6:1 | 7,0:1 | cumple |
| Texto | Texto suave sobre fondo | 8,0:1 | 9,5:1 | 7,0:1 | cumple |
| Texto | Enlace/primario sobre fondo | 7,4:1 | 8,1:1 | 4,5:1 | cumple |
| Control | Borde de control sobre fondo | 5,6:1 | 6,0:1 | 3,0:1 | cumple |
| Foco | Anillo de foco sobre fondo | 9,6:1 | 8,1:1 | 3,0:1 | cumple |
| Texto | Texto principal sobre sup | 16,0:1 | 14,7:1 | 7,0:1 | cumple |
| Texto | Texto suave sobre sup | 7,5:1 | 8,4:1 | 7,0:1 | cumple |
| Texto | Enlace/primario sobre sup | 6,9:1 | 7,2:1 | 4,5:1 | cumple |
| Control | Borde de control sobre sup | 5,3:1 | 5,3:1 | 3,0:1 | cumple |
| Foco | Anillo de foco sobre sup | 9,0:1 | 7,2:1 | 3,0:1 | cumple |
| Texto | Texto principal sobre realce | 15,0:1 | 13,3:1 | 7,0:1 | cumple |
| Texto | Texto suave sobre realce | 7,0:1 | 7,6:1 | 7,0:1 | cumple |
| Texto | Enlace/primario sobre realce | 6,5:1 | 6,5:1 | 4,5:1 | cumple |
| Control | Borde de control sobre realce | 4,9:1 | 4,8:1 | 3,0:1 | cumple |
| Foco | Anillo de foco sobre realce | 8,4:1 | 6,5:1 | 3,0:1 | cumple |
| Texto | Primario-hover (texto/enlace) sobre fondo | 9,6:1 | 10,8:1 | 4,5:1 | cumple |
| Botón | Primario: texto sobre fondo normal | 7,4:1 | 8,1:1 | 4,5:1 | cumple |
| Botón | Primario: texto sobre hover | 9,6:1 | 10,8:1 | 4,5:1 | cumple |
| Botón | Primario: texto sobre pulsado (NUEVO) | 12,5:1 | 13,5:1 | 4,5:1 | cumple |
| Botón | Primario: borde/fondo normal sobre realce (3:1) | 6,5:1 | 6,5:1 | 3,0:1 | cumple |
| Botón | Secundario: texto primario sobre fondo | 7,4:1 | 8,1:1 | 4,5:1 | cumple |
| Botón | Secundario hover: texto sobre primario-suave | 8,0:1 | 7,5:1 | 4,5:1 | cumple |
| Botón | Secundario hover: borde primario sobre primario-suave | 6,2:1 | 5,6:1 | 3,0:1 | cumple |
| Botón | Secundario pulsado: borde hover sobre primario-suave | 8,0:1 | 7,5:1 | 3,0:1 | cumple |
| Botón | Deshabilitado: texto suave sobre realce | 7,0:1 | 7,6:1 | 4,5:1 | cumple |
| Botón | Texto-botón: texto primario sobre fondo | 7,4:1 | 8,1:1 | 4,5:1 | cumple |
| Foco | Foco: anillo sobre halo (halo = fondo) | 9,6:1 | 8,1:1 | 3,0:1 | cumple |
| Foco | Halo (fondo) sobre botón primario (separa anillo) | 7,4:1 | 8,1:1 | 3,0:1 | cumple |
| Chip | Ejemplo: texto sobre primario-suave | 8,0:1 | 7,5:1 | 4,5:1 | cumple |
| Chip | Ejemplo: borde primario sobre realce (3:1) | 6,5:1 | 6,5:1 | 3,0:1 | cumple |
| Chip | Recuento filtros: texto sobre primario-suave | 8,0:1 | 7,5:1 | 4,5:1 | cumple |
| Estado | Activo: texto sobre su fondo | 7,1:1 | 9,6:1 | 4,5:1 | cumple |
| Estado | Resuelto: texto sobre su fondo | 6,9:1 | 9,1:1 | 4,5:1 | cumple |
| Estado | Vencido: texto sobre su fondo | 9,4:1 | 10,3:1 | 4,5:1 | cumple |
| Estado | Aviso: texto sobre su fondo | 6,8:1 | 10,3:1 | 4,5:1 | cumple |
| Estado | Información: texto sobre su fondo | 7,3:1 | 9,0:1 | 4,5:1 | cumple |
| Estado | Error: texto sobre su fondo | 7,1:1 | 9,6:1 | 4,5:1 | cumple |
| Estado | Activo: borde (=texto) sobre fondo de página (3:1) | 8,2:1 | 11,1:1 | 3,0:1 | cumple |
| Estado | Activo: borde (=texto) sobre superficie (3:1) | 7,6:1 | 9,8:1 | 3,0:1 | cumple |
| Estado | Resuelto: borde (=texto) sobre fondo de página (3:1) | 7,9:1 | 11,9:1 | 3,0:1 | cumple |
| Estado | Resuelto: borde (=texto) sobre superficie (3:1) | 7,3:1 | 10,6:1 | 3,0:1 | cumple |
| Estado | Error: borde (=texto) sobre fondo de página (3:1) | 8,2:1 | 11,1:1 | 3,0:1 | cumple |
| Estado | Error: borde (=texto) sobre superficie (3:1) | 7,6:1 | 9,8:1 | 3,0:1 | cumple |
| Estado | Aviso: borde (=texto) sobre fondo de página (3:1) | 7,5:1 | 13,9:1 | 3,0:1 | cumple |
| Estado | Aviso: borde (=texto) sobre superficie (3:1) | 7,0:1 | 12,3:1 | 3,0:1 | cumple |
| Estado | Información: borde (=texto) sobre fondo de página (3:1) | 8,4:1 | 11,7:1 | 3,0:1 | cumple |
| Estado | Información: borde (=texto) sobre superficie (3:1) | 7,8:1 | 10,3:1 | 3,0:1 | cumple |
| Estado | Activo: texto sobre superficie de tarjeta | 7,6:1 | 9,8:1 | 4,5:1 | cumple |
| Estado | Vencido: borde discontinuo sobre su fondo (3:1) | 4,6:1 | 5,6:1 | 3,0:1 | cumple |
| Estado | Vencido: borde discontinuo sobre fondo de página | 5,4:1 | 6,6:1 | 3,0:1 | cumple |
| Estado | Vencido: borde discontinuo sobre superficie | 5,1:1 | 5,8:1 | 3,0:1 | cumple |
| Tipo | Chip Tipo N: texto sobre superficie | 16,0:1 | 14,7:1 | 4,5:1 | cumple |
| Tipo | Chip Tipo N: borde sobre superficie (3:1) | 5,3:1 | 5,3:1 | 3,0:1 | cumple |
| Tarjeta | Título (primario) sobre superficie de tarjeta | 6,9:1 | 7,2:1 | 4,5:1 | cumple |
| Tarjeta | Hover: borde primario sobre superficie (3:1) | 6,9:1 | 7,2:1 | 3,0:1 | cumple |
| Tarjeta | Detalle: texto sobre fondo (tarjeta blanca) | 17,1:1 | 16,6:1 | 4,5:1 | cumple |
| Tarjeta | Fuente del asistente: enlace sobre fondo | 7,4:1 | 8,1:1 | 4,5:1 | cumple |
| Tarjeta | Fuente: texto suave sobre fondo | 8,0:1 | 9,5:1 | 4,5:1 | cumple |
| Chat | Burbuja usuaria: texto sobre primario-suave | 14,3:1 | 11,5:1 | 4,5:1 | cumple |
| Chat | Burbuja usuaria: texto suave sobre primario-suave | 6,7:1 | 6,6:1 | 4,5:1 | cumple |
| Chat | Burbuja usuaria: borde primario sobre fondo (3:1) | 7,4:1 | 8,1:1 | 3,0:1 | cumple |
| Chat | Burbuja asistente: texto sobre superficie | 16,0:1 | 14,7:1 | 4,5:1 | cumple |
| Chat | Burbuja asistente: enlace sobre superficie | 6,9:1 | 7,2:1 | 4,5:1 | cumple |
| Chat | Burbuja asistente: borde sobre fondo (3:1) | 5,6:1 | 6,0:1 | 3,0:1 | cumple |
| Chat | Aviso permanente: texto sobre realce | 15,0:1 | 13,3:1 | 4,5:1 | cumple |
| Chat | Aviso permanente: borde izq. primario sobre realce (3:1) | 6,5:1 | 6,5:1 | 3,0:1 | cumple |
| Sombra | texto suave sobre fondo ensombrecido (elev-1 al máximo) | 6,8:1 | 10,0:1 | 4,5:1 | cumple |
| Sombra | texto sobre fondo ensombrecido (elev-1 al máximo) | 14,6:1 | 17,6:1 | 4,5:1 | cumple |
| Sombra | enlace primario sobre fondo ensombrecido (elev-1 al máximo) | 6,3:1 | 8,6:1 | 4,5:1 | cumple |
| Sombra | borde de control sobre fondo ensombrecido (elev-1 al máximo) | 4,8:1 | 6,3:1 | 3,0:1 | cumple |
| Sombra | texto suave sobre fondo ensombrecido (elev-2 al máximo) | 6,3:1 | 10,2:1 | 4,5:1 | cumple |
| Sombra | texto sobre fondo ensombrecido (elev-2 al máximo) | 13,6:1 | 17,9:1 | 4,5:1 | cumple |
| Sombra | enlace primario sobre fondo ensombrecido (elev-2 al máximo) | 5,8:1 | 8,7:1 | 4,5:1 | cumple |
| Sombra | borde de control sobre fondo ensombrecido (elev-2 al máximo) | 4,5:1 | 6,4:1 | 3,0:1 | cumple |
| Sombra | texto suave sobre fondo ensombrecido (elev-3 buscador al máximo) | 5,5:1 | 10,2:1 | 4,5:1 | cumple |
| Sombra | texto sobre fondo ensombrecido (elev-3 buscador al máximo) | 11,7:1 | 18,0:1 | 4,5:1 | cumple |
| Sombra | enlace primario sobre fondo ensombrecido (elev-3 buscador al máximo) | 5,0:1 | 8,7:1 | 4,5:1 | cumple |
| Sombra | borde de control sobre fondo ensombrecido (elev-3 buscador al máximo) | 3,8:1 | 6,4:1 | 3,0:1 | cumple |

---

## 5. Tipografía

| Decisión | Valor | Por qué |
|---|---|---|
| Familia | Fuentes del sistema (`system-ui`...) | Cero descargas, carga instantánea, y son las fuentes a las que cada persona ya está acostumbrada. Sin dependencia de servidores externos (privacidad). |
| Tamaño base | **18 px** (`1.125rem`) | Mayor que los 16 px habituales: mejora la lectura para gente mayor o con baja visión. |
| Unidades | `rem`, nunca `px` en texto | Si la persona agranda la letra en su navegador, la web respeta su elección. |
| Escala | 14 / 16 / 18 / 20 / 24 / 32 / 40 px, y el titular de portada | Pocos tamaños bien diferenciados; evita decisiones arbitrarias. |
| **Titular de portada** (`--texto-hero`) | `clamp(2.25rem, 1.5rem + 3.5vw, 3.75rem)`: de 36 px en móvil a 60 px en escritorio, peso **800**, interlineado 1,1, espaciado entre letras `0` (antes `-0.02em`) | Titulares grandes y firmes (el estilo pedido) sin descargar fuentes. Mínimo y máximo en `rem`: si la persona agranda la letra o hace zoom al 200 %, el titular crece también. |
| Peso de titulares | 800 en los titulares grandes (portada y asistente) y en las cifras destacadas; 700 en el `<h1>` del detalle, los `<h2>` y los títulos de tarjeta; 600 en botones, chips y rótulos | Jerarquía clara con el peso, sin abusar: si todo es muy negrita, nada destaca. Escala completa en "Referencia Stripe > Escala tipográfica". |
| Texto mínimo | 14 px, solo etiquetas cortas | Nada de lectura larga por debajo de 16 px. |
| Interlineado | 1,6 en texto, 1,25 en títulos | Espacio entre líneas que facilita no perderse al leer. |
| Ancho de línea | máx. 65 caracteres (`--ancho-lectura`) | Es el rango donde la lectura es más cómoda. |
| Pesos | **400 es el mínimo** (nunca 300); 600 semi, 700 negrita, 800 extra | Jerarquía con peso además de tamaño; el trazo fino se lee mal con baja visión (ver "Por qué se descarta el peso 300"). |
| Espaciado entre letras | `0` en todo el texto, sin excepciones | Letras juntas confunden "rn"/"m" y las cifras; la dislexia y la baja visión piden más espacio, no menos. |
| Números tabulares | `font-variant-numeric: tabular-nums` (`--numeros-tabulares`) en fechas ("Desde", "Fin previsto", "Última actualización"), recuentos ("12 problemas encontrados", "2 filtros activos"), "Página 2 de 5" y "0 de 300 caracteres" | Las cifras ocupan el mismo ancho: las fechas apiladas se alinean y los contadores no "bailan" al cambiar. Si una fuente no tiene cifras tabulares, no pasa nada: se ve como antes. No se aplica a títulos ni a nombres de medicamento. |
| Códigos (CN) | Fuente monoespaciada (ya tiene cifras de ancho fijo, no necesita `tabular-nums`) | Se distinguen bien los dígitos. |
| Alineación | A la izquierda; nunca justificado | El texto justificado crea espacios irregulares que dificultan la lectura. |

La escala completa (rol, tamaño, peso, interlineado y espaciado) está en la sección "Referencia Stripe > Escala tipográfica".

Jerarquía de títulos: un único `<h1>` por vista (titular grande en la portada, 32 px en el detalle), `<h2>` para secciones (24 px), `<h3>` para tarjetas (20 px). No saltar niveles. Por qué: es cómo los lectores de pantalla construyen el "índice" de la página.

---

## 6. Espaciado y forma

El sistema de "forma" (radios, sombras, espaciado) sigue la estructura de tokens de la referencia de la usuaria (ver "Referencia Stripe"), con tamaños propios. Por qué un sistema y no valores sueltos: cada componente elige un peldaño de la escala y todo queda coherente; si mañana se quiere "más redondo", se cambia un token.

### 6.1 Escala de radios

| Token | Valor | Dónde se usa | Por qué |
|---|---|---|---|
| `--radio-xs` | 4 px | La esquina "de quien habla" de las burbujas del asistente (`--chat-radio-esquina`) | Una esquina casi recta junto a esquinas redondas es una forma distinta: sirve para saber quién habla sin depender del color. |
| `--radio-sm` | 8 px | Casilla de verificación y detalles pequeños | Un cuadrado de 24 px con 8 px de radio sigue pareciendo casilla, no círculo. |
| `--radio-md` | 12 px | Campo de mensaje del asistente, selector "Ordenar por", cajas de aviso/error/información, tarjeta de fuente y todo lo que va dentro de una tarjeta o burbuja, contenido de "Más opciones" | Radio medio para cajas rectangulares: se nota amable sin parecer botón. |
| `--radio-lg` | **16 px** (antes 20) | Tarjetas de resultado, tarjeta de detalle, tarjeta de bienvenida y burbujas del asistente | Tarjetas suaves pero con más sitio útil para el texto en las esquinas. |
| `--radio-xl` | **24 px** (antes 28) | Panel grande del buscador de la portada | El panel es lo más grande de la web: lleva el radio mayor, y es siempre mayor que lo que contiene. |
| `--radio-pildora` | 999 px (píldora) | Todos los botones, el campo y el botón del buscador, los ejemplos clicables, los chips (estado, tipo, recuento) y el botón de texto | La píldora dice "se pulsa" (o "es una etiqueta corta"); las cajas rectangulares nunca son píldora, así la forma enseña qué es qué. |

Regla de anidado: lo que va dentro de una caja lleva un radio **igual o menor** que la caja (la fuente de 12 px dentro de una burbuja de 16 px; el campo píldora dentro del panel de 24 px). Por qué: si el interior fuera más redondo que el exterior, las esquinas se verían desiguales.

### 6.2 Escala de sombras (elevaciones)

Las sombras usan la tinta del azul marino del texto (no negro puro) con poca opacidad y dos capas (una difusa y otra de contacto): se ven limpias y nunca "sucias". **Ninguna sombra es el único indicador de nada**: cada nivel se acompaña de relleno y filo propios. Por qué: las sombras desaparecen en el modo de alto contraste de Windows, con brillo bajo y en modo ahorro; el relleno y el filo no.

| Nivel | Token | Claro | Oscuro | Se usa en | Qué más lo indica (sin sombra) |
|---|---|---|---|---|---|
| 0 | `--elev-0` | ninguna | ninguna | Campos, chips, burbujas del asistente, aviso permanente, tarjeta de fuente, cajas de aviso | Su borde de 1 o 2 px y su relleno |
| 1 | `--elev-1` | `0 1px 3px rgba(14,26,58,.08)` | `0 1px 3px rgba(0,0,0,.45)` | Tarjetas de resultado y de detalle, bienvenida del asistente (en reposo) | Relleno `--color-superficie` (o blanco con filo), filo de 1 px, esquinas de 16 px |
| 2 | `--elev-2` | `0 8px 24px rgba(14,26,58,.08), 0 2px 6px rgba(14,26,58,.04)` | `0 8px 24px rgba(0,0,0,.45), 0 2px 6px rgba(0,0,0,.30)` | Tarjeta de resultado con el ratón encima | **El borde pasa a azul primario** (6,9:1); el cambio no depende de la sombra |
| 3 | `--elev-3` | `0 12px 32px rgba(31,63,224,.16), 0 2px 6px rgba(14,26,58,.06)` | `0 12px 32px rgba(0,0,0,.55), 0 2px 6px rgba(0,0,0,.30)` | Solo el panel del buscador de la portada | Relleno `--color-realce`, filo de 1 px y el campo con borde de 2 px |

- Nombres antiguos conservados: `--sombra-sm` y `--sombra-md` apuntan a `--elev-1`, `--sombra-lg` a `--elev-3`. El frontend actual sigue funcionando.
- En el tema oscuro, la sombra negra casi no se ve sobre un fondo ya oscuro; la elevación la da sobre todo la superficie más clara (`--color-superficie` frente a `--color-fondo`). Por eso las sombras oscuras son más intensas y, aun así, nunca son la única señal.
- Sin sombras de texto, sin resplandores y sin sombras de color distinto del azul del buscador. El foco no usa sombras para indicarse (usa el contorno de 3 px con halo, apartado 10.2).
- El hover de la tarjeta **no mueve** nada (sin elevarse ni desplazarse): solo cambian borde y sombra. Por qué: un cambio de tamaño o posición mueve el texto y marea, y con `prefers-reduced-motion` habría que quitarlo.

### 6.3 Escala de espaciado

Escala de 4 px (1 rem = 16 px) más un peldaño de 2 px para ajustes finos. Por qué: pocos valores repetidos dan un aspecto ordenado y evitan el "porque sí 13 px".

| Token | Valor | Uso |
|---|---|---|
| `--espacio-0` (nuevo) | 2 px | Separar un icono de su texto; ajustes finos |
| `--espacio-1` | 4 px | Hueco de 4 px entre el botón "Buscar" y el borde del campo; relleno vertical de un chip |
| `--espacio-2` | 8 px | **Separación mínima entre controles pulsables vecinos**; hueco entre dos chips |
| `--espacio-3` | 12 px | Relleno lateral de un chip; relleno de la tarjeta de fuente |
| `--espacio-4` | 16 px | Relleno de las tarjetas en móvil; separación entre tarjetas (`--separacion-tarjetas`) |
| `--espacio-5` | 24 px | Relleno de las tarjetas desde 640 px; relleno lateral de los botones (`--boton-padding-x`) |
| `--espacio-6` | 32 px | Relleno de la tarjeta de detalle; relleno lateral de los botones grandes |
| `--espacio-7` | 48 px | Separación entre secciones de una vista (`--separacion-secciones`) |
| `--espacio-8` | 64 px | Aire alrededor de bloques grandes |
| `--espacio-9` | 96 px | Aire sobre y bajo el buscador de la portada |

- **Objetivo táctil mínimo 44 x 44 px** (`--objetivo-minimo`). Por qué: dedos grandes o temblor de pulso necesitan blancos amplios (WCAG recomienda 44).
- **Bordes**: 2 px en controles (`--borde-grosor`), 1 px en el filo decorativo de tarjetas y paneles (`--borde-fino`). Por qué: 1 px desaparece en un control con baja visión, pero en un filo de tarjeta solo acompaña.
- **Agrupar por proximidad**: entre elementos de un mismo bloque, 8-16 px; entre bloques, 32-48 px; alrededor del buscador, hasta 96 px. Por qué: lo que va junto se ve junto, y el buscador respira: es lo único importante de la portada.

---

## 7. Componentes

### 7.1 Botón (píldora)

Tres variantes, todas con **forma de píldora** (`--boton-radio`) y alto mínimo de **44 px** (`--boton-alto`); nunca se baja de 44 px aunque la píldora "pida" ser más baja. Por qué: la forma de píldora es la que la usuaria quiere (amable, "se pulsa"), pero el tamaño lo manda la accesibilidad.

| Variante | Cuándo | Aspecto |
|---|---|---|
| **Primario** ("Buscar", "Enviar", "Intentar de nuevo") | La acción principal; **uno por vista** | Relleno `--color-primario`, texto `--color-sobre-primario`, sin borde visible (el borde es del mismo color) |
| **Secundario** ("Volver al listado", "Quitar filtros", "Ver las N restantes", "Borrar la conversación") | Acciones de apoyo | Fondo transparente, borde de 2 px `--color-primario`, texto `--color-primario` |
| **Texto** ("Ver todos los problemas activos", "Más opciones") | Acciones discretas que no deben competir con el buscador | Sin borde ni relleno, texto `--color-primario` **subrayado**, relleno lateral de 16 px para que la zona pulsable sea de 44 px de alto |

Tamaños: **normal** (44 px de alto, texto de 18 px peso 600, relleno lateral de 24 px) y **grande** (56 px de alto, texto de 20 px peso 700, relleno lateral de 32 px; solo "Buscar" y "Enviar"). Icono y texto separados 8 px. En móvil el botón grande ocupa todo el ancho.

Estados (todos con el mismo anillo de foco de 10.2):

| Estado | Primario | Secundario | Texto |
|---|---|---|---|
| Normal | Relleno `--color-primario` | Borde y texto `--color-primario` | Texto `--color-primario` subrayado |
| Hover (ratón encima) | Relleno `--color-primario-hover` | Relleno `--boton-texto-fondo-hover` y texto `--color-primario-suave-texto` | Relleno `--boton-texto-fondo-hover` |
| Pulsado | Relleno `--color-primario-pulsado` y bajada de 1 px (`translateY(1px)`; sin ella con `prefers-reduced-motion`) | Borde `--color-primario-hover` y relleno suave | Relleno suave y texto `--color-primario-hover` |
| Foco (teclado) | Anillo de 3 px con halo | Igual | Igual |
| Deshabilitado o enviando (`aria-disabled="true"`) | Relleno `--color-realce`, texto `--color-texto-suave` (7,0:1), borde de 2 px `--color-borde-suave`, cursor `not-allowed` | Igual | Texto `--color-texto-suave`, sin subrayado de enlace |

- Por qué hover y pulsado distintos: el hover dice "esto es pulsable"; el pulsado dice "le he oído". Sin el segundo, quien tiene el pulso lento no sabe si ha pulsado.
- Por qué el deshabilitado sigue legible (7,0:1 y no un gris tenue): un botón "Buscando..." debe poder leerse; el texto explica el motivo.
- Por qué no hay sombra en los botones: son controles planos; el relleno o el borde ya los delimitan.
- Por qué un único primario por vista: deja claro "qué hago ahora"; las etiquetas son verbos ("Buscar"), no "Aceptar" ni "OK".
- Se usa siempre el elemento `<button>` (acción) o `<a>` (navegación), nunca un `<div>` clicable.

### 7.2 Buscador grande, ejemplos y "Más opciones"

El buscador es **el protagonista de la portada**: grande, centrado, en un panel de color suave (`--color-realce`) con el titular encima. Los filtros no compiten con él: van dentro de un bloque plegable.

#### 7.2.1 Wireframe (escritorio, antes de buscar)

```
+------------------------------------------------------------------+
| Problemas de suministro de medicamentos          [Asistente]     |  <- cabecera sobria, sin logotipos
+------------------------------------------------------------------+
|                                                                  |
|        ¿Falta algún medicamento?                  <- h1 grande,  |
|                                                      peso 800,   |
|        Consulte los problemas de suministro          centrado    |
|        comunicados por la AEMPS.                                 |
|                                                                  |
|   +----------------------------------------------------------+   |
|   |  Buscar un medicamento                 <- label visible  |   |  panel
|   |  Escriba el nombre o parte del nombre.   <- ayuda        |   |  realce,
|   |                                                          |   |  radio 24
|   |  ( [lupa]  _____________________________  [  Buscar  ] )  |   |
|   |        campo en píldora, 64 px de alto, botón integrado  |   |
|   |                                                          |   |
|   |  Pruebe con:  ( ibuprofeno )  ( amoxicilina )            |   |  ejemplos
|   |                                                          |   |
|   |  [ v Más opciones ]                                      |   |  plegable
|   +----------------------------------------------------------+   |
|                                                                  |
+------------------------------------------------------------------+
| (aquí aparecerán los resultados)                                 |
+------------------------------------------------------------------+
```

Con "Más opciones" abierto (y dos filtros activos):

```
|   [ ^ Más opciones  (2 filtros activos) ]      [ Quitar filtros ]|
|   +----------------------------------------------------------+   |
|   | Estado   (o) Activos  ( ) Resueltos  ( ) Todos           |   |
|   | [x] Ocultar los vencidos                                 |   |
|   |     Oculta los problemas cuya fecha de fin prevista ya...|   |
|   | Ordenar por  [ Inicio más reciente primero  v ]          |   |
|   +----------------------------------------------------------+   |
```

En móvil (< 640 px) el campo ocupa todo el ancho, el botón "Buscar" va **debajo**, también a todo el ancho (56 px de alto), y los ejemplos pasan a una columna si no caben.

#### 7.2.2 Piezas del buscador

| Pieza | Decisión | Por qué |
|---|---|---|
| Etiqueta | `<label for>` **visible** arriba del campo: "Buscar un medicamento", 20 px, peso 700 | El `placeholder` desaparece al escribir y suele tener bajo contraste; una etiqueta visible dice qué hacer incluso antes de pulsar. |
| Ayuda | Párrafo bajo la etiqueta, enlazado con `aria-describedby`: "Escriba el nombre o parte del nombre." | El ejemplo concreto ya lo dan los botones de ejemplo; así no se repite. |
| Campo | `<input type="search" id="campo-busqueda" name="q" autocomplete="off">` de **64 px** de alto (`--buscador-alto`), forma de píldora, borde de 2 px `--color-borde` (5,6:1 sobre blanco, 4,9:1 sobre el panel), texto de 20 px, sin `placeholder` | Grande e imposible de no ver: es lo que pidió la usuaria. Sin `placeholder` porque la etiqueta y la ayuda ya están. |
| Icono de lupa | SVG propio dentro del campo, a la izquierda, `aria-hidden="true"` | Refuerza "aquí se busca" para quien reconoce el icono más que el texto; es decorativo porque la etiqueta ya lo dice. |
| Botón | `<button type="submit" class="boton boton--grande">Buscar</button>`: fondo `--color-primario`, texto blanco 20 px peso 700, 56 px de alto como mínimo, forma de píldora, **dentro** del campo visual (a la derecha) en pantallas medianas y grandes | Una sola acción primaria, con verbo ("Buscar", no "Enviar"), que contrasta con todo lo demás (azul vivo sobre panel claro). |
| Ejemplos | Texto "Pruebe con:" y lista `<ul>` de **botones** (`<button type="button">`) "ibuprofeno" y "amoxicilina": píldoras con fondo `--ejemplo-fondo`, texto `--ejemplo-texto` y borde 2 px `--ejemplo-borde`, mínimo 44 px de alto | Quien no sabe qué escribir (o no quiere teclear) lo prueba con un toque. Son botones, no enlaces, porque ejecutan una acción en la misma página. Con borde y relleno se reconocen como pulsables sin depender del subrayado. |
| Panel y sombra | Panel `--color-realce` con radio de 24 px (`--buscador-panel-radio`), filo de 1 px `--buscador-panel-borde` y sombra `--elev-3` (azulada), relleno de 24 px en móvil y 32 px desde 640 px | Eleva el buscador por encima del resto; la delimitación real la dan el relleno y el filo, no la sombra. |

#### 7.2.1b Cómo se ve el buscador con la nueva forma (2.2)

El buscador sigue siendo lo más grande y lo único con color de la portada; solo cambia la **forma**, no el comportamiento ni la accesibilidad (7.2.3 a 7.2.6 no cambian).

- **Panel:** esquinas de 24 px (antes 28), fondo plano `--color-realce`, filo fino y sombra azulada suave. Por qué: sigue siendo la zona que más destaca, sin degradado.
- **Campo:** píldora blanca (`--color-fondo`) de 64 px dentro del panel, con borde de 2 px `--color-borde` (4,9:1 sobre el panel) y la lupa a la izquierda.
- **Botón "Buscar":** píldora de 56 px azul **dentro** del campo, a 4 px del borde (`--buscador-boton-alto` dentro de `--buscador-alto`): dos píldoras concéntricas. Por qué: una sola forma que se entiende al primer vistazo ("escribo aquí y pulso aquí"). Estados del botón: apartado 7.1 (hover, pulsado, foco, "Buscando...").
- **Ejemplos:** píldoras de 44 px con relleno `--ejemplo-fondo`, borde de 2 px y texto de 18 px peso 600; separadas 8 px.
- **"Más opciones":** botón de texto (7.1) con flecha dibujada y recuento en chip; al abrirse, sus controles van en una caja blanca de 12 px de radio con filo de 1 px dentro del panel. "Quitar filtros" es un botón secundario píldora.
- **Foco:** el anillo de 3 px con halo rodea la píldora entera del campo y la del botón (la forma redonda del anillo sigue la del control).
- **Móvil (< 640 px):** campo píldora a todo el ancho y botón píldora grande debajo, también a todo el ancho; el panel mantiene sus 24 px de radio.
- **Sin cambios:** tamaños de 64/56 px, etiqueta y ayuda visibles, sin `placeholder`, ejemplos que lanzan la búsqueda solos, "Más opciones" con `<details>`, recuento de filtros, estados del apartado 7.2.4.

Los dos ejemplos se eligen porque la usuaria los pidió y son medicamentos conocidos que existen en los datos reales (hay problemas de ibuprofeno y amoxicilina). Si algún día un ejemplo no devolviera resultados, se cambia el texto (decisión de contenido, no de código).

#### 7.2.3 Comportamiento

| Acción | Qué ocurre | Por qué |
|---|---|---|
| Intro en el campo | Envía el formulario (`<form role="search">`): valida y busca | Lo que hace instintivamente la gente. Se usa `<form>` real, no JavaScript sobre teclas. |
| Pulsar "Buscar" | Igual que Intro | El botón es la vía explícita para quien no sabe que existe Intro. |
| Pulsar un ejemplo | **1.** Escribe el texto en el campo (así la persona ve qué se ha buscado y puede corregirlo). **2.** Lanza la búsqueda sin pedir otra pulsación. **3.** El **foco se queda en el ejemplo pulsado** (no salta). **4.** El contador (`aria-live="polite"`) anuncia el resultado y la vista se desplaza para que se vea el título "Resultados" | Un solo toque = un resultado: es lo más claro. No mover el foco evita desorientar; el anuncio por `aria-live` informa a quien usa lector de pantalla. El desplazamiento es instantáneo con `prefers-reduced-motion` y suave si no. |
| Cambiar un filtro de "Más opciones" | Se aplica **al momento**, sin pulsar Buscar (como ya estaba decidido); si todavía no se ha buscado nada, solo se guarda y se usa en la primera búsqueda | Una casilla que no hace nada hasta pulsar otro botón confunde. |
| Campo vacío o con 1 letra | **No se envía.** Error de entrada (ver 7.2.4) | Coincide con el mínimo de la API (2 caracteres, error 422 si no); se avisa antes de enviar. |
| Espacios sobrantes | Se recortan antes de contar ("  a " cuenta como 1 letra) | Evita buscar espacios en blanco por accidente. |
| Cuántas letras cuenta | Se cuentan caracteres, tildes incluidas; la búsqueda no distingue mayúsculas ni tildes (lo resuelve la API) | La persona no tiene que preocuparse de cómo escribe. |
| Búsqueda nueva | Vuelve a la página 1 y conserva los filtros elegidos | Los filtros son preferencias de la persona; perderlos obliga a repetirlos. |
| Quitar el texto | Con el botón nativo "x" del campo de búsqueda (varía según el navegador, se deja el que trae) o borrando a mano; no se añade un botón propio | Un segundo botón dentro del campo estorba al botón "Buscar" y a la lupa; lo nativo no necesita código. |

#### 7.2.4 Estados del buscador

| Estado | Aspecto | Texto exacto | Por qué |
|---|---|---|---|
| Reposo | Campo con borde `--color-borde`, sin mensaje | - | Estado de partida. |
| Foco | Anillo de 3 px `--color-foco` con separación de 2 px y halo (apartado 10.2), borde del campo pasa a `--color-primario` | - | El foco debe verse de lejos en el elemento más grande de la web. |
| Hover del botón | Fondo `--color-primario-hover` | - | Respuesta visible al acercar el ratón. |
| Error de entrada: campo vacío | Mensaje bajo el campo con icono "!" y la palabra "Error:", borde del campo con `--estado-error-texto` (7,1:1), `aria-invalid="true"`, `aria-describedby` apuntando al mensaje, `role="alert"` en el mensaje; el foco vuelve al campo | "Error: escriba el nombre de un medicamento." | Dice qué falta y cómo arreglarlo; el color rojo va siempre con icono y palabra. |
| Error de entrada: 1 letra | Igual que el anterior | "Error: escriba al menos 2 letras del nombre del medicamento." | Mismo criterio, explica el mínimo concreto. |
| Corregido | Al empezar a escribir, el mensaje de error se retira y `aria-invalid` vuelve a `false` | - | No dejar un error que ya no aplica. |
| Cargando | El botón "Buscar" muestra "Buscando..." y queda deshabilitado con `aria-disabled="true"`; la zona de resultados usa `aria-busy="true"` con "Cargando resultados..." (apartado 7.7) | "Buscando..." | Evita doble pulsación y confirma que la orden se recibió. El campo sigue activo para poder corregir. |
| Vacío (aún no ha buscado) | La portada **no** muestra la zona de resultados; el propio panel invita a buscar | (el texto del titular, la etiqueta, la ayuda y los ejemplos) | Más limpio que un cuadro "no hay nada" bajo el buscador. |
| Sin resultados, error de red, etc. | Ver tabla del apartado 9 | - | Mismos mensajes, debajo del buscador. |

#### 7.2.5 Bloque plegable "Más opciones"

Contiene, **en este orden**: Estado (Activos / Resueltos / Todos), "Ocultar los vencidos" y "Ordenar por".

| Aspecto | Decisión | Por qué |
|---|---|---|
| Elemento | **`<details>` / `<summary>` nativos de HTML**, sin JavaScript para abrir y cerrar | Ya traen teclado (Intro y Espacio), anuncio de "contraído / expandido" al lector de pantalla y foco, sin una línea de código ni riesgo de errores de accesibilidad. Un desplegable propio (div + JavaScript + `aria-expanded`) solo se justificaría si hiciera falta animación o un diseño que `<details>` no permita; aquí no hace falta. |
| Estado inicial | **Cerrado**. Excepción: si al cargar la página la dirección ya trae filtros distintos de los de partida (por ejemplo, al volver del detalle), se abre | Cerrado deja el buscador limpio; abrirlo cuando hay filtros activos evita que la persona olvide que están puestos. |
| Texto del resumen | "Más opciones" (siempre igual), 18 px peso 700, con una flecha dibujada en CSS (no un emoji) que gira al abrir | "Filtros" es palabra técnica; "Más opciones" se entiende sin explicación. |
| Tamaño | El `<summary>` mide al menos 44 px de alto y es pulsable en todo su ancho de texto | Objetivo táctil mínimo. |
| Recuento de filtros activos | **Sí**, junto al texto: "Más opciones (2 filtros activos)". Aparece solo si hay alguno; con 1 dice "1 filtro activo". Va dentro del `<summary>`, así el lector lo anuncia ("Más opciones, 2 filtros activos") | Evita que los filtros "se pierdan" cuando el bloque está cerrado: sin esto, alguien podría creer que no hay resultados porque no los hay, cuando en realidad hay un filtro escondido. Es texto con relleno `--color-primario-suave`, no solo un número ni solo color. |
| Qué cuenta como "activo" | Cada ajuste que difiere de la partida: estado distinto de "Activos" (+1), "Ocultar los vencidos" marcada (+1), orden distinto de "Inicio más reciente primero" (+1). Máximo 3 | Se cuenta solo lo que cambia el resultado respecto a la partida. |
| "Quitar filtros" | Botón secundario a la derecha del resumen, **visible solo si el recuento es mayor que 0**; devuelve Estado = Activos, casilla desmarcada, orden por defecto, y conserva el texto buscado. El foco queda en el campo de búsqueda | Una salida con un solo toque para quien se ha perdido. |
| Resumen en el contador | El contador de resultados repite los filtros activos con palabras: "12 problemas encontrados para «amoxicilina» (resueltos, sin los vencidos)" | La información importante no depende de que la persona abra el bloque. |
| Orden de tabulación | Campo, Buscar, ejemplos, "Más opciones", y (si está abierto) Estado, Ocultar los vencidos, Ordenar por, "Quitar filtros" | Sigue el orden visual. |
| Al abrir o cerrar | El foco se queda en el `<summary>`; no hay animación de altura (con `prefers-reduced-motion`, tampoco gira la flecha) | Nada se mueve de forma inesperada. |

**Reglas ya decididas, que se mantienen:**
- **Estado**: grupo de botones de opción (`<fieldset>` + `<legend>"Estado"`) con "Activos / Resueltos / Todos". **Por defecto "Activos"** (coincide con la API, `estado=activo`, y con la pregunta real: "¿falta ahora mi medicamento?").
- **"Ocultar los vencidos"** se **desactiva (`disabled`) cuando el estado es "Resueltos"**, y su ayuda pasa a "No se aplica a los problemas resueltos." Por qué: los resueltos no muestran la marca "Vencido" (7.12). Si el estado es "Todos", la casilla funciona (afecta solo a los activos vencidos). Una casilla desactivada **no cuenta** como filtro activo aunque estuviera marcada, y al volver a "Activos" o "Todos" recupera su valor.
- **Ordenar por**: `<select>` nativo con "Inicio más reciente primero" (por defecto), "Inicio más antiguo primero" y "Nombre (de la A a la Z)". Por qué: un selector nativo es accesible y no ocupa espacio como tres botones.

#### 7.2.6 Filtro "Ocultar los vencidos" (casilla)

Corresponde al parámetro `ocultar_vencidos` de la API (apagado por defecto).

| Aspecto | Decisión | Por qué |
|---|---|---|
| Control | `<input type="checkbox" id="ocultar-vencidos" name="ocultar_vencidos">` nativo con `<label for>` | El elemento nativo ya trae teclado (Espacio), foco y lectura de pantalla ("casilla de verificación, marcada"). |
| Texto del label | **"Ocultar los vencidos"**, visible siempre, a la derecha de la casilla, 18 px | Es una acción en forma de verbo ("Ocultar"), igual que el resto de etiquetas; "vencidos" es la misma palabra que lleva la marca de las tarjetas, así se asocian. |
| Estado inicial | Desmarcada | La API no oculta nada por defecto; ocultar sin que la persona lo pida podría esconder un problema real. |
| Tamaño | Casilla de 24 px (`--casilla-tamano`) con borde de 2 px `--color-borde` (5,6:1); el área pulsable (casilla + label) mide al menos 44 px de alto y todo el texto es clicable | Objetivo táctil mínimo de 44 px (apartado 6). |
| Marcada | Fondo `--color-primario` con **marca de verificación** blanca (forma, no solo color) | Marcada/desmarcada se distingue sin ver colores. |
| Ayuda | Párrafo bajo el label enlazado con `aria-describedby`: "Oculta los problemas cuya fecha de fin prevista ya pasó." | Quien no sepa qué es "vencido" lo aprende ahí mismo, sin ventanas emergentes ni `title` (que no funcionan con teclado ni táctil). |
| Cuándo se aplica | **Al marcar o desmarcar**, sin pulsar Buscar; la lista se recarga y el contador (`aria-live="polite"`) anuncia el nuevo total | Ver 7.2.3. El foco se queda en la casilla. |
| Contador | Con la casilla marcada, el contador añade: "12 problemas encontrados, sin contar los vencidos" | Así se sabe que hay resultados ocultos y no se cree que no existen (información sanitaria). |
| Con estado "Resueltos" | La casilla se deshabilita y la ayuda cambia (ver 7.2.5) | Ocultarlos por un motivo que no se ve sería incomprensible. |
| Persistencia | Se guarda en la dirección (`ocultar_vencidos=1`) | Para conservarla al volver del detalle (apartado 2). |
| Móvil | Va debajo del filtro de estado, ancho completo | Una columna sin sorpresas (apartado 11). |

### 7.3 Etiquetas de estado (badges)

| Etiqueta | Aspecto | Cuándo |
|---|---|---|
| `[! Activo]` | Rojo oscuro sobre rojo muy claro, **borde sólido de 2 px** del mismo rojo | `estado = "activo"` |
| `[✓ Resuelto]` | Verde oscuro sobre verde muy claro, **borde sólido de 2 px** del mismo verde | `estado = "resuelto"` |
| `[reloj Vencido]` | Violeta oscuro sobre violeta muy claro, **borde discontinuo** de 2 px | `vencido = true` **y** `estado = "activo"` (ver 7.12) |

- Forma de píldora (`--chip-radio`), 16 px, peso 600, altura mínima 32 px (`--chip-alto-min`; no es un control, no necesita 44), relleno lateral de 12 px, sin sombra (`--elev-0`). Tres señales a la vez: palabra, icono y borde (sólido, o discontinuo en "Vencido"). El chip "Tipo N" y el recuento de filtros usan la misma forma, en colores neutros (apartados 7.11 y 7.2.5).
- El icono es decorativo (`aria-hidden="true"`) porque la palabra ya dice el estado. Por qué: ver 4.2.
- El icono de reloj es un SVG propio en línea con `fill="currentColor"` (esfera con dos agujas, 16 px). Por qué: hereda el color y funciona con alto contraste; las fuentes de iconos y los emoji cambian de aspecto según el sistema y a veces no se dibujan.
- Cuando hay dos etiquetas, van en la misma línea (se pasan a la siguiente si no caben), siempre en este orden: estado primero, vencido después, con 8 px de separación. Por qué: "Activo" es el dato principal de la AEMPS y "Vencido" lo matiza.
- Para el lector de pantalla cada etiqueta se anuncia como texto normal ("Activo", "Vencido"); la explicación de "Vencido" va en la línea de fecha (7.9). Por qué: la palabra sola es breve y la frase explicativa aparece donde la persona la necesita.

### 7.4 Tarjeta de resultado

```
/--------------------------------------------------------\   <- esquinas de 16 px, filo de 1 px,
| AMOXICILINA CINFA 500 MG CAPSULAS                      |      relleno superficie, sombra elev-1
| ( ! Activo ) ( reloj Vencido )                         |  <- chips píldora con borde: estado, y vencido si procede
| Código nacional: 123456                                |
| Desde:        03/09/2026                               |  <- fechas con cifras tabulares (alineadas)
| Fin previsto: 05/11/2026 (esta fecha ya pasó)          |  <- caso vencido
| Tipo de problema: Existe/n otro/s medicamento/s con el |  <- texto oficial (7.11);
|   mismo principio activo y para la misma vía de adm... |     con 10 a 12: chip [Tipo 10]
| Observaciones: Problema de fabricación...  (recortado) |
|                                  Ver detalle >          |
\--------------------------------------------------------/
 Con el ratón encima: borde azul + sombra elev-2 (sin moverse)
```

Variantes de la línea de fin (ver 7.9 y 7.10):
- Con fecha futura o de hoy: `Fin previsto: 26/11/2026`
- Vencido: `Fin previsto: 05/11/2026 (esta fecha ya pasó)`
- Sin fecha: `Sin fecha de fin prevista`

- Toda la tarjeta es clicable **pero** el enlace real es el título (`<a>` dentro del `<h3>`) y se extiende con CSS. Por qué: un solo punto de foco por tarjeta (menos tabulaciones) y el lector de pantalla lee el nombre del medicamento como enlace.
- Fechas en formato **dd/mm/aaaa** y con etiqueta ("Desde", "Fin previsto"). Por qué: es el formato en España; sin etiqueta una fecha suelta no se entiende. (La API manda `YYYY-MM-DD`; se reordena el texto sin pasar por objetos `Date`, para que la zona horaria no mueva el día.)
- La tarjeta de un problema vencido **no se atenúa ni se pone en gris**: se ve igual que las demás, con su etiqueta. Por qué: bajar la opacidad reduce el contraste por debajo de AA, y un problema que la AEMPS sigue marcando como activo no debe parecer "apagado".
- **Forma (2.2):** fondo `--tarjeta-fondo` (`--color-superficie`), filo de 1 px `--tarjeta-borde`, esquinas de 16 px (`--tarjeta-radio`), sombra `--elev-1`, relleno de 16 px en móvil y 24 px desde 640 px; el título es el único elemento con color primario. Por qué el filo: delimita la tarjeta aunque la sombra no se vea (alto contraste, brillo bajo).
- **Estados de la tarjeta:** *reposo* (lo anterior); *con el ratón encima*: el borde pasa a `--tarjeta-borde-hover` (azul primario, 6,9:1) y la sombra a `--elev-2`, **sin moverse ni cambiar de tamaño**; *foco con teclado* (en el enlace del título): contorno de 3 px con halo rodeando toda la tarjeta; *pulsada*: sin cambio (navega). Por qué: el borde azul es una señal que no depende de la sombra, y no moverse evita saltos del texto.
- **Cifras tabulares** (5): las fechas "Desde" y "Fin previsto" usan `--numeros-tabulares`, así quedan alineadas de una tarjeta a otra. El código nacional sigue en monoespaciada. El texto del tipo de problema ocupa su propia línea (no se recorta); para los tipos sin texto oficial el chip "Tipo N" va junto al código nacional y en móvil pasa debajo.
- Observaciones recortadas a 2 líneas; el texto completo está en el detalle.

### 7.5 Lista de resultados

`<ul>` de tarjetas con un contador encima: **"12 problemas encontrados para «amoxicilina»"**, con `aria-live="polite"` (el lector lo anuncia al buscar). Orden por defecto: **inicio del problema más reciente primero** (`orden=fecha_inicio_desc` de la API). Por qué: lo recién comunicado es lo más probable que importe, y es el orden que ofrece la API (la versión 1.0 pedía "activos primero", pero ahora el estado se filtra, no se ordena; mezclar ambos es innecesario).
Paginación (si hay muchos): botones "Anterior" y "Siguiente" con "Página 2 de 5" (`pagina` y `total_paginas` de la API). Por qué: más claro que números sueltos y más fácil de pulsar.

### 7.6 Mensajes (aviso, error, información)

Caja con **radio de 12 px** (`--aviso-radio`), relleno y texto del par de colores de su estado, **borde de 2 px del color del texto del estado** (`--estado-*-borde`) con la **franja izquierda más gruesa** (6 px, `--aviso-borde-izq`), icono, palabra inicial ("Error:", "Aviso:", "Información:"), texto y, si procede, un botón. Rol `role="alert"` para errores (se anuncia ya), `role="status"` para informativos. Sin sombra (`--elev-0`). La caja de "vencido" usa el borde discontinuo.
Por qué: el borde completo mantiene la caja visible en alto contraste, y la franja gruesa es una señal más que no depende del color; la palabra y el icono siguen siendo lo principal.

### 7.7 Indicador de carga

Círculo girando **más** el texto "Cargando resultados..." y `aria-busy="true"` sobre la zona. Con `prefers-reduced-motion` se sustituye el giro por texto fijo. Por qué: una animación sola no dice qué pasa y puede marear.

### 7.8 Enlace "Volver"

`<a>` con flecha y texto: "< Volver al listado". Por qué: complementa el botón "Atrás" del navegador, que algunas personas ni saben que existe.

### 7.9 Cómo se comunica "vencido"

`vencido = true` significa que la fecha de fin prevista ya pasó. **No** significa que el problema esté resuelto: la AEMPS puede seguir marcándolo como activo. Todo el diseño evita sugerir lo contrario.

| Dónde | Qué se muestra | Por qué |
|---|---|---|
| Tarjeta | Etiqueta `[reloj Vencido]` junto a `[! Activo]` + la fecha con "(esta fecha ya pasó)" | La etiqueta se ve de un vistazo; la frase junto a la fecha explica a qué se refiere sin obligar a abrir el detalle. |
| Detalle (cabecera) | Las mismas dos etiquetas bajo el título | Coherencia: lo mismo se ve igual en todas partes. |
| Detalle (aviso) | Caja con los colores de vencido (borde discontinuo), `role="status"`, bajo la cabecera, con el texto de abajo | Es un dato que cambia cómo se interpreta la ficha; hay que leerlo antes que las fechas. |
| Detalle (fechas) | `Fin previsto: 05/11/2026 (esta fecha ya pasó)` | Refuerza el aviso donde está el dato. |
| Filtro | "Ocultar los vencidos" (apartado 7.2) | Permite quitar el ruido a quien solo quiere ver lo que seguro sigue vigente. |

Texto del aviso del detalle (cuando `estado = "activo"` y `vencido = true`):

> **Fecha de fin superada.** La fecha de fin prevista (05/11/2026) ya pasó, pero la AEMPS todavía mantiene este problema como activo. Es posible que ya se haya resuelto o que la fecha se haya ampliado. Consulte a su farmacéutico.

- Se habla de "fecha prevista" y "es posible": la web no sabe qué ha pasado, solo que el dato está pasado de fecha. Por qué: afirmar "ya está resuelto" o "sigue sin haber" sería inventar.
- Nunca se usa solo el color violeta, solo el icono, ni solo el borde: siempre la palabra "Vencido" (o "Fecha de fin superada" en la caja) más el icono más el borde (apartado 4.2).
- Hoy ningún registro real está vencido (todas las fechas de fin son futuras o nulas). Por qué importa: la interfaz debe construirse y probarse con **datos de ejemplo** que tengan `vencido: true` (por ejemplo, una respuesta simulada), porque con los datos reales nunca se vería esta pantalla y fallaría sin que nadie lo notase el día que aparezca el primero.

### 7.10 Fecha de fin ausente (`fecha_fin: null`)

268 de 922 registros no tienen fecha de fin. Significa "fecha no comunicada todavía"; no significa "indefinido", "sin fin", "para siempre" ni "resuelto".

| Dónde | Texto exacto | Por qué |
|---|---|---|
| Tarjeta | `Sin fecha de fin prevista` (sustituye a toda la línea "Fin previsto: ...", sin la etiqueta) | Una frase completa se entiende sola; "Fin previsto: Sin fecha de fin prevista" repetiría la palabra. |
| Detalle (lista de definiciones) | Término `Fin previsto`, valor `Sin fecha de fin prevista. La AEMPS todavía no ha comunicado cuándo terminará.` | El detalle tiene espacio para explicar el motivo sin dar a entender que sea un fallo. |
| Lector de pantalla | Se lee el texto tal cual; sin atributos especiales | No hace falta marcarlo: es texto normal y completo. |

Reglas:
- Color: `--color-texto-suave` (7,5:1), **sin etiqueta, sin icono y sin color de estado**. Por qué: no es ni un aviso ni una buena noticia; darle color de aviso alarmaría sin motivo y de resuelto engañaría.
- Nunca: un guion suelto ("-" o "—"), una celda vacía, "N/D", "null", "Indefinido", "Pendiente", "Hasta nuevo aviso", el símbolo infinito ni "0000". Por qué: un hueco parece un fallo, y las otras fórmulas dicen más de lo que se sabe.
- **Nunca se marca como vencido** (la API no lo hace y la interfaz no lo recalcula) ni se oculta con "Ocultar los vencidos". Por qué: sin fecha no se puede saber que haya pasado nada; ocultarlo escondería problemas que siguen activos.
- Se muestra igual para activos y para resueltos.

### 7.11 Tipo de problema (`tipo_problema`)

La API entrega un número (en los datos actuales: 1 a 7 y 9 a 12). **Investigación de su significado (13/11/2026):**

- **Fuente oficial encontrada:** documento de la AEMPS "CIMA REST API - PROBLEMAS DE SUMINISTRO", versión 1.01 del 04/09/2019, sección 5.1 "Tablas maestras - Tipo de problema de suministro":
  <https://www.aemps.gob.es/informa/notasInformativas/medicamentosUsoHumano/problemasSuministro/2019/docs/CIMA-problemas-suministro.pdf>
- Define el campo `tipoProblemaSuministro` ("numérico, opcional - Indica el tipo de problema de suministro") y lista los códigos **1 a 9** con su texto.
- **Lo que NO hay:** el documento general de la API (versión 1.19, <https://sede.aemps.gob.es/docs/CIMA-REST-API_1_19.pdf>) no menciona este campo, y la tabla de 2019 **no incluye los códigos 10, 11 y 12**, que sí aparecen en los datos actuales. No hay fuente oficial para esos tres.
- **Qué lo respalda:** la API en funcionamiento sigue entregando el campo (comprobado en `https://cima.aemps.es/cima/rest/psuministro`), y las dos capturas de CIMA aportadas por la usuaria muestran para los tipos 5, 6 y 3 exactamente los textos de la tabla de 2019.
- **Cautela:** el documento tiene 7 años. Por eso la web muestra el texto como lo escribe la AEMPS (sin reinterpretarlo) y debe revisarse si la AEMPS publicara una tabla nueva.
- **No se mezcla con otra cosa:** la AEMPS también explica en su web unos "niveles de impacto" (0 a 4). Es otra clasificación y **no** hay documento que diga que equivalga a estos códigos, así que no se relacionan.
- Solo se han usado páginas y documentos de la AEMPS; ningún blog ni foro.

#### Textos oficiales (los que muestra la web)

| Código | Texto oficial (literal de la tabla 5.1) | Texto que se muestra |
|---|---|---|
| 1 | "Consultar Nota Informativa:" | "Consultar nota informativa." (se quitan los dos puntos finales, que en la fuente anuncian un texto que aquí no llega) |
| 2 | "Suministro sólo a hospitales." | "Suministro solo a hospitales." (solo la tilde de "solo", que ya no se escribe) |
| 3 | "El médico prescriptor deberá determinar la posibilidad de utilizar otros tratamientos comercializados." | igual |
| 4 | "Desabastecimiento temporal." | igual |
| 5 | "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración." | igual |
| 6 | "Existe/n otro/s medicamento/s con los mismos principios activos y para la misma vía de administración." | igual |
| 7 | "Se puede solicitar como medicamento extranjero." | igual |
| 8 | "Se recomienda restringir su prescripción reservándolo para casos en que no exista una alternativa apropiada." | igual |
| 9 | "El titular de autorización de comercialización está realizando una distribución controlada al existir unidades limitadas." | igual |
| 10, 11, 12 (y cualquier otro) | (no hay texto oficial) | **"Tipo 10"**, **"Tipo 11"**, **"Tipo 12"** |

**Por qué el texto oficial tal cual y no una versión "más sencilla":** son frases ya breves y comprensibles, y reescribirlas obligaría a decidir cosas que la fuente no dice (por ejemplo, la forma "Existe/n otro/s" no dice si hay uno o varios; cambiarla a "Hay otros medicamentos" afirmaría varios). La web no debe interpretar información sanitaria. La forma "Existe/n otro/s" se deja tal cual porque es lo que escribe la AEMPS y así la ve también en CIMA.

**Alternativa que la usuaria puede elegir (opcional, no recomendada de entrada):** si prefiere un lenguaje más llano, se pueden usar versiones como "Hay otros medicamentos con el mismo principio activo y la misma vía de administración" para el 5, pero cada cambio debe aprobarse a mano porque cambia el matiz de la fuente. El diseño no depende de la elección: se cambia solo el texto de la tabla.

#### Cómo se muestra

| Aspecto | Decisión | Por qué |
|---|---|---|
| Tarjeta, códigos 1 a 9 | Línea de texto normal (no chip) bajo las fechas: etiqueta "Tipo de problema:" en peso 600 y a continuación el texto oficial, en `--color-texto`, 16 px, **sin recortar** a ninguna línea | Es información sanitaria: nunca se corta. En CIMA el texto aparece en el mismo lugar, así que la gente que ya lo conoce lo reconoce. |
| Tarjeta, códigos 10 a 12 | Chip neutro "Tipo 10" (fondo `--tipo-fondo`, borde 2 px `--tipo-borde`, texto `--tipo-texto`, píldora), precedido del texto solo para lector de pantalla "Tipo de problema: " | Es lo único que se sabe; no se inventa un significado. Es el comportamiento anterior. |
| Detalle, códigos 1 a 9 | Término `Tipo de problema`, valor = texto oficial; debajo, en texto suave: "Texto publicado por la AEMPS en CIMA." | Aclara de quién es la frase; la fuente se cita sin inventar. |
| Detalle, códigos 10 a 12 | Término `Tipo de problema`, valor `Tipo 10`; debajo: "No disponemos del significado de este tipo. Lea las observaciones para saber qué ocurre." | Honestidad: no se dice que "la AEMPS no lo publica" (no se puede afirmar), solo que esta web no lo tiene. |
| Color | **Ninguno** para ningún tipo: todos con el color de texto normal. No hay icono | El verde que usa CIMA para esta frase significa "Resuelto" aquí; y un color por tipo sugeriría gravedad o categoría que la fuente no dice. |
| Orden y agrupación | No se agrupa ni se ordena por tipo | Mismo motivo. |
| Filtro por tipo (`tipo`) | No forma parte de esta versión del diseño | Se podría añadir ahora para 1-9 con sus textos, pero requeriría tres filtros en un bloque ya escondido; se deja a decisión de la usuaria (ver "decisiones por confirmar" al final del informe). |
| Resumen (`por_tipo`) | Si se muestra, como lista con el texto oficial ("Existe/n otro/s medicamento/s con el mismo principio activo...: 633 problemas") o "Tipo 10: 48 problemas"; nunca como gráfico de colores | Es información verdadera y verificable; el color la haría parecer una clasificación. |
| Dónde viven los textos | **Una sola tabla** (código a texto): preferible en la API como un campo nuevo (por ejemplo `tipo_texto`, `null` sin texto oficial), para que `docs/API.md` y la web no se desincronicen. Alternativa: constante en el JavaScript | Una sola fuente de verdad. Tema para el agente de backend; `docs/API.md` hoy dice que "CIMA no publica aquí el significado", que debe corregirse citando la fuente anterior. |

### 7.12 Cómo conviven estado (activo/resuelto) y vencido

`estado` y `vencido` son datos independientes (API.md, sección 4.2). La interfaz los muestra en dos etiquetas separadas, nunca fundidos en una sola ("Activo vencido" sería un tercer estado inventado).

| `estado` | `vencido` | Fecha de fin | Etiquetas | Línea de fin |
|---|---|---|---|---|
| activo | false | futura / hoy | `[! Activo]` | `Fin previsto: 26/11/2026` |
| activo | false | null | `[! Activo]` | `Sin fecha de fin prevista` |
| activo | **true** | pasada | `[! Activo] [reloj Vencido]` | `Fin previsto: 05/11/2026 (esta fecha ya pasó)` |
| resuelto | false | futura / hoy | `[✓ Resuelto]` | `Fin previsto: 26/11/2026` |
| resuelto | false | null | `[✓ Resuelto]` | `Sin fecha de fin prevista` |
| resuelto | true | pasada | `[✓ Resuelto]` (**sin** etiqueta Vencido) | `Fin previsto: 05/11/2026` (sin la frase "ya pasó") |

Reglas:
1. **El estado manda**: sale de la AEMPS y es lo primero que se ve. Un problema activo y vencido sigue siendo "Activo" (rojo). Por qué: es lo que dice la fuente oficial; la fecha pasada es un matiz, no una corrección.
2. **Vencido solo se enseña en problemas activos.** En un problema resuelto, que la fecha de fin ya pasara es lo normal y mostrar "Vencido" junto a "Resuelto" sería ruido y daría pie a dudar de la buena noticia. Por qué: la etiqueta existe para avisar de que un dato "activo" puede estar desfasado; en un resuelto no hay nada que avisar.
3. Cada etiqueta cuenta una cosa: Activo/Resuelto = qué dice la AEMPS; Vencido = qué dicen las fechas.
4. Orden fijo: estado, luego vencido.
5. El contador de la cabecera de resumen ("Activos: N") sale de `/api/resumen`, que **no descuenta los vencidos**. No se rotula como "vigentes" ni "en curso", solo "Activos". Por qué: llamarlos "vigentes" afirmaría que todos siguen en vigor, y no es seguro para los vencidos.
6. El color de la tarjeta no cambia según vencido; solo se añade la etiqueta y la frase. Por qué: ver 7.4.

Nota para la implementación: aplicar la regla 2 es una decisión de **presentación**; la interfaz usa el `vencido` que manda la API (no lo recalcula) y solo decide si lo enseña según `estado`.

---

## 8. Vistas

### 8.1 Inicio y buscador (con listado)

Wireframe detallado del buscador y de "Más opciones" en el apartado 7.2.1. Resumen de la página:

```
CABECERA (sobria: nombre de la web + enlace "Asistente")
-------------------------------------------------
         h1  ¿Falta algún medicamento?        <- grande, centrado
         p   Consulte los problemas de suministro
             comunicados por la AEMPS.

   [ PANEL DEL BUSCADOR, centrado, ancho máx. 704 px ]
     Buscar un medicamento
     Escriba el nombre o parte del nombre.
     ( [lupa] campo ............... [ Buscar ] )
     Pruebe con: (ibuprofeno) (amoxicilina)
     [ v Más opciones ]  [ Quitar filtros ]   <- esta última solo si hay filtros activos
-------------------------------------------------   <- hasta aquí, la portada antes de buscar
h2  Resultados
p   12 problemas encontrados para «amoxicilina»
[tarjeta]
[tarjeta]
[tarjeta]
[ Anterior ]  Página 1 de 2  [ Siguiente ]
-------------------------------------------------
PIE
```

- Antes de buscar, no se ve la zona "Resultados" (apartado 7.2.4, estado "Vacío").
- Tras buscar, el buscador sigue arriba con el texto escrito y los filtros activos; la vista se desplaza hasta "Resultados".
- Por qué un título en forma de pregunta: es la duda real de la persona y le dice enseguida para qué sirve la web.
- Por qué el panel está centrado y es lo único de color en la portada: el ojo va directo a donde hay que actuar.
- **Forma (2.2):** panel de 24 px de radio con el campo y el botón "Buscar" en píldora (7.2.1b); tarjetas de 16 px con filo y sombra suave (7.4), separadas 16 px; botones de paginación "Anterior" y "Siguiente" como botones secundarios píldora de 44 px, con "Página 1 de 2" en cifras tabulares. Fondo blanco liso en toda la página: **sin degradado ni franja decorativa**.
- Enlace opcional bajo el panel, en texto normal: "Ver todos los problemas activos" (busca sin texto, con los filtros de partida). Por qué: quien no sabe qué buscar tiene una salida; es discreto para no competir con el buscador (decisión por confirmar).

### 8.2 Detalle de un problema

```
< Volver al listado

h1  AMOXICILINA CINFA 500 MG CAPSULAS
    ( ! Activo ) ( reloj Vencido )          <- chips píldora con borde

[Aviso de vencido, solo si procede (ver 7.9)]   <- caja de aviso, fuera de las tarjetas
  Fecha de fin superada. La fecha de fin prevista (05/11/2026)
  ya pasó, pero la AEMPS todavía mantiene este problema como activo...

/- TARJETA DE DETALLE (blanca, filo 1 px, radio 16, sombra elev-1) -\
| h2  Qué ocurre                                                |
| p   Texto de observaciones completo...                        |
\---------------------------------------------------------------/

/- TARJETA DE DETALLE ---------------------------------------------\
| h2  Fechas                                                      |
| dl  Inicio del problema      03/09/2026                         |
|     Fin previsto             05/11/2026 (esta fecha ya pasó)    |
|                              -- o bien --                       |
|                              Sin fecha de fin prevista. La AEMPS|
|                              todavía no ha comunicado cuándo    |
|                              terminará.                         |
|     Última actualización     12/11/2026                         |
\-----------------------------------------------------------------/

/- TARJETA DE DETALLE ---------------------------------------------\
| h2  Datos del medicamento                                       |
| dl  Código nacional          123456                             |
|     Tipo de problema         Existe/n otro/s medicamento/s con  |
|                              el mismo principio activo y para la|
|                              misma vía de administración.       |
|                              Texto publicado por la AEMPS en    |
|                              CIMA.                              |
|                              -- con los tipos 10 a 12 --        |
|                              Tipo 10                            |
|                              No disponemos del significado de   |
|                              este tipo. Lea las observaciones   |
|                              para saber qué ocurre.             |
\-----------------------------------------------------------------/

Aviso: Consulte a su farmacéutico por alternativas.
Fuente: AEMPS  [ Ver en la web de la AEMPS ]  (se abre en pestaña nueva, indicado en el texto)
```

- **Forma (2.2): tarjetas de detalle.** Cada bloque (`Qué ocurre`, `Fechas`, `Datos del medicamento`) va en una **tarjeta de detalle**: fondo blanco (`--tarjeta-fondo-detalle`), filo de 1 px, esquinas de 16 px, sombra `--elev-1`, relleno de 24 px en móvil y 32 px desde 640 px; no tiene estado de hover porque no se pulsa. El aviso de vencido (7.9) queda **fuera** de las tarjetas, encima, con su caja de aviso (7.6). "Volver al listado" es un botón de texto o secundario píldora de 44 px. Las fechas llevan cifras tabulares. Por qué tarjetas: agrupan lo que va junto (proximidad) y el filo las separa sin depender del color ni de la sombra.
- **Lista de definiciones (`<dl>`)** para pares etiqueta-valor: es la semántica correcta y los lectores la anuncian bien.
- Estado (y vencido) en el encabezado: es lo primero que se quiere saber.
- "Última actualización" sale de `actualizado_en` (fecha y hora UTC de la API): se muestra solo la fecha, en dd/mm/aaaa y hora de Madrid.
- Se quita "Presentación" como campo aparte: la API entrega el nombre completo en un único texto (`nombre`) y no se separa. Por qué: no se inventan datos que la API no da.
- Enlace externo con texto "(se abre en una pestaña nueva)" visible o `aria-label` equivalente. Por qué: no sorprender.

### 8.3 Asistente (chatbot)

**Qué es:** una pantalla donde la persona escribe una pregunta ("¿Hay problemas con el ibuprofeno?") y recibe una respuesta construida **solo con datos de nuestra base de datos** (los problemas de suministro de la AEMPS ya importados). Si no hay datos, dice exactamente **"No tengo información sobre esto"**. Funciona con reglas y plantillas, sin inteligencia artificial: no inventa. Petición: `POST /api/chat` con `{mensaje}`; respuesta: `{respuesta, fuentes:[{cn, nombre}], encontrado}` (contrato definitivo en `docs/API.md`; si difiere, se ajusta en el frontend, no en este diseño).

#### 8.3.1 Dónde vive: vista propia, no panel flotante

| Opción | Decisión | Por qué |
|---|---|---|
| **Vista propia en `#/asistente`, con enlace "Asistente" en la cabecera** | **Elegida** | Consistente con las rutas por hash del resto de la web (inicio, detalle): el botón "Atrás" y los enlaces compartibles funcionan igual. Es una página normal con su `<h1>`, sin ventanas que se superpongan. |
| Panel o burbuja flotante en una esquina | Descartada | Flota sobre el contenido y tapa botones (más aún con zoom al 200 % o en móvil); abrirlo y cerrarlo exige gestionar el foco y la tecla Escape (riesgo de trampa de teclado); el icono flotante, sin texto, no lo reconoce quien tiene poca experiencia digital; y una animación de entrada molesta con `prefers-reduced-motion`. |

- El enlace de la cabecera dice **"Asistente"** (texto, sin icono solo) y en esa vista lleva `aria-current="page"` y un subrayado grueso (no solo color). Por qué: la persona sabe dónde está sin depender del color.
- `<title>`: "Asistente - Problemas de suministro de medicamentos". Al entrar en la vista el foco va al `<h1>` (regla 10.3).
- **La conversación vive en la memoria del JavaScript mientras la pestaña está abierta**: si la persona pulsa "Ver detalle" y luego "Atrás", la conversación sigue ahí. No se guarda en ningún otro sitio (ver 8.3.9). Por qué: sin esto, abrir una fuente borraría lo que se acaba de preguntar.
- Propuesta (por confirmar): si se llega al detalle desde el asistente (`#/problema/677012?desde=asistente`), el enlace del detalle dice **"Volver al asistente"** en lugar de "Volver al listado". Por qué: "Volver al listado" llevaría a un listado que la persona no ha visto.

#### 8.3.2 Wireframe de escritorio (>= 1024 px), con una conversación en curso

```
+--------------------------------------------------------------------+
| Problemas de suministro de medicamentos    [Buscador] [Asistente]  |  <- Asistente subrayado (página actual)
+--------------------------------------------------------------------+
|                                                                    |
|        Pregunte al asistente                    <- h1, 40 px, peso 800
|        Consulta los problemas de suministro ya cargados.           |
|                                                                    |
|   +--------------------------------------------------------+       |
|   | (i) Qué es y qué no es este asistente      <- AVISO FIJO,  |   |
|   | Consulta los datos oficiales de la AEMPS ya cargados en    |   |    fondo realce,
|   | esta web (actualizados el 12/11/2026). No es un médico, no |   |    siempre visible,
|   | da consejos ni dosis. Ante cualquier duda, consulte a su   |   |    nunca se cierra
|   | médico o farmacéutico. Sus preguntas no se guardan en su   |   |
|   | navegador.                                                 |   |
|   +--------------------------------------------------------+       |
|                                                                    |
|   <h2 oculto visualmente> Conversación                             |
|   [ Ir al campo de mensaje ]   <- enlace, visible solo con foco    |
|                                                                    |
|   +-------------------------------+                                |
|   | [asistente] Asistente         |   <- burbuja del asistente,    |
|   | Sí. He encontrado 2 problemas |      a la izquierda, borde gris|
|   | de suministro relacionados... |                                |
|   | Fuentes                       |                                |
|   | +---------------------------+ |                                |
|   | | IBUPROFENO NORMON 600 MG  | |   <- tarjeta de fuente         |
|   | | Código nacional: 123456   | |                                |
|   | | Ver detalle >             | |                                |
|   | +---------------------------+ |                                |
|   +-------------------------------+                                |
|                          +-----------------------------------+     |
|                          | [persona] Usted                   |     |  <- burbuja de la usuaria,
|                          | ¿Cuántos problemas activos hay?   |     |     a la derecha, borde azul
|                          +-----------------------------------+     |
|   +-------------------------------+                                |
|   | (aquí, mientras se espera:)   |                                |
|   | Buscando en la base de datos..|   <- role="status"             |
|   +-------------------------------+                                |
|                                                                    |
|   Pruebe con:                                                      |
|   ( ¿Hay problemas con el ibuprofeno? ) ( ¿Cuántos problemas       |
|     activos hay? )                                                 |
|                                                                    |
|   Escriba su pregunta                          <- label visible    |
|   Por ejemplo: ¿Hay problemas con el ibuprofeno?      <- ayuda     |
|   [ ________________________________________ ] [   Enviar   ]     |
|   0 de 300 caracteres                                              |
|                                                                    |
|   [ Borrar la conversación ]     <- botón secundario, solo con     |
|                                     historial                      |
+--------------------------------------------------------------------+
| PIE: Fuente: AEMPS. Datos actualizados el 12/11/2026. ...          |
+--------------------------------------------------------------------+
```

Columna central de `--chat-ancho` (768 px) dentro del contenido de 1152 px. Por qué: líneas de 65 caracteres como máximo (apartado 5), y la conversación se lee como una columna, no como una página ancha.

#### 8.3.3 Wireframe de móvil (< 640 px)

```
+------------------------------+
| Problemas de suministro...   |
| [Buscador]   [Asistente]     |
+------------------------------+
| Pregunte al asistente  (36px)|
|                              |
| +--------------------------+ |
| | (i) Qué es este asistente| |  aviso fijo, a todo el ancho
| | Consulta datos oficiales | |
| | de la AEMPS (12/11/2026).| |
| | No es un médico: no da   | |
| | consejos ni dosis...     | |
| +--------------------------+ |
|                              |
| +----------------------+     |
| | Asistente            |     |  burbuja: hasta 100 % del ancho
| | Sí. He encontrado 2..|     |  menos 16 px de sangría
| | [IBUPROFENO NORMON..]|     |
| | [ Ver detalle > ]    |     |
| +----------------------+     |
|     +--------------------+   |
|     | Usted              |   |
|     | ¿Cuántos problemas |   |
|     | activos hay?       |   |
|     +--------------------+   |
|                              |
| Pruebe con:                  |
| ( ¿Hay problemas con el    ) |  una por línea, a todo el ancho,
| ( ibuprofeno?              ) |  mínimo 44 px de alto
| ( ¿Cuántos problemas       ) |
| ( activos hay?             ) |
|                              |
| Escriba su pregunta          |
| [ ______________________ ]   |
| 0 de 300 caracteres          |
| [        Enviar         ]    |  debajo, a todo el ancho, 56 px
| [ Borrar la conversación ]   |
+------------------------------+
```

- Campo y botón en vertical, igual que el buscador (apartado 11). Por qué: el pulgar alcanza un botón ancho; un botón pequeño al lado del campo se falla.
- **El campo de mensaje NO es fijo al borde inferior de la pantalla** (sin `position: sticky/fixed`). Por qué: el teclado del móvil, el zoom al 200 % y los lectores de pantalla hacen que una barra fija tape el contenido; en el flujo normal de la página nada se superpone.
- Con 640 px o más, campo y botón van en la misma fila (como el buscador); las burbujas tienen ancho máximo de `--chat-burbuja-ancho` (640 px).

#### 8.3.4 Piezas

| Pieza | Decisión | Por qué |
|---|---|---|
| Titular | `<h1>` "Pregunte al asistente", `--texto-2xl` (40 px) peso 800, con una frase debajo en 18 px: "Consulta los problemas de suministro de medicamentos ya cargados." | Estilo 2.0 (titular grande y firme) y dice para qué sirve. No usa el titular de portada (`--texto-hero`) para que la portada siga siendo la única pantalla con el titular mayor. |
| Aviso permanente | Caja con fondo `--chat-aviso-fondo` (realce), texto `--chat-aviso-texto` (15,0:1), borde izquierdo de 6 px `--color-primario`, icono "i" decorativo y encabezado visible en negrita "Qué es y qué no es este asistente" (texto, `<p>`, no `<h2>`). Siempre visible, **sin botón de cerrar ni "no volver a mostrar"**, entre el titular y la conversación. Texto exacto en 8.3.5 | Es información sanitaria: el aviso no puede esconderse ni caducar. Va antes de la conversación para que se lea primero (orden de lectura). |
| Conversación | `<section aria-labelledby>` con un `<h2>` solo para lectores de pantalla ("Conversación") y dentro `<ol role="log" aria-live="polite" aria-label="Mensajes de la conversación">`. Cada mensaje es un `<li>` | La lista numerada le dice al lector de pantalla "lista de 4 elementos" y permite saltar de mensaje en mensaje. `role="log"` es el patrón estándar de chat: anuncia solo lo que se añade, sin releer todo. Debe existir en la página **vacío** desde el principio: una región viva que se crea con contenido no se anuncia. |
| Sin scroll interno | La conversación crece y es **toda la página la que se desplaza**; el `<ol>` no tiene `overflow: auto` ni altura fija | Un cuadro con scroll propio dentro de la página es una trampa para quien usa teclado o lupa y obliga a hacer dos tipos de scroll. |
| Burbuja de la usuaria | Rótulo visible "Usted" (16 px, peso 700) con icono de persona decorativo; fondo `--chat-usuario-fondo`; texto `--chat-usuario-texto` (14,3:1); borde 2 px `--chat-usuario-borde`; alineada a la **derecha**; esquina inferior derecha casi recta (`--chat-radio-esquina`), las demás con `--chat-radio-burbuja` | Se distingue **por cinco señales a la vez, y solo una es el color**: el nombre en texto, el icono, la posición, la forma de la esquina y el borde. Así se ve igual en escala de grises, con daltonismo y con el modo de alto contraste. |
| Burbuja del asistente | Rótulo visible "Asistente" con icono de bocadillo decorativo; fondo `--chat-asistente-fondo` (superficie); texto `--chat-asistente-texto` (16,0:1); borde 2 px `--chat-asistente-borde` (5,3:1); alineada a la **izquierda**; esquina inferior izquierda casi recta | Mismo criterio. Fondo y borde distintos de los de la usuaria, además del nombre. |
| Ancho y tipografía | Texto de 18 px (`--texto-base`), interlineado 1,6, ancho máximo `--chat-burbuja-ancho`, alineado a la izquierda dentro de la burbuja, `overflow-wrap: anywhere` | Lectura cómoda y sin desbordes con nombres de medicamento largos o texto muy ancho. |
| Texto de los mensajes | **Siempre texto plano** (ver 8.3.8). Los saltos de línea se respetan con `white-space: pre-line` | Seguridad (nada de HTML inyectado) y fidelidad. |
| Tarjeta de fuente | Dentro de la burbuja del asistente, bajo el rótulo "Fuentes" (peso 700, 16 px): una por elemento de `fuentes`, en un `<ul>`. Cada tarjeta: fondo `--color-fondo`, filo de 1 px `--tarjeta-borde` (decorativo; la tarjeta no es un control), radio `--chat-fuente-radio` (12 px), sin sombra (`--elev-0`); **nombre** del medicamento (peso 700), "Código nacional: 123456" en monoespaciada y texto suave, y enlace **"Ver detalle"** con flecha, subrayado, color `--color-primario` (7,4:1 sobre la tarjeta), alto mínimo 44 px, con texto oculto " de NOMBRE" para el lector de pantalla | Enlace real a la ruta de detalle ya existente `#/problema/{cn}` (misma pestaña, igual que el listado). Se muestra solo lo que da el contrato (`cn`, `nombre`): no se piden más datos ni se inventa un estado; el estado y las fechas están en el detalle. |
| Muchas fuentes | Se muestran las **5 primeras** y, si hay más, un botón secundario "Ver las N restantes" que las despliega en el mismo sitio y deja el foco en el primer enlace nuevo | Una burbuja con 30 tarjetas ahoga la conversación; cinco es una cifra que se abarca de un vistazo. |
| Ejemplos de preguntas | Texto "Pruebe con:" y lista `<ul>` de **botones** (`<button type="button">`), con el estilo de los ejemplos del buscador (`--ejemplo-fondo`, `--ejemplo-texto`, `--ejemplo-borde`, píldora, mínimo 44 px de alto, el texto puede ocupar varias líneas): "¿Hay problemas con el ibuprofeno?" y "¿Cuántos problemas activos hay?". Pulsar uno **envía esa pregunta directamente** | Quien no sabe qué preguntar lo prueba con un toque; mismo patrón que en el buscador (7.2.3), así la persona ya lo conoce. Son botones y no enlaces porque ejecutan una acción en la misma página. Están siempre visibles (también con conversación en curso), porque la ayuda no debe desaparecer. |
| Etiqueta del campo | `<label for="mensaje">` **visible** encima del campo: "Escriba su pregunta" (20 px, peso 700) | Mismo criterio que el buscador: sin `placeholder` como etiqueta. |
| Ayuda | Párrafo enlazado con `aria-describedby`: "Por ejemplo: ¿Hay problemas con el ibuprofeno?" | Un ejemplo concreto vale más que una instrucción abstracta. |
| Campo | `<input type="text" id="mensaje" name="mensaje" autocomplete="off" enterkeyhint="send">` en una sola línea, alto mínimo `--chat-campo-alto-min` (56 px), borde 2 px `--color-borde`, radio `--radio-md`, texto de 18 px, sin `placeholder`, **sin atributo `maxlength`** | Una línea basta para una pregunta corta, y en un `<input>` dentro de un `<form>` **Intro envía de forma nativa** (sin JavaScript sobre teclas). Se evita el `<textarea>`: en él Intro significa "nueva línea" y cambiarlo rompe lo que el teclado hace en todas partes. Sin `maxlength`, el texto no se corta en silencio: se avisa (ver 8.3.7). |
| Contador | Texto bajo el campo: "0 de 300 caracteres" (`--texto-xs`, `--color-texto-suave`, 8,0:1), enlazado también por `aria-describedby`. Se actualiza al escribir pero **no** es región viva (no se lee carácter a carácter). Cuando faltan 30 o menos, pasa a "Le quedan 30 caracteres" (aviso en texto, con `role="status"` solo al cruzar ese umbral) y, al pasarse, a error (ver 8.3.7) | El contador siempre visible dice el límite antes de toparse con él. Que no hable en cada tecla evita saturar al lector de pantalla. |
| Botón Enviar | `<button type="submit">` con texto **"Enviar"**, primario grande (56 px de alto, 20 px, peso 700, `--color-primario` / `--color-sobre-primario`), píldora. Mientras se envía: texto "Enviando...", `aria-disabled="true"` (no `disabled`, así no pierde el foco) y los clics se ignoran | Una sola acción primaria con verbo claro. `aria-disabled` evita que el foco salte a otro sitio al deshabilitarse. |
| Borrar la conversación | Botón **secundario** "Borrar la conversación", visible solo si hay mensajes; al pulsarlo se vacía el historial, vuelve la bienvenida, se anuncia "Conversación borrada" (`role="status"`) y el foco va al campo | Privacidad en equipos compartidos (8.3.9) sin pedir confirmación: no es una acción peligrosa, solo se pierde una conversación que no estaba guardada. |
| Enlace "Ir al campo de mensaje" | Primer elemento dentro de la conversación; visualmente oculto hasta recibir el foco (como "Saltar al contenido") | Con un historial largo, quien navega con teclado llega al campo sin recorrer todas las tarjetas. |

**Forma de las piezas del asistente (2.2).** Burbujas: esquinas de 16 px (`--chat-radio-burbuja`) con una esquina de 4 px (`--chat-radio-esquina`) en el lado de quien habla, borde de 2 px, **sin sombra**. Aviso permanente: caja de 12 px con franja izquierda de 6 px. Tarjeta de bienvenida: igual que una tarjeta de listado (16 px, filo, `--elev-1`). Botón "Enviar" y ejemplos: píldoras (7.1). Campo de mensaje: 12 px de radio y 56 px de alto. Por qué sin sombra en las burbujas: dentro de una conversación, el lado, el rótulo, el icono, la esquina y el borde ya distinguen quién habla; más sombras solo ensuciarían.

#### 8.3.5 Texto del aviso permanente (literal)

> **Qué es y qué no es este asistente**
> Este asistente consulta los datos oficiales de la AEMPS sobre problemas de suministro de medicamentos que ya están cargados en esta web (última actualización: 12/11/2026). Solo responde con esos datos, con reglas fijas y sin inteligencia artificial. No es un médico: no da consejos médicos ni dosis. Ante cualquier duda sobre su medicamento, consulte a su médico o farmacéutico. Sus preguntas no se guardan en su navegador.

- La fecha **no se escribe a mano**: sale de `ultima_importacion` (`/api/salud`), la misma que muestra el pie, con formato dd/mm/aaaa. Si no se pudiera obtener, se omite el paréntesis ("...ya están cargados en esta web."); **no** se inventa una fecha. Por qué: en información sanitaria, la antigüedad del dato es parte del dato; y una sola fuente evita que aviso y pie digan fechas distintas.
- "Sin inteligencia artificial" va dicho a propósito. Por qué: es verdad (es un motor de reglas), explica por qué solo contesta a lo previsto y genera confianza; si algún día cambiara el motor, este texto debe cambiar el mismo día.
- La frase "Sus preguntas no se guardan en su navegador" solo afirma lo que la interfaz controla. Si el servidor guardara algo, debe decirlo backend y este texto ajustarse (ver "Puntos por confirmar").

#### 8.3.6 Estados del asistente

| Estado | Qué se ve | Texto exacto | Accesibilidad | Por qué |
|---|---|---|---|---|
| **Vacío / bienvenida** (sin mensajes) | En lugar del historial, una tarjeta de bienvenida (fondo superficie, radio `--radio-lg`, **no** es burbuja ni va dentro de la lista viva): saludo, una frase de lo que puede preguntar y los dos ejemplos clicables. Los ejemplos de "Pruebe con:" son los mismos (no se duplican en pantalla: en el estado vacío los muestra la tarjeta y la fila "Pruebe con:" aparece al enviar el primer mensaje) | "Hola. Puedo decirle qué problemas de suministro hay en la base de datos de la AEMPS: por ejemplo, si hay problemas con un medicamento o cuántos hay activos. Pregúnteme lo que quiera saber o elija una de estas preguntas:" | La tarjeta no es `role="log"`: así el saludo no se anuncia como si fuera una respuesta nueva. Al cargar, el foco va al `<h1>`. | Un chat vacío con solo un campo no dice qué hacer; los ejemplos enseñan el tipo de pregunta que sí funciona. |
| **Enviando** | La burbuja de la usuaria aparece **de inmediato** en el historial. Debajo, una burbuja provisional del asistente con círculo girando (estático con `prefers-reduced-motion`) y el texto. El botón pasa a "Enviando..." (`aria-disabled`). Si pasan **8 segundos**, el texto cambia a "Esto está tardando más de lo habitual..."; a los **20 segundos** se corta y se trata como error de red | "Buscando en la base de datos..." | La burbuja provisional va **fuera** del `<ol role="log">`, con `role="status"`: se anuncia una vez y se retira cuando llega la respuesta (que sí entra en el log). `aria-busy="true"` en la sección mientras dura. | Confirma que la pregunta se recibió y qué está pasando; sin animación sola, y la espera nunca queda sin explicar. La provisional fuera del log evita que el lector lea "Buscando" y luego otra vez la respuesta como dos mensajes del historial. |
| **Respuesta con datos** (`encontrado: true`) | Burbuja del asistente con el texto de `respuesta` y, si `fuentes` no está vacío, la sección "Fuentes" con tarjetas y enlaces "Ver detalle" (8.3.4) | El texto de `respuesta` tal cual, sin retocarlo | Se añade al log: el lector lo anuncia como "Asistente: ..." y luego recorre las fuentes como lista. La vista se desplaza para que se vea el **principio** de la respuesta nueva (instantáneo con `prefers-reduced-motion`, suave si no) | La web no reescribe lo que dice el motor; un texto que cambia entre servidor y pantalla es un riesgo en información de salud. Si la respuesta es larga, se ve su principio y no su final. Una respuesta sin fuentes (por ejemplo, un recuento) no muestra el rótulo "Fuentes" vacío. |
| **Respuesta "No tengo información sobre esto"** (`encontrado: false`) | Burbuja del asistente **normal** (mismo fondo y borde que cualquier respuesta), con un icono "i" (no "!" ni aspa) y el texto en peso 700; debajo, en texto normal, qué sí puede preguntar y los dos ejemplos clicables dentro de la propia burbuja. **Sin** colores de error, **sin** la palabra "Error", **sin** `role="alert"` | **"No tengo información sobre esto"** (primera línea, literal) y debajo: "Solo puedo responder con los datos de problemas de suministro que tengo cargados. Puede preguntarme, por ejemplo:" + ejemplos | Se anuncia como un mensaje más del asistente, con calma. | No saber algo es un resultado válido, no un fallo de la persona ni de la web: tratarlo como error la haría sentirse culpable. La frase exacta, sin variantes ("lo siento", "quizá"), es la decisión de la usuaria y la garantía de que no se inventa nada. Las sugerencias evitan el callejón sin salida. El texto de orientación es **texto fijo de la interfaz**, no de la API. Que no haya información tampoco garantiza que no haya problemas: por eso la orientación no afirma que "no hay problemas". |
| **Error de red** (sin conexión, sin respuesta, tiempo agotado, error 500 u otro 5xx distinto de 503) | Caja de error (apartado 7.6: borde izquierdo grueso, icono, "Error:") **en el flujo de la conversación, justo bajo la pregunta**, con botón "Intentar de nuevo" que reenvía la misma pregunta | "Error: no hemos podido enviar su pregunta. Compruebe su conexión a internet e inténtelo de nuevo." | `role="alert"` (se anuncia ya). El foco **no** se mueve (se queda en el campo o el ejemplo usado); si la persona pulsa "Intentar de nuevo", el foco se queda en ese botón mientras dura y la respuesta o el nuevo error sustituye a la caja | Qué pasó, qué hacer y la acción, en el mismo sitio (como en el apartado 9). La caja **no** es una burbuja del asistente: el asistente solo habla con datos; un fallo técnico no es "algo que diga el asistente". Sin códigos técnicos. |
| **503** (servicio sin datos) | Caja de error igual, **sin** botón de reintentar inmediato | "Error: el asistente no tiene datos disponibles ahora mismo. Vuelva a intentarlo más tarde." | `role="alert"` | Igual que el 503 del buscador (apartado 9): reintentar al instante no sirve de nada. |
| **429** (demasiadas preguntas) | Caja de **aviso** (colores de aviso, palabra "Aviso:", no "Error:") bajo la pregunta, con botón "Intentar de nuevo" | "Aviso: ha hecho muchas preguntas seguidas. Espere unos segundos y vuelva a intentarlo." | `role="alert"`. El botón "Enviar" sigue activo (no se bloquea por un temporizador invisible); si la API manda `Retry-After`, se puede añadir "(unos N segundos)" | Es un límite del servicio, no una falta de la persona: se dice con calma y con un plazo humano ("unos segundos"). Es un aviso, no un error, para no alarmar. |
| **422 o validación en el campo** | Mensaje bajo el campo (ver 8.3.7); **no** se añade burbuja ni se envía nada | Ver 8.3.7 | `aria-invalid`, `aria-describedby`, `role="alert"` y el foco vuelve al campo | Mismo patrón que el error de entrada del buscador (7.2.4). |
| **422 inesperado** (la API lo devuelve aunque el campo parecía válido) | Caja de error bajo la pregunta, sin botón de reintentar; el texto enviado se devuelve al campo | "Error: no hemos podido entender su pregunta. Pruebe a escribirla de otra forma." | `role="alert"` | Mismo criterio que "Parámetro rechazado" del apartado 9: el `detail` técnico nunca se muestra. |
| **Reintento correcto** | La caja de error desaparece y entra la respuesta normal | - | Se añade al log | No dejar un error que ya no aplica. |

#### 8.3.7 Validación del campo y contador (máximo 300 caracteres)

Se valida **antes de enviar**, con el mensaje recortado de espacios sobrantes (igual que el buscador, 7.2.3).

| Caso | Texto exacto bajo el campo | Por qué |
|---|---|---|
| Vacío | "Error: escriba su pregunta." | Dice qué falta. |
| Demasiado corto (menos de 2 caracteres) | "Error: escriba una pregunta con al menos 2 letras." | Mismo mínimo que el buscador y la API de búsqueda; el valor definitivo lo fija `docs/API.md`. |
| Demasiado largo (más de 300) | "Error: la pregunta es demasiado larga (412 de 300 caracteres). Acórtela, por favor." | Dice cuánto se ha pasado y qué hacer; el número real evita adivinar. |
| Cerca del límite (quedan 30 o menos) | "Le quedan 30 caracteres" (en el lugar del contador, color de aviso con la palabra, no solo color) | Avisar antes de que moleste. |

- **Por qué 300 y no menos**: una pregunta normal ("¿Hay problemas con el ibuprofeno?") ronda los 35 caracteres; 300 admite una frase larga y limita textos pegados enormes (también reduce la superficie de abuso). El límite se aplica igual en servidor (422): la interfaz solo se adelanta. Valor por confirmar con backend.
- Cada error incluye icono y la palabra "Error:" (nunca solo color); el borde del campo pasa a `--estado-error-texto`; `aria-invalid="true"`; al corregir, el error se retira.
- El botón "Enviar" **no** se desactiva por un texto no válido: se deja pulsar y explica el motivo. Por qué: un botón apagado sin explicación es de lo más confuso para quien tiene poca experiencia digital.
- Si el texto es válido, la pregunta se envía, **el campo se vacía** y el foco se queda en él.

#### 8.3.8 Seguridad del texto mostrado

- La `respuesta`, el `nombre` de las fuentes y cualquier texto que venga de la API se escriben en la página **solo como texto plano** (en JavaScript, `textContent` o `createTextNode`; **nunca** `innerHTML`, `outerHTML` ni `insertAdjacentHTML`). Una etiqueta como `<b>` o `<script>` se vería literalmente.
- Los enlaces "Ver detalle" se construyen con el `cn` **codificado** (`encodeURIComponent`) en la ruta `#/problema/{cn}`; la URL no se toma de la respuesta.
- La pregunta de la usuaria también se muestra como texto plano.
- No se convierten en enlaces las direcciones que aparezcan dentro de la respuesta. Por qué: solo es enlace lo que el diseño decide; un texto de la base de datos no debe poder llevar a otra web sin que la persona lo espere.
- Por qué todo esto: aunque hoy el texto lo genera nuestro motor a partir de plantillas, la base de datos contiene texto de terceros (observaciones de la AEMPS). Tratar todo como texto plano cierra de raíz la inyección de HTML, y es gratis.

#### 8.3.9 Qué pasa al recargar: no se guarda nada (recomendado)

- **Al recargar o cerrar la pestaña, la conversación desaparece** y vuelve la bienvenida. No se usa `localStorage`, `sessionStorage`, IndexedDB, cookies ni la dirección (`#/asistente` no lleva la pregunta).
- Por qué: las preguntas pueden revelar la medicación de la persona, que es un dato de salud; muchos usos son en móviles o equipos compartidos (familia, biblioteca, centro de mayores); y no guardar es lo más simple y no requiere aviso legal de tratamiento de datos en el navegador. El coste es pequeño: preguntar de nuevo cuesta un toque gracias a los ejemplos.
- Sí se conserva mientras la pestaña siga abierta y la persona navegue dentro de la web (ver "Ver detalle" y "Atrás", 8.3.1), y existe el botón "Borrar la conversación".
- El aviso permanente lo dice (8.3.5).
- Fuera del alcance del diseño, pero que conviene confirmar: que el **servidor tampoco registre el texto de las preguntas** en los registros (logs), o que, si lo hace, esté dicho en el aviso.

#### 8.3.10 Accesibilidad específica del asistente

| Tema | Decisión | Por qué |
|---|---|---|
| Región viva | Un único `<ol role="log" aria-live="polite">` (anuncio educado, sin interrumpir). `aria-atomic="false"` (solo lo añadido). El estado "Buscando..." va aparte, con `role="status"`; los errores, con `role="alert"` | Cada tipo de mensaje con la urgencia que le corresponde; no se lee dos veces lo mismo. |
| Foco tras enviar | **Se queda en el campo** (que se vacía) o, si se envió con un ejemplo, **en el ejemplo pulsado**. No salta a la respuesta | Mover el foco desorienta (apartado 10.3). La respuesta se anuncia por la región viva y la persona puede seguir escribiendo. Quien quiera releer, sube con las flechas del lector o con Mayús+Tab. |
| Foco al entrar | Al abrir `#/asistente` el foco va al `<h1>` (`tabindex="-1"`) | Regla general de cambio de vista (10.3). |
| Orden de lectura y tabulación | Cabecera, `<h1>`, aviso, conversación (enlaces "Ver detalle" y botones "Ver las N restantes"), "Pruebe con:", etiqueta y campo, Enviar, "Borrar la conversación", pie. El orden del código es el visual | Sin `tabindex` positivo. El aviso va antes de la conversación para leerse primero. |
| Teclado | Intro en el campo = enviar; Intro o Espacio en un ejemplo = enviar esa pregunta; Tab/Mayús+Tab recorren todo; no hay Escape ni atajos propios | Todo lo hace el navegador por defecto; no hay nada que aprender. |
| Historial navegable | Cada mensaje es un `<li>` en una lista; las fuentes, otra lista anidada; los enlaces son alcanzables con Tab; enlace "Ir al campo de mensaje" al inicio | Se recorre con flechas de lector, con Tab y por listas, sin código especial. |
| Objetivos táctiles | Campo 56 px, Enviar 56 px, ejemplos, "Ver detalle", "Ver las N restantes", "Intentar de nuevo" y "Borrar la conversación" >= 44 px, separados >= 8 px | Apartado 6. |
| Foco visible | Mismo anillo de 3 px con halo (`--color-foco`, `--foco-halo`) en campo, botones, ejemplos y enlaces | Apartado 10.2. |
| Movimiento | Sin animación de "escribiendo" letra a letra, sin deslizar burbujas al entrar; el círculo gira solo si no hay `prefers-reduced-motion` (si lo hay, texto estático); el desplazamiento a la respuesta es instantáneo con esa preferencia | Nada se mueve por sorpresa. |
| Color | Nada se distingue solo por color: quién habla (texto, icono, forma, posición), el aviso ("Aviso:"/"Error:"), el límite del contador (texto) | Apartado 10.1. |
| Contraste | No se añaden colores nuevos: todos los tokens `--chat-*` son alias de colores medidos (valores en `tokens.css`; mínimo 6,6:1 en texto y 5,3:1 en bordes, que piden 3:1; claro y oscuro) | Un color nuevo sin medir es un riesgo evitable. |
| Zoom 200 % y 320 px | Todo en `rem`, sin scroll horizontal, nombres largos con `overflow-wrap: anywhere`, campo y botón apilados | WCAG 1.4.4 y 1.4.10. |
| `lang` y lectura de iconos | `lang="es"`; los iconos de persona, bocadillo, "i" y flecha son `aria-hidden="true"`: el rótulo "Usted"/"Asistente" ya identifica | Sin ruido para el lector de pantalla. |

---

## 9. Estados (todas las vistas de datos)

Toda zona que carga datos debe tener estos estados diseñados; nunca una pantalla en blanco.

| Estado | Qué se muestra | Texto exacto | Por qué |
|---|---|---|---|
| **Inicial / vacío** (aún no ha buscado) | No hay zona de resultados; el propio panel del buscador (titular, etiqueta, ayuda y ejemplos "ibuprofeno" y "amoxicilina") invita a buscar | (los textos del buscador, apartado 7.2) | Más limpio que un cuadro "no hay nada" bajo el buscador, y los ejemplos enseñan qué escribir. |
| **Cargando** | Indicador + texto, `aria-busy` | "Cargando resultados..." | Confirma que la acción se registró. Se usa también al marcar/desmarcar un filtro. |
| **Sin resultados** | Mensaje informativo con consejos y botón "Ver todos los problemas" | "No hemos encontrado problemas de suministro para «xyz». Compruebe que está bien escrito o pruebe con una parte del nombre. Que no aparezca no garantiza que no haya problemas: consulte a su farmacéutico." | No es un error: es un resultado válido (la API responde 200 con `total: 0`). Y evita falsa tranquilidad en un tema de salud. |
| **Sin resultados por filtros** (hay filtros activos en "Más opciones") | Mensaje informativo con botón secundario "Quitar filtros" y la lista de filtros activos | "No hemos encontrado problemas con los filtros elegidos (resueltos, sin los vencidos). Pruebe a quitarlos." | Con el bloque cerrado, lo escondido sería la causa; el mensaje la dice. Caso particular siguiente. |
| **Sin resultados por "Ocultar los vencidos"** (la casilla está marcada) | Mensaje informativo con botón secundario "Quitar filtros" | "No hay problemas que mostrar con «Ocultar los vencidos». Desmarque esa opción para ver también los que tienen la fecha de fin ya pasada." | Dice cuál es la causa y cómo salir; sin esto parecería que no existen problemas. |
| **Página fuera de rango** (`resultados` vacío con `total` > 0) | Se vuelve a la página 1 y se muestra el listado normal | (sin mensaje) | Es un caso técnico que la persona no debe sufrir. |
| **Error de red / servidor** (sin respuesta, 500) | Mensaje de error con botón "Intentar de nuevo" | "No hemos podido obtener los datos. Compruebe su conexión a internet e inténtelo de nuevo en unos minutos." | Dice qué pasó, qué hacer y ofrece la acción en el mismo sitio. Sin códigos técnicos (el detalle va a la consola). |
| **Servicio sin datos** (503) | Mensaje de error sin botón de reintentar inmediato | "El servicio no tiene datos disponibles ahora mismo. Vuelva a intentarlo más tarde." | El detalle de la API ("Ejecuta primero la importación") es para quien programa, no para quien consulta. |
| **Error de entrada** (campo vacío o de una letra) | Mensaje bajo el campo con icono y la palabra "Error:", borde del campo en color de error, foco al campo, `aria-invalid` (detalle en 7.2.4) | Vacío: "Error: escriba el nombre de un medicamento." Una letra: "Error: escriba al menos 2 letras del nombre del medicamento." | Explica cómo corregirlo, no solo que está mal. Coincide con el mínimo de la API. |
| **Parámetro rechazado** (422) | Se trata como error de red | (texto de "Error de red") | La persona no puede corregir un parámetro interno; el `detail` (texto o lista) nunca se muestra en pantalla. |
| **No encontrado** (detalle inexistente, 404) | Mensaje + enlace "Volver al listado" | "No encontramos este problema de suministro. Puede que haya sido retirado." | Salida clara, no callejón sin salida. |
| **Estados del Asistente** (bienvenida, enviando, respuesta, "No tengo información sobre esto", red, 429, 503, 422) | Diseñados aparte, con sus textos | Ver 8.3.6 y 8.3.7 | El chat tiene estados propios (p. ej. el "no hay datos" no es un error); se detallan junto a su pantalla. |
| **Datos desactualizados** (opcional) | Aviso amarillo | "Los datos pueden no estar actualizados. Última actualización: 12/11/2026." | Transparencia en información sanitaria. |

Normas de estilo de los mensajes:
- Se habla de **usted** y en frases cortas. Por qué: tono respetuoso para público amplio.
- Sin tecnicismos ("error 500", "timeout", "JSON").
- Los errores nunca culpan a la persona.
- Al mostrar error o resultados nuevos, no se mueve el foco de forma inesperada, salvo el error de entrada (foco al campo).

---

## 10. Accesibilidad (checklist obligatoria)

### 10.1 Contraste
- Texto normal >= 4,5:1; texto grande y componentes UI >= 3:1. Todos los tokens ya cumplen (apartado 4).
- Prohibido usar el color como único indicador (estado, vencido, error, enlace). Los enlaces dentro de texto van **subrayados**.

### 10.2 Foco visible
- Contorno de 3 px (`--foco-grosor`) en `--color-foco` con separación de 2 px, más halo exterior del color de fondo para verse sobre cualquier superficie.
- Se usa `:focus-visible`: se ve con teclado y no molesta con ratón.
- **Nunca** `outline: none` sin sustituto.
- La casilla "Ocultar los vencidos", el `<summary>` de "Más opciones", los ejemplos y el campo grande llevan el mismo contorno de foco. En el campo y en el botón "Buscar" el anillo rodea la píldora entera (con halo del color de fondo para que se vea sobre el botón azul).
- La casilla "Ocultar los vencidos" dibuja el contorno alrededor de casilla y texto a la vez.
- Por qué: quien navega con teclado necesita saber siempre dónde está.

### 10.3 Teclado
- Todo se puede hacer con teclado: Tab/Mayús+Tab navegan, Intro activa enlaces y botones, Espacio activa botones y casillas.
- El orden de tabulación sigue el orden visual (no usar `tabindex` positivo).
- Al cambiar de vista (listado a detalle), el foco se mueve al `<h1>` de la nueva vista (con `tabindex="-1"`). Por qué: sin esto, el lector de pantalla no sabe que la página cambió.
- Al marcar un filtro, el foco **no** se mueve: se queda en la casilla y el cambio se anuncia en el contador. Por qué: mover el foco desorienta.
- Sin trampas de teclado; no hay menús que se abran solo con hover.
- Buscador con teclado: Tab llega al campo, escribir, Intro busca. Después Tab pasa por "Buscar", los ejemplos (Intro o Espacio los lanza) y "Más opciones" (Intro o Espacio abren y cierran). Con "Más opciones" abierto, Tab recorre Estado (flechas para cambiar), la casilla y el selector.
- Pulsar un ejemplo no mueve el foco (7.2.3).

### 10.4 Etiquetas y semántica
- Todo campo con `<label>` visible; botones con texto (si solo hay icono, `aria-label`).
- Un `<h1>` por vista; títulos sin saltos de nivel.
- `lang="es"` en `<html>`; `<title>` distinto por vista ("Detalle: AMOXICILINA - Problemas de suministro").
- Zonas dinámicas con `aria-live`/`role="status"`/`role="alert"` según urgencia.
- Iconos decorativos (incluido el reloj de "Vencido") con `aria-hidden="true"`.
- Texto de enlace descriptivo: "Ver detalle de AMOXICILINA", no "Pulse aquí". (Se puede conseguir con texto visualmente oculto.)
- El buscador va en `<form role="search">`; el campo tiene `<label>` visible, la lupa es decorativa y los ejemplos son botones con texto ("ibuprofeno"). El recuento de filtros activos está dentro del `<summary>` para que se anuncie.
- Objetivos táctiles: campo 64 px, botón "Buscar" 56 px, ejemplos y "Más opciones" al menos 44 px, casilla con su texto al menos 44 px.
- El chip "Tipo N" lleva el prefijo oculto "Tipo de problema: " (apartado 7.11).

### 10.5 Tamaño y zoom
- Todo en `rem`; la página debe funcionar con zoom del 200 % sin perder contenido ni scroll horizontal (WCAG 1.4.4 / 1.4.10).
- Meta viewport sin bloquear el zoom (nunca `user-scalable=no`).

### 10.6 Movimiento y preferencias
- `prefers-reduced-motion`: sin animaciones (token `--transicion: 0ms`); además, el desplazamiento hasta los resultados es instantáneo y la flecha de "Más opciones" no gira.
- `prefers-color-scheme`: tema oscuro automático.
- No hay contenido que parpadee ni se mueva solo.

### 10.7 Comprobación antes de dar una vista por terminada
1. Recorrerla solo con teclado.
2. Zoom al 200 %.
3. Revisar con Lighthouse (pestaña Accessibility) o la extensión axe DevTools.
4. Probar con un lector de pantalla (VoiceOver en Mac: Cmd+F5) al menos una vez.
5. En la portada: probar Intro, el botón, los dos ejemplos, el error con campo vacío y con una letra, y abrir y cerrar "Más opciones" solo con teclado; comprobar que el recuento de filtros se actualiza y que con estado "Resueltos" la casilla de vencidos queda desactivada.
6. Ver las seis combinaciones de la tabla 7.12 (incluida "activo + vencido") con datos de ejemplo, en tema claro, en oscuro y con el color desactivado (escala de grises): "Vencido" debe seguir distinguiéndose por palabra, icono y borde.

7. En el Asistente: pasar la **checklist ampliada del apartado 10.8**.

### 10.8 Checklist ampliada del Asistente

Marcar cada punto antes de dar la pantalla por terminada.

**Contenido y honestidad**
- [ ] Toda respuesta sale de la API; la interfaz no añade datos, ni reescribe `respuesta`, ni inventa estado o fechas de las fuentes.
- [ ] Con `encontrado: false` se ve exactamente "No tengo información sobre esto" (comparar carácter a carácter), sin colores de error ni la palabra "Error".
- [ ] El aviso permanente es visible siempre, sin botón de cerrar, y dice: qué es, que no es un médico, que no da consejos ni dosis, que consulte a su médico o farmacéutico, la fecha de los datos (la misma que el pie) y que las preguntas no se guardan en el navegador.
- [ ] La fecha del aviso coincide con la del pie; si no hay fecha, no se inventa.

**Teclado y foco**
- [ ] Todo se hace solo con teclado: escribir, Intro envía, ejemplos con Intro o Espacio, "Ver detalle", "Ver las N restantes", "Intentar de nuevo", "Borrar la conversación".
- [ ] El orden de tabulación coincide con el visual y no hay `tabindex` positivo.
- [ ] Tras enviar, el foco se queda en el campo (o en el ejemplo pulsado) y el campo se vacía.
- [ ] Tras "Borrar la conversación", el foco va al campo; al entrar en la vista, al `<h1>`.
- [ ] Foco visible (anillo de 3 px con halo) en campo, botones, ejemplos y enlaces, en claro y en oscuro.
- [ ] No hay trampas de teclado ni scroll interno en la conversación.

**Lectores de pantalla**
- [ ] El `<ol role="log">` existe vacío al cargar la página y anuncia cada respuesta nueva una sola vez.
- [ ] "Buscando en la base de datos..." se anuncia (`role="status"`) y no se repite como mensaje del historial.
- [ ] Los errores se anuncian al momento (`role="alert"`); los errores del campo llevan `aria-invalid` y `aria-describedby`.
- [ ] Cada mensaje se identifica con "Usted" o "Asistente" en texto; los iconos son `aria-hidden`.
- [ ] El enlace "Ver detalle" se anuncia con el nombre del medicamento ("Ver detalle de IBUPROFENO...").
- [ ] El contador no habla en cada tecla; solo avisa al llegar a 30 caracteres de margen.

**Visual**
- [ ] Quién habla se distingue también en escala de grises (nombre, icono, posición, forma de esquina, borde).
- [ ] Contraste >= 4,5:1 en texto y >= 3:1 en bordes y foco, en claro y en oscuro (tokens `--chat-*` verificados).
- [ ] Objetivos >= 44 px (campo y Enviar, 56 px) y separación >= 8 px.
- [ ] Zoom 200 % y ancho de 320 px sin scroll horizontal; nombres largos no desbordan.
- [ ] `prefers-reduced-motion`: sin giro, sin desplazamiento suave, sin animaciones.
- [ ] El campo no es fijo en el borde inferior y no tapa contenido.

**Estados** (probar cada uno con una respuesta simulada)
- [ ] Bienvenida (sin mensajes), con los dos ejemplos.
- [ ] Enviando, con el mensaje de 8 s ("Esto está tardando...") y el corte a los 20 s.
- [ ] Respuesta con datos y fuentes (1, 5 y más de 5 fuentes), y respuesta con datos sin fuentes (recuento).
- [ ] "No tengo información sobre esto" con sugerencias.
- [ ] Error de red (con "Intentar de nuevo"), 503 (sin botón), 429 (aviso), 422 inesperado.
- [ ] Campo vacío, 1 carácter, 300 exactos (se envía) y 301 (error con el número).

**Seguridad y privacidad**
- [ ] Todo texto de la API y de la usuaria entra por `textContent`; probar una respuesta con `<img src=x onerror=alert(1)>` y comprobar que se ve literal.
- [ ] El `cn` de la ruta de "Ver detalle" va codificado; ninguna URL sale de la respuesta.
- [ ] No hay `localStorage`, `sessionStorage`, cookies ni la pregunta en la URL; al recargar, la conversación desaparece.
- [ ] "Atrás" desde un detalle vuelve al asistente con la conversación intacta.

---

## 11. Responsive (diseño adaptable)

Enfoque **mobile-first**: se escribe el CSS para móvil y se añaden `@media (min-width: ...)` para pantallas mayores. Por qué: gran parte de la gente consultará desde el móvil, y es más fácil "ampliar" que "recortar".

| Ancho | Nombre | Comportamiento |
|---|---|---|
| < 640 px | Móvil | Una columna. Margen lateral 16 px. Titular a 36 px. Buscador: campo a todo el ancho y botón **debajo**, también a todo el ancho (56 px). Ejemplos en una fila que baja de línea si no cabe. "Más opciones" a todo el ancho; dentro, filtro de estado en vertical y casilla "Ocultar los vencidos" debajo, a todo el ancho. Tarjetas a todo el ancho. Navegación de la cabecera en línea, sin menú hamburguesa (solo 2 enlaces). |
| 640 - 1023 px | Tableta | Campo y botón **en la misma fila** (botón integrado en la píldora). Margen 24 px. Tarjetas en una columna (más fácil de escanear con las fechas). |
| >= 1024 px | Escritorio | Contenido centrado, máx. 1152 px; panel del buscador centrado, máx. 704 px. Margen 32 px. Titular hasta 60 px. Listado en 2 columnas; detalle con "Qué ocurre" a todo el ancho y "Fechas" y "Datos del medicamento" en dos columnas. |

Notas:
- Sin menú hamburguesa: esconder la navegación obliga a un clic extra y mucha gente mayor no reconoce el icono.
- Los puntos de corte van en `rem` (40 rem y 64 rem) para que también respondan si la persona agranda la letra. Las variables CSS no funcionan dentro de `@media`, por eso `tokens.css` solo los documenta.
- Las tarjetas apilan las etiquetas (estado y vencido) debajo del título, siempre; en pantallas anchas no se mueven a la derecha porque, con dos etiquetas, se desalinearían con títulos largos. Por qué: una posición fija es más fácil de escanear.
- Las dos etiquetas pasan a la línea siguiente si no caben, sin recortarse.
- Sin tablas para el listado; si en el futuro hay tabla, se convierte en tarjetas en móvil.

---

## 12. Textos clave en español (catálogo)

| Lugar | Texto |
|---|---|
| Título de la web | Problemas de suministro de medicamentos |
| Subtítulo | Información oficial de la Agencia Española de Medicamentos y Productos Sanitarios (AEMPS) |
| Titular de la portada | ¿Falta algún medicamento? |
| Frase bajo el titular | Consulte los problemas de suministro comunicados por la AEMPS. |
| Etiqueta del buscador | Buscar un medicamento |
| Ayuda | Escriba el nombre o parte del nombre. |
| Ejemplos | Pruebe con: ibuprofeno, amoxicilina |
| Bloque de filtros | Más opciones / Más opciones (1 filtro activo) / Más opciones (2 filtros activos) |
| Botón de limpiar filtros | Quitar filtros |
| Orden | Ordenar por: Inicio más reciente primero / Inicio más antiguo primero / Nombre (de la A a la Z) |
| Error de entrada | Error: escriba el nombre de un medicamento. / Error: escriba al menos 2 letras del nombre del medicamento. |
| Botón mientras carga | Buscando... |
| Botón | Buscar |
| Filtro de estado | Estado: Activos / Resueltos / Todos |
| Filtro de vencidos (label) | Ocultar los vencidos |
| Filtro de vencidos (ayuda) | Oculta los problemas cuya fecha de fin prevista ya pasó. |
| Filtro de vencidos (ayuda con "Resueltos") | No se aplica a los problemas resueltos. |
| Badge de estado | Activo / Resuelto |
| Badge de vencido | Vencido |
| Contador | 12 problemas encontrados / 1 problema encontrado |
| Contador con filtro de vencidos | 12 problemas encontrados, sin contar los vencidos |
| Fecha de inicio | Desde (tarjeta) / Inicio del problema (detalle) |
| Fecha de fin | Fin previsto |
| Fin vencido (junto a la fecha) | (esta fecha ya pasó) |
| Sin fecha de fin (tarjeta) | Sin fecha de fin prevista |
| Sin fecha de fin (detalle) | Sin fecha de fin prevista. La AEMPS todavía no ha comunicado cuándo terminará. |
| Aviso de vencido (detalle) | Fecha de fin superada. La fecha de fin prevista (dd/mm/aaaa) ya pasó, pero la AEMPS todavía mantiene este problema como activo. Es posible que ya se haya resuelto o que la fecha se haya ampliado. Consulte a su farmacéutico. |
| Tipo (códigos 1 a 9) | Texto oficial de la AEMPS (tabla del apartado 7.11), precedido de "Tipo de problema:" |
| Tipo (códigos sin texto oficial) | Tipo N (por ejemplo "Tipo 10"); en el detalle, término "Tipo de problema" |
| Nota del tipo con texto oficial (detalle) | Texto publicado por la AEMPS en CIMA. |
| Nota del tipo sin texto oficial (detalle) | No disponemos del significado de este tipo. Lea las observaciones para saber qué ocurre. |
| Enlace al detalle | Ver detalle |
| Volver | Volver al listado |
| Quitar filtros | Quitar filtros |
| Reintentar | Intentar de nuevo |
| Asistente: enlace de cabecera | Asistente |
| Asistente: titular | Pregunte al asistente |
| Asistente: frase bajo el titular | Consulta los problemas de suministro de medicamentos ya cargados. |
| Asistente: aviso permanente | Ver apartado 8.3.5 (literal) |
| Asistente: rótulos de los mensajes | Usted / Asistente |
| Asistente: bienvenida | Hola. Puedo decirle qué problemas de suministro hay en la base de datos de la AEMPS: por ejemplo, si hay problemas con un medicamento o cuántos hay activos. Pregúnteme lo que quiera saber o elija una de estas preguntas: |
| Asistente: ejemplos | Pruebe con: / ¿Hay problemas con el ibuprofeno? / ¿Cuántos problemas activos hay? |
| Asistente: etiqueta del campo | Escriba su pregunta |
| Asistente: ayuda del campo | Por ejemplo: ¿Hay problemas con el ibuprofeno? |
| Asistente: contador | 0 de 300 caracteres / Le quedan 30 caracteres |
| Asistente: botón | Enviar / Enviando... |
| Asistente: enviando | Buscando en la base de datos... / Esto está tardando más de lo habitual... |
| Asistente: sin datos | **No tengo información sobre esto** + Solo puedo responder con los datos de problemas de suministro que tengo cargados. Puede preguntarme, por ejemplo: |
| Asistente: fuentes | Fuentes / Código nacional: 123456 / Ver detalle / Ver las N restantes |
| Asistente: errores del campo | Error: escriba su pregunta. / Error: escriba una pregunta con al menos 2 letras. / Error: la pregunta es demasiado larga (412 de 300 caracteres). Acórtela, por favor. |
| Asistente: error de red | Error: no hemos podido enviar su pregunta. Compruebe su conexión a internet e inténtelo de nuevo. |
| Asistente: 503 | Error: el asistente no tiene datos disponibles ahora mismo. Vuelva a intentarlo más tarde. |
| Asistente: 429 | Aviso: ha hecho muchas preguntas seguidas. Espere unos segundos y vuelva a intentarlo. |
| Asistente: 422 inesperado | Error: no hemos podido entender su pregunta. Pruebe a escribirla de otra forma. |
| Asistente: borrar | Borrar la conversación / Conversación borrada |
| Asistente: salto | Ir al campo de mensaje |
| Pie | Fuente: AEMPS. Esta web es informativa y no sustituye el consejo de su médico o farmacéutico. |

Por qué un catálogo: reutilizar siempre la misma palabra para lo mismo (nunca "Buscar" y a veces "Consultar"; nunca "Vencido" y a veces "Caducado", que se confundiría con la caducidad de un medicamento) reduce la confusión.

---

## 13. Qué NO hacer (resumen)

- No usar colores nuevos fuera de `tokens.css`.
- No usar `placeholder` como etiqueta.
- No quitar el contorno de foco.
- No usar texto menor de 16 px en lectura.
- No comunicar el estado ni el vencimiento solo con color.
- No usar carruseles, ventanas emergentes ni desplegables personalizados: los nativos de HTML ya son accesibles.
- No mostrar mensajes técnicos al usuario.
- No recalcular `estado` ni `vencido` con las fechas en el navegador: se usan tal cual los manda la API.
- No inventar nombres para `tipo_problema` (solo los textos oficiales del apartado 7.11; para el resto, "Tipo N"), ni dar color distinto a cada tipo.
- No poner los filtros a la vista junto al buscador ni quitar el recuento de filtros activos: el buscador es lo único protagonista y los filtros escondidos no deben perderse.
- No copiar logotipos, colores exactos ni textos de otras marcas (referencias del inicio de este documento).
- No usar fotos ni degradados bajo el texto, ni mallas, franjas de color difuminado u otros fondos decorativos: solo colores planos.
- No usar peso 300 ni más fino en ningún texto, ni espaciado negativo entre letras en ningún texto.
- No dejar que una sombra sea el único indicador de nada (hover, selección, elevación): siempre relleno, filo o borde además.
- No hacer botones de menos de 44 px de alto aunque sean píldora, ni usar bordes de control de menos de 3:1.
- No copiar tarjetas "destacadas" oscuras ni fondos de color crema de la referencia Stripe: nada debe parecer más importante que otra cosa por estética.
- No escribir "Caducado" en lugar de "Vencido", ni "Indefinido", "Pendiente" o un guion donde falta la fecha de fin.
- No atenuar (opacidad, gris) las tarjetas de problemas vencidos.
- No usar `title` o el hover para explicar algo importante: no funcionan con teclado ni en el móvil.
- Asistente: no ponerlo como panel o burbuja flotante; no fijar el campo al borde de la pantalla; no dar al chat una caja con scroll propio.
- Asistente: no usar `innerHTML` (ni equivalentes) con texto de la API o de la usuaria; todo es texto plano.
- Asistente: no guardar la conversación (ni en el navegador ni en la URL) y no distinguir quién habla solo por color o por el lado.
- Asistente: no presentar "No tengo información sobre esto" como error (sin rojo, sin "Error", sin `role="alert"`), ni cambiar la frase por variantes.
- Asistente: no hacer que el asistente "hable" para decir fallos técnicos (red, 429, 503): son cajas del sistema, no mensajes del asistente.
- Asistente: no añadir consejos, dosis ni interpretaciones a las respuestas, ni quitar el aviso permanente.

---

## 14. Entrega para la fase de frontend

- `frontend/tokens.css` se carga **antes** que cualquier otro CSS. Tokens nuevos de la versión 2.0: `--color-realce`, `--color-primario-suave`, `--color-primario-suave-texto`, `--buscador-alto`, `--buscador-ancho`, `--buscador-radio`, `--buscador-borde`, `--ejemplo-fondo`, `--ejemplo-texto`, `--ejemplo-borde`, `--texto-2xl`, `--texto-hero`, `--peso-extra`, `--interlineado-hero`, `--espaciado-hero`, `--espacio-9`, `--radio-xl`, `--sombra-lg`. Cambian de valor: la paleta (azul eléctrico `#1F3FE0`, blancos azulados), `--radio-sm/md/lg` (más redondeados) y la sombra media. Los demás nombres no cambian, así que el CSS actual sigue funcionando (con aspecto nuevo) mientras se rehace.
- **Tokens nuevos de la versión 2.1 (Asistente)**, todos alias de colores ya medidos: `--chat-ancho`, `--chat-burbuja-ancho`, `--chat-usuario-fondo/texto/borde`, `--chat-asistente-fondo/texto/borde`, `--chat-aviso-fondo/texto`, `--chat-radio-burbuja`, `--chat-radio-esquina`, `--chat-campo-alto-min`. No se ha tocado ningún nombre ni valor existente, y no hay colores nuevos (los contrastes están anotados en `tokens.css`). Por qué alias: un color nuevo exige medirlo y volver a justificarlo; reutilizar la paleta mantiene la web coherente.
- **Tokens de la versión 2.2 (forma)**, sin quitar ningún nombre.
  - **Cambian de VALOR:** `--radio-lg` (20 a 16 px), `--radio-xl` (28 a 24 px), `--sombra-sm`, `--sombra-md` y `--sombra-lg` (ahora alias de `--elev-1` y `--elev-3`, más suaves), `--espaciado-hero` (`-0.02em` a `0`). Ningún color existente cambia.
  - **NUEVOS (colores):** `--color-primario-pulsado` (claro y oscuro), `--estado-activo-borde`, `--estado-resuelto-borde`, `--estado-aviso-borde`, `--estado-info-borde`, `--estado-error-borde` (alias del texto del estado).
  - **NUEVOS (forma):** `--radio-xs`, `--elev-0`, `--elev-1`, `--elev-2`, `--elev-3`, `--borde-fino`, `--espacio-0`, `--separacion-tarjetas`, `--separacion-secciones`, `--separacion-botones`.
  - **NUEVOS (componentes):** `--boton-radio`, `--boton-alto`, `--boton-alto-grande`, `--boton-padding-x`, `--boton-padding-x-grande`, `--boton-texto-fondo-hover`; `--tarjeta-fondo`, `--tarjeta-fondo-detalle`, `--tarjeta-borde`, `--tarjeta-borde-hover`, `--tarjeta-radio`, `--tarjeta-radio-interior`, `--tarjeta-sombra`, `--tarjeta-sombra-hover`, `--tarjeta-padding`, `--tarjeta-padding-ancho`; `--chip-radio`, `--chip-alto-min`, `--chip-padding-x`; `--aviso-radio`, `--aviso-borde-izq`; `--buscador-boton-alto`, `--buscador-panel-radio`, `--buscador-panel-sombra`, `--buscador-panel-borde`; `--chat-fuente-radio`.
  - **NUEVOS (tipografía):** `--peso-cuerpo`, `--peso-etiqueta`, `--peso-titulo`, `--espaciado-normal`, `--numeros-tabulares`.
  - Alias que ya existían y ahora apuntan a la escala: `--chat-radio-esquina` (a `--radio-xs`, mismo 4 px).
- **Cambios de aspecto al recargar con el frontend actual** (solo por los valores de `tokens.css`, sin tocar HTML ni CSS): las tarjetas y las burbujas del asistente pasan de 20 a 16 px de radio y de una sombra mayor (`0 4px 16px`, 10 %) a una más fina y suave; el panel del buscador pasa de 28 a 24 px de radio y su sombra azul se alarga un poco y baja de intensidad (18 % a 16 %); el titular de la portada y del asistente tiene las letras una pizca más separadas. **Nada más cambia**: colores, tamaños, pesos, textos y comportamiento son los de antes. El resto de lo descrito en esta versión (tarjetas con filo y hover azul, botón "pulsado", chips con borde, cifras tabulares, cajas de aviso con borde completo, tarjetas de detalle) necesita tocar el CSS y el HTML: queda **pendiente del OK de la usuaria**.
- Tareas para frontend (Asistente, tras el OK): ruta `#/asistente` y enlace en la cabecera con `aria-current`; vista según 8.3; la constante `API_BASE` también para `POST /api/chat`; conversación solo en memoria; todo texto con `textContent`; datos de ejemplo simulados para cada estado (8.3.6), porque la API puede no devolver 429/503 a voluntad.
- **Aviso:** `frontend/tokens.css` ya contiene los valores nuevos; si `index.html` lo enlaza, la web actual cambia de colores en cuanto se recargue. El rediseño de pantallas (HTML y CSS propio) sigue pendiente del OK de la usuaria.
- Tareas para frontend tras el OK: portada con buscador grande y ejemplos (7.2), bloque `<details>` "Más opciones" con recuento y "Quitar filtros", línea de tipo de problema con el texto oficial, estados nuevos (9). Tarea para backend (opcional, 7.11): campo `tipo_texto` y corregir en `docs/API.md` la frase "CIMA no publica aquí el significado".
- Siguiente paso (otra fase, no incluida aquí): `frontend/index.html`, `css/estilos.css` y JavaScript siguiendo este documento.
- **Dirección de la API**: la API de la usuaria corre en `http://localhost:8001`. Se define **una sola vez** como constante de configuración al principio del JavaScript (por ejemplo `API_BASE = "http://localhost:8001"`) y todas las rutas (`/api/...`) se construyen a partir de ella. Por qué: si el puerto cambia, se toca una línea. Nota: `docs/API.md` todavía menciona `http://localhost:8000` como base de desarrollo; la dirección real de la usuaria es la 8001 y el contrato debería actualizarse.
- **Contrato de datos** (API v1.1). Campos del listado que la interfaz usa: `cn`, `nombre`, `tipo_problema`, `fecha_inicio`, `fecha_fin` (puede ser `null`), `estado` (`activo`/`resuelto`), `vencido` (booleano), `observaciones`. El detalle añade `actualizado_en`. Parámetros que la interfaz envía: `q`, `estado`, `ocultar_vencidos`, `orden`, `pagina`, `tamanio`. El parámetro `tipo` no se usa (apartado 7.11). Si la API no ofrece algo así, se ajusta con el agente de backend, no inventando datos en la interfaz.
- Datos de ejemplo para desarrollo: preparar al menos una respuesta simulada con `estado: "activo", vencido: true`, otra con `fecha_fin: null` y otra con `estado: "resuelto"`, porque los datos reales de hoy no tienen vencidos ni resueltos (apartado 7.9).
