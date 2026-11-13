/* ==========================================================================
   asistente.js - Vista del Asistente (chat sin IA) de la web de la AEMPS

   Se carga DESPUÉS de app.js y usa sus piezas (el, vaciar, crearMensaje,
   API_BASE...). Docs: docs/DISENO.md (apartado 8.3) y docs/API.md (POST /api/chat).

   Se lee de arriba abajo:
     1. Constantes y textos
     2. Estado en memoria (la conversación NO se guarda en ningún otro sitio)
     3. Iconos y piezas pequeñas
     4. Campo, contador y validación
     5. Pintado de mensajes (burbujas y ejemplos)
     6. Activación y entrada a la vista

   REGLAS DE SEGURIDAD (DISENO.md 8.3.8 y docs/SEGURIDAD.md):
   - Todo texto (de la API o de la persona) entra con textContent / nodos de texto.
     Aquí NO se usa innerHTML ni nada parecido, así que un "<b>" se ve literal.
   - Los enlaces "Ver detalle" se construyen con el cn codificado; nunca con
     una dirección sacada de la respuesta.
   - No se escribe NADA en localStorage, sessionStorage, cookies ni en la
     dirección. Al recargar la página, la conversación desaparece.
   - No se hace console.log del texto de las preguntas.
   ========================================================================== */

"use strict";

/* ==========================================================================
   1. CONSTANTES Y TEXTOS
   ========================================================================== */

const MIN_PREGUNTA = 2;         // letras (sin contar espacios), igual que la API
const MAX_PREGUNTA = 300;       // caracteres, igual que la API
const AVISO_QUEDAN = 30;        // cuando quedan 30 o menos, el contador avisa

const TITULO_ASISTENTE = "Asistente - Problemas de suministro de medicamentos";

// Preguntas de ejemplo: una por cada tipo de pregunta que entiende el motor
// (estado, cuántos activos, desde cuándo, hasta cuándo, significado del tipo,
// vencidos). Las coincidencias (varios resultados) salen al preguntar por un
// nombre común como el ibuprofeno. Son texto fijo de la interfaz, no de la API.
const EJEMPLOS_ASISTENTE = [
  "¿Hay problemas con el ibuprofeno?",
  "¿Cuántos problemas activos hay?",
  "¿Desde cuándo hay problemas con el paracetamol?",
  "¿Hasta cuándo hay problemas con la amoxicilina?",
  "¿Qué significa el tipo de problema del ibuprofeno Cinfa?",
  "¿Cuáles están vencidos?",
];
// Dentro de la burbuja "No tengo información sobre esto" solo se sugieren los dos primeros
const EJEMPLOS_SIN_INFO = EJEMPLOS_ASISTENTE.slice(0, 2);

const TEXTO_SIN_INFO_AYUDA = "Solo puedo responder con los datos de problemas de suministro que tengo cargados. Puede preguntarme, por ejemplo:";

// Errores del campo (DISENO.md 8.3.7)
const ERROR_VACIO = "Error: escriba su pregunta.";
const ERROR_CORTO = `Error: escriba una pregunta con al menos ${MIN_PREGUNTA} letras.`;

/* ==========================================================================
   2. ESTADO EN MEMORIA
   Vive mientras la pestaña esté abierta. Al navegar a un detalle y volver, sigue
   aquí porque la página no se recarga (solo se oculta la vista).
   ========================================================================== */

const chat = {
  historial: [],        // { rol: "usuario" | "asistente", texto, fuentes, encontrado }
  fechaDatos: "",       // dd/mm/aaaa de la última importación (la misma que el pie)
  avisoLimite: false,   // ¿el contador está ya en "Le quedan N caracteres"?
};

/* Referencias al HTML de esta vista (se buscan una sola vez) */
const domChat = {
  fecha: $("aviso-fecha"),
  seccion: $("seccion-conversacion"),
  saltarCampo: $("saltar-campo"),
  bienvenida: $("bienvenida"),
  ejemplosBienvenida: $("ejemplos-bienvenida"),
  conversacion: $("conversacion"),
  zonaSistema: $("zona-sistema"),
  anuncioLimite: $("anuncio-limite"),
  anuncioBorrado: $("anuncio-borrado"),
  filaEjemplos: $("fila-ejemplos"),
  ejemplosFila: $("ejemplos-fila"),
  formulario: $("formulario-chat"),
  campo: $("mensaje"),
  errorCampo: $("error-mensaje"),
  errorCampoTexto: $("error-mensaje-texto"),
  boton: $("boton-enviar"),
  contador: $("contador-mensaje"),
  borrar: $("boton-borrar"),
};

