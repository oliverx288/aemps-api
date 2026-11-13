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
    // En modo simulado (?simulado=1) responde una API falsa en memoria (js/simulado.js)
    respuesta = window.AEMPS_SIMULADO
      ? await window.AEMPS_SIMULADO.responder(ruta, Object.fromEntries(consulta))
      : await fetch(url, { signal, headers: { Accept: "application/json" } });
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
   6. LISTADO Y BUSCADOR

   Toda la búsqueda y los filtros viven en la dirección (el "hash"):
     #/?q=ibuprofeno&estado=resuelto&ocultar_vencidos=1&orden=nombre&pagina=2
   Ventajas (DISENO.md, 2): se puede compartir el enlace, "Atrás" funciona y al
   volver del detalle se conservan la búsqueda y los filtros.

   Flujo: la persona toca un control -> cambiamos el hash -> salta "hashchange"
   -> mostrarRuta() lee el hash, pone los controles al día y pide los datos.
   ========================================================================== */

/**
 * Lee el hash y devuelve el estado del listado (con valores válidos siempre).
 * Si alguien escribe a mano un valor raro en la dirección, se usa el de por defecto.
 */
function leerEstadoListado() {
  const hash = location.hash.replace(/^#/, "");
  const consulta = new URLSearchParams(hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : "");
  const pagina = Number.parseInt(consulta.get("pagina"), 10);
  const estado = consulta.get("estado");
  const orden = consulta.get("orden");
  return {
    q: (consulta.get("q") || "").trim(),
    estado: ESTADOS_VALIDOS.includes(estado) ? estado : "activo",
    ocultar: consulta.get("ocultar_vencidos") === "1",
    orden: ORDENES_VALIDOS.includes(orden) ? orden : ORDEN_POR_DEFECTO,
    pagina: Number.isInteger(pagina) && pagina >= 1 ? pagina : 1,
    // "todos=1" = "ver el listado completo" aunque no haya texto de búsqueda
    todos: consulta.get("todos") === "1",
  };
}

/** Un listado está "activo" si ya se ha buscado algo o se ha pedido ver todos. */
function hayListado(e) {
  return e.q !== "" || e.todos;
}

/**
 * "Ocultar los vencidos" no se aplica a los resueltos (DISENO.md 7.2).
 * Por eso con estado "Resueltos" la casilla se deshabilita y NO se envía
 * ocultar_vencidos a la API (la API ocultaría resueltos con fecha pasada).
 */
function ocultarEfectivo(e) {
  return e.ocultar && e.estado !== "resuelto";
}

/** Construye el hash de un estado, omitiendo lo que vale lo de por defecto. */
function construirHashListado(e) {
  const consulta = new URLSearchParams();
  if (e.q) consulta.set("q", e.q);
  else consulta.set("todos", "1");
  if (e.estado !== "activo") consulta.set("estado", e.estado);
  if (ocultarEfectivo(e)) consulta.set("ocultar_vencidos", "1");
  if (e.orden !== ORDEN_POR_DEFECTO) consulta.set("orden", e.orden);
  if (e.pagina > 1) consulta.set("pagina", String(e.pagina));
  return `#/?${consulta.toString()}`;
}

/**
 * Cambia la dirección con los cambios indicados, conservando el resto del estado.
 * Si la dirección no cambia (p. ej. repetir la misma búsqueda) no salta
 * "hashchange", así que recargamos a mano.
 */
function navegarListado(cambios) {
  const nuevo = { ...leerEstadoListado(), ...cambios };
  const hash = construirHashListado(nuevo);
  if (location.hash === hash) mostrarRuta();
  else location.hash = hash;
}

// Último hash del listado: el enlace "Volver al listado" del detalle apunta aquí
let hashUltimoListado = "#/";
// Última búsqueda aplicada al campo (para no pisar lo que se esté escribiendo)
let qAplicadaAlCampo = null;

/** Pone los controles del formulario según el estado leído de la dirección. */
function sincronizarControles(e) {
  if (qAplicadaAlCampo !== e.q) {
    dom.campoBusqueda.value = e.q;
    qAplicadaAlCampo = e.q;
  }
  for (const radio of dom.radiosEstado) radio.checked = radio.value === e.estado;
  dom.selectOrden.value = e.orden;

  const sinEfecto = e.estado === "resuelto";
  dom.casillaVencidos.disabled = sinEfecto;
  dom.casillaVencidos.checked = ocultarEfectivo(e);
  dom.ayudaVencidos.textContent = sinEfecto
    ? "No se aplica a los problemas resueltos."
    : "Oculta los problemas cuya fecha de fin prevista ya pasó.";
}

/* ---------- Error de entrada junto al campo ---------- */

function mostrarErrorBusqueda() {
  dom.errorBusqueda.textContent = `Error: Escriba al menos ${MIN_LETRAS} letras del nombre del medicamento.`;
  dom.errorBusqueda.hidden = false;
  dom.campoBusqueda.setAttribute("aria-invalid", "true");
}

function ocultarErrorBusqueda() {
  dom.errorBusqueda.hidden = true;
  dom.errorBusqueda.textContent = "";
  dom.campoBusqueda.removeAttribute("aria-invalid");
}

/* ---------- Tarjetas ---------- */

/** Texto de la línea de fin de una tarjeta (DISENO.md 7.4, 7.10 y 7.12). */
function textoFinTarjeta(p) {
  if (p.fecha_fin === null || p.fecha_fin === undefined) return "Sin fecha de fin prevista";
  const sufijo = mostrarVencido(p) ? " (esta fecha ya pasó)" : "";
  return `Fin previsto: ${formatearFecha(p.fecha_fin)}${sufijo}`;
}

/** Chip neutro "Tipo N", con prefijo solo para lector de pantalla (DISENO.md 7.11). */
function crearChipTipo(tipo) {
  return el("span", { class: "chip-tipo" }, [
    el("span", { class: "solo-lector", text: "Tipo de problema: " }),
    `Tipo ${tipo}`,
  ]);
}

/** Construye una tarjeta de resultado. Todo el texto de la API entra con textContent. */
function crearTarjeta(p) {
  const tarjeta = el("li", { class: "tarjeta" });

  // El enlace real es el título (h3 > a); el CSS lo extiende a toda la tarjeta
  const enlace = el("a", {
    class: "tarjeta__enlace",
    href: `#/problema/${encodeURIComponent(p.cn)}`,
  }, [
    el("span", { class: "solo-lector", text: "Ver detalle de " }),
    p.nombre,
  ]);
  tarjeta.append(el("h3", {}, [enlace]));

  tarjeta.append(crearInsignias(p));

  tarjeta.append(el("div", { class: "tarjeta__fila" }, [
    el("span", {}, ["Código nacional: ", el("span", { class: "cn", text: p.cn })]),
    crearChipTipo(p.tipo_problema),
  ]));

  tarjeta.append(el("p", { class: "tarjeta__dato", text: `Desde: ${formatearFecha(p.fecha_inicio)}` }));

  const sinFin = p.fecha_fin === null || p.fecha_fin === undefined;
  tarjeta.append(el("p", {
    class: sinFin ? "tarjeta__dato tarjeta__suave" : "tarjeta__dato",
    text: textoFinTarjeta(p),
  }));

  if (p.observaciones) {
    tarjeta.append(el("p", { class: "tarjeta__obs", text: `Observaciones: ${p.observaciones}` }));
  }

  // Adorno visual: el enlace ya existe (el título), por eso va oculto al lector
  tarjeta.append(el("p", { class: "tarjeta__ver", "aria-hidden": "true", text: "Ver detalle >" }));
  return tarjeta;
}

/* ---------- Carga y pintado del listado ---------- */

let controladorListado = null;  // para cancelar la petición anterior
let numeroPeticionListado = 0;  // para ignorar respuestas que lleguen tarde

/** Mensaje inicial: todavía no se ha buscado nada. */
function pintarInicial() {
  dom.zona.setAttribute("aria-busy", "false");
  vaciar(dom.mensajes);
  vaciar(dom.lista);
  dom.contador.textContent = "";
  dom.paginacion.hidden = true;
  dom.mensajes.append(crearMensaje("info",
    "Escriba el nombre de un medicamento para empezar. Por ejemplo: amoxicilina, ibuprofeno."));
}

/** Pide a la API el listado del estado indicado y lo pinta. */
async function cargarListado(e) {
  if (controladorListado) controladorListado.abort();
  controladorListado = new AbortController();
  const miPeticion = ++numeroPeticionListado;
  const ocultar = ocultarEfectivo(e);

  // Estado "cargando": aviso visible y aria-busy sobre la zona
  dom.zona.setAttribute("aria-busy", "true");
  vaciar(dom.mensajes);
  vaciar(dom.lista);
  dom.contador.textContent = "";
  dom.paginacion.hidden = true;
  dom.mensajes.append(crearCargando());

  try {
    const datos = await pedir("/api/problemas", {
      q: e.q,
      estado: e.estado,
      ocultar_vencidos: ocultar ? "true" : undefined, // por defecto la API no oculta nada
      orden: e.orden,
      pagina: e.pagina,
      tamanio: TAMANIO_PAGINA,
    }, controladorListado.signal);
    if (miPeticion !== numeroPeticionListado) return; // ya hay una petición más nueva
    pintarListado(datos, e, ocultar);
  } catch (fallo) {
    if (fallo.name === "AbortError" || miPeticion !== numeroPeticionListado) return;
    pintarErrorListado(fallo);
  }
}

/** Frase del contador, p. ej. "12 problemas encontrados para «amoxicilina», sin contar los vencidos". */
function frase(total, q, ocultar) {
  let texto = textoContador(total);
  if (q) texto += ` para «${q}»`;
  if (ocultar) texto += ", sin contar los vencidos";
  return texto;
}

function pintarListado(datos, e, ocultar) {
  dom.zona.setAttribute("aria-busy", "false");
  vaciar(dom.mensajes);
  vaciar(dom.lista);

  // Página fuera de rango (hay resultados pero esta página está vacía):
  // se vuelve a la primera sin mensaje (DISENO.md, 9)
  if (datos.total > 0 && datos.resultados.length === 0) {
    location.replace(construirHashListado({ ...e, pagina: 1 }));
    return;
  }

  dom.contador.textContent = frase(datos.total, e.q, ocultar);

  if (datos.total === 0) {
    dom.paginacion.hidden = true;
    dom.mensajes.append(crearMensajeSinResultados(e, ocultar));
    return;
  }

  for (const problema of datos.resultados) dom.lista.append(crearTarjeta(problema));
  pintarPaginacion(datos);
}

/** Sin resultados NO es un error: la API responde 200 con total 0 (DISENO.md, 9). */
function crearMensajeSinResultados(e, ocultar) {
  if (ocultar) {
    return crearMensaje("info",
      "No hay problemas que mostrar con «Ocultar los vencidos». Desmarque esa opción para ver también los que tienen la fecha de fin ya pasada.",
      [{ texto: "Quitar filtros", clase: "boton--secundario", alPulsar: () => navegarListado({ ocultar: false, pagina: 1 }) }]);
  }
  if (e.q) {
    return crearMensaje("info",
      `No hemos encontrado problemas de suministro para «${e.q}». Compruebe que está bien escrito o pruebe con una parte del nombre. Que no aparezca no garantiza que no haya problemas: consulte a su farmacéutico.`,
      [{ texto: "Ver todos los problemas", clase: "boton--secundario", alPulsar: () => navegarListado({ q: "", pagina: 1 }) }]);
  }
  return crearMensaje("info",
    "No hemos encontrado problemas de suministro con estos filtros. Que no aparezca no garantiza que no haya problemas: consulte a su farmacéutico.");
}

function pintarErrorListado(fallo) {
  dom.zona.setAttribute("aria-busy", "false");
  vaciar(dom.mensajes);
  vaciar(dom.lista);
  dom.contador.textContent = "";
  dom.paginacion.hidden = true;

  if (fallo.tipo === "sin-datos") {
    // 503: sin botón de reintentar inmediato (DISENO.md, 9)
    dom.mensajes.append(crearMensaje("error", TEXTO_ERROR_SIN_DATOS));
  } else {
    // Sin respuesta, 500, 422 y demás: mismo mensaje, con botón para reintentar
    dom.mensajes.append(crearMensaje("error", TEXTO_ERROR_RED,
      [{ texto: "Intentar de nuevo", clase: "boton--primario", alPulsar: () => mostrarRuta() }]));
  }
}

/* ---------- Paginación ---------- */

function pintarPaginacion(datos) {
  if (datos.total_paginas <= 1) {
    dom.paginacion.hidden = true;
    return;
  }
  dom.paginacion.hidden = false;
  dom.pagEstado.textContent = `Página ${datos.pagina} de ${datos.total_paginas}`;
  dom.pagAnterior.setAttribute("aria-disabled", String(datos.pagina <= 1));
  dom.pagSiguiente.setAttribute("aria-disabled", String(datos.pagina >= datos.total_paginas));
}

function cambiarPagina(delta) {
  const boton = delta < 0 ? dom.pagAnterior : dom.pagSiguiente;
  if (boton.getAttribute("aria-disabled") === "true") return; // sigue enfocable, pero no actúa
  navegarListado({ pagina: leerEstadoListado().pagina + delta });
  // Al cambiar de página, volvemos al principio de los resultados (sin mover el foco)
  $("titulo-resultados").scrollIntoView();
}

/* ---------- Eventos de los controles ---------- */

function activarControlesListado() {
  // Buscar (botón o Intro). El <form> evita que la página se recargue.
  dom.formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const q = dom.campoBusqueda.value.trim();
    if (q.length < MIN_LETRAS) {
      // Error de entrada: mensaje junto al campo y foco al campo (único caso en que se mueve el foco)
      mostrarErrorBusqueda();
      dom.campoBusqueda.focus();
      return;
    }
    ocultarErrorBusqueda();
    navegarListado({ q, pagina: 1 });
  });

  // Los filtros se aplican al momento, sin pulsar Buscar (DISENO.md 7.2).
  // El foco se queda donde está: el cambio se anuncia en el contador.
  for (const radio of dom.radiosEstado) {
    radio.addEventListener("change", () => navegarListado({ estado: radio.value, pagina: 1 }));
  }
  dom.casillaVencidos.addEventListener("change", () => {
    navegarListado({ ocultar: dom.casillaVencidos.checked, pagina: 1 });
  });
  dom.selectOrden.addEventListener("change", () => {
    navegarListado({ orden: dom.selectOrden.value, pagina: 1 });
  });

  dom.pagAnterior.addEventListener("click", () => cambiarPagina(-1));
  dom.pagSiguiente.addEventListener("click", () => cambiarPagina(1));
}

