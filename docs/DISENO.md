# Diseño UX/UI - Problemas de suministro de medicamentos (AEMPS)

Este documento define **cómo se ve y cómo se comporta** la web antes de programarla. Cada decisión lleva una línea de justificación ("Por qué") para que se entienda el criterio y se pueda aplicar a casos nuevos.

Los valores concretos (colores, tamaños, espacios) están en `frontend/tokens.css`. Este documento explica el porqué; el CSS tiene el valor.

- Versión del diseño: **1.1**, alineada con el contrato de la API `docs/API.md` v1.1 (la API es la fuente de verdad de los datos; este documento solo decide cómo se muestran).
- Cambios de la 1.1 respecto a la 1.0: nuevo campo `vencido` (apartados 4.2, 7.3, 7.9), filtro "Ocultar los vencidos" (7.2), fecha de fin ausente (7.10), tipo mostrado como "Tipo N" (7.11), convivencia de estado y vencido (7.12), y ajustes de coherencia con la API (mínimo de búsqueda, orden y estado por defecto).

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

---

## 2. Mapa de pantallas y flujo

```
 [Inicio / Buscador] --buscar--> [Listado de resultados] --elegir--> [Detalle]
        |                              ^                                |
        |                              |------ "Volver al listado" -----|
        +--(fase posterior)--> [Asistente (chatbot)]
```

- **Inicio y listado comparten página**: el buscador está arriba y los resultados debajo. Por qué: menos saltos entre pantallas y la persona ve de inmediato que su búsqueda ha funcionado.
- **Detalle** es una vista propia con su propia dirección (por ejemplo `#/problema/677012`, usando el `cn`). Por qué: así se puede compartir el enlace y el botón "Atrás" del navegador funciona como espera la gente.
- **Asistente** se pospone, pero se reserva su hueco en la navegación (apartado 8.3).

Flujo principal ("quiero saber si falta mi medicamento"):

1. Entra y ve un campo grande: "Escribe el nombre del medicamento".
2. Escribe y pulsa **Buscar** (o Intro).
3. Ve la lista con el estado de cada problema (Activo / Resuelto), la marca "Vencido" si corresponde, y las fechas.
4. Si lo desea, marca "Ocultar los vencidos" y la lista se actualiza al momento.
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
- **Ancho máximo del contenido 960 px** (`--ancho-contenido`): líneas muy largas se leen mal en pantallas grandes.

---

## 4. Paleta de color

Todos los pares se han medido con la fórmula de contraste de WCAG. Mínimos exigidos: **4,5:1** para texto normal, **3:1** para texto grande (24 px o 19 px en negrita) y para bordes e iconos de controles.

### 4.1 Tema claro

| Token | Valor | Uso | Contraste | Por qué |
|---|---|---|---|---|
| `--color-fondo` | `#FFFFFF` | Fondo de página | - | Máximo contraste y aspecto limpio. |
| `--color-superficie` | `#F3F6FA` | Tarjetas, cabecera | - | Gris azulado muy suave: separa zonas sin bordes pesados. |
| `--color-texto` | `#1A2332` | Texto principal | 15,8:1 | Casi negro pero no puro: cansa menos que `#000` sobre blanco. |
| `--color-texto-suave` | `#4A5568` | Fechas, ayudas | 7,5:1 | Pasa AAA (7:1); un gris más claro sería tentador pero ilegible. |
| `--color-borde` | `#6B7A8C` | Borde de campos y botones | 4,4:1 | Los controles necesitan 3:1 mínimo para distinguirse del fondo. |
| `--color-primario` | `#0B5CAD` | Enlaces, botón principal | 6,7:1 | Azul: se asocia a "pulsable" y a lo sanitario/institucional. |
| `--color-primario-hover` | `#084A8C` | Hover | 8,9:1 | Más oscuro = respuesta visible al acercar el ratón. |

### 4.2 Estados (siempre fondo + texto + icono)

