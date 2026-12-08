"""
Punto de entrada para Vercel.

Vercel ejecuta la API como una funcion y busca aqui la variable `app` (lo indica
pyproject.toml en [tool.vercel]). Este archivo no cambia la API: la importa tal cual
desde backend/api.py y le anade dos cosas propias del despliegue:

  1. Valores seguros por defecto para produccion (se pueden cambiar con variables de
     entorno en Vercel):
       - ENABLE_DOCS=0  -> /docs, /redoc y /openapi.json desactivados (SEGURIDAD.md, punto 3)
       - TRUST_PROXY=1  -> el limite de peticiones del chat usa la IP real del visitante,
                           que Vercel pone en X-Forwarded-For (SEGURIDAD.md, S-09)
  2. Sirve la web (carpeta frontend/) desde el mismo dominio que la API. Asi el
     navegador llama a /api/... sin CORS y la web recibe las mismas cabeceras de
     seguridad que la API.

En local no hace falta este archivo: se sigue usando `uvicorn api:app` dentro de backend/.
"""

import os
import sys
from pathlib import Path

from fastapi.staticfiles import StaticFiles

RAIZ = Path(__file__).resolve().parent

# Valores de produccion. setdefault: si ya estan definidos en Vercel, se respetan.
os.environ.setdefault("ENABLE_DOCS", "0")
os.environ.setdefault("TRUST_PROXY", "1")

# api.py importa `chat` y `limites_chat` como modulos sueltos: la carpeta backend/
# tiene que estar en la ruta de busqueda de Python.
sys.path.insert(0, str(RAIZ / "backend"))

from api import app  # noqa: E402  (tiene que ir despues de preparar el entorno)

# La web, montada AL FINAL: las rutas /api/... se declaran antes y tienen prioridad.
app.mount("/", StaticFiles(directory=RAIZ / "frontend", html=True), name="web")
