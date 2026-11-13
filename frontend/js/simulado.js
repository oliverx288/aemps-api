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

  // Devuelve un objeto Response, igual que fetch (o lanza TypeError = "sin red")
  window.AEMPS_SIMULADO = {
    registros,
    async responder(ruta, p) {
      await new Promise((r) => setTimeout(r, 400)); // pausa para poder ver el estado "Cargando"

      if (ruta === "/api/salud") {
        return json(200, { estado: "ok", total_registros: registros.length, ultima_importacion: "2026-11-13T09:30:00Z" });
      }

      const detalle = /^\/api\/problemas\/(.+)$/.exec(ruta);
      if (detalle) {
        const cn = decodeURIComponent(detalle[1]);
        if (cn === "500000") return json(500, { detail: "Error interno del servidor" });
        if (cn === "503000") return json(503, { detail: "Base de datos no disponible. Ejecuta primero la importación." });
        const r = registros.find((x) => x.cn === cn);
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
