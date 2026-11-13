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

// Tiempos de espera (DISENO.md 8.3.6): a los 8 s se avisa de que tarda; a los 20 s se corta
const UMBRAL_LENTO_MS = 8000;
const LIMITE_ESPERA_MS = 20000;

const FUENTES_VISIBLES = 5;     // tarjetas de fuentes a la vista; el resto, tras un botón
const ESPERA_429_POR_DEFECTO = 5; // segundos, si la API no deja leer Retry-After

const TEXTO_SIN_INFO_AYUDA = "Solo puedo responder con los datos de problemas de suministro que tengo cargados. Puede preguntarme, por ejemplo:";

// Cajas del sistema (DISENO.md 8.3.6). La palabra "Error:" / "Aviso:" la añade crearMensaje().
const TEXTO_ESPERANDO = "Buscando en la base de datos...";
const TEXTO_TARDANDO = "Esto está tardando más de lo habitual...";
const TEXTO_ERROR_RED_CHAT = "no hemos podido enviar su pregunta. Compruebe su conexión a internet e inténtelo de nuevo.";
const TEXTO_ERROR_503_CHAT = "el asistente no tiene datos disponibles ahora mismo. Vuelva a intentarlo más tarde.";
const TEXTO_AVISO_429_CHAT = "ha hecho muchas preguntas seguidas. Espere unos segundos y vuelva a intentarlo.";
const TEXTO_ERROR_422_CHAT = "no hemos podido entender su pregunta. Pruebe a escribirla de otra forma.";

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

  if (!esUsuario && entrada.encontrado === false) {
    // "No tengo información sobre esto": mensaje NORMAL del asistente (sin rojo, sin "Error",
    // sin role="alert"), con icono "i". Se muestra la `respuesta` de la API tal cual.
    burbuja.append(el("p", { class: "mensaje-chat__sin-info" }, [
      el("span", { class: "icono-i", "aria-hidden": "true", text: "i" }),
      el("span", { text: entrada.texto }),
    ]));
    // Orientación: texto FIJO de la interfaz (no viene de la API) y sugerencias clicables
    burbuja.append(el("p", { class: "mensaje-chat__ayuda", text: TEXTO_SIN_INFO_AYUDA }));
    const sugerencias = el("ul", { class: "ejemplos__lista ejemplos__lista--chat", "aria-label": "Preguntas de ejemplo" });
    pintarEjemplos(sugerencias, EJEMPLOS_SIN_INFO);
    burbuja.append(sugerencias);
  } else {
    // El texto tal cual: la respuesta de la API no se reescribe ni se retoca
    burbuja.append(el("p", { class: "mensaje-chat__texto", text: entrada.texto }));
  }

  if (!esUsuario && Array.isArray(entrada.fuentes)) {
    const fuentes = crearFuentes(entrada.fuentes);
    if (fuentes) burbuja.append(fuentes);
  }
  return burbuja;
}

/** Tarjeta de una fuente: nombre, código nacional y "Ver detalle". Solo lo que da el contrato (cn y nombre). */
function crearTarjetaFuente(fuente) {
  const cn = String(fuente.cn);
  const tarjeta = el("li", { class: "fuente-tarjeta" });
  tarjeta.append(el("p", { class: "fuente-tarjeta__nombre", text: fuente.nombre }));
  tarjeta.append(el("p", { class: "fuente-tarjeta__cn" }, ["Código nacional: ", el("span", { class: "cn", text: cn })]));
  // El enlace se construye con el cn CODIFICADO; nunca con una dirección sacada de la respuesta.
  // "?desde=asistente" hace que el detalle diga "Volver al asistente".
  tarjeta.append(el("a", {
    class: "fuente-tarjeta__enlace",
    href: `#/problema/${encodeURIComponent(cn)}?desde=asistente`,
  }, [
    "Ver detalle",
    el("span", { class: "solo-lector", text: ` de ${fuente.nombre}` }), // el lector anuncia "Ver detalle de NOMBRE"
    el("span", { "aria-hidden": "true", text: " >" }),
  ]));
  return tarjeta;
}

/**
 * Sección "Fuentes": las 5 primeras y, si hay más, un botón "Ver las N restantes".
 * Se ignoran las entradas que no tengan cn y nombre (la API manda como máximo 5).
 * Devuelve null si no hay fuentes (así no sale un rótulo "Fuentes" vacío).
 */
