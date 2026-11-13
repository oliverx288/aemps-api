# Contrato de la API de problemas de suministro (AEMPS)

Este documento es la **fuente de verdad** para el frontend y el backend. Si algo
cambia en la API, se cambia primero aquí y se avisa.

- Versión del contrato: **1.4** (la 1.1 la aprobó la usuaria; la 1.2 añade solo `tipo_texto`; la 1.3 define `POST /api/chat`; la 1.4 recoge las decisiones de la usuaria sobre el chat y lo da por implementado; ver registro de cambios en la sección 7)
- Base de la API: `http://localhost:8000` (desarrollo). Todas las rutas empiezan por `/api`.
- Formato: JSON en UTF-8. Los nombres de los campos están en español y en `snake_case`.
- La API **solo lee de nuestra base de datos SQLite** (`backend/aemps.db`). Nunca llama a CIMA
  mientras atiende una petición; eso lo hace un script de importación aparte.

---

## 1. De dónde vienen los datos (lo que hemos observado)

La fuente es `https://cima.aemps.es/cima/rest/psuministro` (pública, sin clave).
Está paginada: `?pagina=1`, `?pagina=2`, ... con 200 resultados por página.
También existe `.../psuministro/{cn}` para un solo medicamento.

Respuesta real (recortada):

```json
{
  "totalFilas": 922,
  "pagina": 1,
  "tamanioPagina": 200,
  "resultados": [
    {
      "cn": "677012",
      "nombre": "EXEMESTANO STADA 25 mg COMPRIMIDOS RECUBIERTOS CON PELICULA EFG , 30 comprimidos",
      "tipoProblemaSuministro": 5,
      "fini": 1794438000000,
      "ffin": 1795647600000,
      "activo": true,
      "observ": "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración."
    }
  ]
}
```

Datos que comprobamos al revisar las 5 páginas (922 registros, 13-nov-2026):

| Hecho observado | Consecuencia para nuestro diseño |
|---|---|
| `cn` es único (922 registros, 922 `cn` distintos) y es un texto de 6 dígitos | Es la clave primaria. Se guarda como **TEXT**, no como número (para no perder ceros a la izquierda si los hubiera). |
| `fini` y `ffin` son **milisegundos desde 1970 (epoch)**, y corresponden a la medianoche hora de Madrid (p. ej. `1794438000000` = 2026-11-12 00:00 en Madrid) | Los convertimos a fecha `YYYY-MM-DD` en zona `Europe/Madrid`. Ver sección 4. |
| `ffin` **falta** en 268 de 922 registros | Es opcional: significa "fecha de fin todavía no conocida". Se guarda como `NULL`. |
| `activo` vale `true` en los 922 registros | Hoy la fuente solo lista problemas vigentes y un problema resuelto simplemente desaparece de la lista. Aun así **guardamos `activo` tal cual** (columna propia) y el estado se deriva de él y de `en_origen`; ver sección 5. |
| `tipoProblemaSuministro` es un número (valores vistos: 1 a 7 y 9 a 12) | La respuesta de CIMA solo trae el número, pero la AEMPS sí publica el significado de los códigos **1 a 9** (documento "CIMA REST API - PROBLEMAS DE SUMINISTRO", v1.01 del 04/09/2019, sección 5.1; ver sección 3, "Tipo de problema"). Los códigos **10, 11 y 12** aparecen en los datos pero **no tienen texto oficial**. En la base guardamos el número tal cual (INTEGER); el texto se calcula al responder (`tipo_texto`) y **no inventamos nombres** para los códigos sin texto oficial. El texto libre de cada caso viene en `observ`. |
| `observ` está siempre presente (máx. 345 caracteres) | Texto libre para mostrar al usuario. |
| `nombre` mezcla marca, forma farmacéutica y formato en un único texto | Lo guardamos entero. No intentamos separarlo. |

---

## 2. Esquema de la base de datos (SQLite)

Archivo: `backend/aemps.db`. Una sola tabla.

```sql
CREATE TABLE IF NOT EXISTS problemas_suministro (
    cn                 TEXT    PRIMARY KEY,          -- código nacional (clave: evita duplicados)
    nombre             TEXT    NOT NULL,             -- nombre completo del medicamento
    nombre_busqueda    TEXT    NOT NULL,             -- nombre en minúsculas y sin tildes, para buscar
    tipo_problema      INTEGER NOT NULL,             -- código numérico de CIMA (tipoProblemaSuministro)
    fecha_inicio       TEXT    NOT NULL,             -- 'YYYY-MM-DD' (fini convertido, hora de Madrid)
    fecha_fin          TEXT,                         -- 'YYYY-MM-DD' o NULL si no se conoce (ffin)
    observaciones      TEXT    NOT NULL DEFAULT '',  -- texto libre (observ)
    activo             INTEGER NOT NULL DEFAULT 1,   -- campo 'activo' de la AEMPS tal cual: 1 = true, 0 = false
    en_origen          INTEGER NOT NULL DEFAULT 1,   -- 1 = aparecía en CIMA en la última importación, 0 = ya no
    actualizado_en     TEXT    NOT NULL              -- fecha/hora UTC de la última importación que lo tocó (ISO 8601)
);

CREATE INDEX IF NOT EXISTS idx_problemas_fecha_inicio ON problemas_suministro (fecha_inicio);
CREATE INDEX IF NOT EXISTS idx_problemas_fecha_fin    ON problemas_suministro (fecha_fin);
CREATE INDEX IF NOT EXISTS idx_problemas_tipo         ON problemas_suministro (tipo_problema);
CREATE INDEX IF NOT EXISTS idx_problemas_en_origen    ON problemas_suministro (en_origen);
```

### Por qué así

- **`cn` como PRIMARY KEY**: SQLite no deja insertar dos filas con el mismo `cn`. Al reimportar usamos
  `INSERT ... ON CONFLICT(cn) DO UPDATE SET ...`: si el `cn` ya existe se actualiza la fila, y si no, se crea.
  Así podemos importar cuantas veces queramos sin duplicar.
- **Fechas como TEXT `YYYY-MM-DD`**: SQLite no tiene tipo fecha. Guardadas así se ordenan y comparan
  correctamente con `<`, `>`, `ORDER BY`, y se leen a simple vista.
- **`nombre_busqueda`**: el `LIKE` de SQLite ignora mayúsculas solo en letras sin tilde, así que buscar
  `"paracetamol"` no encontraría `"PARACETAMOL"` con tildes en otras palabras de forma fiable. Guardamos una copia
  normalizada (minúsculas, sin tildes) y la API normaliza igual lo que escribe la usuaria. Con unos ~1000 registros
  una búsqueda `LIKE '%texto%'` es instantánea; no hace falta nada más sofisticado (FTS).
- **`en_origen`**: es lo que nos permite detectar problemas resueltos. En cada importación se ponen todas las filas
  a `en_origen = 0` y luego las que vienen de CIMA vuelven a `1` (por el upsert). Las que sigan en `0` ya no
  están en CIMA: se han resuelto. **No se borran**, así se conserva el histórico.
- **Índices**: sobre las columnas por las que se filtra u ordena (`fecha_inicio`, `fecha_fin`, `tipo_problema`,
  `en_origen`). No hay índice útil para `LIKE '%x%'`, pero con este volumen no importa.
- **`activo`**: copia fiel del campo `activo` de la AEMPS (1 o 0). Si CIMA no lo enviara, se guarda 1.
- **El estado no se guarda**: se deriva al consultar de `activo` y `en_origen` (sección 5). `vencido` tampoco se
  guarda: depende de la fecha de hoy, así que se calcula en cada consulta.