/**
 * Pone la vista de listado al día con la dirección actual.
 * Se llama en cada cambio de hash.
 */
function mostrarListado() {
  const e = leerEstadoListado();
  hashUltimoListado = location.hash || "#/";
  sincronizarControles(e);
  document.title = TITULO_WEB;

  // Búsqueda de una sola letra escrita a mano en la dirección: mismo aviso que en el formulario
  if (e.q.length > 0 && e.q.length < MIN_LETRAS) {
    mostrarErrorBusqueda();
    pintarInicial();
    return;
  }
  ocultarErrorBusqueda();

  if (!hayListado(e)) pintarInicial();
  else cargarListado(e);
}

/* ==========================================================================
   7. DETALLE Y RUTAS

   Direcciones de la web:
     #/                 -> buscador y listado
     #/?q=...           -> listado con búsqueda y filtros
     #/problema/677012  -> detalle del problema con ese cn
   ========================================================================== */

let controladorDetalle = null;  // para cancelar la petición del detalle anterior
let vistaActual = null;         // "listado" | "detalle" (null = aún no se ha pintado nada)

/** Devuelve el cn si la dirección es de un detalle; si no, null. */
function cnDeLaDireccion() {
  const m = /^#\/problema\/([^/?]+)$/.exec(location.hash);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch (fallo) {
    return m[1]; // dirección mal escrita: se pide tal cual y la API dirá 404
  }
}

