/* ==========================================================================
   simulado.js - API FALSA en memoria, SOLO para probar la interfaz.

   Se carga únicamente si la página se abre con ?simulado=1, por ejemplo:
     http://localhost:5500/?simulado=1
   No toca la base de datos ni llama a la API real. Sirve porque los datos
   reales de hoy no tienen registros vencidos ni resueltos (DISENO.md 7.9),
   y así se pueden ver esas pantallas.

   Casos de tipo de problema: busque "SIMULADO TIPO" (tipos 1, 2, 8, 9 con texto y 10, 11, 12 sin
   texto) o "tipo_texto" (el registro 900017 llega SIN el campo, como un backend sin actualizar).
   Trucos para provocar estados (escribir en el buscador):
     error500  -> error del servidor (500)        error422 -> parámetro rechazado (422)
     error503  -> servicio sin datos (503)        sinred   -> sin respuesta de red
   Y para el detalle: #/problema/500000 (500), #/problema/503000 (503),
   cualquier cn que no exista -> 404.

   ASISTENTE (POST /api/chat): abra  http://localhost:5500/?simulado=1#/asistente  y escriba
   (o pulse los ejemplos). Preguntas normales, con datos de ejemplo:
     "¿Hay problemas con el ibuprofeno?"        -> 4 coincidencias, 4 fuentes
     "ibuprofeno cinfa" / "amoxicilina"         -> 1 coincidencia, 1 fuente (su "Ver detalle" abre una ficha de ejemplo)
     "cuántos problemas activos hay"            -> recuento, sin fuentes
     "desde cuándo paracetamol", "hasta cuándo amoxicilina", "qué significa el tipo del ibuprofeno cinfa"
     "cuáles están vencidos"                    -> vencidos (con 1 fuente: cn 900001, que SÍ existe en el simulador)
     "dosis de ibuprofeno", "hola", "aspirina"  -> "No tengo información sobre esto" (encontrado: false)
   Trucos (escríbalos dentro de la pregunta):
     cinco     -> respuesta con 5 fuentes          muchas  -> 8 fuentes (más de 5: prueba el desplegable)
     xss       -> HTML en la respuesta y en un nombre: debe verse como TEXTO
     error422  -> 422        error413 -> 413       error429 -> 429 con Retry-After: 8
     error429sinheader -> 429 sin la cabecera (como si el navegador no pudiera leerla)
     error503  -> 503        error500 -> 500       sinred   -> sin respuesta de red
     lento     -> tarda 10 s (sale "Esto está tardando...")      muylento -> tarda 30 s (se corta a los 20 s)
     formarara -> 200 con un JSON que no cumple el contrato (se trata como error de red)
   ========================================================================== */

"use strict";