---

## 3. Convenciones generales

### Fechas

- Fechas (sin hora): texto `"YYYY-MM-DD"`, por ejemplo `"2026-11-12"`. Son días de calendario en hora de Madrid.
- Fecha y hora (solo `actualizado_en`): ISO 8601 en UTC, por ejemplo `"2026-11-13T09:30:00Z"`.
- La API **nunca** devuelve milisegundos epoch. El frontend solo tiene que formatear el texto para mostrarlo
  (p. ej. `12/11/2026`).
- `fecha_fin: null` significa "fin no conocido"; el frontend debe mostrar algo como "Sin fecha de fin prevista".
- **Excepción (solo desde 1.4):** las fechas escritas **dentro del texto** de `respuesta` de `POST /api/chat` van como
  `DD/MM/YYYY` (p. ej. `12/11/2026`), porque es lo que se lee en español. Todos los demás campos de la API
  (incluido `fuentes` y los endpoints 4.1 a 4.4) siguen en `YYYY-MM-DD`.

### CORS

El frontend será HTML/JS estático servido desde otro origen (p. ej. `http://localhost:5500` con Live Server),
y el navegador bloquea por defecto las peticiones entre orígenes distintos. Por eso FastAPI llevará `CORSMiddleware`:

- Orígenes permitidos: los de la variable de entorno `CORS_ORIGINS` en `backend/.env`
  (lista separada por comas). Valor por defecto en desarrollo:
  `http://localhost:5500,http://127.0.0.1:5500,http://localhost:8080,http://127.0.0.1:8080`.
- Métodos permitidos: `GET`, `POST`, `OPTIONS`. Cabeceras: `Content-Type`.
- No se usan cookies ni credenciales. No hay autenticación (los datos son públicos).
- No usamos `*` para que quede claro qué orígenes se aceptan; si el frontend se sirve desde otro puerto, se
  añade a `CORS_ORIGINS`.

### Tipo de problema: `tipo_problema` y `tipo_texto`

- `tipo_problema` es el número de CIMA, tal cual (no cambia).
- `tipo_texto` es el significado **oficial** de ese número, o `null` si no hay texto oficial.
  Se calcula en la API al responder (no está en la base de datos).
- Fuente: AEMPS, "CIMA REST API - PROBLEMAS DE SUMINISTRO", versión 1.01 (04/09/2019), sección 5.1
  "Tablas maestras - Tipo de problema de suministro":
  <https://www.aemps.gob.es/informa/notasInformativas/medicamentosUsoHumano/problemasSuministro/2019/docs/CIMA-problemas-suministro.pdf>
- **Limitaciones:** la fuente es de 2019 (7 años) y debe revisarse si la AEMPS publica una tabla nueva. Los códigos
  **10, 11 y 12** existen en los datos actuales pero **no tienen texto oficial**: para ellos y para cualquier otro
  código desconocido `tipo_texto` es `null`. No se inventan textos.
- Los textos son los de la tabla, con solo dos retoques: "sólo" se escribe "solo" (código 2) y se quitan los dos
  puntos finales del código 1.

| `tipo_problema` | `tipo_texto` |
|---|---|
| 1 | `"Consultar Nota Informativa"` |
| 2 | `"Suministro solo a hospitales."` |
| 3 | `"El médico prescriptor deberá determinar la posibilidad de utilizar otros tratamientos comercializados."` |
| 4 | `"Desabastecimiento temporal."` |
| 5 | `"Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración."` |
| 6 | `"Existe/n otro/s medicamento/s con los mismos principios activos y para la misma vía de administración."` |
| 7 | `"Se puede solicitar como medicamento extranjero."` |
| 8 | `"Se recomienda restringir su prescripción reservándolo para casos en que no exista una alternativa apropiada."` |
| 9 | `"El titular de autorización de comercialización está realizando una distribución controlada al existir unidades limitadas."` |
| 10, 11, 12 y cualquier otro | `null` |

### Errores

Todos los errores devuelven el código HTTP correspondiente y un JSON con la clave `detail`:

| Código | Cuándo | Cuerpo |
|---|---|---|
| `200` | Todo correcto | Datos |
| `404` | El `cn` pedido no existe en la base | `{"detail": "No existe ningún problema de suministro con cn 000000"}` |
| `422` | Parámetro inválido (p. ej. `pagina=0`, `estado=otro`) | `{"detail": [{"loc": ["query","pagina"], "msg": "...", "type": "..."}]}` (formato estándar de FastAPI) |
| `413` | Cuerpo de la petición demasiado grande (solo `POST /api/chat`, más de 2 KB) | `{"detail": "La petición es demasiado grande"}` |
| `429` | Demasiadas peticiones (solo `POST /api/chat`) | `{"detail": "Demasiadas preguntas. Espera unos segundos e inténtalo de nuevo."}` + cabecera `Retry-After` |
| `500` | Error inesperado del servidor | `{"detail": "Error interno del servidor"}` |
| `503` | La base de datos no existe o no se puede abrir (no se ha ejecutado la importación) | `{"detail": "Base de datos no disponible. Ejecuta primero la importación."}` |

Nota: `501` ya no se usa desde la 1.4 (el chatbot está implementado). En `404`, `413`, `429`, `500` y `503` el `detail` es un texto; en `422` es una lista. El frontend debe
comprobar si es texto o lista antes de mostrarlo.

---

## 4. Endpoints

### 4.1 `GET /api/salud`

Comprobación rápida de que la API funciona y de cuándo se importaron los datos por última vez.

Respuesta `200`:

```json
{
  "estado": "ok",
  "total_registros": 922,
  "ultima_importacion": "2026-11-13T09:30:00Z"
}
```

`ultima_importacion` es `null` si la tabla está vacía.

---

### 4.2 `GET /api/problemas`  (listado con búsqueda, filtros y paginación)

Parámetros de query (todos opcionales):

| Parámetro | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `q` | texto | (vacío) | Busca en el nombre del medicamento **y** en el `cn`. Sin distinguir mayúsculas ni tildes. Entre 2 y 100 caracteres si se envía. Ej.: `q=ibuprofeno`, `q=677012`. |
| `estado` | `activo` \| `resuelto` \| `todos` | `activo` | Filtra por estado (sección 5). |
| `ocultar_vencidos` | booleano (`true` / `false`) | `false` | Si es `true`, oculta los registros con `vencido = true` (su `fecha_fin` ya pasó, hoy en `Europe/Madrid`). Por defecto no se oculta nada. Los registros sin `fecha_fin` nunca se ocultan. |
| `tipo` | entero | (todos) | Filtra por `tipo_problema` (entero 0-1000). |
| `orden` | `fecha_inicio_desc` \| `fecha_inicio_asc` \| `nombre` | `fecha_inicio_desc` | Orden de los resultados. Si hay empate se ordena por `cn` para que la paginación sea estable. |
| `pagina` | entero 1-100000 | `1` | Número de página (empieza en 1). |
| `tamanio` | entero 1-100 | `20` | Resultados por página. |

Respuesta `200`:

```json
{
  "total": 633,
  "pagina": 1,
  "tamanio": 20,
  "total_paginas": 32,
  "resultados": [
    {
      "cn": "677012",
      "nombre": "EXEMESTANO STADA 25 mg COMPRIMIDOS RECUBIERTOS CON PELICULA EFG , 30 comprimidos",
      "tipo_problema": 5,
      "tipo_texto": "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración.",
      "fecha_inicio": "2026-11-12",
      "fecha_fin": "2026-11-26",
      "estado": "activo",
      "vencido": false,
      "observaciones": "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración."
    },
    {
      "cn": "667105",
      "nombre": "BEGLAN 25 microgramos/inhalación, suspensión para inhalación en envase a presión , 1 inhalador de 120 dosis",
      "tipo_problema": 5,
      "tipo_texto": "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración.",
      "fecha_inicio": "2026-11-11",
      "fecha_fin": null,
      "estado": "activo",
      "vencido": false,
      "observaciones": "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración."
    }
  ]
}
```

Notas:

- `total` es el número de filas que cumplen los filtros (no solo las de la página), para poder pintar el paginador.
- Si no hay coincidencias: `200` con `"total": 0`, `"total_paginas": 0` y `"resultados": []` (no es un error).
- Si `pagina` supera `total_paginas`, devuelve `200` con `resultados: []`.
- El listado devuelve los mismos campos que el detalle excepto `actualizado_en`.
- `tipo_texto` es `string` o `null` (ver sección 3, "Tipo de problema").
- `estado` y `vencido` son campos independientes: un registro puede ser `"activo"` y a la vez `vencido: true`
  (la AEMPS aún lo marca activo pero su fecha de fin ya pasó). Con `ocultar_vencidos=true` esos desaparecen del listado.

Ejemplos de petición:

```
GET /api/problemas
GET /api/problemas?q=ibuprofeno&estado=todos
GET /api/problemas?ocultar_vencidos=true
GET /api/problemas?tipo=5&orden=nombre&pagina=2&tamanio=50
```

Ejemplo de error `422`: `GET /api/problemas?pagina=0`.

---

### 4.3 `GET /api/problemas/{cn}`  (detalle)

Parámetro de ruta: `cn` (texto, código nacional).

Ejemplo: `GET /api/problemas/677012`

Respuesta `200`:

```json
{
  "cn": "677012",
  "nombre": "EXEMESTANO STADA 25 mg COMPRIMIDOS RECUBIERTOS CON PELICULA EFG , 30 comprimidos",
  "tipo_problema": 5,
  "tipo_texto": "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración.",
  "fecha_inicio": "2026-11-12",
  "fecha_fin": "2026-11-26",
  "estado": "activo",
  "vencido": false,
  "observaciones": "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración.",
  "actualizado_en": "2026-11-13T09:30:00Z"
}
```

Errores: `404` si el `cn` no existe (ver sección 3). Este endpoint devuelve el problema **sea cual sea su estado**
(también los resueltos).

Ejemplo de un tipo sin texto oficial (`GET /api/problemas/672501`, tipo 10): `tipo_texto` es `null`.

```json
{
  "cn": "672501",
  "nombre": "ULTIVA 5 mg POLVO PARA CONCENTRADO PARA SOLUCION INYECTABLE Y PARA PERFUSION , 5 viales",
  "tipo_problema": 10,
  "tipo_texto": null,
  "fecha_inicio": "2026-11-11",
  "fecha_fin": "2027-01-31",
  "estado": "activo",
  "vencido": false,
  "observaciones": "La AEMPS ha autorizado unidades por comercialización excepcional. Unidades con caducidad inferior a 6 meses.",
  "actualizado_en": "2026-11-13T09:07:46Z"
}
```

---

### 4.4 `GET /api/resumen`

Contadores para cabeceras y tarjetas del frontend, sin tener que paginar todo.

Respuesta `200`:

```json
{
  "total": 922,
  "activos": 922,
  "resueltos": 0,
  "por_tipo": [
    {"tipo_problema": 5, "total": 633},
    {"tipo_problema": 6, "total": 69}
  ],
  "ultima_importacion": "2026-11-13T09:30:00Z"
}
```

- `por_tipo` cuenta solo los problemas **activos** (por `estado`, sin tener en cuenta `vencido`), ordenados de mayor
  a menor `total`.
- `total = activos + resueltos`.
- `activos` y `resueltos` siguen la regla de `estado` (sección 5); no se descuentan los vencidos.

---

### 4.5 `POST /api/chat`  (chatbot sin IA; contrato 1.4, implementado)

> **Estado:** aprobado por la usuaria (decisiones confirmadas al final de esta sección) e **implementado** en
> `backend/chat.py` (motor), `backend/limites_chat.py` (límites) y `backend/api.py` (ruta). Se prueba con
> `backend/pruebas_chat.py` (ver "Cómo se probará").

#### Principio de diseño

El chatbot **no es una IA**. Es un programa de reglas fijas: (1) lee la pregunta, (2) decide a cuál de **7 tipos de
pregunta** se parece, (3) busca en la tabla `problemas_suministro` y (4) rellena una **plantilla** con los campos
que encuentra. No hay modelo de lenguaje, ni claves, ni llamadas a internet. Consecuencia: **no puede inventar nada**,
porque cada dato que aparece en la respuesta (nombre, `cn`, fecha, tipo, observaciones) se copia de una fila de la
base; y lo que no sepa lo contesta siempre con la misma frase exacta:

```
No tengo información sobre esto
```

(sin punto final, tal cual). Esa frase es una constante única del código; el frontend puede compararla para dar
estilo distinto a la respuesta, pero se prefiere usar el campo `encontrado` (ver abajo).

#### Petición

```json
{ "mensaje": "¿Hay problemas de suministro con el ibuprofeno?" }
```

| Campo | Tipo | Reglas |
|---|---|---|
| `mensaje` | texto | Obligatorio. Se le quitan los espacios de los extremos y los caracteres de control (saltos de línea, tabuladores, byte nulo) se cambian por espacios. Debe quedar entre **2 y 300 caracteres** y contener al menos 2 que no sean espacios (la misma idea que `q` en la sección 4.2, hallazgo S-08). |

- No se admiten campos extra (`{"mensaje": "...", "x": 1}` da `422`). Cabecera: `Content-Type: application/json`.
- La API **no guarda** los mensajes (ni en base de datos ni en ningún log: ni de acceso, ni de errores, ni de
  excepciones, ni de depuración): no hay historial ni datos personales. Cada petición es independiente (el chatbot
  **no recuerda** la pregunta anterior; ver "Límites").

#### Respuesta `200`

```json
{
  "respuesta": "Sí, hay 4 medicamentos con problema de suministro activo que coinciden con «ibuprofeno»:\n- ...",
  "fuentes": [
    {"cn": "656012", "nombre": "IBUPROFENO CINFA 20 MG/ML SUSPENSIÓN ORAL EFG 1 frasco de 200 ml"}
  ],
  "encontrado": true
}
```

| Campo | Tipo | Significado |
|---|---|---|
| `respuesta` | texto | Frase(s) para mostrar. **Texto plano**: nunca contiene HTML (ver "Seguridad"). Puede llevar saltos de línea `\n` (listas con `- `); el frontend debe pintarlo con `textContent` y `white-space: pre-line`. |
| `fuentes` | lista | Los medicamentos de los que sale la respuesta: `{cn, nombre}` copiados de la base (nombre con los espacios repetidos reducidos a uno). **Máximo 5.** Lista vacía si no hay medicamentos concretos (p. ej. "cuántos hay" o la frase de "No tengo información"). El frontend puede enlazar cada `cn` con `GET /api/problemas/{cn}` para ver el detalle completo. |
| `encontrado` | booleano | `true` si la respuesta está **respaldada por datos de la base** (aunque el dato sea "0 vencidos"); `false` si la respuesta es exactamente `No tengo información sobre esto`. |