| Estado | Fondo | Texto | Contraste | Icono y texto visible |
|---|---|---|---|---|
| Activo (la AEMPS lo marca como activo) | `#FDECEC` | `#9B1C1C` | 7,1:1 | "! Activo" |
| Resuelto (la AEMPS lo marca como resuelto o ya no lo publica) | `#E6F4E7` | `#1B5E20` | 6,9:1 | "✓ Resuelto" |
| **Vencido** (su fecha de fin prevista ya pasó) | `#F1EAF8` | `#4C2A78` | 9,4:1 | Reloj + "Vencido", con borde discontinuo `#7A5BA6` (4,6:1) |
| Aviso | `#FFF3D6` | `#7A4A00` | 6,8:1 | "Aviso:" |
| Información | `#E5F0FB` | `#0B4F8A` | 7,3:1 | "Información:" |
| Error | `#FDECEC` | `#9B1C1C` | 7,1:1 | "Error:" |

Por qué rojo/verde **y además** palabra e icono: rojo y verde son justo los colores que se confunden con el daltonismo más común; la palabra y el símbolo garantizan que el significado llega siempre. Por qué rojo oscuro y no rojo "chillón": el rojo brillante sobre fondo claro no llega a 4,5:1.

**Por qué el vencido es violeta y no otro color existente**:
- No puede ser rojo ni verde: ya significan "activo" y "resuelto", y `vencido` es un dato distinto que puede coincidir con "activo".
- No puede ser ámbar: el ámbar es el aviso de "datos desactualizados" de toda la web y se confundiría con él.
- El violeta oscuro es el que queda libre, se distingue de los otros tres también con las formas más comunes de daltonismo (cambia el tono y, sobre todo, la forma del borde), y llega a 9,4:1.

**Refuerzo que no depende del color** (obligatorio, los tres a la vez): (1) la palabra "Vencido"; (2) un icono de reloj; (3) borde discontinuo de 2 px (`--estado-vencido-borde-estilo`). Por qué tres: si falla la visión del color se lee la palabra, si falla la lectura del texto (poca experiencia) se reconoce el icono, y en modo de alto contraste de Windows, que sustituye los colores, el borde discontinuo sigue distinguiéndolo del resto.

### 4.3 Tema oscuro

Se activa solo con la preferencia del sistema (`prefers-color-scheme: dark`). Todos los pares siguen superando AA (ver comentarios en `tokens.css`: entre 5,3:1 y 15,3:1). Vencido en oscuro: texto `#DCC8F5` sobre `#2A1A40` (10,3:1) y borde `#A98BD6` (5,6:1).
Por qué solo automático y sin botón: menos controles, menos código, y respeta lo que la persona ya eligió en su móvil u ordenador. Por qué incluirlo: lo necesita quien tiene sensibilidad a la luz y es muy barato con variables CSS.
Detalle: en oscuro el botón primario usa texto oscuro sobre azul claro (`#7DB8F5`), no texto blanco, para mantener 8,6:1.

---

## 5. Tipografía

| Decisión | Valor | Por qué |
|---|---|---|
| Familia | Fuentes del sistema (`system-ui`...) | Cero descargas, carga instantánea, y son las fuentes a las que cada persona ya está acostumbrada. Sin dependencia de servidores externos (privacidad). |
| Tamaño base | **18 px** (`1.125rem`) | Mayor que los 16 px habituales: mejora la lectura para gente mayor o con baja visión. |
| Unidades | `rem`, nunca `px` en texto | Si la persona agranda la letra en su navegador, la web respeta su elección. |
| Escala | 14 / 16 / 18 / 20 / 24 / 32 px | Pocos tamaños bien diferenciados; evita decisiones arbitrarias. |
| Texto mínimo | 14 px, solo etiquetas cortas | Nada de lectura larga por debajo de 16 px. |
| Interlineado | 1,6 en texto, 1,25 en títulos | Espacio entre líneas que facilita no perderse al leer. |
| Ancho de línea | máx. 65 caracteres (`--ancho-lectura`) | Es el rango donde la lectura es más cómoda. |
| Pesos | 400 normal, 600 semi, 700 negrita | Jerarquía con peso además de tamaño. |
| Códigos (CN) | Fuente monoespaciada | Se distinguen bien los dígitos. |
| Alineación | A la izquierda; nunca justificado | El texto justificado crea espacios irregulares que dificultan la lectura. |

Jerarquía de títulos: un único `<h1>` por vista (32 px), `<h2>` para secciones (24 px), `<h3>` para tarjetas (20 px). No saltar niveles. Por qué: es cómo los lectores de pantalla construyen el "índice" de la página.

---

## 6. Espaciado y forma