(function () {
  // Textos de EJEMPLO para `tipo_texto` (1 a 9). En la web real los manda la API;
  // el frontend no tiene ninguna tabla propia: esta vive solo en el simulador.
  // Los tipos 10, 11 y 12 no tienen texto: la API manda null.
  const TEXTOS_TIPO = {
    1: "Consultar nota informativa.",
    2: "Suministro solo a hospitales.",
    3: "El médico prescriptor deberá determinar la posibilidad de utilizar otros tratamientos comercializados.",
    4: "Desabastecimiento temporal.",
    5: "Existe/n otro/s medicamento/s con el mismo principio activo y para la misma vía de administración.",
    6: "Existe/n otro/s medicamento/s con los mismos principios activos y para la misma vía de administración.",
    7: "Se puede solicitar como medicamento extranjero.",
    8: "Se recomienda restringir su prescripción reservándolo para casos en que no exista una alternativa apropiada.",
    9: "El titular de autorización de comercialización está realizando una distribución controlada al existir unidades limitadas.",
  };

  // Registros a mano: cubren las 6 combinaciones de la tabla 7.12 de DISENO.md
  const registros = [
    { cn: "900001", nombre: "SIMULADO ACTIVO Y VENCIDO 500 mg comprimidos", tipo_problema: 5,
      fecha_inicio: "2026-09-03", fecha_fin: "2026-11-05", estado: "activo", vencido: true,
      observaciones: "Problema de fabricación. La fecha de fin prevista ya pasó, pero la AEMPS lo mantiene activo.",
      actualizado_en: "2026-11-13T09:30:00Z" },
    { cn: "900002", nombre: "SIMULADO ACTIVO CON FIN FUTURO 20 mg cápsulas", tipo_problema: 6,
      fecha_inicio: "2026-11-12", fecha_fin: "2026-11-26", estado: "activo", vencido: false,
      observaciones: "Existe otro medicamento con el mismo principio activo.", actualizado_en: "2026-11-13T09:30:00Z" },
    { cn: "900003", nombre: "SIMULADO ACTIVO SIN FECHA DE FIN 10 mg", tipo_problema: 5,
      fecha_inicio: "2026-11-11", fecha_fin: null, estado: "activo", vencido: false,
      observaciones: "", actualizado_en: "2026-11-13T09:30:00Z" },
    { cn: "900004", nombre: "SIMULADO RESUELTO CON FIN FUTURO 5 mg", tipo_problema: 3,
      fecha_inicio: "2026-10-01", fecha_fin: "2026-12-01", estado: "resuelto", vencido: false,
      observaciones: "Suministro normalizado.", actualizado_en: "2026-11-13T09:30:00Z" },
    { cn: "900005", nombre: "SIMULADO RESUELTO SIN FECHA DE FIN 1 mg", tipo_problema: 7,
      fecha_inicio: "2026-10-02", fecha_fin: null, estado: "resuelto", vencido: false,
      observaciones: "Suministro normalizado.", actualizado_en: "2026-11-13T09:30:00Z" },
    { cn: "900006", nombre: "SIMULADO RESUELTO CON FIN PASADO (sin etiqueta Vencido) 2 mg", tipo_problema: 4,
      fecha_inicio: "2026-08-01", fecha_fin: "2026-09-30", estado: "resuelto", vencido: true,
      observaciones: "Suministro normalizado.", actualizado_en: "2026-11-13T09:30:00Z" },
    // Prueba de seguridad: HTML en los datos. Debe verse como TEXTO, sin ejecutarse.
    { cn: "900007", nombre: "SIMULADO XSS <img src=x onerror=alert('xss')> <b>negrita</b>", tipo_problema: 5,
      fecha_inicio: "2026-11-01", fecha_fin: null, estado: "activo", vencido: false,
      observaciones: "<script>alert('xss')</script> & <i>cursiva</i>", actualizado_en: "2026-11-13T09:30:00Z" },
  ];
  // Casos nuevos de tipo: sin texto (10, 11, 12) y todos los tipos con texto
  const nuevos = [
    { cn: "900010", tipo: 10, nombre: "SIMULADO TIPO 10 SIN TEXTO 50 mg" },
    { cn: "900011", tipo: 11, nombre: "SIMULADO TIPO 11 SIN TEXTO 25 mg" },
    { cn: "900012", tipo: 12, nombre: "SIMULADO TIPO 12 SIN TEXTO 75 mg" },
    { cn: "900013", tipo: 1, nombre: "SIMULADO TIPO 1 (nota informativa) 30 mg" },
    { cn: "900014", tipo: 2, nombre: "SIMULADO TIPO 2 (solo hospitales) 40 mg" },
    { cn: "900015", tipo: 8, nombre: "SIMULADO TIPO 8 (texto largo) 60 mg" },
    { cn: "900016", tipo: 9, nombre: "SIMULADO TIPO 9 (texto largo) 80 mg" },
    // Backend sin actualizar: la respuesta NO trae el campo tipo_texto (la web debe tratarlo como null)
    { cn: "900017", tipo: 5, nombre: "SIMULADO SIN CAMPO tipo_texto (backend antiguo) 15 mg", sinCampo: true },
  ];
  for (const n of nuevos) {
    const r = { cn: n.cn, nombre: n.nombre, tipo_problema: n.tipo, fecha_inicio: "2026-11-10", fecha_fin: null,
      estado: "activo", vencido: false, observaciones: "Caso de prueba del tipo de problema.",
      actualizado_en: "2026-11-13T09:30:00Z" };
    if (n.sinCampo) r.__sinCampo = true;
    registros.push(r);
  }
  // Relleno para probar la paginación (45 registros activos más)
  for (let i = 1; i <= 45; i++) {
    registros.push({
      cn: String(910000 + i), nombre: `SIMULADO RELLENO ${String(i).padStart(2, "0")} 100 mg`, tipo_problema: 5,
      fecha_inicio: "2026-10-15", fecha_fin: i % 3 === 0 ? null : "2026-12-20", estado: "activo", vencido: false,
      observaciones: "Relleno para probar la paginación.", actualizado_en: "2026-11-13T09:30:00Z",
    });
  }

  // Añade tipo_texto a cada registro como lo haría la API: texto oficial (1 a 9) o null.
  // Los registros marcados con __sinCampo se devuelven SIN el campo (backend antiguo).
  const conTipoTexto = (r) => {
    const copia = { ...r };
    delete copia.__sinCampo;
    if (!r.__sinCampo) copia.tipo_texto = TEXTOS_TIPO[r.tipo_problema] ?? null;
    return copia;
  };

  const json = (estado, cuerpo) => new Response(JSON.stringify(cuerpo), {
    status: estado, headers: { "Content-Type": "application/json" },
  });

  const sinTildes = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  /* ---------- Asistente: POST /api/chat simulado ---------- */

  // Datos de EJEMPLO tomados de las "Conversaciones de ejemplo" de docs/API.md (no son la base real)
  const IBUPROFENO = [
    { cn: "656012", nombre: "IBUPROFENO CINFA 20 MG/ML SUSPENSIÓN ORAL EFG 1 frasco de 200 ml", inicio: "11/09/2026", fin: "15/01/2027", tipo: 5 },
    { cn: "660009", nombre: "IBUPROFENO (ARGININA) CODRAMOL 600 mg GRANULADO PARA SOLUCION ORAL EFG , 40 sobres", inicio: "05/03/2026", fin: null, tipo: 5 },
    { cn: "660695", nombre: "IBUPROFENO (ARGININA) FARMALID 600 mg GRANULADO PARA SOLUCION ORAL EFG , 40 sobres", inicio: "05/03/2026", fin: null, tipo: 5 },
    { cn: "654666", nombre: "IBUPROFENO KERN PHARMA 200 mg GRANULADO EFERVESCENTE EFG , 20 sobres", inicio: "07/11/2025", fin: null, tipo: 5 },
  ];
  const AMOXICILINA = [
    { cn: "725921", nombre: "AMOXICILINA/ACIDO CLAVULANICO PENSA PHARMA 875 MG/125 MG COMPRIMIDOS RECUBIERTOS CON PELICULA EFG, 30 comprimidos", inicio: "30/10/2026", fin: "30/10/2027", tipo: 6 },
  ];
  const PARACETAMOL = [
    { cn: "661219", nombre: "PARACETAMOL QUALIGEN 1g COMPRIMIDOS EFERVESCENTES EFG, 1 tubo de 20 comprimidos", inicio: "13/08/2026", fin: null, tipo: 5 },
  ];
  const SIN_INFO = { respuesta: "No tengo información sobre esto", fuentes: [], encontrado: false };

  /** dd/mm/aaaa -> aaaa-mm-dd (el detalle de la API usa ISO) */
  const aIso = (f) => (f ? f.split("/").reverse().join("-") : null);
  function detalleDeEjemploChat(cn) {
    const m = [...IBUPROFENO, ...AMOXICILINA, ...PARACETAMOL].find((x) => x.cn === cn);
    if (!m) return null;
    return { cn: m.cn, nombre: m.nombre, tipo_problema: m.tipo, tipo_texto: TEXTOS_TIPO[m.tipo], fecha_inicio: aIso(m.inicio),
      fecha_fin: aIso(m.fin), estado: "activo", vencido: false, observaciones: "Medicamento de ejemplo del asistente simulado.",
      actualizado_en: "2026-11-13T09:30:00Z" };
  }

  const fuentesDe = (lista) => lista.map((m) => ({ cn: m.cn, nombre: m.nombre }));
  const hasta = (m) => (m.fin ? `hasta ${m.fin}` : "sin fecha de fin prevista");
  const linea = (m) => `- ${m.nombre} (cn ${m.cn}): problema activo desde ${m.inicio}, ${hasta(m)}.`;

  /** Respuesta de ejemplo según palabras clave (no es el motor real: solo imita su forma). */
  function datosChat(q) {
    // Trucos de prueba
    if (q.includes("xss")) {
      return { respuesta: "Prueba <b>negrita</b> y <img src=x onerror=alert('xss')> y <script>alert('xss')</script> https://ejemplo.com/peligro",
        fuentes: [{ cn: "900007", nombre: "SIMULADO XSS <img src=x onerror=alert('xss')> <b>negrita</b>" }], encontrado: true };
    }
    if (q.includes("muchas") || q.includes("cinco")) {
      const n = q.includes("muchas") ? 8 : 5; // el contrato real da como máximo 5: 8 es solo para probar el desplegable
      const lista = Array.from({ length: n }, (_, i) => ({
        cn: String(910001 + i), nombre: `SIMULADO RELLENO ${String(i + 1).padStart(2, "0")} 100 mg`,
        inicio: "15/10/2026", fin: null, tipo: 5,
      }));
      return { respuesta: `Hay ${n} medicamentos con problema de suministro activo que coinciden:\n${lista.map(linea).join("\n")}`,
        fuentes: fuentesDe(lista), encontrado: true };
    }

    // Fuera de alcance: consejo médico, dosis, etc. (la API real responde siempre la frase exacta)
    if (/dosis|tomar|puedo|embarazo|dolor|fiebre|precio|comprar/.test(q)) return SIN_INFO;

    if (q.includes("cuantos")) return { respuesta: "Ahora mismo hay 922 problemas de suministro activos.", fuentes: [], encontrado: true };
    if (q.includes("vencid")) {
      const v = registros[0]; // SIMULADO ACTIVO Y VENCIDO (cn 900001)
      return { respuesta: `Hay 1 problemas activos con la fecha de fin ya pasada:\n- ${v.nombre} (cn ${v.cn}): problema activo desde 03/09/2026, hasta 05/11/2026. La fecha de fin prevista ya pasó.`,
        fuentes: [{ cn: v.cn, nombre: v.nombre }], encontrado: true };
    }

    // Medicamento
    let meds = null;
    if (q.includes("ibuprofen")) meds = q.includes("cinfa") ? [IBUPROFENO[0]] : IBUPROFENO;
    else if (q.includes("amoxicilin")) meds = AMOXICILINA;
    else if (q.includes("paracetamol")) meds = PARACETAMOL;
    if (!meds) return SIN_INFO;

    const fuentes = fuentesDe(meds);
    if (meds.length > 1) {
      return { respuesta: `Sí, hay ${meds.length} medicamentos con problema de suministro activo que coinciden:\n${meds.map(linea).join("\n")}`,
        fuentes, encontrado: true };
    }
    const m = meds[0];
    let respuesta;
    if (q.includes("desde cuando")) respuesta = `El problema de ${m.nombre} (cn ${m.cn}) empezó el ${m.inicio}.`;
    else if (q.includes("hasta cuando")) respuesta = m.fin
      ? `La fecha de fin prevista para ${m.nombre} (cn ${m.cn}) es ${m.fin}.`
      : `${m.nombre} (cn ${m.cn}) no tiene fecha de fin prevista.`;
    else if (q.includes("significa") || q.includes("tipo")) respuesta = `${m.nombre} (cn ${m.cn}): tipo de problema ${m.tipo}. Significado oficial de la AEMPS: ${TEXTOS_TIPO[m.tipo]}`;
    else respuesta = `${m.nombre} (cn ${m.cn}) tiene un problema de suministro activo. Desde ${m.inicio} ${hasta(m)}.`;
    return { respuesta, fuentes, encontrado: true };
  }

  /** Espera `ms` milisegundos, pero se corta con AbortError si la petición se cancela (como fetch). */
  function pausa(ms, signal) {
    return new Promise((resolver, rechazar) => {
      const cancelada = () => { const e = new Error("Aborted"); e.name = "AbortError"; return e; };
      if (signal && signal.aborted) { rechazar(cancelada()); return; }
      const reloj = setTimeout(resolver, ms);
      if (signal) signal.addEventListener("abort", () => { clearTimeout(reloj); rechazar(cancelada()); }, { once: true });
    });
  }

  async function responderChat(opc) {
    const q = sinTildes(String((opc.cuerpo && opc.cuerpo.mensaje) || ""));
    // Lentitud para ver "Esto está tardando..." (8 s) y el corte (20 s)
    await pausa(q.includes("muylento") ? 30000 : q.includes("lento") ? 10000 : 700, opc.signal);

    if (q.includes("sinred")) throw new TypeError("Failed to fetch");
    if (q.includes("error500")) return json(500, { detail: "Error interno del servidor" });
    if (q.includes("error503")) return json(503, { detail: "Base de datos no disponible. Ejecuta primero la importación." });
    if (q.includes("error422")) return json(422, { detail: [{ loc: ["body", "mensaje"], msg: "inválido", type: "string_too_short" }] });
    if (q.includes("error413")) return json(413, { detail: "La petición es demasiado grande" });
    if (q.includes("error429sinheader")) return json(429, { detail: "Demasiadas preguntas. Espera unos segundos e inténtalo de nuevo." });
    if (q.includes("error429")) {
      return new Response(JSON.stringify({ detail: "Demasiadas preguntas. Espera unos segundos e inténtalo de nuevo." }), {
        status: 429, headers: { "Content-Type": "application/json", "Retry-After": "8" },
      });
    }
    if (q.includes("formarara")) return json(200, { texto: "esto no cumple el contrato" });
    return json(200, datosChat(q));
  }

  // Devuelve un objeto Response, igual que fetch (o lanza TypeError = "sin red").
  // `opc` solo lo usa el chat: { metodo: "POST", cuerpo: {mensaje}, signal }
  window.AEMPS_SIMULADO = {
    registros,
    async responder(ruta, p, opc) {
      if (ruta === "/api/chat") return responderChat(opc || {});
      await new Promise((r) => setTimeout(r, 400)); // pausa para poder ver el estado "Cargando"

      if (ruta === "/api/salud") {
        return json(200, { estado: "ok", total_registros: registros.length, ultima_importacion: "2026-11-13T09:30:00Z" });
      }

      const detalle = /^\/api\/problemas\/(.+)$/.exec(ruta);
      if (detalle) {
        const cn = decodeURIComponent(detalle[1]);
        if (cn === "500000") return json(500, { detail: "Error interno del servidor" });
        if (cn === "503000") return json(503, { detail: "Base de datos no disponible. Ejecuta primero la importación." });
        // También existen (solo en el detalle, no en el listado) los medicamentos de ejemplo del asistente,
        // para que "Ver detalle" desde una fuente del chat abra una ficha y no un 404
        const r = registros.find((x) => x.cn === cn) || detalleDeEjemploChat(cn);
        return r ? json(200, conTipoTexto(r)) : json(404, { detail: `No existe ningún problema de suministro con cn ${cn}` });
      }

      if (ruta === "/api/problemas") {
        const q = sinTildes(p.q || "");
        if (q === "sinred") throw new TypeError("Failed to fetch");
        if (q === "error500") return json(500, { detail: "Error interno del servidor" });
        if (q === "error503") return json(503, { detail: "Base de datos no disponible. Ejecuta primero la importación." });
        if (q === "error422") return json(422, { detail: [{ loc: ["query", "pagina"], msg: "inválido", type: "value_error" }] });

        let lista = registros.filter((r) => {
          if ((p.estado || "activo") !== "todos" && r.estado !== (p.estado || "activo")) return false;
          // Igual que la API v1.1: ocultar_vencidos quita vencido=true sea cual sea el estado
          if (p.ocultar_vencidos === "true" && r.vencido) return false;
          if (q && !sinTildes(r.nombre).includes(q) && !r.cn.includes(q)) return false;
          return true;
        });
        const orden = p.orden || "fecha_inicio_desc";
        lista.sort((a, b) => {
          const c = orden === "nombre" ? a.nombre.localeCompare(b.nombre)
            : orden === "fecha_inicio_asc" ? a.fecha_inicio.localeCompare(b.fecha_inicio)
            : b.fecha_inicio.localeCompare(a.fecha_inicio);
          return c || a.cn.localeCompare(b.cn);
        });
        const tamanio = Number(p.tamanio) || 20;
        const pagina = Number(p.pagina) || 1;
        const resultados = lista.slice((pagina - 1) * tamanio, pagina * tamanio).map((r) => {
          const copia = conTipoTexto(r); delete copia.actualizado_en; return copia; // el listado no lleva actualizado_en
        });
        return json(200, { total: lista.length, pagina, tamanio, total_paginas: Math.ceil(lista.length / tamanio), resultados });
      }
      return json(404, { detail: "Ruta no encontrada" });
    },
  };
})();
