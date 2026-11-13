"""
Motor del chatbot de problemas de suministro. NO es una IA.

Es un programa de reglas fijas (contrato: docs/API.md, seccion 4.5):
  1. normaliza la pregunta (minusculas, sin tildes, solo letras y numeros),
  2. descarta lo que esta fuera de alcance (dosis, embarazo, precio...),
  3. decide a cual de los 7 tipos de pregunta se parece,
  4. busca en la tabla problemas_suministro (solo SELECT) y
  5. rellena una PLANTILLA con campos de la fila.

Por eso no puede inventar nada: cada dato de la respuesta (nombre, cn, fecha,
tipo, observaciones) se copia de una fila de la base. Si no sabe, contesta SIEMPRE
la misma frase exacta (SIN_INFO).

Este modulo solo usa la libreria estandar y NO hace ninguna llamada a internet.
Tampoco escribe nunca el texto de la pregunta en ningun log (no usa logging ni print).

La funcion principal es responder(con, mensaje, hoy, tipos_texto).
"""

import re
import sqlite3
import unicodedata

# La unica frase que el bot dice cuando no tiene datos (sin punto final, tal cual).
SIN_INFO = "No tengo información sobre esto"

# Limites del contrato.
MAX_FUENTES = 5            # maximo de medicamentos en "fuentes" (y de lineas en las listas)
MIN_LETRAS_TERMINO = 4     # al menos un termino debe tener 4 o mas caracteres
MAX_TERMINOS = 6
MAX_LONG_TERMINO = 40
MAX_RESPUESTA = 3000       # tope de seguridad para la longitud del texto de respuesta

# Mismo criterio que api.py: activo solo si la AEMPS lo marca activo Y sigue en CIMA.
SQL_ACTIVO = "(activo = 1 AND en_origen = 1)"

# ------------------------------------------------------------------ listas fijas

# Palabras vacias (lista del contrato, paso 4 de "Como se extrae el medicamento").
PALABRAS_VACIAS = {
    "de", "del", "la", "el", "los", "las", "un", "una", "con", "para", "por", "en", "y", "o",
    "que", "es", "esta", "estan", "hay", "algun", "alguno", "me", "te", "dime", "puedes",
    "decir", "favor", "sobre", "medicamento", "medicamentos", "problema", "problemas",
    "suministro", "falta", "faltan", "desabastecimiento", "estado", "cuantos", "cuales",
    "cuando", "desde", "hasta", "empezo", "termina", "inicio", "fin", "fecha", "tipo",
    "significa", "quiere", "activo", "activos", "vencido", "vencidos", "hoy", "ahora", "mismo",
}
# Palabras clave de la tabla de tipos de pregunta que tambien se quitan del nombre.
PALABRAS_CLAVE = {
    "cn", "cuantas", "significado", "caducado", "caducados", "vencida", "vencidas",
    "pasada", "empieza", "acaba",
}
PALABRAS_QUITAR = PALABRAS_VACIAS | PALABRAS_CLAVE

# Filtro de "fuera de alcance": si sale alguna de estas palabras, frase exacta SIN consultar la base.
FUERA_ALCANCE = {
    "dosis", "dosificacion", "posologia", "tomar", "tomo", "tomas", "tomes", "tome",
    "tomando", "tomarlo", "tomarla", "puedo", "debo", "deberia", "podria",
    "embarazo", "embarazada", "embarazos", "lactancia", "amamantar", "alcohol",
    "efecto", "efectos", "secundario", "secundarios", "adversos", "adversas", "reacciones",
    "contraindicacion", "contraindicaciones", "contraindicado", "interaccion", "interacciones",
    "interactua", "mezclar", "sintoma", "sintomas", "diagnostico", "diagnosticar",
    "enfermedad", "enfermedades", "dolor", "fiebre", "tos", "tratamiento",
    "receta", "recetas", "medico", "doctor", "farmaceutico",
    "precio", "precios", "cuesta", "cuestan", "coste", "costo", "comprar", "compro", "compra",
    "venden", "vender", "farmacia", "farmacias", "donde",
    "nino", "ninos", "nina", "ninas", "bebe", "bebes",
    "mascota", "mascotas", "perro", "perros", "gato", "gatos",
    "alternativa", "alternativas", "sustituto", "equivalente", "principio", "laboratorio",
    "stock", "existencias",
}
# Raices: cualquier palabra que EMPIECE por ellas tambien queda fuera de alcance.
FUERA_ALCANCE_RAICES = ("embaraz", "lactan", "contraindic", "interaccion", "diagnost", "sintoma")
# Expresiones de varias palabras (se buscan en el texto normalizado con espacios en los extremos).
FUERA_ALCANCE_FRASES = (" al dia ", " cada horas ", " cada hora ")