/** Una fila de lista de definiciones: <dt>término</dt><dd>valor</dd>. */
function agregarDato(lista, termino, valor, nota) {
  lista.append(el("dt", { text: termino }));
  const dd = el("dd", {});
  dd.append(valor); // nodo o texto (un texto se añade como texto, nunca como HTML)
  if (nota) dd.append(el("p", { class: "nota", text: nota }));
  lista.append(dd);
}

/** Cuerpo del detalle. Todo dato de la API entra con textContent. */
function pintarDetalle(p) {
  const raiz = dom.contenidoDetalle;
  vaciar(raiz);
  dom.tituloDetalle.textContent = p.nombre;
  document.title = `Detalle: ${p.nombre} - Problemas de suministro`;

  // Etiquetas: estado, y vencido si procede (DISENO.md 7.3 y 7.12)
  raiz.append(crearInsignias(p));

  // Aviso de vencido: solo con estado activo y vencido=true, tal cual los manda la API
  if (mostrarVencido(p)) {
    const aviso = el("div", { class: "mensaje mensaje--vencido", role: "status" });
    aviso.append(el("p", { class: "mensaje__texto" }, [
      el("strong", { text: "Fecha de fin superada." }),
      ` La fecha de fin prevista (${formatearFecha(p.fecha_fin)}) ya pasó, pero la AEMPS todavía mantiene este problema como activo. Es posible que ya se haya resuelto o que la fecha se haya ampliado. Consulte a su farmacéutico.`,
    ]));
    raiz.append(aviso);
  }

  raiz.append(el("h2", { text: "Qué ocurre" }));
  raiz.append(el("p", {
    class: "observaciones",
    text: p.observaciones || "La AEMPS no ha publicado observaciones para este problema.",
  }));

  // Fechas
  raiz.append(el("h2", { text: "Fechas" }));
  const fechas = el("dl", { class: "datos" });
  agregarDato(fechas, "Inicio del problema", formatearFecha(p.fecha_inicio));
  if (p.fecha_fin === null || p.fecha_fin === undefined) {
    // Fecha ausente: texto exacto de DISENO.md 7.10, en gris suave y sin color de estado
    agregarDato(fechas, "Fin previsto",
      el("span", { class: "suave", text: "Sin fecha de fin prevista. La AEMPS todavía no ha comunicado cuándo terminará." }));
  } else {
    const sufijo = mostrarVencido(p) ? " (esta fecha ya pasó)" : "";
    agregarDato(fechas, "Fin previsto", `${formatearFecha(p.fecha_fin)}${sufijo}`);
  }
  const actualizado = p.actualizado_en ? formatearFechaHoraMadrid(p.actualizado_en) : "";
  if (actualizado) agregarDato(fechas, "Última actualización", actualizado);
  raiz.append(fechas);

  // Datos del medicamento
  raiz.append(el("h2", { text: "Datos del medicamento" }));
  const datos = el("dl", { class: "datos" });
  agregarDato(datos, "Código nacional", el("span", { class: "cn", text: p.cn }));
  agregarDato(datos, "Tipo de problema", `Tipo ${p.tipo_problema}`,
    "La AEMPS no publica qué significa cada tipo. Lea las observaciones para saber qué ocurre.");
  raiz.append(datos);

  raiz.append(el("div", { class: "fuente" }, [
    crearMensaje("aviso", "Consulte a su farmacéutico por alternativas."),
  ]));

  // Enlace externo: se avisa en el texto de que abre pestaña nueva; noopener por seguridad
  raiz.append(el("p", {}, [
    "Fuente: AEMPS. ",
    el("a", { href: URL_AEMPS, target: "_blank", rel: "noopener noreferrer", text: "Ver en la web de la AEMPS (se abre en una pestaña nueva)" }),
  ]));
}

