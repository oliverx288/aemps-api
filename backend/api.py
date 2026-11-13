"""
API FastAPI de problemas de suministro (AEMPS).
Cumple el contrato de docs/API.md (version 1.4). Solo LEE de backend/aemps.db;
los datos se cargan con backend/importar.py.

ARRANCAR (desde la raiz del repo, con el entorno virtual activado):

    source venv/bin/activate
    pip install -r backend/requirements.txt
    cd backend
    uvicorn api:app --reload --port 8000

Documentacion interactiva automatica: http://localhost:8000/docs
"""

import math
import os
import re
import sqlite3
import unicodedata
from datetime import datetime
from pathlib import Path
from typing import Literal, Optional
from zoneinfo import ZoneInfo

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, StrictStr, field_validator

import chat
from limites_chat import LimitesChat, instalar_filtro_logs

BASE = Path(__file__).resolve().parent
RUTA_DB = BASE / "aemps.db"
MADRID = ZoneInfo("Europe/Madrid")

# Lee backend/.env (si existe). Ahi va CORS_ORIGINS; no hay claves en el codigo.
load_dotenv(BASE / ".env")

ORIGENES_POR_DEFECTO = (
    "http://localhost:5500,http://127.0.0.1:5500,"
    "http://localhost:8080,http://127.0.0.1:8080"
)

# /docs, /redoc y /openapi.json describen toda la API (y /docs carga scripts de un CDN).
# En local son utiles; en un despliegue real ponlos a 0 en backend/.env: ENABLE_DOCS=0
docs_activas = os.getenv("ENABLE_DOCS", "1").strip().lower() not in ("0", "false", "no", "off")

app = FastAPI(
    title="Problemas de suministro AEMPS",
    version="1.4",
    docs_url="/docs" if docs_activas else None,
    redoc_url="/redoc" if docs_activas else None,
    openapi_url="/openapi.json" if docs_activas else None,
)

# Limites de POST /api/chat (tasa y tamano del cuerpo, hallazgo S-09). Se anade ANTES que
# CORS a proposito: asi queda por dentro y sus respuestas 413/429 llevan tambien las
# cabeceras CORS (si no, el navegador no dejaria al frontend leer el error).
app.add_middleware(LimitesChat)
# Que uvicorn nunca registre el texto de una pregunta (ver limites_chat.py).
instalar_filtro_logs()

# CORS: el navegador solo deja al frontend llamar a la API si el origen esta en la lista.
def leer_origenes():
    """
    Lee CORS_ORIGINS y la VALIDA: cada origen debe ser http(s)://servidor[:puerto]
    exacto. Un "*" (o cualquier valor raro) hace que la API no arranque, en vez de
    abrir la API a cualquier web sin que nadie se entere.
    """
    lista = [o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", ORIGENES_POR_DEFECTO).split(",") if o.strip()]
    for o in lista:
        if not re.fullmatch(r"https?://[A-Za-z0-9.-]+(:\d{1,5})?", o):
            raise RuntimeError(
                f"CORS_ORIGINS no válido: {o!r}. Usa orígenes exactos como http://localhost:5500 "
                "(no se admite '*' ni rutas ni comodines)."
            )
    return lista


origenes = leer_origenes()
app.add_middleware(
    CORSMiddleware,
    allow_origins=origenes,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
    # expose_headers: por defecto el navegador oculta a JavaScript las cabeceras
    # de una respuesta de otro origen (5500 -> 8001). Retry-After (en el 429 del
    # chat) debe ser legible para que la pantalla diga cuanto esperar.
    expose_headers=["Retry-After"],
    allow_credentials=False,
)


# Cabeceras de seguridad basicas para TODAS las respuestas de la API:
#  - nosniff: el navegador no "adivina" el tipo del contenido (siempre es JSON).
#  - X-Frame-Options: nadie puede meter la API dentro de un <iframe> de otra web.
#  - Referrer-Policy: no se envia la direccion de origen a terceros.
CABECERAS_SEGURIDAD = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
}