- **Escala de 4 px** (4, 8, 12, 16, 24, 32, 48, 64 = `--espacio-1` a `--espacio-8`). Por qué: pocos valores repetidos dan un aspecto ordenado y evitan el "porque sí 13 px".
- **Objetivo táctil mínimo 44 x 44 px** (`--objetivo-minimo`). Por qué: dedos grandes o temblor de pulso necesitan blancos amplios (WCAG recomienda 44).
- **Separación entre tarjetas 16 px**, entre secciones 32-48 px. Por qué: agrupar visualmente lo que va junto (ley de proximidad).
- **Radios**: 8 px en campos y botones, 12 px en tarjetas, píldora en etiquetas de estado. Por qué: esquinas suaves se perciben amables; mantener pocos radios da coherencia.
- **Bordes de 2 px** en controles. Por qué: 1 px desaparece con baja visión.
- **Sombras muy suaves**: solo las tarjetas. Por qué: la jerarquía no debe depender de sombras (se pierden en modo de alto contraste); el borde ya delimita.

---

## 7. Componentes

### 7.1 Botón

- **Primario** ("Buscar", "Intentar de nuevo"): fondo `--color-primario`, texto `--color-sobre-primario`, alto mínimo 44 px, texto 18 px en semi-negrita.
- **Secundario** ("Volver al listado", "Quitar filtros"): fondo transparente, borde 2 px `--color-primario`, texto `--color-primario`.
- Estados: normal, hover (más oscuro), foco (ver 10.2), activo (`translateY(1px)`), deshabilitado (borde y texto grises con `aria-disabled`).
- Por qué: un único primario por vista deja claro "qué hago ahora"; las etiquetas son verbos ("Buscar"), no "Aceptar" ni "OK".
- Se usa siempre el elemento `<button>` (acción) o `<a>` (navegación), nunca un `<div>` clicable.

### 7.2 Campo de búsqueda y filtros

```
Buscar un medicamento              <- <label> visible, 18 px, negrita
Escriba el nombre o parte del nombre. Ejemplo: amoxicilina   <- ayuda, 16 px, gris
[______________________________] [ Buscar ]

Estado:  (o) Activos  ( ) Resueltos  ( ) Todos      <- <fieldset> + <legend>

[x] Ocultar los vencidos                            <- casilla + label visible
    Oculta los problemas cuya fecha de fin prevista ya pasó.   <- ayuda, 16 px, gris
```

- `<label for>` **visible** siempre (no solo "placeholder"). Por qué: el placeholder desaparece al escribir y suele tener bajo contraste.
- Texto de ayuda enlazado con `aria-describedby`.
- `type="search"`, `autocomplete="off"`, `name` descriptivo.
- Alto mínimo 48 px, borde 2 px `--color-borde`.
- Se envía con Intro (usar `<form>`). Por qué: es lo que hace instintivamente la gente.
- **Mínimo 2 letras** para buscar (la API rechaza menos con error 422). Por qué: la interfaz debe validar lo mismo que la API para avisar antes de enviar, con un mensaje claro (apartado 9).
- Filtro de estado: grupo de botones de opción (`<fieldset>` + `<legend>"Estado"`) con "Activos / Resueltos / Todos". **Por defecto "Activos"**. Por qué: coincide con el valor por defecto de la API (`estado=activo`) y con la pregunta real de la persona ("¿falta ahora mi medicamento?"); la versión 1.0 de este diseño proponía "Todos", pero mezclaría problemas ya cerrados con los vigentes. Radio buttons nativos son accesibles sin esfuerzo y se entienden mejor que un desplegable.

#### Filtro "Ocultar los vencidos" (casilla)

Corresponde al parámetro `ocultar_vencidos` de la API (apagado por defecto).