/** Pide el detalle de un cn y lo pinta, o muestra el error que toque. */
async function mostrarDetalle(cn) {
  if (controladorDetalle) controladorDetalle.abort();
  controladorDetalle = new AbortController();
  const miControlador = controladorDetalle;

  // "Volver al listado" conserva búsqueda y filtros: apunta al último hash del listado
  dom.enlaceVolver.setAttribute("href", hashUltimoListado);
  dom.tituloDetalle.textContent = "Problema de suministro";
  document.title = `Problema de suministro - ${TITULO_WEB}`;
  vaciar(dom.contenidoDetalle);
  dom.contenidoDetalle.setAttribute("aria-busy", "true");
  dom.contenidoDetalle.append(crearCargando());

  try {
    const problema = await pedir(`/api/problemas/${encodeURIComponent(cn)}`, {}, miControlador.signal);
    dom.contenidoDetalle.setAttribute("aria-busy", "false");
    pintarDetalle(problema);
    reenfocarTituloSiHaceFalta();
  } catch (fallo) {
    if (fallo.name === "AbortError" || miControlador !== controladorDetalle) return;
    dom.contenidoDetalle.setAttribute("aria-busy", "false");
    pintarErrorDetalle(fallo, cn);
    reenfocarTituloSiHaceFalta();
  }
}

