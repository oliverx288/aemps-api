# Auditoría de seguridad

Fecha: 2026-11-13. Alcance: código y servidores **locales** del propio proyecto (API FastAPI + SQLite, importador y frontend HTML/CSS/JS). No se ha atacado ningún servidor ajeno: el importador no se ejecutó contra CIMA.

## 1. Metodología (cómo se ha probado)

Se probó **de verdad**, no solo leyendo código:

- API arrancada en el puerto 8016 (copia del código del repo, base `backend/aemps.db` abierta en solo lectura; su hash no cambió) y ataques con `curl`.
- Frontend servido en el puerto 5501 y cargado en **jsdom** (un navegador simulado en Node, instalado fuera del repo) con payloads XSS en el modo simulado (`?simulado=1`, registro 900007) y en el hash de la URL.
- Importador probado sin red: se llamó a sus funciones con datos falsos y maliciosos.
- `pip-audit` (instalado en un entorno temporal) sobre `backend/requirements.txt`.
- Revisión del historial de git y de `.gitignore` en busca de secretos.

Para cada arreglo se repitió el ataque que lo motivó: antes fallaba, después queda bloqueado.

## 2. Hallazgos

| Id | Severidad | Dónde | Qué pasaba y cómo se probó | Estado |
|----|-----------|-------|----------------------------|--------|
| S-01 | media | `GET /api/problemas` (`pagina`, `tipo`) | `pagina=99999999999999999999999`, `pagina=9223372036854775807` y `tipo=99999999999999999999999` daban **500** (el entero no cabe en SQLite: `OverflowError`). No hay fuga de datos, pero es un error provocable por cualquiera. | Corregido: `0103efd` (pagina 1-100000, tipo 0-1000; ahora 422) |
| S-02 | media | `GET /api/problemas` (`q`) | `q` de 100 000 caracteres daba **503** "Base de datos no disponible" (SQLite rechaza el patrón LIKE demasiado grande): mensaje engañoso y trabajo inútil. | Corregido: `0103efd` (`q` máx. 100 caracteres, 422; el frontend lleva `maxlength=100`) |
| S-03 | media | `CORS_ORIGINS` en `backend/api.py` | `CORS_ORIGINS="*"` (o `http://a.com,*`) se aceptaba y abría la API a cualquier web. Se comprobó importando el módulo con esa variable. | Corregido: `f22d511` (se valida al arrancar; `*`, `null`, rutas o comodines hacen que la API **no arranque** con un mensaje claro) |
| S-04 | baja | todas las respuestas | No había cabeceras de seguridad básicas. | Corregido: `19a4dab` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, también en el 500) |
| S-05 | baja | 422 y 404 | El 422 devolvía de vuelta el valor enviado (`input`, hasta ~64 KB) y el 404 repetía el `cn` entero (100 KB en la prueba): amplifica respuestas y refleja texto del atacante (aunque con `application/json`, no ejecutable). | Corregido: `559bc4c` (422 solo con `loc`/`msg`/`type`, mismo formato del contrato; el 404 recorta el `cn` a 30 caracteres) |
| S-06 | informativa | `/docs`, `/redoc`, `/openapi.json` | Públicos por defecto y `/docs` carga scripts de un CDN. Útiles en local; en un despliegue real revelan toda la API. | Corregido: `6f7f05a` (variable opcional `ENABLE_DOCS=0`; por defecto siguen activos) |
| S-07 | baja | `backend/importar.py` | Sin tope de tamaño de respuesta; un `tamanioPagina: 0` de CIMA provocaba un **bucle infinito** de peticiones; no se validaba el contenido (cn, longitudes, tipo). Probado con datos falsos. | Corregido: `d046277` (tope 20 MB, máx. 500 páginas, validación; si algo no cuadra se aborta sin tocar la base) |
| S-08 | baja | `GET /api/problemas?q=%20%20` | `q` con solo espacios pasa el mínimo de 2 caracteres y devuelve **todo** el listado (con paginación normal). No es una fuga: es el mismo listado público. | **Corregido**: `q` exige al menos 2 caracteres que no sean espacios (da 422 si no). Probado: `%20%20`, `%20a%20`, `a` y `%0A%0A` dan 422; `ibuprofeno`, ` ibuprofeno ` y `a b` dan 200 |
| S-09 | baja | `POST /api/chat` | Aceptaba cuerpos JSON de varios MB antes de responder (probado con 5 MB). Sin límite de tamaño ni de tasa. | **Corregido**: `3f4eef5` (motor `be16ada`; correcciones `f37bf68`). `mensaje` de 2 a 300 caracteres y sin campos extra (422 sin eco del texto), cuerpo máx. 2 KB (413 cortando sin leerlo entero), 20 preguntas/min por IP y 300 globales (429 con `Retry-After`), `TRUST_PROXY=1` para `X-Forwarded-For`. Además, ningún log de uvicorn contiene el texto de las preguntas (filtro de excepciones). Probado con `backend/pruebas_chat.py` (bloques A-D) |
| S-10 | informativa | Frontend | No hay Content-Security-Policy. El código ya es seguro (ver sección 3), así que la CSP sería una segunda barrera. Habría que ligarla a `API_BASE` (que cambia de puerto). | Pospuesto al despliegue real (decisión de la usuaria) |
| S-11 | informativa | Servidor estático | `python -m http.server` no manda cabeceras de seguridad. Solo es para desarrollo. | Aceptado (en producción, configurarlas en el servidor real, ver sección 4) |