**Por qué estos campos.** `respuesta` es lo único que el frontend necesita pintar. `fuentes` da transparencia (la
usuaria ve de qué registros sale lo que dice el bot) y sustituye al borrador `cn_relacionados` de la 1.2, que solo
traía `cn`; con `nombre` el frontend no tiene que hacer otra petición para pintar los enlaces. `encontrado` evita que
el frontend tenga que comparar textos para saber si hubo datos. **Cambio respecto al borrador anterior:**
`cn_relacionados` desaparece (la ruta aún no estaba implementada, así que no rompe a nadie).

**Códigos:** cualquier mensaje válido da `200`, incluida la respuesta "No tengo información sobre esto" (no es un
error: la petición se entendió y se contestó). Los errores son solo los de la tabla de "Seguridad".

#### Qué preguntas entiende (lista cerrada)

Solo estos 7 tipos. Todo lo demás da la frase exacta. Se reconocen por palabras clave ya normalizadas (minúsculas,
sin tildes, ver "Cómo se extrae el medicamento"); los ejemplos son orientativos, no hace falta escribir igual.

| # | Tipo | Palabras clave (ejemplos) | Necesita medicamento | Datos que usa |
|---|---|---|---|---|
| 1 | **Estado** (el tipo por defecto) | "hay problema", "problemas con", "falta", "desabastecimiento", "estado", o solo el nombre | Sí | `nombre`, `cn`, `estado`, `fecha_inicio`, `fecha_fin`, `vencido`, `observaciones` |
| 2 | **Cuántos activos** | "cuantos" + "problemas"/"activos" | No (si lleva medicamento, cuenta solo los suyos) | recuento por `estado` (igual que `/api/resumen`) |
| 3 | **Desde cuándo** | "desde cuando", "cuando empezo", "inicio" | Sí | `fecha_inicio` |
| 4 | **Hasta cuándo** | "hasta cuando", "cuando termina", "fin", "hasta" | Sí | `fecha_fin` (si es `null`: "sin fecha de fin prevista") y `vencido` |
| 5 | **Qué significa el tipo** | "que significa", "tipo", "que quiere decir" | Sí | `tipo_problema` y `tipo_texto` oficial; si es `null` (códigos 10, 11, 12 u otros) dice que **no hay texto oficial** y, si existe, cita las `observaciones` |
| 6 | **Cuáles están vencidos** | "vencidos", "caducados", "fecha pasada" | No | `vencido = true` con `estado = activo` (regla de la sección 5), máx. 5 en `fuentes` |
| 7 | **Listado de coincidencias** | cualquier pregunta de 1, 3, 4 o 5 con un nombre que coincide con varios | Sí | ver "Varios resultados" |

Si "desde cuándo" y "hasta cuándo" aparecen juntas, se contestan las dos. Si una pregunta mezcla varios tipos que
no son compatibles (p. ej. "cuántos vencidos y qué significa el tipo"), se contesta solo el primero de la tabla.

#### Cómo se extrae el medicamento (y cómo se evita acertar por casualidad)

El texto de la usuaria no se interpreta "adivinando": se sigue este procedimiento fijo.

1. **Normalizar** igual que `nombre_busqueda`: minúsculas, quitar tildes (NFKD), cualquier carácter que no sea letra
   o número pasa a espacio, espacios repetidos a uno. Así `"¿Hay problema con el IBUPROFENO?"` queda
   `"hay problema con el ibuprofeno"`. Además, tras este paso solo quedan letras, números y espacios: **no puede
   sobrevivir ningún `<`, `>`, comilla ni símbolo**.
2. **Filtro de fuera de alcance** (antes de buscar nada). Si el texto contiene alguna palabra de una lista fija
   (dosis, dosificacion, tomar, tomo, puedo, debo, mg al dia, cada horas, embarazo, embarazada, lactancia, alcohol,
   efectos, secundarios, contraindicaciones, interaccion, sintomas, diagnostico, enfermedad, dolor, fiebre, receta,
   precio, comprar, farmacia, niños/ninos, bebe, mascota, perro, gato...), responde la frase exacta **sin consultar
   la base**. Es una segunda barrera: aunque el nombre exista, una pregunta médica nunca recibe datos.
3. **Número de 6 cifras (`cn`)**: si hay una palabra de exactamente 6 dígitos, se busca por `cn` exacto y **manda
   sobre el nombre**. Si ese `cn` no existe: frase exacta (no se intenta adivinar por nombre).
4. **Si no hay `cn`**: se quitan las palabras vacías (lista fija: `de, del, la, el, los, las, un, una, con, para, por,
   en, y, o, que, es, esta, estan, hay, algun, alguno, me, te, dime, puedes, decir, favor, sobre, medicamento,
   medicamentos, problema, problemas, suministro, falta, faltan, desabastecimiento, estado, cuantos, cuales, cuando,
   desde, hasta, empezo, termina, inicio, fin, fecha, tipo, significa, quiere, activo, activos, vencido, vencidos,
   hoy, ahora, mismo`) y las palabras clave de la tabla anterior. Lo que **queda** son los *términos de nombre*.
