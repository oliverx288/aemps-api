"""
Limites de seguridad de POST /api/chat (hallazgo S-09, contrato docs/API.md seccion 4.5).

Contiene tres cosas, todas con la libreria estandar y Starlette (ya instalado con FastAPI):
  1. LimiteTasa: cuenta peticiones por cliente (ventana deslizante) y un tope global.
  2. LimitesChat: middleware ASGI que, SOLO para POST /api/chat, aplica en este orden
        a) limite de tasa  -> 429 con Retry-After
        b) tamano del cuerpo (max 2 KB) -> 413, cortando sin leer el cuerpo entero
     (despues, la validacion del mensaje -> 422 la hace Pydantic en la ruta).
  3. FiltroLogsChat: evita que uvicorn escriba en sus logs el texto de una pregunta
     si alguna vez ocurre una excepcion no controlada en esta ruta.

Variables de entorno (backend/.env, todas opcionales):
  CHAT_RATE_LIMIT   preguntas por ventana y cliente   (por defecto 20)
  CHAT_RATE_WINDOW  segundos de la ventana             (por defecto 60)
  CHAT_RATE_GLOBAL  preguntas por ventana en total     (por defecto 300)
  TRUST_PROXY       1 = leer X-Forwarded-For (solo si hay un proxy de confianza delante)
"""

import contextvars
import ipaddress
import logging
import math
import os
import threading
import time
from collections import deque

from starlette.responses import JSONResponse

RUTA_CHAT = "/api/chat"
MAX_CUERPO = 2048          # bytes (2 KB)
MAX_IPS = 10_000           # tope de clientes recordados en memoria

MSG_429 = "Demasiadas preguntas. Espera unos segundos e inténtalo de nuevo."
MSG_413 = "La petición es demasiado grande"


def _entero_env(nombre, defecto):
    """Lee un entero positivo del entorno. Un valor raro hace que la API no arranque."""
    valor = os.getenv(nombre, "").strip()
    if not valor:
        return defecto
    if not valor.isdigit() or int(valor) < 1:
        raise RuntimeError(f"{nombre} no válido: {valor!r}. Debe ser un entero mayor que 0.")
    return int(valor)


class LimiteTasa:
    """
    Ventana deslizante en memoria: {cliente: instantes de sus ultimas peticiones}.
    Un candado (Lock) evita que dos hilos modifiquen los datos a la vez.
    Limitacion: con varios procesos de uvicorn cada uno cuenta aparte.
    """

    def __init__(self, limite, ventana, global_, reloj=time.monotonic):
        self.limite = limite
        self.ventana = ventana
        self.global_ = global_
        self.reloj = reloj
        self.por_cliente = {}      # cliente -> deque de instantes
        self.todas = deque()       # instantes de todas las peticiones aceptadas
        self.candado = threading.Lock()

    @staticmethod
    def _purgar(cola, desde):
        """Quita de la cola los instantes anteriores a 'desde' (ya fuera de la ventana)."""
        while cola and cola[0] <= desde:
            cola.popleft()

    def registrar(self, cliente):
        """
        Anota una peticion. Devuelve None si se acepta, o los segundos que faltan
        (>= 1) hasta que salga de la ventana la peticion mas antigua si hay que rechazar.
        Las peticiones rechazadas NO se anotan (asi un cliente bloqueado se desbloquea solo).
        """
        with self.candado:
            ahora = self.reloj()
            desde = ahora - self.ventana
            self._purgar(self.todas, desde)
            propias = self.por_cliente.setdefault(cliente, deque())
            self._purgar(propias, desde)

            for cola, tope in ((propias, self.limite), (self.todas, self.global_)):
                if len(cola) >= tope:
                    if not propias:                       # no dejar entradas vacias
                        self.por_cliente.pop(cliente, None)
                    return max(1, math.ceil(cola[0] + self.ventana - ahora))

            propias.append(ahora)
            self.todas.append(ahora)
            if len(self.por_cliente) > MAX_IPS:
                self._recortar(desde)
            return None

    def _recortar(self, desde):
        """Memoria acotada: tira los clientes inactivos y, si aun sobran, el mas antiguo."""
        for c in [c for c, q in self.por_cliente.items() if not q or q[-1] <= desde]:
            del self.por_cliente[c]
        while len(self.por_cliente) > MAX_IPS:
            mas_antiguo = min(self.por_cliente, key=lambda c: self.por_cliente[c][-1])
            del self.por_cliente[mas_antiguo]


