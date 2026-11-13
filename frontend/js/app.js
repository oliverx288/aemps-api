/* ==========================================================================
   app.js - Lógica de la web de problemas de suministro (AEMPS)

   Es un único archivo, sin frameworks ni build. Se lee de arriba abajo:
     1. Configuración (API_BASE y constantes)
     2. Referencias al HTML
     3. Utilidades: crear elementos, formatear fechas
     4. Capa de red: hablar con la API y clasificar los errores
     5. Piezas de interfaz reutilizables (etiquetas, mensajes...)
     6. Listado y buscador          (se añade en el commit del listado)
     7. Detalle y rutas             (se añade en el commit del detalle)
     8. Arranque

   REGLA DE SEGURIDAD: los datos que vienen de la API (nombre, observaciones...)
   se pintan SIEMPRE con textContent. Nunca con innerHTML. Así, aunque un dato
   contuviera "<script>", se vería como texto y no se ejecutaría (evita XSS).

   REGLA DE DATOS: `estado` y `vencido` se usan tal cual los manda la API.
   Aquí no se calculan comparando fechas.
   ========================================================================== */

"use strict";

/* ==========================================================================
   1. CONFIGURACIÓN
   ========================================================================== */

// ÚNICA dirección de la API. Si cambia el puerto, se toca solo esta línea.
// (docs/API.md dice 8000, pero la API de la usuaria corre en 8001.)
const API_BASE = "http://localhost:8001";

const TAMANIO_PAGINA = 20;        // resultados por página que pedimos a la API
const MIN_LETRAS = 2;             // mínimo de letras para buscar (igual que la API)
const ORDEN_POR_DEFECTO = "fecha_inicio_desc";
const ESTADOS_VALIDOS = ["activo", "resuelto", "todos"];
const ORDENES_VALIDOS = ["fecha_inicio_desc", "fecha_inicio_asc", "nombre"];

// La API no da una dirección oficial de ficha; enlazamos a la portada de CIMA
// (la base de datos de medicamentos de la AEMPS).
const URL_AEMPS = "https://cima.aemps.es/";

const TITULO_WEB = "Problemas de suministro de medicamentos";

/* ==========================================================================
   2. REFERENCIAS AL HTML (se buscan una sola vez)
   ========================================================================== */

const $ = (id) => document.getElementById(id);

const dom = {
  vistaListado: $("vista-listado"),
  tituloListado: $("titulo-listado"),
  formulario: $("formulario"),
  campoBusqueda: $("campo-busqueda"),
  errorBusqueda: $("error-busqueda"),
  radiosEstado: document.querySelectorAll('input[name="estado"]'),
  casillaVencidos: $("ocultar-vencidos"),
  ayudaVencidos: $("ayuda-vencidos"),
  selectOrden: $("orden"),
  contador: $("contador"),
  zona: $("zona-resultados"),
  mensajes: $("mensajes"),
  lista: $("lista"),
  paginacion: $("paginacion"),
  pagAnterior: $("pag-anterior"),
  pagSiguiente: $("pag-siguiente"),
  pagEstado: $("pag-estado"),

  vistaDetalle: $("vista-detalle"),
  tituloDetalle: $("titulo-detalle"),
  enlaceVolver: $("enlace-volver"),
  contenidoDetalle: $("contenido-detalle"),

  pieFecha: $("pie-fecha"),
  bannerSimulado: $("banner-simulado"),
};

/* ==========================================================================
   3. UTILIDADES
   ========================================================================== */

/**
 * Crea un elemento HTML de forma segura.
 *   el("p", { class: "ayuda", text: "Hola" }, [hijo1, hijo2])
 * - `text` se asigna con textContent (seguro aunque venga de la API).
 * - El resto de claves son atributos (class, href, id...).
 * - Los hijos pueden ser nodos o textos (los textos se convierten en nodos de texto).
 */