/* ==========================================================================
   3. ICONOS Y PIEZAS PEQUEÑAS
   ========================================================================== */

/** Icono SVG decorativo (aria-hidden) a partir del trazo `d` (cuadrícula de 16x16). */
function crearIconoChat(d) {
  const svg = document.createElementNS(ESPACIOS_SVG, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const trazo = document.createElementNS(ESPACIOS_SVG, "path");
  trazo.setAttribute("d", d);
  svg.append(trazo);
  return svg;
}
const TRAZO_PERSONA = "M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 1.5c-2.5 0-6 1.2-6 3.5V14h12v-1c0-2.3-3.5-3.5-6-3.5z";
const TRAZO_BOCADILLO = "M2 2h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6l-3.5 3V12H2a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z";

/** ¿Se puede animar el desplazamiento? No si la persona pidió menos movimiento. */
function movimientoReducido() {
  return typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/* ==========================================================================
   4. CAMPO, CONTADOR Y VALIDACIÓN
   ========================================================================== */

/**
 * Deja el texto como lo hace la API antes de validarlo: los caracteres de
 * control (tabuladores, saltos de línea, nulos...) pasan a espacios y se quitan
 * los espacios de los extremos.
 */
function normalizarPregunta(texto) {
  return texto.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").trim();
}

/** Longitud en caracteres reales (como Python): [...texto] cuenta emojis como 1, no como 2. */
function longitudPregunta(texto) {
  return Array.from(texto).length;
}

/** Devuelve el texto del error si la pregunta no vale, o null si se puede enviar. */
function validarPregunta(norm) {
  if (norm === "") return ERROR_VACIO;
  // La API exige al menos 2 caracteres que no sean espacios
  const sinEspacios = Array.from(norm).filter((c) => !/\s/.test(c)).length;
  if (sinEspacios < MIN_PREGUNTA) return ERROR_CORTO;
  const n = longitudPregunta(norm);
  if (n > MAX_PREGUNTA) {
    return `Error: la pregunta es demasiado larga (${n} de ${MAX_PREGUNTA} caracteres). Acórtela, por favor.`;
  }
  return null;
}

/** Error junto al campo: icono + "Error:" + borde rojo + aria-invalid (nunca solo color). */
function mostrarErrorCampo(texto) {
  domChat.errorCampoTexto.textContent = texto;
  domChat.errorCampo.hidden = false;
  domChat.campo.setAttribute("aria-invalid", "true");
}

function ocultarErrorCampo() {
  domChat.errorCampo.hidden = true;
  domChat.errorCampoTexto.textContent = "";
  domChat.campo.setAttribute("aria-invalid", "false");
}

/**
 * Contador bajo el campo. NO es región viva (no habla en cada tecla).
 * Solo al cruzar el umbral de "quedan 30" se escribe UNA vez en #anuncio-limite
 * (ese sí es role="status"), para que el lector de pantalla lo diga.
 */
function actualizarContador() {
  const n = longitudPregunta(normalizarPregunta(domChat.campo.value));
  const quedan = MAX_PREGUNTA - n;
  let texto = `${n} de ${MAX_PREGUNTA} caracteres`;
  let clase = "contador-mensaje";

  if (quedan < 0) {
    texto = `Error: ${n} de ${MAX_PREGUNTA} caracteres. Acórtela, por favor.`;
    clase += " contador-mensaje--error";
  } else if (quedan <= AVISO_QUEDAN) {
    texto = quedan === 1 ? "Le queda 1 carácter" : `Le quedan ${quedan} caracteres`;
    clase += " contador-mensaje--aviso";
  }
  domChat.contador.textContent = texto;
  domChat.contador.className = clase;

  const cerca = quedan <= AVISO_QUEDAN;
  if (cerca && !chat.avisoLimite) {
    domChat.anuncioLimite.textContent = quedan < 0 ? "Ha superado el límite de caracteres." : `Le quedan ${quedan} caracteres.`;
  } else if (!cerca && chat.avisoLimite) {
    domChat.anuncioLimite.textContent = "";
  }
  chat.avisoLimite = cerca;
}

/* ==========================================================================
   5. PINTADO: HISTORIAL, EJEMPLOS Y BURBUJAS
   ========================================================================== */

/** Botón de pregunta de ejemplo. Pulsarlo envía esa pregunta directamente. */
function crearBotonEjemplo(texto, indice) {
  const boton = el("button", { type: "button", class: "ejemplo", "data-indice": String(indice), text: texto });
  boton.addEventListener("click", () => alPulsarEjemplo(boton, texto));
  return boton;
}

/** Rellena una <ul> con botones de ejemplo (cada uno dentro de su <li>). */
function pintarEjemplos(lista, ejemplos) {
  vaciar(lista);
  ejemplos.forEach((texto, i) => lista.append(el("li", {}, [crearBotonEjemplo(texto, i)])));
}

/**
 * Muestra u oculta las piezas que dependen de si hay conversación:
 * bienvenida (sin mensajes) o fila "Pruebe con:" y "Borrar la conversación" (con mensajes).
 * Devuelve true si la bienvenida acaba de ocultarse.
 */
function actualizarPiezasHistorial() {
  const hay = chat.historial.length > 0;
  domChat.bienvenida.hidden = hay;
  domChat.filaEjemplos.hidden = !hay;
  domChat.borrar.hidden = !hay;
}

/** Pega el texto de la fecha en el aviso. Si no hay fecha, el paréntesis se omite (no se inventa). */
function fijarFechaAsistente(fecha) {
  chat.fechaDatos = fecha || "";
  domChat.fecha.textContent = chat.fechaDatos ? ` (última actualización: ${chat.fechaDatos})` : "";
}

/* ---- Burbujas del historial ---- */

/** Burbuja de un mensaje (<li> dentro del <ol role="log">). Todo el texto entra como texto plano. */
function crearBurbuja(entrada) {
  const esUsuario = entrada.rol === "usuario";
  const burbuja = el("li", { class: `mensaje-chat mensaje-chat--${esUsuario ? "usuario" : "asistente"}` });

  // Rótulo en TEXTO ("Usted" / "Asistente") con icono decorativo
  burbuja.append(el("p", { class: "mensaje-chat__rotulo" }, [
    crearIconoChat(esUsuario ? TRAZO_PERSONA : TRAZO_BOCADILLO),
    el("span", { text: esUsuario ? "Usted" : "Asistente" }),
  ]));

  // El texto tal cual: la respuesta de la API no se reescribe ni se retoca
  burbuja.append(el("p", { class: "mensaje-chat__texto", text: entrada.texto }));
  return burbuja;
}

/** Añade un mensaje al historial (memoria) y a la pantalla. Devuelve su <li>. */
function agregarMensaje(entrada) {
  chat.historial.push(entrada);
  const burbuja = crearBurbuja(entrada);
  domChat.conversacion.append(burbuja);
  actualizarPiezasHistorial();
  return burbuja;
}

/** Lleva la vista al PRINCIPIO de la burbuja nueva (suave, salvo que se pida menos movimiento). */
function irAlPrincipioDe(nodo) {
  if (typeof nodo.scrollIntoView !== "function") return;
  nodo.scrollIntoView({ behavior: movimientoReducido() ? "auto" : "smooth", block: "start" });
}

/* ---- Zona del sistema: "Buscando..." y cajas de error (fuera del log) ---- */

/** Quita todo lo que haya en la zona del sistema. Devuelve true si el foco estaba ahí dentro. */
function limpiarZonaSistema() {
  const teniaFoco = domChat.zonaSistema.contains(document.activeElement);
  vaciar(domChat.zonaSistema);
  return teniaFoco;
}

/** Burbuja provisional con círculo y texto. role="status": se anuncia una vez y se retira. */
function mostrarPendiente() {
  const texto = el("span", { text: "Buscando en la base de datos..." });
  domChat.zonaSistema.append(el("div", { class: "mensaje-chat mensaje-chat--asistente mensaje-chat--pendiente", role: "status" }, [
    el("span", { class: "cargando__giro", "aria-hidden": "true" }),
    texto,
  ]));
  return texto;
}

/** Botón "Enviar" ocupado: texto "Enviando..." y aria-disabled (no pierde el foco). */
function marcarEnviando(ocupado) {
  domChat.boton.textContent = ocupado ? "Enviando..." : "Enviar";
  domChat.boton.setAttribute("aria-disabled", String(ocupado));
  domChat.seccion.setAttribute("aria-busy", String(ocupado));
}

/* ==========================================================================
   Red: POST /api/chat
   ========================================================================== */

/** Error propio con un `tipo` que la interfaz entiende: "red", "sin-datos", "limite", "rechazada". */
class ErrorChat extends Error {
  constructor(tipo, segundos) {
    super(tipo);
    this.tipo = tipo;
    this.segundos = segundos; // solo en "limite": lo que manda Retry-After (puede ser undefined)
  }
}

/**
 * Pide la respuesta al chat. Devuelve { respuesta, fuentes, encontrado } ya comprobado,
 * o lanza ErrorChat (o AbortError si la cancelamos nosotros).
 * Nunca se escribe en la consola el texto de la pregunta.
 */
async function consultarChat(texto, signal) {
  let resp;
  try {
    // En modo simulado (?simulado=1) responde la API falsa de js/simulado.js
    resp = window.AEMPS_SIMULADO
      ? await window.AEMPS_SIMULADO.responder("/api/chat", {}, { metodo: "POST", cuerpo: { mensaje: texto }, signal })
      : await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        signal,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ mensaje: texto }),
      });
  } catch (fallo) {
    if (fallo.name === "AbortError") throw fallo;
    console.error("Sin respuesta del asistente:", fallo && fallo.name);
    throw new ErrorChat("red");
  }

  if (!resp.ok) {
    console.error("El asistente respondió con el estado", resp.status); // el detail no se muestra
    if (resp.status === 429) throw new ErrorChat("limite", leerRetryAfter(resp));
    if (resp.status === 503) throw new ErrorChat("sin-datos");
    if (resp.status === 422 || resp.status === 413) throw new ErrorChat("rechazada");
    throw new ErrorChat("red"); // 500 y cualquier otro
  }

  let datos;
  try {
    datos = await resp.json();
  } catch (fallo) {
    if (fallo.name === "AbortError") throw fallo;
    console.error("El asistente respondió algo que no es JSON");
    throw new ErrorChat("red");
  }
  // Forma del contrato: { respuesta: texto, fuentes: lista, encontrado: booleano }
  if (!datos || typeof datos.respuesta !== "string" || datos.respuesta === "" ||
      !Array.isArray(datos.fuentes) || typeof datos.encontrado !== "boolean") {
    console.error("El asistente respondió con una forma inesperada");
    throw new ErrorChat("red");
  }
  return datos;
}