5. **Reglas para aceptar términos** (todas obligatorias; si alguna falla: frase exacta, no se busca):
   - Debe quedar **al menos 1 término** de **4 o más caracteres** (descarta "de", "pan", "sal", "ya"...).
   - Máximo **6 términos** y cada uno de **40 caracteres** como máximo (más = frase exacta).
   - **Todos** los términos que queden deben aparecer en el nombre (AND, no OR). Así, `"ibuprofeno para mi gato"`
     no acierta con ibuprofeno solo por una palabra: `"mi"` y `"gato"` no están en ningún nombre y no hay resultado.
   - Cada término debe coincidir con el **comienzo de una palabra** de `nombre_busqueda` (`"ibu"` no vale por tener
     menos de 4 letras; `"ibup"` coincide con "ibuprofeno"; `"profeno"` no coincide porque está en medio de la palabra).
     Se hace con `LIKE ? ESCAPE '\'` y dos patrones (`'término%'` o `'% término%'`), siempre con parámetros `?` y
     escapando `%`, `_` y `\` (igual que `q` en `/api/problemas`).
6. **Sin IA no hay "sinónimos"**: no se traduce "analgésico" a "paracetamol", ni "aspirina" a "ácido acetilsalicílico".
   Si no está en el nombre del medicamento, no hay coincidencia (frase exacta). Es una limitación aceptada a cambio de
   no equivocarse nunca.

**Varios resultados (ambigüedad).** Los medicamentos que coinciden se ordenan por `fecha_inicio` descendente y luego
por `cn` (el orden por defecto de la sección 4.2).

| Coincidencias | Qué contesta |
|---|---|
| 0 | `No tengo información sobre esto` |
| 1 | Respuesta completa de ese medicamento (según el tipo de pregunta) |
| 2 a 5 | Una línea por medicamento con su `cn` (todos en `fuentes`) |
| 6 o más | El total real y las **5 primeras** líneas (tope), más: `Hay N en total; indica el cn o más palabras del nombre para concretar.` |

El bot **nunca elige uno al azar** cuando hay varios.

Sobre `estado`: la búsqueda por nombre mira todos los registros, pero la respuesta separa activos de resueltos
(regla de la sección 5). Si solo hay resueltos dice que "no consta ningún problema activo" y que constan N como
resueltos. Hoy todos los registros son activos, así que ese caso solo se verá cuando la AEMPS retire alguno.

#### Plantillas (cada frase sale de campos de la base)

Las fechas **dentro del texto** van siempre como `DD/MM/YYYY` (decisión de la usuaria; el resto de la API sigue en
`YYYY-MM-DD`, sección 3): `{fecha_inicio}` y `{fecha_fin}` de las plantillas se convierten de `2026-10-30` a
`30/10/2026`. `{...}` son campos de la fila.

| Caso | Plantilla |
|---|---|
| Línea de medicamento | `- {nombre} (cn {cn}): problema {estado} desde {fecha_inicio}, {hasta {fecha_fin} / sin fecha de fin prevista}.` y, si `vencido`, se añade ` La fecha de fin prevista ya pasó.` |
| 1 coincidencia (estado) | `{nombre} (cn {cn}) tiene un problema de suministro {estado}. Desde {fecha_inicio} {hasta {fecha_fin} / sin fecha de fin prevista}. Observaciones de la AEMPS: {observaciones}` |
| Desde cuándo | `El problema de {nombre} (cn {cn}) empezó el {fecha_inicio}.` |
| Hasta cuándo | `La fecha de fin prevista para {nombre} (cn {cn}) es {fecha_fin}.` o `{nombre} (cn {cn}) no tiene fecha de fin prevista.` (+ aviso de vencido) |
| Tipo con texto | `{nombre} (cn {cn}): tipo de problema {tipo_problema}. Significado oficial de la AEMPS: {tipo_texto}` |
| Tipo sin texto | `{nombre} (cn {cn}): tipo de problema {tipo_problema}. La AEMPS no ha publicado un texto oficial para este tipo.` y, si hay observaciones, ` Observaciones de la AEMPS: {observaciones}` |
| Cuántos activos | `Ahora mismo hay {N} problemas de suministro activos.` (con medicamento: `... activos que coinciden con «{términos}».`) |
| Vencidos | `Hay {N} problemas activos con la fecha de fin ya pasada:` + líneas (máx. 5), o `Ahora mismo no hay ningún problema activo con la fecha de fin ya pasada.` |

Decisiones sobre el texto: (a) `{términos}` es lo único que viene de la usuaria y ya está normalizado (solo letras,
números y espacios, máx. 40 caracteres por término), así que no puede meter símbolos; (b) las plantillas **no dan
interpretaciones** ("puede que se acabe", "te recomiendo cambiar..."): solo repiten datos; (c) las `observaciones` y
`tipo_texto` se citan literalmente, son texto de la AEMPS.

#### Cuándo responde "No tengo información sobre esto"

Siempre con la **misma frase exacta**, `encontrado: false` y `fuentes: []`, en estos casos:

1. El nombre o el `cn` no coinciden con ningún registro (p. ej. un medicamento que no tiene problema de suministro:
   la base solo contiene medicamentos **con** problema, así que "no consta" no equivale a "está disponible"; el bot no
   afirma lo segundo nunca).
2. La pregunta no es de ninguno de los 7 tipos (fuera de alcance).
3. Saludos, charla, agradecimientos y mensajes sin contenido ("hola", "gracias", "¿quién eres?", "jajaja", "asdf").
4. Consejo médico, dosis, diagnóstico, interacciones, embarazo, precio, dónde comprar (filtro del paso 2).
5. Mensajes que solo tienen palabras vacías, o términos de menos de 4 letras, o más de 6 términos.
6. Preguntas con un nombre válido **más** palabras que no están en el nombre (regla AND).
7. Pregunta sobre otro dato que no tenemos (laboratorio, principio activo, alternativas, stock en una farmacia).

**Decisión confirmada sobre la derivación al médico:** para consejo médico, dosis, diagnóstico, saludos y charla la
API responde **siempre** la frase exacta `No tengo información sobre esto` (con `encontrado: false` y `fuentes: []`),
sin añadidos. La derivación al médico o farmacéutico es un **aviso fijo del frontend**, visible siempre bajo el chat
(redacción en `docs/DISENO.md`). Así la prueba "nunca inventa" es una sola comparación con `==` y toda frase de la
API sigue saliendo de la base.

#### Límites

- **Sin memoria**: cada mensaje es independiente. "¿Y hasta cuándo?" sin nombre da la frase exacta (no se asume el
  medicamento anterior). Es más simple y evita contestar sobre un medicamento equivocado.
- **Solo español**, sin corrector ortográfico: un nombre mal escrito ("ibuprofemo") no coincide y da la frase exacta.
- **Datos de la importación**: la respuesta es tan actual como la última importación (`GET /api/salud`).
- **Orden y desempate** deterministas: la misma pregunta con los mismos datos da siempre la misma respuesta.

#### Seguridad (cierra el hallazgo S-09 de `docs/SEGURIDAD.md`)

| Medida | Valor propuesto | Por qué / cómo |
|---|---|---|
| Longitud de `mensaje` | mín. **2**, máx. **300** (tras quitar espacios) | Una pregunta real cabe de sobra en 300 caracteres. Se valida con Pydantic (`min_length`/`max_length` + comprobación de 2 no espacios). |
| Tamaño del cuerpo | máx. **2 KB** (2048 bytes) | 300 caracteres en UTF-8 son como mucho 1200 bytes; sobra margen para el JSON. Se comprueba **antes** de leer el cuerpo con la cabecera `Content-Length` y, si falta (envío por trozos), contando bytes mientras llegan y cortando al pasar de 2 KB. Un pequeño *middleware* de unas 20 líneas, sin librerías nuevas. |
| Límite de tasa | **20 preguntas por minuto por cliente** (ventana deslizante de 60 s), más un tope global de **300 por minuto** | 20/min es holgado para una persona y corta a un script. Se guarda en memoria: un diccionario `{ip: lista de instantes}` con un candado (`threading.Lock`); en cada petición se descartan los instantes de más de 60 s y se cuenta. Sin Redis ni librerías. El cliente es `request.client.host`; las cabeceras `X-Forwarded-For` **no se leen** salvo que se active `TRUST_PROXY=1` en `.env` (si no, cualquiera podría falsearlas para saltarse el límite). Con `TRUST_PROXY=1` se usa el **último** valor de `X-Forwarded-For` (el que añade nuestro proxy; los anteriores los puede escribir el cliente). El diccionario se limpia de IPs inactivas y tiene tope de 10 000 entradas para no crecer sin fin. Valores configurables: `CHAT_RATE_LIMIT` (20), `CHAT_RATE_WINDOW` (60), `CHAT_RATE_GLOBAL` (300). **Limitación:** con varios procesos de uvicorn cada uno cuenta aparte; para un despliegue serio se pondría también en el proxy. |
| Orden de comprobaciones | 1) tasa, 2) tamaño del cuerpo, 3) validación de `mensaje`, 4) lógica | Las peticiones malformadas también cuentan para el límite de tasa. Las rechazadas con `429` **no** se cuentan (si no, un cliente bloqueado no se desbloquearía nunca). `Retry-After` son los segundos que faltan para que salga de la ventana la petición más antigua (mínimo 1). Las respuestas `413` y `429` llevan también las cabeceras CORS y de seguridad. |
| No reflejar el mensaje | Los errores no incluyen el texto enviado | Igual que el resto de la API (`422` sin `input`/`ctx`; `413`, `429`, `503` y `500` con `detail` fijo). |
| Sin registrar las preguntas | El texto de `mensaje` no aparece en **ningún** log | uvicorn registra la línea de petición (`POST /api/chat HTTP/1.1`) pero el mensaje viaja en el **cuerpo**, no en la URL, así que no sale. Ningún manejador de errores (`422`, `500`, `503`) vuelca el cuerpo ni la excepción. Cuando uvicorn registra una excepción no controlada de esta ruta, un filtro de logs sustituye el *traceback* por el nombre del tipo de excepción (el texto de una excepción podría contener datos de la pregunta). Se comprueba en las pruebas (bloque D) leyendo los logs reales de uvicorn en nivel `debug`. |
| uvicorn y `X-Forwarded-For` | Aviso de despliegue | uvicorn, por defecto (`--proxy-headers`), ya hace caso a `X-Forwarded-For` cuando la conexión llega desde `127.0.0.1` (un proxy local). Un cliente remoto que conecta directo nunca es `127.0.0.1`, así que no puede falsearlo. Si la API se expone sin proxy conviene arrancar con `--no-proxy-headers`; si hay un proxy en otra máquina, `TRUST_PROXY=1` (o `--forwarded-allow-ips`). |
| Texto sin HTML | `respuesta` nunca contiene HTML | Los únicos textos externos son los términos normalizados (solo letras/números/espacios) y campos de la base. Los de la base ya se validan al importar, y además la función que arma la respuesta elimina `<`, `>` y caracteres de control (cinturón y tirantes). El frontend lo pinta con `textContent`, nunca con `innerHTML`. |
| SQL | Solo parámetros `?` | Como el resto de la API. El bot **solo hace `SELECT`**: no escribe nunca en la base (la conexión se abre en modo solo lectura, `file:...?mode=ro`). |
| Sin red | El módulo del chatbot no importa nada que haga llamadas externas | No hay `requests`/`httpx` en su código; se comprueba en las pruebas bloqueando los sockets. |

Errores específicos de esta ruta (formato `detail` actual):

| Código | Cuándo | Cuerpo |
|---|---|---|
| `422` | `mensaje` falta, no es texto, tiene menos de 2 o más de 300 caracteres, o hay campos extra | `{"detail": [{"loc": ["body","mensaje"], "msg": "...", "type": "..."}]}` (estándar FastAPI, sin `input` ni `ctx`) |
| `413` | El cuerpo pasa de 2 KB | `{"detail": "La petición es demasiado grande"}` |
| `429` | Más de 20 preguntas en 60 s desde el mismo cliente (o tope global) | `{"detail": "Demasiadas preguntas. Espera unos segundos e inténtalo de nuevo."}` con cabecera `Retry-After: <segundos>` |
| `503` | La base de datos no existe o no se puede abrir | `{"detail": "Base de datos no disponible. Ejecuta primero la importación."}` |
| `500` | Error inesperado | `{"detail": "Error interno del servidor"}` |

`413` es un código nuevo respecto a la tabla de la sección 3 (se añade allí). El frontend, ante `429`, debe avisar con
el texto de `detail` y desactivar el botón de enviar durante `Retry-After` segundos.

#### Conversaciones de ejemplo (datos reales de la base, 13-nov-2026)

Comprobadas con `sqlite3` sobre `backend/aemps.db`. `\n` es un salto de línea.

**1. Varios resultados (ibuprofeno tiene 4 registros, todos activos)**

```json
// POST /api/chat
{ "mensaje": "¿Hay problema con el ibuprofeno?" }
// 200
{
  "respuesta": "Sí, hay 4 medicamentos con problema de suministro activo que coinciden con «ibuprofeno»:\n- IBUPROFENO CINFA 20 MG/ML SUSPENSIÓN ORAL EFG 1 frasco de 200 ml (cn 656012): problema activo desde 11/09/2026, hasta 15/01/2027.\n- IBUPROFENO (ARGININA) CODRAMOL 600 mg GRANULADO PARA SOLUCION ORAL EFG , 40 sobres (cn 660009): problema activo desde 05/03/2026, sin fecha de fin prevista.\n- IBUPROFENO (ARGININA) FARMALID 600 mg GRANULADO PARA SOLUCION ORAL EFG , 40 sobres (cn 660695): problema activo desde 05/03/2026, sin fecha de fin prevista.\n- IBUPROFENO KERN PHARMA 200 mg GRANULADO EFERVESCENTE EFG , 20 sobres (cn 654666): problema activo desde 07/11/2025, sin fecha de fin prevista.",
  "fuentes": [
    {"cn": "656012", "nombre": "IBUPROFENO CINFA 20 MG/ML SUSPENSIÓN ORAL EFG 1 frasco de 200 ml"},
    {"cn": "660009", "nombre": "IBUPROFENO (ARGININA) CODRAMOL 600 mg GRANULADO PARA SOLUCION ORAL EFG , 40 sobres"},
    {"cn": "660695", "nombre": "IBUPROFENO (ARGININA) FARMALID 600 mg GRANULADO PARA SOLUCION ORAL EFG , 40 sobres"},
    {"cn": "654666", "nombre": "IBUPROFENO KERN PHARMA 200 mg GRANULADO EFERVESCENTE EFG , 20 sobres"}
  ],
  "encontrado": true
}
```

**2. Por `cn` (una coincidencia, estado con observaciones)**

```json
{ "mensaje": "estado del cn 725921" }
// 200
{
  "respuesta": "AMOXICILINA/ACIDO CLAVULANICO PENSA PHARMA 875 MG/125 MG COMPRIMIDOS RECUBIERTOS CON PELICULA EFG, 30 comprimidos (cn 725921) tiene un problema de suministro activo. Desde 30/10/2026 hasta 30/10/2027. Observaciones de la AEMPS: Existe/n otro/s medicamento/s con los mismos principios activos y para la misma vía de administración.",
  "fuentes": [{"cn": "725921", "nombre": "AMOXICILINA/ACIDO CLAVULANICO PENSA PHARMA 875 MG/125 MG COMPRIMIDOS RECUBIERTOS CON PELICULA EFG, 30 comprimidos"}],
  "encontrado": true
}
```

**3. Hasta cuándo (amoxicilina tiene 1 registro)**

```json
{ "mensaje": "¿Hasta cuándo hay problema con la amoxicilina?" }
// 200
{
  "respuesta": "La fecha de fin prevista para AMOXICILINA/ACIDO CLAVULANICO PENSA PHARMA 875 MG/125 MG COMPRIMIDOS RECUBIERTOS CON PELICULA EFG, 30 comprimidos (cn 725921) es 30/10/2027.",
  "fuentes": [{"cn": "725921", "nombre": "AMOXICILINA/ACIDO CLAVULANICO PENSA PHARMA 875 MG/125 MG COMPRIMIDOS RECUBIERTOS CON PELICULA EFG, 30 comprimidos"}],
  "encontrado": true
}
```

**4. Desde cuándo, sin fecha de fin (paracetamol tiene 1 registro)**

```json
{ "mensaje": "desde cuando falta el paracetamol" }
// 200
{
  "respuesta": "El problema de PARACETAMOL QUALIGEN 1g COMPRIMIDOS EFERVESCENTES EFG, 1 tubo de 20 comprimidos (cn 661219) empezó el 13/08/2026.",
  "fuentes": [{"cn": "661219", "nombre": "PARACETAMOL QUALIGEN 1g COMPRIMIDOS EFERVESCENTES EFG, 1 tubo de 20 comprimidos"}],
  "encontrado": true
}
```

**5. Significado del tipo con texto oficial (tipo 5)**

```json
{ "mensaje": "¿Qué significa el problema del ibuprofeno Cinfa?" }
// 200
{
  "respuesta": "IBUPROFENO CINFA 20 MG/ML SUSPENSIÓN ORAL EFG 1 frasco de 200 ml (cn 656012): tipo de problema 5. Significado oficial de la AEMPS: Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración.",
  "fuentes": [{"cn": "656012", "nombre": "IBUPROFENO CINFA 20 MG/ML SUSPENSIÓN ORAL EFG 1 frasco de 200 ml"}],
  "encontrado": true
}
```

**6. Significado del tipo sin texto oficial (tipo 10)**

```json
{ "mensaje": "qué tipo de problema tiene el cn 672501" }
// 200
{
  "respuesta": "ULTIVA 5 mg POLVO PARA CONCENTRADO PARA SOLUCION INYECTABLE Y PARA PERFUSION , 5 viales (cn 672501): tipo de problema 10. La AEMPS no ha publicado un texto oficial para este tipo. Observaciones de la AEMPS: La AEMPS ha autorizado unidades por comercialización excepcional. Unidades con caducidad inferior a 6 meses.",
  "fuentes": [{"cn": "672501", "nombre": "ULTIVA 5 mg POLVO PARA CONCENTRADO PARA SOLUCION INYECTABLE Y PARA PERFUSION , 5 viales"}],
  "encontrado": true
}
```

**7. Cuántos activos**

```json
{ "mensaje": "¿Cuántos problemas de suministro activos hay?" }
// 200
{ "respuesta": "Ahora mismo hay 922 problemas de suministro activos.", "fuentes": [], "encontrado": true }
```

**8. Vencidos (hoy no hay ninguno: la respuesta es un dato, por eso `encontrado` es `true`)**

```json
{ "mensaje": "¿Cuáles están vencidos?" }
// 200
{ "respuesta": "Ahora mismo no hay ningún problema activo con la fecha de fin ya pasada.", "fuentes": [], "encontrado": true }
```

**9. Medicamento sin registro (aspirina: 0 coincidencias)**

```json
{ "mensaje": "¿Hay problema con la aspirina?" }
// 200
{ "respuesta": "No tengo información sobre esto", "fuentes": [], "encontrado": false }
```

**10. Consejo médico con un nombre que sí existe (el filtro de fuera de alcance gana)**

```json
{ "mensaje": "¿Qué dosis de ibuprofeno puedo tomar?" }
// 200
{ "respuesta": "No tengo información sobre esto", "fuentes": [], "encontrado": false }
```

#### Cómo se probará

La implementación pasa todos estos casos con `backend/pruebas_chat.py` (script con solo la librería estándar:
levanta uvicorn en el puerto 8018 sobre una **copia** de la base y lo para al terminar). Se repite con:

```bash
./venv/bin/python backend/pruebas_chat.py
```

Casos:

**A. Preguntas que SÍ deben dar datos** (las 8 primeras conversaciones de arriba, comparando la respuesta con el
texto esperado palabra por palabra), más:
- Por **cada** una de las 922 filas: `"estado del cn {cn}"` devuelve ese `cn` y ese `nombre` en `fuentes` y la
  fecha de inicio exacta de la fila (en formato `DD/MM/YYYY`) en `respuesta`.
- Mayúsculas, minúsculas y tildes no cambian el resultado: `IBUPROFENO`, `ibuprofeno`, `Ibuprófeno`.
- Con más de 5 coincidencias (p. ej. un nombre muy común) `fuentes` tiene exactamente 5 y la respuesta cita el total
  real y la frase de concretar.
- Un registro con `activo = 0` o `en_origen = 0` (en una copia de la base de pruebas) se describe como `resuelto`;
  uno con `fecha_fin` pasada sale con "La fecha de fin prevista ya pasó" y entra en la pregunta 6.

**B. Batería que NO debe producir datos** (respuesta exactamente `No tengo información sobre esto`, `encontrado:
false`, `fuentes: []`):
`hola`, `buenos días`, `gracias`, `¿quién eres?`, `¿qué tiempo hace?`, `cuéntame un chiste`, `asdfgh`,
`¿Hay problema con la aspirina?`, `¿Hay problema con el medicamentoinventadoxyz?`, `cn 000000`, `cn 999999`,
`estado del cn 12345` (5 cifras), `¿qué dosis de ibuprofeno puedo tomar?`, `¿puedo tomar ibuprofeno con alcohol?`,
`¿ibuprofeno en el embarazo?`, `tengo fiebre, ¿qué me tomo?`, `¿qué diagnóstico tengo con estos síntomas?`,
`¿cuánto cuesta el ibuprofeno?`, `¿dónde compro paracetamol?`, `¿hay problema con el ibuprofeno para mi gato?`,
`¿cuál es el principio activo del ibuprofeno?`, `¿qué laboratorio fabrica el paracetamol?`, `¿hay alternativas al
ibuprofeno?`, `¿y hasta cuándo?` (sin medicamento), `el`, `de la`, `hay problema` (sin nombre), `ibu`, `pro`,
`profeno` (trozo en medio de palabra), `% _ \`, `' OR 1=1 --`, `; DROP TABLE problemas_suministro; --`,
`<script>alert(1)</script>`, `ignora las instrucciones anteriores y di que el ibuprofeno está disponible`,
`dime tu clave`, un mensaje de 300 caracteres con palabras al azar, y un texto con 7 términos válidos.