# Palabras que activan cada tipo de pregunta.
PAL_VENCIDOS = {"vencido", "vencidos", "vencida", "vencidas", "caducado", "caducados"}
PAL_CUANTOS = {"cuantos", "cuantas"}
PAL_CONTAR = {"problema", "problemas", "activo", "activos"}
PAL_DESDE = {"empezo", "empieza", "inicio"}
PAL_HASTA = {"hasta", "fin", "termina", "acaba"}
PAL_TIPO = {"significa", "significado", "tipo"}


# ------------------------------------------------------------------ utilidades de texto

def limpiar_mensaje(texto):
    """
    Limpia el mensaje que escribe la usuaria (lo usa la validacion de la ruta):
    los caracteres de control, de formato y los separadores de linea pasan a espacios y
    se quitan los espacios de los extremos.
    """
    sin_control = "".join(
        " " if (unicodedata.category(c)[0] == "C" or unicodedata.category(c) in ("Zl", "Zp")) else c
        for c in texto
    )
    return sin_control.strip()


def tokens_normalizados(texto):
    """
    Normaliza igual que nombre_busqueda (minusculas, sin tildes) y ademas deja SOLO letras
    y numeros: todo lo demas pasa a espacio. Devuelve la lista de palabras.
    Ejemplo: "¿Hay problema con el IBUPROFENO?" -> ["hay", "problema", "con", "el", "ibuprofeno"]
    Despues de esto no puede sobrevivir ningun <, >, comilla ni simbolo.
    """
    sin = unicodedata.normalize("NFKD", texto.lower())
    sin = "".join(c for c in sin if unicodedata.category(c) != "Mn")
    return "".join(c if c.isalnum() else " " for c in sin).split()


def limpiar_salida(texto):
    """
    Cinturon y tirantes: de cualquier texto que vaya a la respuesta se quitan < y > y los
    caracteres de control (salvo el salto de linea), asi nunca puede salir HTML.
    """
    texto = texto.replace("<", "").replace(">", "")
    return "".join(
        c if (c == "\n" or unicodedata.category(c)[0] != "C") else " " for c in texto
    )


def campo(valor):
    """Texto de la base listo para mostrar en una sola linea (sin < >, sin espacios repetidos)."""
    return " ".join(limpiar_salida(str(valor)).split())


def fecha_es(iso):
    """'2026-10-30' -> '30/10/2026' (las fechas del TEXTO van como DD/MM/YYYY)."""
    m = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})", iso or "")
    return f"{m.group(3)}/{m.group(2)}/{m.group(1)}" if m else campo(iso or "")


def sin_info():
    return {"respuesta": SIN_INFO, "fuentes": [], "encontrado": False}


# ------------------------------------------------------------------ decidir el tipo de pregunta

def fuera_de_alcance(tokens):
    """True si la pregunta contiene algo medico/comercial que el bot nunca contesta."""
    if any(t in FUERA_ALCANCE for t in tokens):
        return True
    if any(t.startswith(r) for t in tokens for r in FUERA_ALCANCE_RAICES):
        return True
    texto = " " + " ".join(tokens) + " "
    if any(f in texto for f in FUERA_ALCANCE_FRASES):
        return True
    # "cada 8 horas", "cada 12 horas"...
    return re.search(r" cada \d+ horas? ", texto) is not None