/** Retry-After en segundos (número entero), o undefined si falta o no es un número razonable. */
function leerRetryAfter(resp) {
  const bruto = resp.headers && resp.headers.get ? resp.headers.get("Retry-After") : null;
  const n = Number.parseInt(bruto, 10);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, 3600) : undefined;
}

/* ==========================================================================
   Envío y conversación
   ========================================================================== */

// Petición en curso (o null). Guarda el controlador para poder cortarla.
let envioActual = null;
let ultimaPregunta = "";   // para "Intentar de nuevo" (no se vuelve a pintar la burbuja de la persona)

/** Se pulsó un ejemplo (de la bienvenida, de la fila o de una burbuja). */
function alPulsarEjemplo(boton, texto) {
  if (envioActual) return; // ya hay una pregunta en curso: los clics se ignoran
  enviarPregunta(texto, boton);
}

/**
 * Envía una pregunta ya validada: pinta la burbuja de la persona AL MOMENTO,
 * muestra "Buscando..." y pide la respuesta.
 * `origenEjemplo` = el botón de ejemplo pulsado (el foco debe quedarse en él), o null.
 */
function enviarPregunta(texto, origenEjemplo) {
  if (envioActual) return;
  const veniaDeBienvenida = origenEjemplo !== null && domChat.bienvenida.contains(origenEjemplo);
  const indice = origenEjemplo ? origenEjemplo.dataset.indice : null;

  limpiarZonaSistema();          // un error anterior ya no aplica
  ultimaPregunta = texto;
  agregarMensaje({ rol: "usuario", texto });

  // La bienvenida se oculta y el botón pulsado desaparece con ella: el foco pasa al mismo
  // ejemplo de la fila "Pruebe con:" (así no se pierde)
  if (veniaDeBienvenida && indice !== null) {
    const gemelo = domChat.ejemplosFila.querySelector(`[data-indice="${indice}"]`);
    if (gemelo) gemelo.focus();
  }
  lanzarPeticion(texto);
}