| Aspecto | Decisión | Por qué |
|---|---|---|
| Control | `<input type="checkbox" id="ocultar-vencidos" name="ocultar_vencidos">` nativo con `<label for>` | El elemento nativo ya trae teclado (Espacio), foco y lectura de pantalla ("casilla de verificación, marcada"). |
| Texto del label | **"Ocultar los vencidos"**, visible siempre, a la derecha de la casilla, 18 px | Es una acción en forma de verbo ("Ocultar"), igual que el resto de etiquetas; "vencidos" es la misma palabra que lleva la marca de las tarjetas, así se asocian. |
| Estado inicial | Desmarcada | La API no oculta nada por defecto; ocultar sin que la persona lo pida podría esconder un problema real. |
| Tamaño | Casilla de 24 px (`--casilla-tamano`) con borde de 2 px `--color-borde` (4,4:1); el área pulsable (casilla + label) mide al menos 44 px de alto y todo el texto es clicable | Objetivo táctil mínimo de 44 px (apartado 6). |
| Marcada | Fondo `--color-primario` con **marca de verificación** blanca (forma, no solo color) | Marcada/desmarcada se distingue sin ver colores. |
| Ayuda | Párrafo bajo el label enlazado con `aria-describedby`: "Oculta los problemas cuya fecha de fin prevista ya pasó." | Quien no sepa qué es "vencido" lo aprende ahí mismo, sin ventanas emergentes ni `title` (que no funcionan con teclado ni táctil). |
| Cuándo se aplica | **Al marcar o desmarcar**, sin pulsar Buscar; la lista se recarga y el contador (`aria-live="polite"`) anuncia el nuevo total | Una casilla que no hace nada hasta pulsar otro botón confunde a quien tiene poca experiencia. El foco se queda en la casilla. |
| Contador | Con la casilla marcada, el contador añade: "12 problemas encontrados, sin contar los vencidos" | Así se sabe que hay resultados ocultos y no se cree que no existen (información sanitaria). |
| Con estado "Resueltos" | La casilla se deshabilita (`disabled`) y la ayuda cambia a "No se aplica a los problemas resueltos." | Los resueltos no muestran la marca "Vencido" (apartado 7.12); ocultarlos por un motivo que no se ve sería incomprensible. |
| Persistencia | Se guarda en la dirección (`ocultar_vencidos=1`) | Para conservarla al volver del detalle (apartado 2). |
| Orden de tabulación | Campo, Buscar, Estado (una parada), Ocultar los vencidos | Sigue el orden visual. |
| Móvil | Va debajo del filtro de estado, ancho completo | Una columna sin sorpresas (apartado 11). |

### 7.3 Etiquetas de estado (badges)

| Etiqueta | Aspecto | Cuándo |
|---|---|---|
| `[! Activo]` | Rojo oscuro sobre rojo muy claro | `estado = "activo"` |
| `[✓ Resuelto]` | Verde oscuro sobre verde muy claro | `estado = "resuelto"` |
| `[reloj Vencido]` | Violeta oscuro sobre violeta muy claro, **borde discontinuo** de 2 px | `vencido = true` **y** `estado = "activo"` (ver 7.12) |

- Forma de píldora, 16 px, semi-negrita, altura mínima 32 px (no es un control, no necesita 44).
- El icono es decorativo (`aria-hidden="true"`) porque la palabra ya dice el estado. Por qué: ver 4.2.
- El icono de reloj es un SVG propio en línea con `fill="currentColor"` (esfera con dos agujas, 16 px). Por qué: hereda el color y funciona con alto contraste; las fuentes de iconos y los emoji cambian de aspecto según el sistema y a veces no se dibujan.
- Cuando hay dos etiquetas, van en la misma línea (se pasan a la siguiente si no caben), siempre en este orden: estado primero, vencido después, con 8 px de separación. Por qué: "Activo" es el dato principal de la AEMPS y "Vencido" lo matiza.
- Para el lector de pantalla cada etiqueta se anuncia como texto normal ("Activo", "Vencido"); la explicación de "Vencido" va en la línea de fecha (7.9). Por qué: la palabra sola es breve y la frase explicativa aparece donde la persona la necesita.

### 7.4 Tarjeta de resultado

```
+--------------------------------------------------------+
| AMOXICILINA CINFA 500 MG CAPSULAS                      |  <- h3 + enlace al detalle
| [! Activo] [reloj Vencido]                             |  <- estado, y vencido si procede
| Código nacional: 123456          [Tipo 5]              |
| Desde: 03/09/2026                                      |
| Fin previsto: 05/11/2026 (esta fecha ya pasó)          |  <- caso vencido
| Observaciones: Problema de fabricación...  (recortado) |
|                                  Ver detalle >          |
+--------------------------------------------------------+
```

Variantes de la línea de fin (ver 7.9 y 7.10):
- Con fecha futura o de hoy: `Fin previsto: 26/11/2026`
- Vencido: `Fin previsto: 05/11/2026 (esta fecha ya pasó)`
- Sin fecha: `Sin fecha de fin prevista`

