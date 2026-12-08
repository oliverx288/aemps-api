# Observatorio de Desabastecimientos de Medicamentos

Aplicación para consultar los **problemas de suministro de medicamentos de uso humano en España** a partir de los datos públicos de la AEMPS (API CIMA).

Los datos se importan a una base de datos SQLite propia y se sirven con una API REST en FastAPI. La base guarda un **histórico**: cuando un problema desaparece de CIMA no se borra, sino que se marca como resuelto. Así se conserva la información que la AEMPS deja de publicar.

> ⚠️ Proyecto educativo y solo de consulta. No hace recomendaciones médicas ni predicciones. Ante cualquier duda sobre un medicamento, consulta con tu farmacia o tu médico. Los datos proceden de la AEMPS; este proyecto no está afiliado a ella.

---

## Stack

| Parte | Tecnología |
|---|---|
| Importación de datos | Python (solo librería estándar: `urllib`, `sqlite3`, `zoneinfo`) |
| Base de datos | SQLite (`backend/aemps.db`) |
| API | FastAPI + Uvicorn |
| Frontend | HTML, CSS y JavaScript sin frameworks |
| Asistente | Chatbot por reglas fijas (sin IA): solo responde con datos de la base |
| Forma de trabajo | Claude Code con subagentes de backend, UI/UX y frontend (`.claude/agents/`) |

---

## Estructura del repositorio

```
aemps-api/
├── backend/
│   ├── importar.py        # Descarga todo CIMA y lo guarda en SQLite (sin duplicados)
│   ├── api.py             # API FastAPI (solo lectura)
│   ├── chat.py            # Motor del asistente por reglas (sin IA, sin red)
│   ├── limites_chat.py    # Límites de tamaño y de peticiones del asistente
│   ├── pruebas_chat.py    # Pruebas automáticas del asistente y de su seguridad
│   ├── requirements.txt   # Dependencias de la API
│   └── .env.example       # Plantilla de configuración
├── frontend/
│   ├── index.html         # Buscador, listado, detalle y asistente
│   ├── tokens.css         # Tokens de diseño: colores, tipografía, espaciado (WCAG AA)
│   ├── css/estilos.css
│   └── js/
│       ├── app.js         # Lógica de la web (llamadas a la API, vistas)
│       ├── asistente.js   # Pantalla del asistente
│       └── simulado.js    # API falsa para probar sin backend (?simulado=1)
├── docs/
│   ├── API.md             # Contrato de la API (fuente de verdad para backend y frontend)
│   ├── DISENO.md          # Diseño UX/UI y checklist de accesibilidad
│   ├── SEGURIDAD.md       # Auditoría de seguridad: pruebas, hallazgos y arreglos
│   └── referencias/       # Referencias visuales usadas para el diseño
├── .claude/agents/        # Definición de los subagentes (backend, uiux, frontend)
└── main.py                # Script de la fase 1: búsqueda simple y exportación a JSON
```

---

## Cómo funciona

```
CIMA (AEMPS)  ──►  importar.py  ──►  aemps.db (SQLite)  ──►  api.py (FastAPI)  ──►  frontend
 API pública       se ejecuta a        histórico, sin          solo lectura
                   mano o programado   duplicados
```

1. **`importar.py`** recorre todas las páginas de `https://cima.aemps.es/cima/rest/psuministro` y comprueba que el número de registros coincide con el que anuncia CIMA.
2. Solo si la descarga ha ido bien, dentro de **una transacción**:
   - marca todas las filas como `en_origen = 0`,
   - hace un *upsert* por código nacional (`INSERT ... ON CONFLICT(cn) DO UPDATE`), que vuelve a poner `en_origen = 1` en las que siguen en CIMA.
   - Las que quedan a `0` ya no están en CIMA. No se borran: forman el histórico.
3. **`api.py`** abre la base en **modo solo lectura** y nunca llama a CIMA mientras atiende una petición.

Algunas decisiones de datos (detalladas en [`docs/API.md`](docs/API.md)):

- Las fechas de CIMA vienen en milisegundos epoch; se convierten a `YYYY-MM-DD` en hora de Madrid.
- `fecha_fin` es `NULL` cuando la AEMPS no indica fecha de fin.
- El código de tipo de problema se guarda tal cual. No se inventan nombres para los tipos, porque CIMA no publica su significado en este endpoint.
- `estado` (`activo` / `resuelto`) y `vencido` no se guardan: se calculan en cada consulta.