/** Hace la petición, con su "Buscando...", y pinta la respuesta o el error. */
async function lanzarPeticion(texto) {
  const controlador = new AbortController();
  const envio = { controlador };
  envioActual = envio;

  marcarEnviando(true);
  mostrarPendiente();

  let resultado;
  try {
    resultado = { datos: await consultarChat(texto, controlador.signal) };
  } catch (fallo) {
    resultado = { fallo };
  }

  // Si mientras tanto se borró la conversación, esta respuesta ya no interesa
  if (envioActual !== envio) return;
  envioActual = null;
  marcarEnviando(false);
  const teniaFoco = limpiarZonaSistema();

  if (resultado.datos) {
    const burbuja = agregarMensaje({
      rol: "asistente",
      texto: resultado.datos.respuesta,
      fuentes: resultado.datos.fuentes,
      encontrado: resultado.datos.encontrado,
    });
    if (teniaFoco) domChat.campo.focus();
    irAlPrincipioDe(burbuja);
  } else {
    mostrarErrorSistema(resultado.fallo, teniaFoco);
  }
}

/** Caja de error del sistema (no es una burbuja del asistente). Paso siguiente: todos los tipos. */
function mostrarErrorSistema(fallo, teniaFoco) {
  const caja = crearMensaje("error",
    "no hemos podido enviar su pregunta. Compruebe su conexión a internet e inténtelo de nuevo.");
  caja.setAttribute("role", "alert");
  domChat.zonaSistema.append(caja);
  if (teniaFoco) domChat.campo.focus();
}