function el(etiqueta, opciones = {}, hijos = []) {
  const nodo = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(opciones)) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (clave === "text") nodo.textContent = valor;
    else nodo.setAttribute(clave, valor === true ? "" : valor);
  }
  for (const hijo of hijos) {
    nodo.append(hijo); // append con un string crea un nodo de texto (no interpreta HTML)
  }
  return nodo;
}

/** Vacía un contenedor (quita todos sus hijos). */
function vaciar(nodo) {
  nodo.replaceChildren();
}

/**
 * Convierte "2026-11-12" en "12/11/2026".
 * Se reordena el TEXTO (sin crear un objeto Date) para que la zona horaria
 * nunca pueda mover el día.
 */
function formatearFecha(texto) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(texto ?? "");
}

/**
 * `actualizado_en` llega como fecha y hora UTC ("2026-11-13T09:30:00Z").
 * Se muestra solo el día (dd/mm/aaaa) en hora de Madrid, como pide DISENO.md.
 */
function formatearFechaHoraMadrid(iso) {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric",
  }).format(fecha);
}

/** "1 problema encontrado" / "12 problemas encontrados" */
function textoContador(total) {
  return total === 1 ? "1 problema encontrado" : `${total} problemas encontrados`;
}

/* ==========================================================================
   4. CAPA DE RED
   ========================================================================== */

/**
 * Error propio con un `tipo` que la interfaz entiende:
 *   "red"           -> sin respuesta, 500, 422 o cualquier otro fallo (mismo mensaje)
 *   "sin-datos"     -> 503 (la base de datos no está lista)
 *   "no-encontrado" -> 404
 * El detalle técnico va a la consola; nunca a la pantalla (DISENO.md, 9).
 */
class ErrorApi extends Error {
  constructor(tipo, detalle) {
    super(detalle || tipo);
    this.tipo = tipo;
  }
}

/**
 * Pide datos a la API y devuelve el JSON.
 *   pedir("/api/problemas", { q: "ibuprofeno", pagina: 2 }, signal)
 * Los parámetros vacíos (undefined, null, "") no se envían.
 * `signal` permite cancelar la petición si la persona hace otra búsqueda.
 */
async function pedir(ruta, parametros = {}, signal) {
  const consulta = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== null && valor !== "") consulta.set(clave, String(valor));
  }
  const texto = consulta.toString();
  const url = `${API_BASE}${ruta}${texto ? "?" + texto : ""}`;

  let respuesta;
  try {
    respuesta = await fetch(url, { signal, headers: { Accept: "application/json" } });
  } catch (fallo) {
    if (fallo.name === "AbortError") throw fallo; // la cancelamos nosotros: no es un error
    console.error("Sin respuesta de la API:", url, fallo);
    throw new ErrorApi("red", "Sin respuesta de la API");
  }

  if (respuesta.ok) {
    try {
      return await respuesta.json();
    } catch (fallo) {
      console.error("La API respondió algo que no es JSON:", url, fallo);
      throw new ErrorApi("red", "Respuesta no válida");
    }
  }

  // Respuesta con error. El `detail` es texto (404, 500, 503) o lista (422):
  // solo lo guardamos para la consola, no se muestra.
  const cuerpo = await respuesta.json().catch(() => null);
  console.error(`La API respondió ${respuesta.status}:`, url, cuerpo && cuerpo.detail);
  if (respuesta.status === 503) throw new ErrorApi("sin-datos");
  if (respuesta.status === 404) throw new ErrorApi("no-encontrado");
  throw new ErrorApi("red", `Estado ${respuesta.status}`); // 500, 422 y demás
}

/* ==========================================================================
   5. PIEZAS DE INTERFAZ REUTILIZABLES
   ========================================================================== */

const ESPACIOS_SVG = "http://www.w3.org/2000/svg";

/**
 * Icono de reloj (esfera con dos agujas) como SVG propio y en línea.
 * `fill="currentColor"` hace que herede el color del texto. Es decorativo
 * (aria-hidden): la palabra "Vencido" ya dice lo importante.
 */