- Toda la tarjeta es clicable **pero** el enlace real es el título (`<a>` dentro del `<h3>`) y se extiende con CSS. Por qué: un solo punto de foco por tarjeta (menos tabulaciones) y el lector de pantalla lee el nombre del medicamento como enlace.
- Fechas en formato **dd/mm/aaaa** y con etiqueta ("Desde", "Fin previsto"). Por qué: es el formato en España; sin etiqueta una fecha suelta no se entiende. (La API manda `YYYY-MM-DD`; se reordena el texto sin pasar por objetos `Date`, para que la zona horaria no mueva el día.)
- La tarjeta de un problema vencido **no se atenúa ni se pone en gris**: se ve igual que las demás, con su etiqueta. Por qué: bajar la opacidad reduce el contraste por debajo de AA, y un problema que la AEMPS sigue marcando como activo no debe parecer "apagado".
- El `cn` y el chip de tipo comparten línea; en móvil el chip pasa debajo.
- Observaciones recortadas a 2 líneas; el texto completo está en el detalle.

### 7.5 Lista de resultados

`<ul>` de tarjetas con un contador encima: **"12 problemas encontrados para «amoxicilina»"**, con `aria-live="polite"` (el lector lo anuncia al buscar). Orden por defecto: **inicio del problema más reciente primero** (`orden=fecha_inicio_desc` de la API). Por qué: lo recién comunicado es lo más probable que importe, y es el orden que ofrece la API (la versión 1.0 pedía "activos primero", pero ahora el estado se filtra, no se ordena; mezclar ambos es innecesario).
Paginación (si hay muchos): botones "Anterior" y "Siguiente" con "Página 2 de 5" (`pagina` y `total_paginas` de la API). Por qué: más claro que números sueltos y más fácil de pulsar.

### 7.6 Mensajes (aviso, error, información)

Caja con borde izquierdo grueso, icono, texto y, si procede, un botón. Rol `role="alert"` para errores (se anuncia ya), `role="status"` para informativos.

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

La API entrega un número (observado: 1 a 7 y 9 a 12) cuyo significado la AEMPS no publica en este servicio.

| Aspecto | Decisión | Por qué |
|---|---|---|
| Texto | **"Tipo N"** (por ejemplo "Tipo 5") | Es lo único que se sabe del dato; no se inventan nombres como "Fabricación" o "Rotura de stock". |
| Tarjeta | Chip neutro: fondo `--tipo-fondo`, borde 2 px `--tipo-borde`, texto `--tipo-texto`, forma de píldora, 16 px. Precedido de texto solo para lector de pantalla: "Tipo de problema: " | Sin color propio para no parecer un estado; el prefijo oculto hace que el lector diga "Tipo de problema: Tipo 5" y no un "Tipo 5" suelto. |
| Detalle | En la lista de definiciones: término `Tipo de problema`, valor `Tipo 5` | Aquí hay espacio para el nombre completo del dato. |
| Nota en el detalle | Bajo el valor, en texto suave: "La AEMPS no publica qué significa cada tipo. Lea las observaciones para saber qué ocurre." | Evita que la gente busque un significado que no existe y la dirige al texto que sí lo explica. |
| Color por tipo | **Ninguno**: todos los tipos se ven igual | Un color distinto por número sugeriría una gravedad o categoría que no conocemos. |
| Orden y agrupación | No se agrupa ni se ordena por tipo | Mismo motivo. |
| Filtro por tipo (`tipo`) | No forma parte de esta versión del diseño | Un filtro de números sin significado no ayuda a nadie con poca experiencia; se revisará si la AEMPS publica el significado. |
| Resumen (`por_tipo`) | Si se muestra, como lista "Tipo 5: 633 problemas" en orden de cantidad; nunca como gráfico de colores | Es información verdadera y verificable; el color la haría parecer una clasificación. |

Si la AEMPS publicara los significados, se sustituiría solo el texto del chip y de la lista, sin rediseñar nada.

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

```
CABECERA
-------------------------------------------------
h1  ¿Falta algún medicamento?
p   Consulte los problemas de suministro
    comunicados por la AEMPS.

[Buscar un medicamento             ]
[ ejemplo: amoxicilina  ] [ Buscar ]
Estado:  (o) Activos  ( ) Resueltos  ( ) Todos
[ ] Ocultar los vencidos
    Oculta los problemas cuya fecha de fin prevista ya pasó.
-------------------------------------------------
h2  Resultados
p   12 problemas encontrados para «amoxicilina»
[tarjeta]
[tarjeta]
[tarjeta]
[ Anterior ]  Página 1 de 2  [ Siguiente ]
-------------------------------------------------
PIE
```