/* ---- Borrar la conversación ---- */

function borrarConversacion() {
  if (envioActual) {            // se corta la petición en curso y se ignora su respuesta
    envioActual.controlador.abort();
    envioActual = null;
    marcarEnviando(false);
  }
  chat.historial = [];
  ultimaPregunta = "";
  vaciar(domChat.conversacion);
  limpiarZonaSistema();
  actualizarPiezasHistorial();
  domChat.anuncioBorrado.textContent = "";            // se vacía y se rellena para que se anuncie siempre
  setTimeout(() => { domChat.anuncioBorrado.textContent = "Conversación borrada"; }, 50);
  domChat.campo.focus();
}

/* ==========================================================================
   6. ACTIVACIÓN Y ENTRADA A LA VISTA
   ========================================================================== */

/** Se llama una vez desde iniciar() (app.js): conecta los controles de la vista. */
function activarAsistente() {
  pintarEjemplos(domChat.ejemplosBienvenida, EJEMPLOS_ASISTENTE);
  pintarEjemplos(domChat.ejemplosFila, EJEMPLOS_ASISTENTE);
  actualizarPiezasHistorial();
  actualizarContador();

  // Intro envía de forma nativa: un <input> dentro de un <form> lanza "submit"
  domChat.formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviarDesdeCampo();
  });

  // Al escribir se actualiza el contador y se retira el error (ya no aplica)
  domChat.campo.addEventListener("input", () => {
    actualizarContador();
    if (!domChat.errorCampo.hidden) ocultarErrorCampo();
  });

  domChat.borrar.addEventListener("click", borrarConversacion);

  // "Ir al campo de mensaje": es un enlace, pero NO debe cambiar la dirección (rompería la ruta)
  domChat.saltarCampo.addEventListener("click", (evento) => {
    evento.preventDefault();
    domChat.campo.focus();
  });
}

/** Valida lo escrito y, si vale, lo envía. Los errores se explican junto al campo. */
function enviarDesdeCampo() {
  if (envioActual) return; // "Enviar" con aria-disabled: los clics y las Intro se ignoran
  const norm = normalizarPregunta(domChat.campo.value);
  const error = validarPregunta(norm);
  if (error) {
    // Único caso en que se mueve el foco por un error: vuelve al campo
    mostrarErrorCampo(error);
    domChat.campo.focus();
    return;
  }
  ocultarErrorCampo();
  domChat.campo.value = "";
  actualizarContador();
  enviarPregunta(norm, null);
  domChat.campo.focus();
}

/** Cada vez que se entra en la vista (también al volver de un detalle). NO borra la conversación. */
function mostrarAsistente() {
  document.title = TITULO_ASISTENTE;
}