---

## Puesta en marcha

Requisitos: **Python 3.10 o superior**.

```bash
# 1. Clonar y entrar en el proyecto
git clone https://github.com/oliverx288/aemps-api.git
cd aemps-api

# 2. Entorno virtual
python3 -m venv venv
source venv/bin/activate          # En Windows: venv\Scripts\activate

# 3. Dependencias de la API
pip install -r backend/requirements.txt

# 4. Configuración (orígenes CORS permitidos)
cp backend/.env.example backend/.env

# 5. Importar los datos de la AEMPS (se puede repetir: no duplica)
python backend/importar.py

# 6. Arrancar la API (el frontend la busca en el puerto 8001)
cd backend
uvicorn api:app --reload --port 8001
```

En otra terminal, el frontend:

```bash
cd frontend
python3 -m http.server 5500
```

- Web: http://localhost:5500
- API: http://localhost:8001
- Documentación interactiva (Swagger): http://localhost:8001/docs (se desactiva con `ENABLE_DOCS=0`)

¿Sin backend? Abre `http://localhost:5500/?simulado=1`: la web usa una API falsa en memoria con datos de ejemplo y lo avisa con un banner.

---

## Despliegue (Vercel + GitHub Actions)

La web y la API se publican juntas en **Vercel**, en el mismo dominio:

- **`vercel_app.py`** es el punto de entrada para Vercel (lo indica `pyproject.toml`). Importa la API de `backend/api.py` sin cambiarla, sirve la carpeta `frontend/` en `/` y aplica valores seguros de producción: `ENABLE_DOCS=0` y `TRUST_PROXY=1`. Se pueden sobrescribir con variables de entorno en Vercel.
- Como web y API comparten dominio, el frontend llama a `/api/...` con rutas relativas, sin CORS. En local sigue apuntando a `http://localhost:8001`.
- La API abre `backend/aemps.db` en **solo lectura**, que es justo lo que permite el sistema de archivos de Vercel.

Los datos se actualizan con **GitHub Actions** (`.github/workflows/importar.yml`):

1. Cada día a las 05:17 UTC ejecuta `backend/importar.py` contra CIMA.
2. Si la importación va bien, guarda `backend/aemps.db` en el repositorio (es la única base que se versiona).
3. Ese commit vuelve a publicar la web en Vercel con los datos nuevos.

Así se conserva el **histórico** sin pagar un disco persistente: cada versión de la base queda en el historial de git. También se puede lanzar a mano desde la pestaña *Actions*.

---

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/salud` | Estado de la API, número de registros y fecha de la última importación |
| `GET` | `/api/problemas` | Listado con búsqueda, filtros, orden y paginación |
| `GET` | `/api/problemas/{cn}` | Detalle de un problema por código nacional |
| `GET` | `/api/resumen` | Totales: activos, resueltos y activos por tipo |
| `POST` | `/api/chat` | Asistente: responde preguntas en lenguaje natural con datos de la base |

Parámetros de `GET /api/problemas`:

| Parámetro | Valores | Por defecto |
|---|---|---|
| `q` | Texto (mín. 2 caracteres). Busca en el nombre y en el `cn`, sin distinguir mayúsculas ni tildes | — |
| `estado` | `activo`, `resuelto`, `todos` | `activo` |
| `tipo` | Código de tipo de problema (entero) | — |
| `ocultar_vencidos` | `true` / `false` | `false` |
| `orden` | `fecha_inicio_desc`, `fecha_inicio_asc`, `nombre` | `fecha_inicio_desc` |
| `pagina` | Entero ≥ 1 | `1` |
| `tamanio` | Entero de 1 a 100 | `20` |

Ejemplos:

```bash
curl "http://localhost:8001/api/salud"
curl "http://localhost:8001/api/problemas?q=ibuprofeno&estado=todos"
curl "http://localhost:8001/api/problemas?ocultar_vencidos=true&orden=nombre"
curl "http://localhost:8001/api/problemas/677012"
curl "http://localhost:8001/api/resumen"
curl -X POST "http://localhost:8001/api/chat" \
     -H "Content-Type: application/json" \
     -d '{"mensaje": "¿Hay problemas con el ibuprofeno?"}'