class CabecerasSeguridad:
    """Middleware ASGI minimo: anade CABECERAS_SEGURIDAD a cada respuesta."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def enviar(mensaje):
            if mensaje["type"] == "http.response.start":
                cabeceras = list(mensaje.get("headers", []))
                existentes = {k.lower() for k, _ in cabeceras}
                for k, v in CABECERAS_SEGURIDAD.items():
                    if k.lower().encode() not in existentes:
                        cabeceras.append((k.lower().encode(), v.encode()))
                mensaje = {**mensaje, "headers": cabeceras}
            await send(mensaje)

        await self.app(scope, receive, enviar)


app.add_middleware(CabecerasSeguridad)


# ---------------------------------------------------------------- utilidades

def hoy_madrid():
    """Fecha de hoy en Madrid como 'YYYY-MM-DD' (no usamos date('now') de SQLite: es UTC)."""
    return datetime.now(MADRID).strftime("%Y-%m-%d")


def normalizar(texto):
    """Minusculas y sin tildes, igual que hace el importador con nombre_busqueda."""
    sin = unicodedata.normalize("NFD", texto)
    return "".join(c for c in sin if unicodedata.category(c) != "Mn").lower()


def get_db():
    """
    Dependencia de FastAPI: abre la base en modo SOLO LECTURA para cada peticion
    y la cierra al terminar. Si el archivo no existe -> 503 (contrato).
    """
    if not RUTA_DB.exists():
        raise HTTPException(503, "Base de datos no disponible. Ejecuta primero la importación.")
    # check_same_thread=False: FastAPI puede abrir esta conexion en un hilo y
    # usarla en otro. Es seguro aqui porque cada peticion tiene su propia
    # conexion (nunca se comparte entre peticiones) y es de solo lectura.
    con = sqlite3.connect(f"file:{RUTA_DB}?mode=ro", uri=True, check_same_thread=False)
    con.row_factory = sqlite3.Row  # permite leer columnas por nombre
    try:
        yield con
    finally:
        con.close()


# Expresiones SQL de las reglas de la seccion 5 del contrato.
# estado: activo solo si la AEMPS lo marca activo Y sigue apareciendo en CIMA.
SQL_ACTIVO = "(activo = 1 AND en_origen = 1)"
# vencido: tiene fecha de fin y ya paso (el parametro ? es la fecha de hoy).
SQL_VENCIDO = "(fecha_fin IS NOT NULL AND fecha_fin < ?)"

# Texto OFICIAL de cada codigo de tipo de problema (codigo -> texto).
# Fuente: AEMPS, "CIMA REST API - PROBLEMAS DE SUMINISTRO", version 1.01 (04/09/2019),
# seccion 5.1 "Tablas maestras - Tipo de problema de suministro":
# https://www.aemps.gob.es/informa/notasInformativas/medicamentosUsoHumano/problemasSuministro/2019/docs/CIMA-problemas-suministro.pdf
# Textos literales de la tabla, con solo dos retoques ya decididos: "solo" sin tilde
# (codigo 2) y sin los dos puntos finales (codigo 1).
# Los codigos 10, 11 y 12 existen en los datos pero NO tienen texto oficial: no se
# inventan, la API devuelve null para ellos. Documento de 2019: revisar si hay tabla nueva.
TIPOS_TEXTO = {
    1: "Consultar Nota Informativa",
    2: "Suministro solo a hospitales.",
    3: "El médico prescriptor deberá determinar la posibilidad de utilizar otros tratamientos comercializados.",
    4: "Desabastecimiento temporal.",
    5: "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración.",
    6: "Existe/n otro/s medicamento/s con los mismos principios activos y para la misma vía de administración.",
    7: "Se puede solicitar como medicamento extranjero.",
    8: "Se recomienda restringir su prescripción reservándolo para casos en que no exista una alternativa apropiada.",
    9: "El titular de autorización de comercialización está realizando una distribución controlada al existir unidades limitadas.",
}


def fila_a_dict(f, hoy, con_actualizado=False):
    """Convierte una fila de la base en el JSON del contrato."""
    d = {
        "cn": f["cn"],
        "nombre": f["nombre"],
        "tipo_problema": f["tipo_problema"],
        # Texto oficial del tipo; .get devuelve None (null en JSON) si el codigo no esta en la tabla.
        "tipo_texto": TIPOS_TEXTO.get(f["tipo_problema"]),
        "fecha_inicio": f["fecha_inicio"],
        "fecha_fin": f["fecha_fin"],
        "estado": "activo" if (f["activo"] == 1 and f["en_origen"] == 1) else "resuelto",
        "vencido": f["fecha_fin"] is not None and f["fecha_fin"] < hoy,
        "observaciones": f["observaciones"],
    }
    if con_actualizado:
        d["actualizado_en"] = f["actualizado_en"]
    return d


def ultima_importacion(con):
    """Fecha de la importacion mas reciente (None si la tabla esta vacia)."""
    return con.execute("SELECT MAX(actualizado_en) FROM problemas_suministro").fetchone()[0]


# ------------------------------------------------------------- manejo de errores

@app.exception_handler(sqlite3.OperationalError)
async def error_base(request: Request, exc: sqlite3.OperationalError):
    # Tipico: el archivo existe pero la tabla no (importacion sin hacer).
    return JSONResponse(
        {"detail": "Base de datos no disponible. Ejecuta primero la importación."}, status_code=503
    )


@app.exception_handler(RequestValidationError)
async def error_validacion(request: Request, exc: RequestValidationError):
    # Mismo formato 422 de FastAPI (loc, msg, type) pero SIN "input" ni "ctx":
    # asi la API no devuelve de vuelta lo que se le envio (podria ser enorme).
    detalle = [{"loc": list(e["loc"]), "msg": e["msg"], "type": e["type"]} for e in exc.errors()]
    return JSONResponse({"detail": detalle}, status_code=422)


@app.exception_handler(Exception)
async def error_inesperado(request: Request, exc: Exception):
    # Este manejador queda FUERA de los middlewares: ponemos las cabeceras a mano.
    return JSONResponse(
        {"detail": "Error interno del servidor"}, status_code=500, headers=CABECERAS_SEGURIDAD
    )


# ------------------------------------------------------------------- endpoints

@app.get("/api/salud")
def salud(con: sqlite3.Connection = Depends(get_db)):
    total = con.execute("SELECT COUNT(*) FROM problemas_suministro").fetchone()[0]
    return {"estado": "ok", "total_registros": total, "ultima_importacion": ultima_importacion(con)}


@app.get("/api/problemas")
def listar(
    # pattern: exige al menos 2 caracteres que NO sean espacios (primer y ultimo
    # caracter reales, en posiciones distintas). Asi "  " ya no esquiva el minimo.
    q: Optional[str] = Query(None, min_length=2, max_length=100, pattern=r"^\s*\S[\s\S]*\S[\s\S]*$"),
    estado: Literal["activo", "resuelto", "todos"] = "activo",
    tipo: Optional[int] = Query(None, ge=0, le=1000),
    ocultar_vencidos: bool = False,
    orden: Literal["fecha_inicio_desc", "fecha_inicio_asc", "nombre"] = "fecha_inicio_desc",
    pagina: int = Query(1, ge=1, le=100_000),
    tamanio: int = Query(20, ge=1, le=100),
    con: sqlite3.Connection = Depends(get_db),
):
    hoy = hoy_madrid()
    condiciones, params = [], []

    if q:
        # Busca en el nombre normalizado y en el cn. Escapamos % y _ para que
        # cuenten como texto normal y no como comodines de LIKE.
        texto = normalizar(q.strip()).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        condiciones.append("(nombre_busqueda LIKE ? ESCAPE '\\' OR cn LIKE ? ESCAPE '\\')")
        params += [f"%{texto}%", f"%{texto}%"]
    if estado == "activo":
        condiciones.append(SQL_ACTIVO)
    elif estado == "resuelto":
        condiciones.append(f"NOT {SQL_ACTIVO}")
    if tipo is not None:
        condiciones.append("tipo_problema = ?")
        params.append(tipo)
    if ocultar_vencidos:
        condiciones.append(f"NOT {SQL_VENCIDO}")
        params.append(hoy)

    donde = ("WHERE " + " AND ".join(condiciones)) if condiciones else ""
    # El orden va por una lista fija (nunca se mete texto del usuario en el SQL).
    orden_sql = {
        "fecha_inicio_desc": "fecha_inicio DESC, cn",
        "fecha_inicio_asc": "fecha_inicio ASC, cn",
        "nombre": "nombre_busqueda, cn",
    }[orden]

    total = con.execute(f"SELECT COUNT(*) FROM problemas_suministro {donde}", params).fetchone()[0]
    filas = con.execute(
        f"SELECT * FROM problemas_suministro {donde} ORDER BY {orden_sql} LIMIT ? OFFSET ?",
        params + [tamanio, (pagina - 1) * tamanio],
    ).fetchall()

    return {
        "total": total,
        "pagina": pagina,
        "tamanio": tamanio,
        "total_paginas": math.ceil(total / tamanio),
        "resultados": [fila_a_dict(f, hoy) for f in filas],
    }


@app.get("/api/problemas/{cn}")
def detalle(cn: str, con: sqlite3.Connection = Depends(get_db)):
    f = con.execute("SELECT * FROM problemas_suministro WHERE cn = ?", (cn,)).fetchone()
    if f is None:
        # Mostramos como mucho 30 caracteres del cn: no devolvemos de vuelta textos enormes.
        corto = cn if len(cn) <= 30 else cn[:30] + "…"
        raise HTTPException(404, f"No existe ningún problema de suministro con cn {corto}")
    return fila_a_dict(f, hoy_madrid(), con_actualizado=True)


@app.get("/api/resumen")
def resumen(con: sqlite3.Connection = Depends(get_db)):
    total, activos = con.execute(
        f"SELECT COUNT(*), COALESCE(SUM({SQL_ACTIVO}), 0) FROM problemas_suministro"
    ).fetchone()
    por_tipo = con.execute(
        f"""SELECT tipo_problema, COUNT(*) AS total FROM problemas_suministro
            WHERE {SQL_ACTIVO} GROUP BY tipo_problema ORDER BY total DESC, tipo_problema"""
    ).fetchall()
    return {
        "total": total,
        "activos": activos,
        "resueltos": total - activos,
        "por_tipo": [{"tipo_problema": r["tipo_problema"], "total": r["total"]} for r in por_tipo],
        "ultima_importacion": ultima_importacion(con),
    }


class PeticionChat(BaseModel):
    # Campos extra (p. ej. {"mensaje": "...", "x": 1}) dan 422.
    model_config = ConfigDict(extra="forbid")
    # StrictStr: solo vale un texto (un numero, una lista o null dan 422).
    mensaje: StrictStr

    @field_validator("mensaje")
    @classmethod
    def validar_mensaje(cls, v):
        # Se limpia (control -> espacios, sin espacios en los extremos) y deben quedar
        # entre 2 y 300 caracteres, con al menos 2 que no sean espacios (como q en S-08).
        limpio = chat.limpiar_mensaje(v)
        if not 2 <= len(limpio) <= 300 or sum(not c.isspace() for c in limpio) < 2:
            # Mensaje fijo: nunca se repite el texto enviado.
            raise ValueError("el mensaje debe tener entre 2 y 300 caracteres (al menos 2 que no sean espacios)")
        return limpio


@app.post("/api/chat")
def preguntar(peticion: PeticionChat, con: sqlite3.Connection = Depends(get_db)):
    # La ruta solo pasa la pregunta al motor (backend/chat.py). No se guarda ni se
    # escribe en ningun log: el texto solo vive durante esta funcion.
    return chat.responder(con, peticion.mensaje, hoy_madrid(), TIPOS_TEXTO)