Por qué un título en forma de pregunta: es la duda real de la persona y le dice enseguida para qué sirve la web.

### 8.2 Detalle de un problema

```
< Volver al listado

h1  AMOXICILINA CINFA 500 MG CAPSULAS
    [! Activo] [reloj Vencido]

[Aviso de vencido, solo si procede (ver 7.9)]
  Fecha de fin superada. La fecha de fin prevista (05/11/2026)
  ya pasó, pero la AEMPS todavía mantiene este problema como activo...

h2  Qué ocurre
p   Texto de observaciones completo...

h2  Fechas
dl  Inicio del problema      03/09/2026
    Fin previsto             05/11/2026 (esta fecha ya pasó)
                             -- o bien --
                             Sin fecha de fin prevista. La AEMPS todavía
                             no ha comunicado cuándo terminará.
    Última actualización     12/11/2026

h2  Datos del medicamento
dl  Código nacional          123456
    Tipo de problema         Tipo 5
                             La AEMPS no publica qué significa cada tipo.
                             Lea las observaciones para saber qué ocurre.

Aviso: Consulte a su farmacéutico por alternativas.
Fuente: AEMPS  [ Ver en la web de la AEMPS ]  (se abre en pestaña nueva, indicado en el texto)
```

- **Lista de definiciones (`<dl>`)** para pares etiqueta-valor: es la semántica correcta y los lectores la anuncian bien.
- Estado (y vencido) en el encabezado: es lo primero que se quiere saber.
- "Última actualización" sale de `actualizado_en` (fecha y hora UTC de la API): se muestra solo la fecha, en dd/mm/aaaa y hora de Madrid.
- Se quita "Presentación" como campo aparte: la API entrega el nombre completo en un único texto (`nombre`) y no se separa. Por qué: no se inventan datos que la API no da.
- Enlace externo con texto "(se abre en una pestaña nueva)" visible o `aria-label` equivalente. Por qué: no sorprender.

### 8.3 Asistente (chatbot) - fase posterior, solo reservado

```
h1  Asistente
p   Respondo solo con datos de esta base de datos de
    problemas de suministro. No doy consejo médico.

[ historial de mensajes  (role="log", aria-live="polite") ]
   Usted:      ¿Hay problemas con el ibuprofeno?
   Asistente:  Sí, he encontrado 2 problemas...

Escriba su pregunta
[______________________________] [ Enviar ]
Ejemplos: "¿Está activo el problema de X?"
```

Reglas ya decididas: mensajes del usuario y del asistente distinguidos por **nombre en texto** (no solo por color o lado); aviso fijo de límites; sugerencias de ejemplo para quien no sabe qué preguntar; estado "Escribiendo..." textual; el asistente responde "No tengo datos sobre eso" cuando no hay información. La API todavía responde 501 en este endpoint: mientras tanto, la entrada del menú no se muestra o lleva a una página con "El asistente todavía no está disponible."

---

## 9. Estados (todas las vistas de datos)

Toda zona que carga datos debe tener estos estados diseñados; nunca una pantalla en blanco.