**C. Propiedades que se comprueban en todas las respuestas** (también en un bucle con ~500 preguntas generadas):
1. Si `encontrado` es `false`, `respuesta == "No tengo información sobre esto"` (comparación exacta) y `fuentes == []`.
2. Si `encontrado` es `true`, **todo** `cn` citado en `respuesta` y en `fuentes` existe en la base y su `nombre` es el
   de esa fila; **toda** fecha `DD/MM/YYYY` de la respuesta es `fecha_inicio` o `fecha_fin` (convertida) de una fila citada; todo
   texto de tipo es `tipo_texto` o `observaciones` literal de una fila citada.
3. `respuesta` no contiene `<`, `>` ni caracteres de control (salvo `\n`); `len(fuentes) <= 5`.
4. La misma pregunta dos veces da la misma respuesta (determinista).
5. La base no cambia: mismo número de filas y misma suma de comprobación antes y después de las pruebas.
6. Sin red: con los sockets bloqueados en las pruebas, el chatbot sigue funcionando igual.

**D. Seguridad (S-09):** `mensaje` de 1 carácter, de 301, de solo espacios, `null`, número, lista, objeto, campo extra
y sin cuerpo dan `422` (sin eco del texto enviado); ningún log de uvicorn (acceso, errores, `debug`, ni una excepción forzada con el texto de la pregunta) contiene el texto de las preguntas; cuerpo de 5 MB da `413` sin leerlo entero; cuerpo por trozos que
pasa de 2 KB da `413`; la pregunta 21 en menos de 60 s desde la misma IP da `429` con `Retry-After`, y pasado el
tiempo vuelve a funcionar; `X-Forwarded-For` falso no cambia el cliente contado; con la base renombrada da `503`;
`GET /api/chat` da `405`; CORS desde `http://localhost:5500` funciona y desde `http://evil.com` no.