function iconoReloj() {
  const svg = document.createElementNS(ESPACIOS_SVG, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const trazo = document.createElementNS(ESPACIOS_SVG, "path");
  // Círculo exterior + dos agujas "recortadas" (fill-rule evenodd)
  trazo.setAttribute("fill-rule", "evenodd");
  trazo.setAttribute("d", "M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zM7.25 3.5h1.5v4.25h3v1.5h-4.5z");
  svg.append(trazo);
  return svg;
}

/**
 * Etiquetas de un problema: estado primero, "Vencido" después (DISENO.md 7.3 y 7.12).
 * - Activo / Resuelto salen de `estado`, tal cual lo manda la API.
 * - "Vencido" solo se enseña si la API dice vencido=true Y el estado es activo
 *   (regla 2 de 7.12: en un resuelto sería ruido). No se recalcula nada.
 */
function crearInsignias(problema) {
  const contenedor = el("div", { class: "insignias" });
  if (problema.estado === "activo") {
    contenedor.append(el("span", { class: "insignia insignia--activo" }, [
      el("span", { "aria-hidden": "true", text: "!" }), // icono decorativo
      "Activo",
    ]));
  } else if (problema.estado === "resuelto") {
    contenedor.append(el("span", { class: "insignia insignia--resuelto" }, [
      el("span", { "aria-hidden": "true", text: "✓" }),
      "Resuelto",
    ]));
  }
  if (problema.vencido === true && problema.estado === "activo") {
    contenedor.append(el("span", { class: "insignia insignia--vencido" }, [iconoReloj(), "Vencido"]));
  }
  return contenedor;
}

/** ¿Hay que enseñar "Vencido" en este problema? (misma regla que arriba) */
function mostrarVencido(problema) {
  return problema.vencido === true && problema.estado === "activo";
}

/**
 * Caja de mensaje (DISENO.md 7.6).
 *   tipo: "info" | "error" | "aviso" | "vencido"
 * - Los errores usan role="alert" (se anuncian ya); el resto role="status".
 * - Lleva una palabra inicial ("Error:", "Información:"...) para no depender del color.
 * - `botones`: lista de { texto, clase, alPulsar }.
 */
function crearMensaje(tipo, texto, botones = []) {
  const etiquetas = { info: "Información:", error: "Error:", aviso: "Aviso:" };
  const caja = el("div", {
    class: `mensaje mensaje--${tipo}`,
    role: tipo === "error" ? "alert" : "status",
  });
  const parrafo = el("p", { class: "mensaje__texto" });
  if (etiquetas[tipo]) {
    parrafo.append(el("span", { class: "mensaje__etiqueta", text: etiquetas[tipo] }), " ");
  }
  parrafo.append(texto); // texto plano: se añade como nodo de texto
  caja.append(parrafo);

  if (botones.length) {
    const fila = el("div", { class: "mensaje__botones" });
    for (const b of botones) {
      const boton = el("button", { type: "button", class: `boton ${b.clase || "boton--secundario"}`, text: b.texto });
      boton.addEventListener("click", b.alPulsar);
      fila.append(boton);
    }
    caja.append(fila);
  }
  return caja;
}

/** Indicador de carga: círculo (se oculta con reduced-motion) + texto siempre visible. */
function crearCargando() {
  return el("div", { class: "cargando", role: "status" }, [
    el("span", { class: "cargando__giro", "aria-hidden": "true" }),
    el("span", { text: "Cargando resultados..." }),
  ]);
}

/** Mensajes de error comunes a listado y detalle, según el `tipo` de ErrorApi. */
const TEXTO_ERROR_RED = "No hemos podido obtener los datos. Compruebe su conexión a internet e inténtelo de nuevo en unos minutos.";
const TEXTO_ERROR_SIN_DATOS = "El servicio no tiene datos disponibles ahora mismo. Vuelva a intentarlo más tarde.";

/* ==========================================================================
   (Las secciones 6, 7 y 8 se añaden en los siguientes commits.)
   ========================================================================== */