function pintarErrorDetalle(fallo, cn) {
  vaciar(dom.contenidoDetalle);
  if (fallo.tipo === "no-encontrado") {
    dom.tituloDetalle.textContent = "Problema no encontrado";
    document.title = `Problema no encontrado - ${TITULO_WEB}`;
    dom.contenidoDetalle.append(crearMensaje("info",
      "No encontramos este problema de suministro. Puede que haya sido retirado."));
  } else if (fallo.tipo === "sin-datos") {
    dom.contenidoDetalle.append(crearMensaje("error", TEXTO_ERROR_SIN_DATOS));
  } else {
    dom.contenidoDetalle.append(crearMensaje("error", TEXTO_ERROR_RED,
      [{ texto: "Intentar de nuevo", clase: "boton--primario", alPulsar: () => mostrarDetalle(cn) }]));
  }
}

/**
 * El foco va al h1 al cambiar de vista (DISENO.md 10.3). Cuando el detalle termina
 * de cargar, el h1 cambia de texto; si el foco sigue en él (o no está en ningún
 * sitio), se vuelve a poner para que el lector de pantalla anuncie el nombre.
 */
function reenfocarTituloSiHaceFalta() {
  const activo = document.activeElement;
  if (activo === document.body || activo === dom.tituloDetalle) dom.tituloDetalle.focus();
}