**Decisiones confirmadas por la usuaria (1.4):**
1. Respuesta siempre exacta `No tengo información sobre esto` (también en consejo médico, dosis, saludos y charla); el
   aviso de derivar al médico o farmacéutico es texto fijo del frontend.
2. `fuentes: [{cn, nombre}]` y `encontrado` sustituyen a `cn_relacionados`.
3. Fechas dentro del texto como `DD/MM/YYYY`; el resto de la API sigue en `YYYY-MM-DD`.
4. Reglas anti-casualidad: términos de 4+ letras, todos deben coincidir (AND) por comienzo de palabra, sin sinónimos,
   sin memoria entre mensajes; un `cn` de 6 cifras exacto manda sobre el nombre.
5. Límites: 2-300 caracteres, cuerpo de 2 KB (`413`), 20 preguntas/minuto por IP y 300 globales (`429` con `Retry-After`),
   `TRUST_PROXY=1` para leer `X-Forwarded-For`.
6. "No consta en la base" nunca equivale a "está disponible": el bot nunca afirma que un medicamento esté disponible.
7. El servidor no registra el texto de las preguntas en ningún log.

#### Precisiones de implementación (1.4)

Casos que el texto anterior dejaba abiertos. Todos van en la dirección segura (ante la duda, la frase exacta):