```

### El asistente

No es una IA: es un motor de **reglas fijas** (`backend/chat.py`). Normaliza la pregunta, descarta lo que está fuera de alcance (dosis, embarazo, precios…), identifica el tipo de pregunta, consulta la base y rellena una plantilla. Cada dato de la respuesta se copia de una fila de la base, así que **no puede inventar nada**. Cuando no tiene datos, contesta siempre lo mismo: *"No tengo información sobre esto"*. El texto de las preguntas nunca se guarda ni se escribe en los logs.

El contrato completo, con ejemplos de respuesta y códigos de error, está en [`docs/API.md`](docs/API.md).

---

## Seguridad

El proyecto tiene una **auditoría de seguridad propia** con pruebas reales contra la API y el frontend en local: inyección SQL, XSS, CORS, valores extremos, tamaño de peticiones, etc. Están documentados los hallazgos, cómo se probó cada uno y el commit que lo arregla: [`docs/SEGURIDAD.md`](docs/SEGURIDAD.md).

Medidas aplicadas en el código:

- **Base de datos en solo lectura** desde la API (`mode=ro`): la API no puede modificar datos.
- **Consultas SQL parametrizadas**: el texto del usuario nunca se concatena en el SQL.
- **Orden por lista cerrada**: el parámetro `orden` se traduce desde un diccionario fijo, no se inserta en la consulta.
- **Búsqueda `LIKE` escapada**: `%` y `_` se tratan como texto, no como comodines.
- **Validación de parámetros** con FastAPI: tipos, rangos (`pagina ≥ 1`, `tamanio ≤ 100`) y valores permitidos.
- **CORS con lista explícita de orígenes** (sin `*`), sin cookies ni credenciales.
- **Errores genéricos**: los fallos inesperados devuelven `Error interno del servidor`, sin mostrar trazas.
- **Sin secretos en el código**: la configuración va en `backend/.env`, que está en `.gitignore`.
- **HTTPS verificado** al descargar de CIMA. La verificación de certificados nunca se desactiva.
- **Importación atómica**: si algo falla a mitad, la transacción se deshace y la base queda como estaba.
- **Frontend**: los datos se pintan como texto, nunca con `innerHTML`, para evitar XSS.
- **CORS validado al arrancar**: si `CORS_ORIGINS` contiene `*` o un valor raro, la API no arranca.
- **Cabeceras de seguridad** en todas las respuestas (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`).
- **Límites del asistente**: mensaje de 2 a 300 caracteres, cuerpo máximo de 2 KB y límite de peticiones por IP y global (`429` con `Retry-After`).
- **Respuestas de error sin eco**: los errores no devuelven el texto enviado por el usuario.

Pruebas automáticas del asistente (incluyen las de seguridad):

```bash
./venv/bin/python backend/pruebas_chat.py
```

---

## Estado y hoja de ruta

- [x] **Fase 1. Datos**: exploración de la API CIMA (`main.py`)
- [x] **Fase 2. Base de datos**: esquema SQLite e importador con histórico
- [x] **Fase 3. API REST**: FastAPI con contrato documentado
- [x] **Diseño UX/UI**: pantallas, accesibilidad y tokens (`docs/DISENO.md`, `frontend/tokens.css`)
- [x] **Fase 4. Frontend**: buscador, listado, detalle y modo simulado en HTML/CSS/JS
- [x] **Fase 5. Asistente**: por reglas fijas, con límites y pruebas automáticas
- [x] **Auditoría de seguridad** propia contra la API y el frontend (`docs/SEGURIDAD.md`)
- [ ] **Despliegue**: API y web públicas con HTTPS, siguiendo las recomendaciones de `docs/SEGURIDAD.md`
- [ ] **Observatorio**: importación diaria programada para construir la serie histórica
- [ ] **Asistente con IA**: sustituir el motor de reglas por un modelo, repitiendo la revisión de seguridad

---

## Script de la fase 1 (`main.py`)

Primer paso del proyecto: busca un medicamento en CIMA y guarda los resultados en un JSON (por ejemplo, `ibuprofeno.json`). Necesita `requests`:

```bash
pip install requests
python main.py
```

---

## Fuente de los datos

[CIMA: Centro de Información online de Medicamentos de la AEMPS](https://cima.aemps.es). Agencia Española de Medicamentos y Productos Sanitarios.

---

## Autora

**Irene Oliver**: [Portfolio](https://irenedev.vercel.app) · [LinkedIn](https://www.linkedin.com/in/irene-oliver-oliver/) · [GitHub](https://github.com/oliverx288)