## 3. Qué ya estaba bien (y la prueba)

- **Inyección SQL**: todos los valores van como parámetros `?`; `orden` sale de un diccionario fijo y el resto de filtros son `Literal`/enteros. Probado: `' OR 1=1--`, `UNION SELECT ...`, `;DROP TABLE ...`, comillas, `\`, `%%`, `__`, byte nulo (`%00`), emoji, ssustitutos UTF-16 sueltos, bytes inválidos (`%FF`), `cn` con `' OR '1'='1`: todos respondieron 200 con 0 resultados o 404/422, sin errores y la tabla intacta (922 registros antes y después).
- **LIKE**: `%`, `_` y `\` se escapan (`ESCAPE '\'`); `q=%%` o `q=__` no actúan de comodín (0 resultados).
- **Paginación**: `tamanio` máximo 100 (101 da 422); la respuesta más grande posible pesa ~44 KB; no se puede volcar la base de golpe. `pagina=0`, `-1`, `abc`, `tamanio=1e3`, `estado=x`, `orden=nombre;DROP`, `ocultar_vencidos=maybe`: 422. Parámetros repetidos (`estado=activo&estado=todos`): se usa uno solo, 200.
- **Consumo**: 300 peticiones con 20 en paralelo tardaron 0,5 s, todas 200. URLs gigantes (1 MB) las corta uvicorn con 400.
- **Rutas**: `/api/problemas/..%2f..%2fetc%2fpasswd` da 404; no hay servido de archivos.
- **CORS**: con `Origin: http://localhost:5500` responde `access-control-allow-origin` exacto; con `http://evil.com`, `null`, `*`, `http://localhost:5500.evil.com` o `LOCALHOST:5500` no devuelve cabecera CORS. Preflight de origen malo: 400 sin permiso; métodos permitidos solo GET, POST, OPTIONS (DELETE se rechaza); cabeceras solo las seguras más `Content-Type` (`Authorization` se rechaza); `allow_credentials=False` (no hay cookies ni sesiones). Nunca `*`.
- **Errores**: el 500 solo dice "Error interno del servidor" (probado forzando una excepción con ruta y SQL en el mensaje: no sale nada); el 503 y el 404 son textos fijos; no hay trazas ni rutas.
- **Contenido**: la API solo responde `application/json` (y `/docs` HTML propio de FastAPI), y ahora con `nosniff`.
- **XSS**: ningún `innerHTML`, `insertAdjacentHTML`, `outerHTML`, `document.write`, `eval` ni `Function` en `app.js`/`simulado.js`; todo dato entra con `textContent`/nodos de texto. El único `href` con datos es `#/problema/<cn codificado>` (un hash interno); el enlace externo es una constante `https://cima.aemps.es/` con `target="_blank" rel="noopener noreferrer"`. `estado` y `orden` del hash se comparan con listas permitidas. En jsdom, con el registro 900007 (`<img onerror>`, `<script>`) en listado y detalle, y con `<img src=x onerror=...>` en `q`, `cn`, `estado`, `orden`, `pagina` del hash y `q=javascript:...`: `window.PWNED` siguió en 0, no apareció ningún elemento `img`/`script` nuevo ni atributos `on*` ni enlaces `javascript:`; el texto malicioso se ve como texto literal.
- **Secretos**: no hay `.env`, claves ni `.db` en git; el historial (30 commits) no contiene secretos; `.gitignore` cubre `.env`, `*.db`, `__pycache__`, `venv/`. (Nota: `*.json` está ignorado pero `ibuprofeno.json` ya estaba versionado; no es un riesgo.)
- **TLS del importador**: usa `ssl.create_default_context()` (verifica certificados, nunca se desactiva) y `timeout=30`.
- **Dependencias**: `pip-audit` sobre `requirements.txt` (fastapi 0.162.5, uvicorn 0.54.0, python-dotenv 1.2.4): "No known vulnerabilities found" (consulta del 2026-11-13). `pip-audit` no estaba instalado en el proyecto; se usó uno temporal.
- **Base de datos**: la API la abre con `mode=ro`: aunque hubiera una inyección, no podría escribir.