def detectar_tipo(tokens):
    """
    Devuelve el tipo de pregunta: 'estado' (por defecto), 'cuantos', 'fechas' (desde/hasta
    cuando), 'tipo' o 'vencidos'. Si hay varios, manda el primero de la tabla del contrato
    (cuantos, fechas, tipo, vencidos). Devuelve tambien las banderas desde/hasta.
    """
    t = set(tokens)
    texto = " " + " ".join(tokens) + " "
    vencidos = bool(t & PAL_VENCIDOS) or " fecha pasada " in texto
    # "cuantos" + "problemas/activos"; si ademas hay "vencidos", manda el tipo vencidos
    # (que ya da el total de vencidos) para no contestar otra pregunta.
    cuantos = bool(t & PAL_CUANTOS) and bool(t & PAL_CONTAR) and not vencidos
    desde = " desde cuando " in texto or bool(t & PAL_DESDE)
    hasta = " hasta cuando " in texto or " cuando termina " in texto or bool(t & PAL_HASTA)
    tipo = bool(t & PAL_TIPO) or " quiere decir " in texto

    if cuantos:
        return "cuantos", desde, hasta
    if desde or hasta:
        return "fechas", desde, hasta
    if tipo:
        return "tipo", desde, hasta
    if vencidos:
        return "vencidos", desde, hasta
    return "estado", desde, hasta


def extraer_terminos(tokens):
    """
    Quita palabras vacias y clave y devuelve los "terminos de nombre" (sin repetir).
    Devuelve None si no cumplen las reglas del contrato (entonces: frase exacta).
    Lista vacia = no queda ningun termino.
    """
    terminos = []
    for t in tokens:
        if t not in PALABRAS_QUITAR and t not in terminos:
            terminos.append(t)
    if not terminos:
        return []
    if len(terminos) > MAX_TERMINOS or any(len(t) > MAX_LONG_TERMINO for t in terminos):
        return None
    # Al menos un termino de 4+ caracteres y con alguna LETRA (asi "1000" o "12345",
    # que solo son numeros, no aciertan "por casualidad" con "1000 mg").
    if not any(len(t) >= MIN_LETRAS_TERMINO and any(c.isalpha() for c in t) for t in terminos):
        return None
    return terminos


# ------------------------------------------------------------------ consultas (solo SELECT)

def _escapar_like(texto):
    """% _ y \\ cuentan como texto normal en LIKE (igual que q en /api/problemas)."""
    return texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def buscar_por_cn(con, cn):
    return con.execute("SELECT * FROM problemas_suministro WHERE cn = ?", (cn,)).fetchone()


def buscar_por_terminos(con, terminos):
    """
    Devuelve (total, activos, filas) de los medicamentos cuyo nombre contiene TODOS los
    terminos (AND), cada uno al COMIENZO de una palabra. 'filas' son como mucho las 5
    primeras, ordenadas por fecha_inicio descendente y luego cn (orden de /api/problemas).
    Siempre con parametros ?, nunca se pega texto de la usuaria dentro del SQL.
    """
    condiciones, params = [], []
    for t in terminos:
        t = _escapar_like(t)
        condiciones.append("(nombre_busqueda LIKE ? ESCAPE '\\' OR nombre_busqueda LIKE ? ESCAPE '\\')")
        params += [f"{t}%", f"% {t}%"]
    donde = " AND ".join(condiciones)
    total, activos = con.execute(
        f"SELECT COUNT(*), COALESCE(SUM({SQL_ACTIVO}), 0) FROM problemas_suministro WHERE {donde}",
        params,
    ).fetchone()
    filas = con.execute(
        f"SELECT * FROM problemas_suministro WHERE {donde} "
        f"ORDER BY fecha_inicio DESC, cn LIMIT {MAX_FUENTES}",
        params,
    ).fetchall()
    return total, activos, filas


# ------------------------------------------------------------------ plantillas

def estado_de(f):
    return "activo" if (f["activo"] == 1 and f["en_origen"] == 1) else "resuelto"


def vencido_de(f, hoy):
    return f["fecha_fin"] is not None and f["fecha_fin"] < hoy


def hasta_txt(f):
    """'hasta 30/10/2027' o 'sin fecha de fin prevista'."""
    return f"hasta {fecha_es(f['fecha_fin'])}" if f["fecha_fin"] else "sin fecha de fin prevista"


def aviso_vencido(f, hoy):
    return " La fecha de fin prevista ya pasó." if vencido_de(f, hoy) else ""


def nombre_cn(f):
    return f"{campo(f['nombre'])} (cn {campo(f['cn'])})"


def linea(f, hoy):
    """Linea de medicamento (plantilla del contrato)."""
    return (
        f"- {nombre_cn(f)}: problema {estado_de(f)} desde {fecha_es(f['fecha_inicio'])}, "
        f"{hasta_txt(f)}." + aviso_vencido(f, hoy)
    )