/** Decide qué vista enseñar según la dirección y la pinta. */
function mostrarRuta() {
  const cn = cnDeLaDireccion();
  const vista = cn !== null ? "detalle" : "listado";
  const cambiaDeVista = vistaActual !== null && vista !== vistaActual;
  vistaActual = vista;

  dom.vistaListado.hidden = vista !== "listado";
  dom.vistaDetalle.hidden = vista !== "detalle";

  if (vista === "detalle") {
    // Se sale del listado: cancelar su petición para que no pinte en una vista oculta
    if (controladorListado) controladorListado.abort();
    numeroPeticionListado++;
    mostrarDetalle(cn);
  } else {
    if (controladorDetalle) controladorDetalle.abort();
    mostrarListado();
  }

  // Al cambiar de vista, el foco va al h1 de la nueva vista (con tabindex="-1")
  if (cambiaDeVista) (vista === "detalle" ? dom.tituloDetalle : dom.tituloListado).focus();
}

/* ==========================================================================
   8. ARRANQUE
   ========================================================================== */

/** Pie de página: fecha de la última importación (DISENO.md 3). Si falla, simplemente no se muestra. */
async function cargarFechaPie() {
  try {
    const salud = await pedir("/api/salud");
    const fecha = salud.ultima_importacion ? formatearFechaHoraMadrid(salud.ultima_importacion) : "";
    if (fecha) dom.pieFecha.textContent = `Datos actualizados el ${fecha}.`;
  } catch (fallo) {
    console.error("No se pudo leer la fecha de actualización:", fallo);
  }
}

/** Carga js/simulado.js (API falsa) y avisa con un banner visible. Solo con ?simulado=1. */
function cargarSimulador() {
  return new Promise((resolver) => {
    const script = el("script", { src: "js/simulado.js" });
    script.addEventListener("load", resolver);
    script.addEventListener("error", resolver); // si falla, se sigue con la API real
    document.head.append(script);
    dom.bannerSimulado.hidden = false;
    dom.bannerSimulado.append(crearMensaje("aviso",
      "Modo simulado: estos datos son de ejemplo y no vienen de la AEMPS."));
  });
}

async function iniciar() {
  if (new URLSearchParams(location.search).get("simulado") === "1") await cargarSimulador();
  activarControlesListado();
  window.addEventListener("hashchange", mostrarRuta);
  mostrarRuta();
  cargarFechaPie();
}

iniciar();