| Estado | Qué se muestra | Texto exacto | Por qué |
|---|---|---|---|
| **Inicial / vacío** (aún no ha buscado) | Mensaje informativo con ejemplos | "Escriba el nombre de un medicamento para empezar. Por ejemplo: amoxicilina, ibuprofeno." | Evita el vacío intimidante y enseña qué escribir. |
| **Cargando** | Indicador + texto, `aria-busy` | "Cargando resultados..." | Confirma que la acción se registró. Se usa también al marcar/desmarcar un filtro. |
| **Sin resultados** | Mensaje informativo con consejos y botón "Ver todos los problemas" | "No hemos encontrado problemas de suministro para «xyz». Compruebe que está bien escrito o pruebe con una parte del nombre. Que no aparezca no garantiza que no haya problemas: consulte a su farmacéutico." | No es un error: es un resultado válido (la API responde 200 con `total: 0`). Y evita falsa tranquilidad en un tema de salud. |
| **Sin resultados por "Ocultar los vencidos"** (la casilla está marcada) | Mensaje informativo con botón secundario "Quitar filtros" | "No hay problemas que mostrar con «Ocultar los vencidos». Desmarque esa opción para ver también los que tienen la fecha de fin ya pasada." | Dice cuál es la causa y cómo salir; sin esto parecería que no existen problemas. |
| **Página fuera de rango** (`resultados` vacío con `total` > 0) | Se vuelve a la página 1 y se muestra el listado normal | (sin mensaje) | Es un caso técnico que la persona no debe sufrir. |
| **Error de red / servidor** (sin respuesta, 500) | Mensaje de error con botón "Intentar de nuevo" | "No hemos podido obtener los datos. Compruebe su conexión a internet e inténtelo de nuevo en unos minutos." | Dice qué pasó, qué hacer y ofrece la acción en el mismo sitio. Sin códigos técnicos (el detalle va a la consola). |
| **Servicio sin datos** (503) | Mensaje de error sin botón de reintentar inmediato | "El servicio no tiene datos disponibles ahora mismo. Vuelva a intentarlo más tarde." | El detalle de la API ("Ejecuta primero la importación") es para quien programa, no para quien consulta. |
| **Error de entrada** (campo vacío o de una letra) | Mensaje junto al campo, foco al campo | "Escriba al menos 2 letras del nombre del medicamento." | Explica cómo corregirlo, no solo que está mal. Coincide con el mínimo de la API. |
| **Parámetro rechazado** (422) | Se trata como error de red | (texto de "Error de red") | La persona no puede corregir un parámetro interno; el `detail` (texto o lista) nunca se muestra en pantalla. |
| **No encontrado** (detalle inexistente, 404) | Mensaje + enlace "Volver al listado" | "No encontramos este problema de suministro. Puede que haya sido retirado." | Salida clara, no callejón sin salida. |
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
- La casilla "Ocultar los vencidos" lleva el mismo contorno de foco, y se dibuja alrededor de casilla y texto a la vez.
- Por qué: quien navega con teclado necesita saber siempre dónde está.

### 10.3 Teclado
- Todo se puede hacer con teclado: Tab/Mayús+Tab navegan, Intro activa enlaces y botones, Espacio activa botones y casillas.
- El orden de tabulación sigue el orden visual (no usar `tabindex` positivo).
- Al cambiar de vista (listado a detalle), el foco se mueve al `<h1>` de la nueva vista (con `tabindex="-1"`). Por qué: sin esto, el lector de pantalla no sabe que la página cambió.
- Al marcar un filtro, el foco **no** se mueve: se queda en la casilla y el cambio se anuncia en el contador. Por qué: mover el foco desorienta.
- Sin trampas de teclado; no hay menús que se abran solo con hover.

### 10.4 Etiquetas y semántica
- Todo campo con `<label>` visible; botones con texto (si solo hay icono, `aria-label`).
- Un `<h1>` por vista; títulos sin saltos de nivel.
- `lang="es"` en `<html>`; `<title>` distinto por vista ("Detalle: AMOXICILINA - Problemas de suministro").
- Zonas dinámicas con `aria-live`/`role="status"`/`role="alert"` según urgencia.
- Iconos decorativos (incluido el reloj de "Vencido") con `aria-hidden="true"`.
- Texto de enlace descriptivo: "Ver detalle de AMOXICILINA", no "Pulse aquí". (Se puede conseguir con texto visualmente oculto.)
- El chip "Tipo N" lleva el prefijo oculto "Tipo de problema: " (apartado 7.11).

### 10.5 Tamaño y zoom
- Todo en `rem`; la página debe funcionar con zoom del 200 % sin perder contenido ni scroll horizontal (WCAG 1.4.4 / 1.4.10).
- Meta viewport sin bloquear el zoom (nunca `user-scalable=no`).

### 10.6 Movimiento y preferencias
- `prefers-reduced-motion`: sin animaciones (token `--transicion: 0ms`).
- `prefers-color-scheme`: tema oscuro automático.
- No hay contenido que parpadee ni se mueva solo.

### 10.7 Comprobación antes de dar una vista por terminada
1. Recorrerla solo con teclado.
2. Zoom al 200 %.
3. Revisar con Lighthouse (pestaña Accessibility) o la extensión axe DevTools.
4. Probar con un lector de pantalla (VoiceOver en Mac: Cmd+F5) al menos una vez.
5. Ver las seis combinaciones de la tabla 7.12 (incluida "activo + vencido") con datos de ejemplo, en tema claro, en oscuro y con el color desactivado (escala de grises): "Vencido" debe seguir distinguiéndose por palabra, icono y borde.