# Marca "esta peticion es de /api/chat" (cada peticion de uvicorn va en su propia tarea,
# asi que el valor no se mezcla entre peticiones). La lee el filtro de logs.
EN_CHAT = contextvars.ContextVar("en_chat", default=False)


class FiltroLogsChat(logging.Filter):
    """
    uvicorn registra las excepciones no controladas con su traceback, y el texto de una
    excepcion podria llevar datos de la pregunta. Para las peticiones de /api/chat se
    sustituye el traceback por el NOMBRE del tipo de excepcion.
    """

    def filter(self, record):
        if EN_CHAT.get() and record.exc_info:
            tipo = record.exc_info[0].__name__ if record.exc_info[0] else "desconocida"
            record.msg = "Excepción no controlada en /api/chat (%s); detalle omitido a propósito"
            record.args = (tipo,)
            record.exc_info = None
            record.exc_text = None
        return True


def instalar_filtro_logs():
    """uvicorn escribe estas excepciones en el logger 'uvicorn.error'."""
    registro = logging.getLogger("uvicorn.error")
    if not any(isinstance(f, FiltroLogsChat) for f in registro.filters):
        registro.addFilter(FiltroLogsChat())


class LimitesChat:
    """Middleware ASGI minimo: tasa y tamano del cuerpo solo para POST /api/chat."""

    def __init__(self, app):
        self.app = app
        self.limite = LimiteTasa(
            _entero_env("CHAT_RATE_LIMIT", 20),
            _entero_env("CHAT_RATE_WINDOW", 60),
            _entero_env("CHAT_RATE_GLOBAL", 300),
        )
        self.confiar_proxy = os.getenv("TRUST_PROXY", "").strip().lower() in ("1", "true", "yes", "on")

    def cliente(self, scope):
        """
        Quien pregunta. Por defecto, la IP de la conexion. Con TRUST_PROXY=1 se usa el
        ULTIMO valor de X-Forwarded-For (el que anade nuestro proxy; los anteriores los
        puede escribir el cliente). Si no es una IP valida, se usa la de la conexion.
        """
        conexion = (scope.get("client") or ("desconocido", 0))[0]
        if not self.confiar_proxy:
            return conexion
        valores = [
            v.decode("latin-1") for k, v in scope.get("headers", []) if k == b"x-forwarded-for"
        ]
        ultimo = ",".join(valores).split(",")[-1].strip()
        try:
            return str(ipaddress.ip_address(ultimo))
        except ValueError:
            return conexion

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST" or scope["path"] != RUTA_CHAT:
            await self.app(scope, receive, send)
            return

        EN_CHAT.set(True)

        # a) Tasa: antes de leer nada del cuerpo.
        espera = self.limite.registrar(self.cliente(scope))
        if espera is not None:
            await self._rechazar(scope, receive, send, 429, MSG_429, {"Retry-After": str(espera)})
            return

        # b) Tamano: primero la cabecera Content-Length (sin leer el cuerpo)...
        for k, v in scope.get("headers", []):
            if k == b"content-length" and v.isdigit() and int(v) > MAX_CUERPO:
                await self._rechazar(scope, receive, send, 413, MSG_413)
                return

        # ...y si no hay cabecera (envio por trozos) o miente, se cuentan los bytes
        # a medida que llegan y se corta al pasar de 2 KB.
        trozos, total = [], 0
        while True:
            mensaje = await receive()
            if mensaje["type"] == "http.disconnect":
                return
            cuerpo = mensaje.get("body", b"")
            total += len(cuerpo)
            if total > MAX_CUERPO:
                await self._rechazar(scope, receive, send, 413, MSG_413)
                return
            trozos.append(cuerpo)
            if not mensaje.get("more_body", False):
                break

        # Se entrega a la aplicacion el cuerpo ya leido (y luego lo que mande el servidor).
        pendiente = [b"".join(trozos)]

        async def receive_repetido():
            if pendiente:
                return {"type": "http.request", "body": pendiente.pop(), "more_body": False}
            return await receive()

        await self.app(scope, receive_repetido, send)

    @staticmethod
    async def _rechazar(scope, receive, send, codigo, texto, cabeceras=None):
        """Responde un error sin tocar el resto del cuerpo; cierra la conexion."""
        cab = {"Connection": "close", **(cabeceras or {})}
        await JSONResponse({"detail": texto}, status_code=codigo, headers=cab)(scope, receive, send)