function crearFuentes(lista) {
  const validas = lista.filter((f) => f && typeof f === "object" &&
    (typeof f.cn === "string" || typeof f.cn === "number") && String(f.cn) !== "" &&
    typeof f.nombre === "string");
  if (validas.length === 0) return null;

  const seccion = el("div", { class: "fuentes" });
  seccion.append(el("p", { class: "fuentes__titulo", text: "Fuentes" }));
  const ul = el("ul", { class: "fuentes__lista" });
  const ocultas = [];
  validas.forEach((fuente, i) => {
    const tarjeta = crearTarjetaFuente(fuente);
    if (i >= FUENTES_VISIBLES) {
      tarjeta.hidden = true;
      ocultas.push(tarjeta);
    }
    ul.append(tarjeta);
  });
  seccion.append(ul);

  if (ocultas.length > 0) {
    const restantes = ocultas.length;
    const boton = el("button", { type: "button", class: "boton boton--secundario boton--mas-fuentes",
      text: `Ver las ${restantes} restantes` });
    boton.addEventListener("click", () => {
      for (const tarjeta of ocultas) tarjeta.hidden = false;
      boton.remove();
      // El foco va al primer enlace nuevo (el botón desaparece)
      ocultas[0].querySelector("a").focus();
    });
    seccion.append(boton);
  }
  return seccion;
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
  const texto = el("span", { text: TEXTO_ESPERANDO });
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

/** Para los dos relojes (aviso de lentitud y corte) de una petición. */
function pararRelojes(envio) {
  clearTimeout(envio.relojLento);
  clearTimeout(envio.relojLimite);
}

/**
 * Hace la petición, con su "Buscando...", y pinta la respuesta o el error.
 * `mantenerCaja` = reintento: la caja de error sigue en su sitio (con el foco en su
 * botón) hasta que llegue el resultado, y la sustituye.
 */
async function lanzarPeticion(texto, mantenerCaja = false) {
  const controlador = new AbortController();
  const envio = { controlador, porTiempo: false };
  envioActual = envio;

  marcarEnviando(true);
  if (!mantenerCaja) limpiarZonaSistema();
  const textoPendiente = mostrarPendiente();

  // A los 8 s se avisa de que tarda; a los 20 s se corta y se trata como error de red
  envio.relojLento = setTimeout(() => { textoPendiente.textContent = TEXTO_TARDANDO; }, UMBRAL_LENTO_MS);
  envio.relojLimite = setTimeout(() => { envio.porTiempo = true; controlador.abort(); }, LIMITE_ESPERA_MS);

  let resultado;
  try {
    resultado = { datos: await consultarChat(texto, controlador.signal) };
  } catch (fallo) {
    resultado = { fallo };
  }
  pararRelojes(envio);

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
    if (teniaFoco) domChat.campo.focus(); // el botón "Intentar de nuevo" ya no existe
    irAlPrincipioDe(burbuja);
  } else {
    // El corte por tiempo llega como AbortError: se trata como error de red
    const fallo = resultado.fallo instanceof ErrorChat ? resultado.fallo : new ErrorChat("red");
    mostrarErrorSistema(fallo, texto, teniaFoco);
  }
}

/** Caja del sistema: igual que crearMensaje() pero SIEMPRE role="alert" (también el aviso del 429). */
function crearCajaSistema(tipo, texto, botones) {
  const caja = crearMensaje(tipo, texto, botones);
  caja.setAttribute("role", "alert");
  return caja;
}

/** "Intentar de nuevo": reenvía la MISMA pregunta (sin repetir la burbuja de la persona). */
function reintentar(boton) {
  if (envioActual) return;
  boton.textContent = "Enviando...";
  boton.setAttribute("aria-disabled", "true"); // aria-disabled: el foco se queda en el botón
  lanzarPeticion(ultimaPregunta, true);
}

/**
 * Caja de error del sistema (no es una burbuja del asistente: el asistente solo habla con datos).
 *   red (sin respuesta, 500, tiempo agotado...): error + "Intentar de nuevo"
 *   sin-datos (503): error SIN reintento (volver a probar al instante no sirve)
 *   limite (429): AVISO + "Intentar de nuevo" que espera el Retry-After
 *   rechazada (422/413 inesperado): error sin reintento; el texto vuelve al campo
 * El foco no se mueve, salvo que estuviera en un botón que ha desaparecido.
 */
function mostrarErrorSistema(fallo, texto, teniaFoco) {
  let caja;
  if (fallo.tipo === "sin-datos") {
    caja = crearCajaSistema("error", TEXTO_ERROR_503_CHAT);
  } else if (fallo.tipo === "rechazada") {
    caja = crearCajaSistema("error", TEXTO_ERROR_422_CHAT);
    // La pregunta se devuelve al campo para poder corregirla (si la persona no ha escrito otra cosa)
    if (domChat.campo.value.trim() === "") {
      domChat.campo.value = texto;
      actualizarContador();
    }
  } else if (fallo.tipo === "limite") {
    caja = crearCaja429(fallo.segundos);
  } else {
    caja = crearCajaSistema("error", TEXTO_ERROR_RED_CHAT,
      [{ texto: "Intentar de nuevo", clase: "boton--primario", alPulsar: (e) => reintentar(e.currentTarget) }]);
  }
  domChat.zonaSistema.append(caja);

  if (teniaFoco) (caja.querySelector("button") || domChat.campo).focus();
}

/**
 * 429: aviso con calma. Si la API manda Retry-After se dice ("unos N segundos") y el botón
 * "Intentar de nuevo" espera ese tiempo; si se pulsa antes, se explica por qué no actúa.
 * "Enviar" NO se bloquea (DISENO.md 8.3.6).
 */
function crearCaja429(segundos) {
  const espera = segundos || ESPERA_429_POR_DEFECTO;
  const hasta = Date.now() + espera * 1000;
  const texto = segundos
    ? `${TEXTO_AVISO_429_CHAT} Podrá intentarlo de nuevo en unos ${segundos} segundos.`
    : TEXTO_AVISO_429_CHAT;

  let caja;
  let nota = null;
  const alPulsar = (evento) => {
    const boton = evento.currentTarget;
    if (Date.now() < hasta) {
      // Todavía no: se dice, en vez de dejar un botón que no hace nada
      if (!nota) {
        nota = el("p", { class: "mensaje__nota", text: "Todavía no: espere unos segundos más y pulse de nuevo." });
        caja.insertBefore(nota, caja.querySelector(".mensaje__botones"));
      }
      return;
    }
    reintentar(boton);
  };
  caja = crearCajaSistema("aviso", texto, [{ texto: "Intentar de nuevo", clase: "boton--primario", alPulsar }]);
  const boton = caja.querySelector("button");
  boton.setAttribute("aria-disabled", "true");
  setTimeout(() => {
    boton.removeAttribute("aria-disabled");
    if (nota) nota.remove();
  }, espera * 1000);
  return caja;
}

/* ---- Borrar la conversación ---- */

function borrarConversacion() {
  if (envioActual) {            // se corta la petición en curso y se ignora su respuesta
    pararRelojes(envioActual);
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