---

## 11. Responsive (diseño adaptable)

Enfoque **mobile-first**: se escribe el CSS para móvil y se añaden `@media (min-width: ...)` para pantallas mayores. Por qué: gran parte de la gente consultará desde el móvil, y es más fácil "ampliar" que "recortar".

| Ancho | Nombre | Comportamiento |
|---|---|---|
| < 640 px | Móvil | Una columna. Margen lateral 16 px. Buscador: campo a todo el ancho y botón **debajo**, también a todo el ancho. Filtro de estado en vertical y casilla "Ocultar los vencidos" debajo, a todo el ancho. Tarjetas a todo el ancho. Navegación de la cabecera en línea, sin menú hamburguesa (solo 2 enlaces). |
| 640 - 1023 px | Tableta | Campo y botón **en la misma fila**. Margen 24 px. Tarjetas en una columna (más fácil de escanear con las fechas). |
| >= 1024 px | Escritorio | Contenido centrado, máx. 960 px. Margen 32 px. Detalle en dos columnas ("Qué ocurre" / "Datos del medicamento") solo si cabe sin apretar. |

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
| Etiqueta del buscador | Buscar un medicamento |
| Ayuda | Escriba el nombre o parte del nombre. Ejemplo: amoxicilina |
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
| Tipo | Tipo N (por ejemplo "Tipo 5"); en el detalle, término "Tipo de problema" |
| Nota del tipo (detalle) | La AEMPS no publica qué significa cada tipo. Lea las observaciones para saber qué ocurre. |
| Enlace al detalle | Ver detalle |
| Volver | Volver al listado |
| Quitar filtros | Quitar filtros |
| Reintentar | Intentar de nuevo |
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
- No inventar nombres para `tipo_problema`, ni dar color distinto a cada tipo.
- No escribir "Caducado" en lugar de "Vencido", ni "Indefinido", "Pendiente" o un guion donde falta la fecha de fin.
- No atenuar (opacidad, gris) las tarjetas de problemas vencidos.
- No usar `title` o el hover para explicar algo importante: no funcionan con teclado ni en el móvil.

---

## 14. Entrega para la fase de frontend

- `frontend/tokens.css` se carga **antes** que cualquier otro CSS. Tokens nuevos de esta versión: `--estado-vencido-fondo`, `--estado-vencido-texto`, `--estado-vencido-borde`, `--estado-vencido-borde-estilo`, `--tipo-fondo`, `--tipo-texto`, `--tipo-borde`, `--casilla-tamano` (con valores para tema oscuro en los de vencido).
- Siguiente paso (otra fase, no incluida aquí): `frontend/index.html`, `css/estilos.css` y JavaScript siguiendo este documento.
- **Dirección de la API**: la API de la usuaria corre en `http://localhost:8001`. Se define **una sola vez** como constante de configuración al principio del JavaScript (por ejemplo `API_BASE = "http://localhost:8001"`) y todas las rutas (`/api/...`) se construyen a partir de ella. Por qué: si el puerto cambia, se toca una línea. Nota: `docs/API.md` todavía menciona `http://localhost:8000` como base de desarrollo; la dirección real de la usuaria es la 8001 y el contrato debería actualizarse.
- **Contrato de datos** (API v1.1). Campos del listado que la interfaz usa: `cn`, `nombre`, `tipo_problema`, `fecha_inicio`, `fecha_fin` (puede ser `null`), `estado` (`activo`/`resuelto`), `vencido` (booleano), `observaciones`. El detalle añade `actualizado_en`. Parámetros que la interfaz envía: `q`, `estado`, `ocultar_vencidos`, `orden`, `pagina`, `tamanio`. El parámetro `tipo` no se usa (apartado 7.11). Si la API no ofrece algo así, se ajusta con el agente de backend, no inventando datos en la interfaz.
- Datos de ejemplo para desarrollo: preparar al menos una respuesta simulada con `estado: "activo", vencido: true`, otra con `fecha_fin: null` y otra con `estado: "resuelto"`, porque los datos reales de hoy no tienen vencidos ni resueltos (apartado 7.9).