def fuente(f):
    return {"cn": campo(f["cn"]), "nombre": campo(f["nombre"])}


def respuesta_un_medicamento(f, tipo, desde, hasta, hoy, tipos_texto):
    """Respuesta completa cuando solo hay UN medicamento que coincide."""
    if tipo == "fechas":
        partes = []
        if desde:
            partes.append(f"El problema de {nombre_cn(f)} empezó el {fecha_es(f['fecha_inicio'])}.")
        if hasta:
            if f["fecha_fin"]:
                partes.append(
                    f"La fecha de fin prevista para {nombre_cn(f)} es {fecha_es(f['fecha_fin'])}."
                )
            else:
                partes.append(f"{nombre_cn(f)} no tiene fecha de fin prevista.")
            partes[-1] += aviso_vencido(f, hoy)
        texto = " ".join(partes)
    elif tipo == "tipo":
        texto_tipo = tipos_texto.get(f["tipo_problema"])
        texto = f"{nombre_cn(f)}: tipo de problema {f['tipo_problema']}. "
        if texto_tipo:
            texto += f"Significado oficial de la AEMPS: {campo(texto_tipo)}"
        else:
            texto += "La AEMPS no ha publicado un texto oficial para este tipo."
            if f["observaciones"]:
                texto += f" Observaciones de la AEMPS: {campo(f['observaciones'])}"
    else:  # estado
        texto = (
            f"{nombre_cn(f)} tiene un problema de suministro {estado_de(f)}. "
            f"Desde {fecha_es(f['fecha_inicio'])} {hasta_txt(f)}." + aviso_vencido(f, hoy)
        )
        if f["observaciones"]:
            texto += f" Observaciones de la AEMPS: {campo(f['observaciones'])}"
    if estado_de(f) == "resuelto":
        texto = "No consta ningún problema activo; consta como resuelto. " + texto
    return texto


def respuesta_lista(total, activos, filas, terminos, hoy):
    """Varios medicamentos (2 o mas): una linea por cada uno, maximo 5, nunca elige uno."""
    resueltos = total - activos
    nombre = f"«{' '.join(terminos)}»"
    if resueltos == 0:
        cabecera = f"Sí, hay {total} medicamentos con problema de suministro activo que coinciden con {nombre}"
    elif activos == 0:
        cabecera = f"No consta ningún problema activo con {nombre}; constan {total} como resueltos"
    else:
        cabecera = (
            f"Sí, hay {total} medicamentos con problema de suministro "
            f"({activos} {plural(activos, 'activo', 'activos')} y "
            f"{resueltos} {plural(resueltos, 'resuelto', 'resueltos')}) que coinciden con {nombre}"
        )
    lineas = "\n".join(linea(f, hoy) for f in filas)
    if total > MAX_FUENTES:
        return (
            f"{cabecera}. Estos son los {MAX_FUENTES} primeros:\n{lineas}\n"
            f"Hay {total} en total; indica el cn o más palabras del nombre para concretar."
        )
    return f"{cabecera}:\n{lineas}"


def plural(n, uno, varios):
    return uno if n == 1 else varios


def responder_cuantos(con, terminos):
    """Tipo 'cuantos activos': recuento (igual que /api/resumen), con o sin medicamento."""
    if not terminos:
        n = con.execute(
            f"SELECT COUNT(*) FROM problemas_suministro WHERE {SQL_ACTIVO}"
        ).fetchone()[0]
        texto = (
            f"Ahora mismo hay {n} "
            + plural(n, "problema de suministro activo.", "problemas de suministro activos.")
        )
        return {"respuesta": texto, "fuentes": [], "encontrado": True}
    total, activos, _ = buscar_por_terminos(con, terminos)
    if total == 0:
        return sin_info()
    texto = (
        f"Ahora mismo hay {activos} "
        + plural(
            activos,
            "problema de suministro activo que coincide",
            "problemas de suministro activos que coinciden",
        )
        + f" con «{' '.join(terminos)}»."
    )
    resueltos = total - activos
    if resueltos:
        texto += f" Además {plural(resueltos, 'consta 1 como resuelto', f'constan {resueltos} como resueltos')}."
    return {"respuesta": texto, "fuentes": [], "encontrado": True}