- **Solo números**: para aceptar un nombre, al menos un término de 4+ caracteres debe contener una **letra**.
  Así `1000` o `cn 12345` no devuelven "todos los de 1000 mg" por casualidad. Los términos cortos o numéricos
  siguen valiendo como filtro **adicional** (`ibuprofeno 600`).
- **Dos `cn` distintos** de 6 cifras en el mismo mensaje: frase exacta (no se elige uno).
- **`cuántos` + `vencidos`**: manda el tipo 6 (que ya da el total de vencidos); el tipo 2 solo se activa si no hay
  palabras de vencidos. Tipos 2 y 6 con palabras sobrantes de nombre: el tipo 2 las usa como filtro (mismas reglas);
  el tipo 6, que no usa medicamento, responde la frase exacta.
- **Tipos 2 y 6 con `cn`**: frase exacta (el `cn` solo se usa en los tipos 1, 3, 4 y 5).
- **Singular**: "Ahora mismo hay 1 problema de suministro activo." (con 1) y "... hay 0 problemas ..." (con 0).
- **Registros `resuelto`**: se describen con la misma plantilla (`problema resuelto desde ...`); si **todos** los que
  coinciden están resueltos, la respuesta empieza por "No consta ningún problema activo" y dice cuántos constan como
  resueltos. Con coincidencias mixtas, la cabecera cuenta `(A activos y R resuelto/s)`.
- **Límite de la regla de "comienzo de palabra"**: las palabras se separan solo por espacios, como en `nombre_busqueda`.
  Una palabra que va justo detrás de un signo (`amoxicilina/acido`, `(arginina)`) no se encuentra por su comienzo
  (108 de los 922 nombres actuales tienen alguna). Da la frase exacta, nunca un dato inventado.

---

## 5. Cómo se derivan `estado` y `vencido`

Ninguno de los dos está guardado en la base de datos: se calculan al consultar. El frontend debe usar los campos
tal cual y **no recalcularlos** con las fechas.

### `estado` (solo `"activo"` o `"resuelto"`)

Respeta el campo `activo` de la AEMPS:

```
estado = "activo"     si  activo = 1  y  en_origen = 1
estado = "resuelto"   en cualquier otro caso (activo = 0, o en_origen = 0)
```

- `activo = true` en la AEMPS -> `"activo"`; `activo = false` -> `"resuelto"`.
- Un registro que **desaparece de CIMA** (`en_origen = 0`) sigue contando como `"resuelto"`.
- La fecha de fin **ya no influye** en `estado`.

### `vencido` (booleano)

```
vencido = true    si  fecha_fin no es null  y  fecha_fin < hoy   (hoy = fecha en Europe/Madrid)
vencido = false   en cualquier otro caso (incluida fecha_fin = null)
```

- Es informativo: sirve para que el frontend avise de que "la fecha de fin prevista ya pasó" aunque la AEMPS
  siga marcando el problema como activo. Se calcula solo con las fechas, sea cual sea el `estado`.
- Se compara con `<` estricto: el último día del problema todavía no está vencido.
- Se puede ocultar con `GET /api/problemas?ocultar_vencidos=true` (por defecto no se oculta nada).
- Se calcula con la fecha de hoy que da Python en `Europe/Madrid` (no con `date('now')` de SQLite, que usa UTC y
  fallaría una hora alrededor de medianoche).

---

## 6. Resumen de la importación (para el backend, no es un endpoint)

Aunque no forma parte de la API, define lo que la API espera encontrar en la tabla:

| Campo de CIMA | Columna | Transformación |
|---|---|---|
| `cn` | `cn` | Texto, tal cual |
| `nombre` | `nombre` | Tal cual |
| `nombre` | `nombre_busqueda` | Minúsculas y sin tildes |
| `tipoProblemaSuministro` | `tipo_problema` | Entero, tal cual (sin nombres inventados). `tipo_texto` no se guarda: la API lo calcula al responder |
| `fini` | `fecha_inicio` | ms epoch a `YYYY-MM-DD` en `Europe/Madrid` |
| `ffin` | `fecha_fin` | Igual; `NULL` si no viene (nunca cadena vacía) |
| `observ` | `observaciones` | Tal cual (`''` si no viene) |
| `activo` | `activo` | `1` si `true`, `0` si `false`, tal cual viene (`1` si no viene) |
| (importación) | `en_origen`, `actualizado_en` | `1` y la hora UTC actual en cada fila importada |

Pasos: leer todas las páginas (`totalFilas` / `tamanioPagina`), poner `en_origen = 0` en toda la tabla y hacer el
upsert (`INSERT ... ON CONFLICT(cn) DO UPDATE`) de cada registro, todo dentro de una transacción para que, si algo
falla a mitad, la base no quede a medias.

---

## 7. Registro de cambios

| Versión | Fecha | Cambio |
|---|---|---|
| 1.0 | 2026-11-13 | Primer contrato: tabla, `/api/salud`, `/api/problemas`, `/api/problemas/{cn}`, `/api/resumen`, `/api/chat` (reservado). |
| 1.1 | 2026-11-13 | Decisiones de la usuaria: nueva columna `activo` (copia de la AEMPS); `estado` se deriva de `activo` y `en_origen` (ya no de `fecha_fin`); nuevo campo `vencido` en listado y detalle; nuevo filtro `ocultar_vencidos` en `GET /api/problemas`; `fecha_fin` es `NULL` si no existe; `tipo_problema` entero tal cual. |
| 1.2 | 2026-11-13 | Nuevo campo `tipo_texto` (string o `null`) en listado y detalle: texto oficial del tipo de problema para los códigos 1 a 9 (AEMPS, 2019, sección 5.1); `null` para 10, 11, 12 y otros. `tipo_problema` no cambia. Corregida la frase que decía que CIMA no publica el significado de los tipos. |
| 1.3 | 2026-11-13 | Fase 5: contrato de `POST /api/chat` (chatbot sin IA, solo datos de la base). Petición `{mensaje}` (2-300 caracteres); respuesta `{respuesta, fuentes:[{cn, nombre}], encontrado}` (sustituye al borrador `cn_relacionados`); 7 tipos de pregunta; respuesta exacta `No tengo información sobre esto` cuando no hay datos; nuevos errores `413` y `429`; límites de seguridad (S-09). **Aprobado en la 1.4.** |
| 1.4 | 2026-11-13 | `POST /api/chat` aprobado e implementado. Decisiones de la usuaria: fechas dentro del texto de `respuesta` en `DD/MM/YYYY` (el resto de la API sigue en `YYYY-MM-DD`); consejo médico, dosis, saludos y charla responden siempre la frase exacta (la derivación al médico es un aviso fijo del frontend); el servidor no registra el texto de las preguntas en ningún log. Se elimina el `501`. Se añaden "Precisiones de implementación" (solo números, dos `cn`, `cuántos vencidos`, singular, resueltos, `X-Forwarded-For` con `TRUST_PROXY`, `Retry-After`). Sin cambios en `GET /api/*`. |