## 4. Riesgos residuales y recomendaciones para un despliegue real

1. **HTTPS** obligatorio (proxy inverso como Caddy o nginx). Hoy todo va en claro, aceptable solo en local.
2. **Límite de tasa** (por IP) delante de la API: `POST /api/chat` ya lo lleva (S-09, en memoria, por proceso de uvicorn), pero el resto de rutas no. Con la base actual son baratas; para un despliegue serio ponerlo también en el proxy. uvicorn hace caso a `X-Forwarded-For` desde `127.0.0.1` por defecto: sin proxy, arrancar con `--no-proxy-headers`.
3. **Apagar la documentación**: `ENABLE_DOCS=0` en `backend/.env`.
4. **CORS**: poner en `CORS_ORIGINS` solo el dominio real del frontend (`https://...`). La API ya no arranca si se pone `*`.
5. **Cabeceras en el servidor del frontend**: `X-Content-Type-Options: nosniff`, `Referrer-Policy`, y una **CSP** como `default-src 'self'; connect-src 'self' https://tu-api; frame-ancestors 'none'` (decisión S-10). Añadir HSTS al tener HTTPS.
6. Arrancar uvicorn sin `--reload`, con un usuario sin privilegios, y limitar el tamaño del cuerpo en el proxy (S-09).
7. Mantener la base de datos fuera del directorio público y con permisos solo de lectura para la API.
8. Repetir `pip-audit` de vez en cuando y fijar versiones (ya están fijadas).
9. Chatbot (hecho en S-09): `mensaje` validado y limitado; no es una IA, así que no hay prompts ni claves de proveedor. Si algún día se sustituyera por un modelo, habría que repetir esta revisión (inyección de instrucciones, claves en `.env`).

## 5. Cómo repetir las pruebas

```bash
# 1) API en un puerto de pruebas (no el 8000/8001 de uso diario)
cd backend && ../venv/bin/uvicorn api:app --port 8016 &
S=http://127.0.0.1:8016

# 2) Inyección y valores raros: deben dar 200 (0 resultados), 404 o 422, nunca 500
curl -s "$S/api/problemas?q=%27%20OR%201=1--"
curl -s "$S/api/problemas?q=%3BDROP%20TABLE%20problemas_suministro"
curl -s "$S/api/problemas?pagina=99999999999999999999999"     # 422
curl -s "$S/api/problemas?tipo=99999999999999999999999"       # 422
curl -s "$S/api/problemas?q=$(python3 -c 'print("a"*101)')"   # 422
curl -s "$S/api/salud"                                        # total_registros no cambia

# 3) CORS: solo el origen permitido recibe access-control-allow-origin
curl -si -H "Origin: http://evil.com" $S/api/salud | grep -i access-control   # nada
curl -si -H "Origin: http://localhost:5500" $S/api/salud | grep -i access-control
CORS_ORIGINS="*" ../venv/bin/python -c "import api"           # debe fallar (desde backend/)

# 4) Cabeceras
curl -si $S/api/salud | grep -iE "x-content|x-frame|referrer"

# 5) Dependencias (en un entorno aparte)
python3 -m venv /tmp/pa && /tmp/pa/bin/pip install pip-audit && /tmp/pa/bin/pip-audit -r backend/requirements.txt

# 6) XSS con jsdom: instalar jsdom en una carpeta TEMPORAL (npm i jsdom), servir frontend/
#    en el 5501 (python3 -m http.server 5501 --bind 127.0.0.1) y abrir con JSDOM.fromURL
#    index.html?simulado=1#/problema/900007 y index.html#/?q=<img src=x onerror=window.PWNED=1>
#    (hay que dar al window fetch, Response, Headers y AbortController de Node).
#    Comprobar que window.PWNED sigue en 0 y que no hay elementos img/script ni atributos on*.

# 6b) Chatbot (S-09): batería completa, repetible. Levanta uvicorn en el 8018 sobre una COPIA de la base,
#     comprueba el hash de backend/aemps.db antes y después, y lo para al terminar (código 0 = todo bien).
./venv/bin/python backend/pruebas_chat.py

# 7) Al terminar: parar los servidores y borrar backend/__pycache__
pkill -f "port 8016"; pkill -f "http.server 5501"; rm -rf backend/__pycache__
```