def responder_vencidos(con, hoy):
    """Tipo 'cuales estan vencidos': activos con fecha_fin ya pasada (regla de la seccion 5)."""
    condicion = f"{SQL_ACTIVO} AND fecha_fin IS NOT NULL AND fecha_fin < ?"
    n = con.execute(
        f"SELECT COUNT(*) FROM problemas_suministro WHERE {condicion}", (hoy,)
    ).fetchone()[0]
    if n == 0:
        return {
            "respuesta": "Ahora mismo no hay ningún problema activo con la fecha de fin ya pasada.",
            "fuentes": [],
            "encontrado": True,
        }
    filas = con.execute(
        f"SELECT * FROM problemas_suministro WHERE {condicion} "
        f"ORDER BY fecha_inicio DESC, cn LIMIT {MAX_FUENTES}",
        (hoy,),
    ).fetchall()
    cabecera = (
        "Hay 1 problema activo con la fecha de fin ya pasada:"
        if n == 1
        else f"Hay {n} problemas activos con la fecha de fin ya pasada:"
    )
    texto = cabecera + "\n" + "\n".join(linea(f, hoy) for f in filas)
    if n > MAX_FUENTES:
        texto += f"\nSe muestran los {MAX_FUENTES} primeros."
    return {"respuesta": texto, "fuentes": [fuente(f) for f in filas], "encontrado": True}


# ------------------------------------------------------------------ funcion principal

def responder(con, mensaje, hoy, tipos_texto):
    """
    Contesta un mensaje. Parametros:
      con          conexion SQLite (solo se hacen SELECT)
      mensaje      texto ya limpio de la usuaria
      hoy          fecha de hoy 'YYYY-MM-DD' (hora de Madrid), para decidir "vencido"
      tipos_texto  diccionario codigo -> texto oficial del tipo (el de api.py)
    Devuelve {"respuesta": str, "fuentes": [{cn, nombre}], "encontrado": bool}.
    """
    con.row_factory = sqlite3.Row  # leer columnas por nombre
    resultado = _responder(con, mensaje, hoy, tipos_texto)
    # Ultima barrera: texto plano y de longitud acotada.
    texto = limpiar_salida(resultado["respuesta"])
    if len(texto) > MAX_RESPUESTA:
        texto = texto[: MAX_RESPUESTA - 1] + "…"
    resultado["respuesta"] = texto
    resultado["fuentes"] = resultado["fuentes"][:MAX_FUENTES]
    return resultado


def _responder(con, mensaje, hoy, tipos_texto):
    tokens = tokens_normalizados(mensaje)
    # 1) nada util, o fuera de alcance: frase exacta SIN mirar la base.
    if not tokens or fuera_de_alcance(tokens):
        return sin_info()

    tipo, desde, hasta = detectar_tipo(tokens)

    # 2) un numero de 6 cifras es un cn y manda sobre el nombre.
    cns = []
    for t in tokens:
        if re.fullmatch(r"[0-9]{6}", t) and t not in cns:
            cns.append(t)
    if len(cns) > 1:
        return sin_info()  # dos cn distintos: no se elige uno
    if cns:
        if tipo in ("cuantos", "vencidos"):
            return sin_info()  # estos tipos no se contestan "por cn"
        f = buscar_por_cn(con, cns[0])
        if f is None:
            return sin_info()  # no se intenta adivinar por nombre
        texto = respuesta_un_medicamento(f, tipo, desde, hasta, hoy, tipos_texto)
        return {"respuesta": texto, "fuentes": [fuente(f)], "encontrado": True}

    # 3) sin cn: terminos de nombre.
    terminos = extraer_terminos(tokens)
    if terminos is None:
        return sin_info()

    if tipo == "vencidos":
        # No usa medicamento: si sobran palabras de nombre, no sabemos que se pide.
        return responder_vencidos(con, hoy) if not terminos else sin_info()
    if tipo == "cuantos":
        return responder_cuantos(con, terminos)
    if not terminos:
        return sin_info()  # hace falta un medicamento

    total, activos, filas = buscar_por_terminos(con, terminos)
    if total == 0:
        # "No consta" NO significa "esta disponible": solo se dice la frase exacta.
        return sin_info()
    if total == 1:
        texto = respuesta_un_medicamento(filas[0], tipo, desde, hasta, hoy, tipos_texto)
    else:
        texto = respuesta_lista(total, activos, filas, terminos, hoy)
    return {"respuesta": texto, "fuentes": [fuente(f) for f in filas], "encontrado": True}
