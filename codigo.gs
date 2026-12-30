// =========================================================================
// TOTAL NOTE v3.0 — Backend Completo Google Apps Script
// Compatible con todas las hojas existentes + nuevo módulo "Por_Cobrar"
// =========================================================================

const ZONA_HORARIA = "America/Asuncion";
const CARPETA_FOTOS_ID = "109OR0RCnxK5qmPz0phgkEQVEcmkzdJoB";

/**
 * Obtiene o crea la hoja "Por_Cobrar" con sus encabezados si no existe.
 */
/**
 * Guarda una imagen base64 en alta calidad dentro de Google Drive (carpeta TotalNote_Fotos)
 * y devuelve una URL directa nítida para mostrar en la app sin límite de celda de Sheets.
 */
function guardarFotoEnDrive(miniaturaData, nombreBase) {
  let raw = String(miniaturaData || "").trim();
  if (!raw) return "";
  // Si ya es una URL (ej. editó sin cambiar la foto), la conservamos intacta
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;

  if (raw.startsWith("data:image/")) {
    let match = raw.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return "";
    let mimeType = match[1];
    let ext = mimeType.includes("png") ? "png" : (mimeType.includes("webp") ? "webp" : "jpg");
    let bytes = Utilities.base64Decode(match[2]);
    let limpio = String(nombreBase || "articulo").replace(/[^a-zA-Z0-9_-]/g, "_").substring(0, 40);
    let fileName = `TN_${limpio}_${new Date().getTime()}.${ext}`;
    let blob = Utilities.newBlob(bytes, mimeType, fileName);

    let folder = DriveApp.getFolderById(CARPETA_FOTOS_ID);
    let file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return `https://drive.google.com/thumbnail?id=${file.getId()}&sz=w1000`;
  }

  return "";
}


/**
 * Ejecutá esta función UNA SOLA VEZ desde el editor de Apps Script
 * para autorizar el permiso de Google Drive sobre tu carpeta de Total Note.
 */
function autorizarDrive() {
  const carpeta = DriveApp.getFolderById(CARPETA_FOTOS_ID);
  Logger.log("OK — Carpeta autorizada: " + carpeta.getName());
}

function obtenerHojaPorCobrar(ss) {
  let hoja = ss.getSheetByName("Por_Cobrar");
  if (!hoja) {
    hoja = ss.insertSheet("Por_Cobrar");
    hoja.appendRow([
      "ID",
      "Fecha_Origen",
      "Cliente",
      "Concepto",
      "Monto_Total",
      "Monto_Cobrado",
      "Fecha_Estimada",
      "Estado",
      "Nota",
      "Origen"
    ]);
    hoja.getRange(1, 1, 1, 10).setFontWeight("bold");
  } else {
    if (!hoja.getRange(1, 10).getValue()) {
      hoja.getRange(1, 10).setValue("Origen").setFontWeight("bold");
    }
    if (hoja.getRange(1, 3).getValue() === "Persona") {
      hoja.getRange(1, 3).setValue("Cliente").setFontWeight("bold");
    }
  }
  return hoja;
}

/**
 * Limpia todas las filas de datos (mantiene encabezados en fila 1) para empezar en 0.
 * También podés ejecutarla directo desde el editor de Google Apps Script.
 */
function reiniciarPlanillaACero() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const nombres = ["Caja_General", "Inventario", "Taller", "Deudas_Suscripciones", "Por_Cobrar"];
  nombres.forEach(nombre => {
    const hoja = ss.getSheetByName(nombre);
    if (hoja && hoja.getLastRow() > 1) {
      hoja.deleteRows(2, hoja.getLastRow() - 1);
    }
  });
}

function crearRegistroPorCobrar(ss, fechaHoy, idUnico, cliente, concepto, montoTotal, pagoInicial, fechaEstimada, nota, origen, metodo) {
  const hojaCob = obtenerHojaPorCobrar(ss);
  const total = parseFloat(montoTotal) || 0;
  const inicial = Math.min(total, Math.max(0, parseFloat(pagoInicial) || 0));
  const estado = (inicial >= total && total > 0) ? "Cobrado" : (inicial > 0 ? "Parcial" : "Pendiente");
  const fechaEst = fechaEstimada ? "'" + String(fechaEstimada).trim() : "";

  hojaCob.appendRow([
    "COB-" + idUnico,
    fechaHoy,
    cliente,
    concepto,
    total,
    inicial,
    fechaEst,
    estado,
    nota || "",
    origen || "Otro"
  ]);

  if (inicial > 0) {
    ss.getSheetByName("Caja_General").appendRow([
      "TX-SEA-" + idUnico,
      fechaHoy,
      "Ingreso",
      origen || "Por Cobrar",
      `${cliente} - ${concepto} (Pago inicial / seña)`,
      inicial,
      metodo || "Efectivo"
    ]);
  }
}

/**
 * Normaliza fechas provenientes de Google Sheets (Date o texto) a DD/MM/YYYY
 */
function formatearFechaCelda(fechaCelda) {
  let fechaTx = null;
  let fechaStr = "";

  if (fechaCelda instanceof Date) {
    fechaTx = fechaCelda;
    let d = fechaTx.getDate().toString().padStart(2, '0');
    let m = (fechaTx.getMonth() + 1).toString().padStart(2, '0');
    fechaStr = `${d}/${m}/${fechaTx.getFullYear()}`;
  } else if (fechaCelda) {
    let strLimpio = String(fechaCelda).trim().split(",")[0].split(" ")[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(strLimpio)) {
      let [anioS, mesS, diaS] = strLimpio.split("-");
      let anio = parseInt(anioS, 10);
      let mes = parseInt(mesS, 10) - 1;
      let dia = parseInt(diaS, 10);
      fechaTx = new Date(anio, mes, dia);
      fechaStr = `${diaS}/${mesS}/${anioS}`;
    } else {
      let partes = strLimpio.includes("/") ? strLimpio.split("/") : strLimpio.split("-");
      if (partes.length >= 3) {
        let dia = parseInt(partes[0], 10);
        let mes = parseInt(partes[1], 10) - 1;
        let anio = parseInt(partes[2].substring(0, 4), 10);
        if (!isNaN(dia) && !isNaN(mes) && !isNaN(anio)) {
          fechaTx = new Date(anio, mes, dia);
          fechaStr = `${dia.toString().padStart(2, '0')}/${(mes + 1).toString().padStart(2, '0')}/${anio}`;
        }
      }
    }
  }
  return { fechaTx: fechaTx, fechaStr: fechaStr || "Sin fecha" };
}

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const hoy = new Date();
    const hoySoloFecha = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const mesActual = hoy.getMonth();
    const anioActual = hoy.getFullYear();

    let dashboard = {
      saldoCaja: 0,
      ingresosMes: 0,
      egresosMes: 0,
      capitalInventario: 0,
      proyeccionTaller: 0,
      totalPorCobrar: 0,
      totalCobradoHistorico: 0,
      stockBajo: [],
      alertasDeuda: [],
      alertasPorCobrar: [],
      productosStock: [],
      listaInventario: [],
      listaTaller: [],
      listaDeudas: [],
      listaCaja: [],
      listaPorCobrar: [],
      gastosDashboard: []
    };

    let pagosMesAcreedores = new Set();

    // ---------------------------------------------------------
    // 1. CAJA GENERAL
    // ---------------------------------------------------------
    const hojaCaja = ss.getSheetByName("Caja_General");
    if (hojaCaja) {
      const dataCaja = hojaCaja.getDataRange().getValues();
      for (let i = dataCaja.length - 1; i > 0; i--) {
        let filaMonto = parseFloat(dataCaja[i][5]) || 0;
        let tipo = dataCaja[i][2];
        let categoria = dataCaja[i][3] || "Otros";
        let concepto = dataCaja[i][4] || "";
        let metodo = dataCaja[i][6] || "Efectivo";

        let { fechaTx, fechaStr } = formatearFechaCelda(dataCaja[i][1]);

        let esMesActual = false;
        if (fechaTx && !isNaN(fechaTx.getTime())) {
          esMesActual = (fechaTx.getMonth() === mesActual && fechaTx.getFullYear() === anioActual);
        }

        if (tipo === "Ingreso") {
          dashboard.saldoCaja += filaMonto;
          if (esMesActual) dashboard.ingresosMes += filaMonto;
        }

        if (tipo === "Egreso") {
          dashboard.saldoCaja -= filaMonto;
          if (esMesActual) {
            dashboard.egresosMes += filaMonto;
            if (concepto) pagosMesAcreedores.add(concepto.toString().trim().toLowerCase());
          }
        }

        dashboard.listaCaja.push({
          id: dataCaja[i][0] || "",
          fecha: fechaStr,
          tipo: tipo,
          categoria: categoria,
          concepto: concepto,
          monto: filaMonto,
          metodo: metodo
        });
      }
    }

    // ---------------------------------------------------------
    // 2. INVENTARIO
    // ---------------------------------------------------------
    const hojaInv = ss.getSheetByName("Inventario");
    if (hojaInv) {
      const dataInv = hojaInv.getDataRange().getValues();
      for (let i = 1; i < dataInv.length; i++) {
        let id = dataInv[i][0], tipo = dataInv[i][1], desc = dataInv[i][2];
        let costo = parseFloat(dataInv[i][3]) || 0, precio = parseFloat(dataInv[i][4]) || 0;
        let stock = parseInt(dataInv[i][5], 10) || 0;
        let min = (dataInv[i][6] === "" || dataInv[i][6] == null) ? 0 : parseInt(dataInv[i][6], 10);
        let miniatura = dataInv[i][7] ? String(dataInv[i][7]).trim() : "";

        dashboard.capitalInventario += (costo * stock);
        if (stock > 0) dashboard.productosStock.push({ id: id, nombre: desc, precio: precio, stock: stock, miniatura: miniatura });
        if (stock <= min && min > 0) dashboard.stockBajo.push(`Quedan ${stock} u. de ${desc}`);
        dashboard.listaInventario.push({ id: id, tipo: tipo, desc: desc, costo: costo, precio: precio, stock: stock, minimo: min, miniatura: miniatura });
      }
    }

    // ---------------------------------------------------------
    // 3. TALLER
    // ---------------------------------------------------------
    const hojaTaller = ss.getSheetByName("Taller");
    if (hojaTaller) {
      const dataTaller = hojaTaller.getDataRange().getValues();
      for (let i = 1; i < dataTaller.length; i++) {
        let idOrd = dataTaller[i][0], cliente = dataTaller[i][2], equipo = dataTaller[i][3];
        let falla = dataTaller[i][4], estado = dataTaller[i][5], precio = parseFloat(dataTaller[i][7]) || 0;
        if (estado !== "Entregado") {
          dashboard.proyeccionTaller += precio;
          dashboard.listaTaller.push({ id: idOrd, cliente: cliente, equipo: equipo, falla: falla, estado: estado, presupuesto: precio });
        }
      }
    }

    // ---------------------------------------------------------
    // 4. DEUDAS Y SUSCRIPCIONES
    // ---------------------------------------------------------
    const hojaDeudas = ss.getSheetByName("Deudas_Suscripciones");
    if (hojaDeudas) {
      const dataDeudas = hojaDeudas.getDataRange().getValues();
      let mesStr = (mesActual + 1).toString().padStart(2, '0');
      let marcaMesActual = mesStr + "-" + anioActual;

      for (let i = 1; i < dataDeudas.length; i++) {
        let estado = dataDeudas[i][6];
        if (estado !== "Pagado") {
          let acreedor = dataDeudas[i][0] ? dataDeudas[i][0].toString().trim() : "";
          let diaVenc = parseInt(dataDeudas[i][5], 10) || 1;
          let fechaVenc = new Date(hoy.getFullYear(), hoy.getMonth(), diaVenc);
          let difDias = Math.ceil((fechaVenc.getTime() - hoySoloFecha.getTime()) / (1000 * 3600 * 24));
          let cuotas = dataDeudas[i][4] ? `Cuota ${dataDeudas[i][3]}/${dataDeudas[i][4]}` : "Mensual";
          let montoDeuda = parseFloat(dataDeudas[i][2]) || 0;

          let rawCol8 = dataDeudas[i][7];
          let ultimoMesPagadoCol = "";

          if (rawCol8 instanceof Date) {
            let m = (rawCol8.getMonth() + 1).toString().padStart(2, '0');
            ultimoMesPagadoCol = m + "-" + rawCol8.getFullYear();
          } else if (rawCol8) {
            ultimoMesPagadoCol = rawCol8.toString().trim();
            if (ultimoMesPagadoCol.length === 6) ultimoMesPagadoCol = "0" + ultimoMesPagadoCol;
          }

          let pagadoEsteMes = (ultimoMesPagadoCol === marcaMesActual) || pagosMesAcreedores.has(acreedor.toLowerCase());

          dashboard.listaDeudas.push({
            fila: i + 1,
            acreedor: acreedor,
            cuotaInfo: cuotas,
            monto: montoDeuda,
            venceEn: difDias,
            montoTotal: dataDeudas[i][1] || "",
            montoCuota: dataDeudas[i][2] || "",
            cuotaActual: dataDeudas[i][3] || "",
            cuotasTotales: dataDeudas[i][4] || "",
            diaVenc: dataDeudas[i][5] || 1,
            pagadoEsteMes: pagadoEsteMes
          });

          if (!pagadoEsteMes && difDias <= 5 && difDias >= -15) {
            dashboard.alertasDeuda.push({
              acreedor: acreedor,
              cuotaInfo: cuotas,
              monto: montoDeuda,
              diasFaltantes: difDias
            });
          }
        }
      }
    }

    // ---------------------------------------------------------
    // 5. POR COBRAR (NUEVO MÓDULO)
    // ---------------------------------------------------------
    const hojaCobrar = obtenerHojaPorCobrar(ss);
    if (hojaCobrar) {
      const dataCobrar = hojaCobrar.getDataRange().getValues();
      for (let i = dataCobrar.length - 1; i > 0; i--) {
        let id = dataCobrar[i][0];
        if (!id) continue;

        let { fechaStr } = formatearFechaCelda(dataCobrar[i][1]);
        let persona = dataCobrar[i][2] ? String(dataCobrar[i][2]).trim() : "";
        let concepto = dataCobrar[i][3] ? String(dataCobrar[i][3]).trim() : "";
        let montoTotal = parseFloat(dataCobrar[i][4]) || 0;
        let montoCobrado = parseFloat(dataCobrar[i][5]) || 0;
        let saldoPendiente = Math.max(0, montoTotal - montoCobrado);

        let fechaEstRaw = dataCobrar[i][6];
        let fechaEstISO = "";
        let fechaEstStr = "";
        let diasParaCobro = null;

        if (fechaEstRaw instanceof Date && !isNaN(fechaEstRaw.getTime())) {
          let y = fechaEstRaw.getFullYear();
          let m = (fechaEstRaw.getMonth() + 1).toString().padStart(2, '0');
          let d = fechaEstRaw.getDate().toString().padStart(2, '0');
          fechaEstISO = `${y}-${m}-${d}`;
          fechaEstStr = `${d}/${m}/${y}`;
          diasParaCobro = Math.ceil((new Date(y, fechaEstRaw.getMonth(), fechaEstRaw.getDate()).getTime() - hoySoloFecha.getTime()) / (1000 * 3600 * 24));
        } else if (fechaEstRaw) {
          let s = String(fechaEstRaw).trim();
          let info = formatearFechaCelda(s);
          if (info.fechaTx && !isNaN(info.fechaTx.getTime())) {
            let y = info.fechaTx.getFullYear();
            let m = (info.fechaTx.getMonth() + 1).toString().padStart(2, '0');
            let d = info.fechaTx.getDate().toString().padStart(2, '0');
            fechaEstISO = `${y}-${m}-${d}`;
            fechaEstStr = `${d}/${m}/${y}`;
            diasParaCobro = Math.ceil((info.fechaTx.getTime() - hoySoloFecha.getTime()) / (1000 * 3600 * 24));
          }
        }

        let estado = dataCobrar[i][7] ? String(dataCobrar[i][7]).trim() : "";
        if (saldoPendiente <= 0 && montoTotal > 0) estado = "Cobrado";
        else if (montoCobrado > 0 && saldoPendiente > 0) estado = "Parcial";
        else if (!estado) estado = "Pendiente";

        let nota = dataCobrar[i][8] ? String(dataCobrar[i][8]).trim() : "";
        let origen = dataCobrar[i][9] ? String(dataCobrar[i][9]).trim() : "Otro";

        dashboard.totalCobradoHistorico += montoCobrado;
        if (estado !== "Cobrado") {
          dashboard.totalPorCobrar += saldoPendiente;
          if (diasParaCobro !== null && diasParaCobro <= 5) {
            dashboard.alertasPorCobrar.push({
              id: id,
              persona: persona,
              concepto: concepto,
              saldoPendiente: saldoPendiente,
              diasFaltantes: diasParaCobro,
              fechaEstimada: fechaEstStr
            });
          }
        }

        dashboard.listaPorCobrar.push({
          id: id,
          fecha: fechaStr,
          persona: persona,
          concepto: concepto,
          montoTotal: montoTotal,
          montoCobrado: montoCobrado,
          saldoPendiente: saldoPendiente,
          fechaEstimada: fechaEstISO,
          fechaEstimadaStr: fechaEstStr,
          diasParaCobro: diasParaCobro,
          estado: estado,
          nota: nota,
          origen: origen
        });
      }
    }

    return ContentService.createTextOutput(JSON.stringify(dashboard))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ "error": error.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let p = JSON.parse(e.postData.contents);

    let fechaHoy = Utilities.formatDate(new Date(), ZONA_HORARIA, "dd/MM/yyyy HH:mm:ss");
    let idUnico = Math.floor(10000 + Math.random() * 89999);

    // --- VENTA (contado o a crédito -> Por Cobrar) ---
    if (p.accion === "venta") {
      let totalVenta = parseFloat(p.total) || 0;
      let cantVenta = parseInt(p.cantidad, 10) || 1;
      let conceptoVenta = cantVenta > 1 ? `${p.producto} (x${cantVenta})` : p.producto;

      if (p.estadoPago === "por_cobrar") {
        let cliente = p.cliente ? String(p.cliente).trim() : "Cliente";
        crearRegistroPorCobrar(
          ss, fechaHoy, idUnico,
          cliente, conceptoVenta, totalVenta,
          p.pagoInicial || 0, p.fechaEstimada || "",
          p.nota || "", "Venta de artículo", p.metodo || "Efectivo"
        );
      } else {
        ss.getSheetByName("Caja_General").appendRow([
          "TX-VEN-" + idUnico, fechaHoy, "Ingreso", "Ventas", conceptoVenta, totalVenta, p.metodo
        ]);
      }

      let hojaInv = ss.getSheetByName("Inventario");
      let dataInv = hojaInv.getDataRange().getValues();
      for (let i = 1; i < dataInv.length; i++) {
        if (dataInv[i][0] == p.idProducto) {
          let nuevoStock = Math.max(0, (parseInt(dataInv[i][5], 10) || 0) - cantVenta);
          hojaInv.getRange(i + 1, 6).setValue(nuevoStock);
          break;
        }
      }
    }

    // --- MOVIMIENTO DE CAJA ---
    else if (p.accion === "caja") {
      ss.getSheetByName("Caja_General").appendRow([
        "TX-" + String(p.tipo).substring(0, 3).toUpperCase() + "-" + idUnico,
        fechaHoy, p.tipo, p.categoria, p.concepto, parseFloat(p.monto) || 0, p.metodo
      ]);
    }

    // --- TALLER ---
    else if (p.accion === "taller") {
      ss.getSheetByName("Taller").appendRow([
        "REP-" + idUnico, fechaHoy, p.cliente, p.equipo, p.falla, "Pendiente", 0, parseFloat(p.presupuesto) || 0
      ]);
    }
    else if (p.accion === "cobrar_taller") {
      let hojaTal = ss.getSheetByName("Taller");
      let dataTal = hojaTal.getDataRange().getValues();
      let clienteTal = p.cliente ? String(p.cliente).trim() : "";
      let equipoTal = p.equipo ? String(p.equipo).trim() : p.concepto;
      let montoFinal = parseFloat(p.montoCobrado) || 0;

      for (let i = 1; i < dataTal.length; i++) {
        if (dataTal[i][0] == p.idOrden) {
          if (!clienteTal) clienteTal = String(dataTal[i][2] || "Cliente").trim();
          if (!p.equipo) equipoTal = String(dataTal[i][3] || p.concepto).trim();
          hojaTal.getRange(i + 1, 6).setValue("Entregado");
          hojaTal.getRange(i + 1, 8).setValue(montoFinal);
          break;
        }
      }

      if (p.estadoPago === "por_cobrar") {
        crearRegistroPorCobrar(
          ss, fechaHoy, idUnico,
          clienteTal || "Cliente", equipoTal || p.concepto, montoFinal,
          p.pagoInicial || 0, p.fechaEstimada || "",
          p.nota || "", "Reparación / Taller", p.metodo || "Efectivo"
        );
      } else {
        ss.getSheetByName("Caja_General").appendRow([
          "TX-TAL-" + idUnico, fechaHoy, "Ingreso", "Servicio Técnico", p.concepto, montoFinal, p.metodo
        ]);
      }
    }
    else if (p.accion === "editar_taller") {
      let hoja = ss.getSheetByName("Taller");
      let data = hoja.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (data[i][0] == p.id) {
          hoja.getRange(i + 1, 3).setValue(p.cliente);
          hoja.getRange(i + 1, 4).setValue(p.equipo);
          hoja.getRange(i + 1, 5).setValue(p.falla);
          hoja.getRange(i + 1, 8).setValue(parseFloat(p.presupuesto) || 0);
          break;
        }
      }
    }

    // --- INVENTARIO ---
    else if (p.accion === "inventario") {
      let hojaInv = ss.getSheetByName("Inventario");
      if (!hojaInv.getRange(1, 8).getValue()) {
        hojaInv.getRange(1, 8).setValue("Miniatura").setFontWeight("bold");
      }
      let costo = parseFloat(p.costo) || 0;
      let stock = parseInt(p.stock, 10) || 0;
      let miniatura = p.miniatura ? guardarFotoEnDrive(p.miniatura, p.descripcion) : "";
      hojaInv.appendRow([
        "PROD-" + idUnico, p.tipo, p.descripcion, costo, parseFloat(p.precio) || 0, stock, parseInt(p.minimo, 10) || 0, miniatura
      ]);
      if (p.registrarGasto) {
        ss.getSheetByName("Caja_General").appendRow([
          "TX-COM-" + idUnico, fechaHoy, "Egreso", "Compra Mercadería", p.descripcion, (costo * stock), p.metodo || "Efectivo"
        ]);
      }
    }
    else if (p.accion === "editar_inventario") {
      let hoja = ss.getSheetByName("Inventario");
      if (!hoja.getRange(1, 8).getValue()) {
        hoja.getRange(1, 8).setValue("Miniatura").setFontWeight("bold");
      }
      let data = hoja.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (data[i][0] == p.id) {
          hoja.getRange(i + 1, 2).setValue(p.tipo);
          hoja.getRange(i + 1, 3).setValue(p.descripcion);
          hoja.getRange(i + 1, 4).setValue(parseFloat(p.costo) || 0);
          hoja.getRange(i + 1, 5).setValue(parseFloat(p.precio) || 0);
          hoja.getRange(i + 1, 6).setValue(parseInt(p.stock, 10) || 0);
          hoja.getRange(i + 1, 7).setValue(parseInt(p.minimo, 10) || 0);
          if (p.miniatura !== undefined) {
            let miniatura = p.miniatura ? guardarFotoEnDrive(p.miniatura, p.descripcion) : "";
            hoja.getRange(i + 1, 8).setValue(miniatura);
          }
          break;
        }
      }
    }

    // --- DEUDAS / OBLIGACIONES ---
    else if (p.accion === "deuda") {
      // Acepta tanto cuotasTotales/diaVenc como cuotaTotal/diaVencimiento (retrocompatibilidad)
      let cuotasTotales = p.cuotasTotales || p.cuotaTotal || "";
      let diaVenc = p.diaVenc || p.diaVencimiento || 1;
      ss.getSheetByName("Deudas_Suscripciones").appendRow([
        p.acreedor,
        p.montoTotal || "",
        p.montoCuota || "",
        p.cuotaActual || "",
        cuotasTotales,
        diaVenc,
        "Pendiente",
        ""
      ]);
    }
    else if (p.accion === "pagar_deuda") {
      let hojaDeudas = ss.getSheetByName("Deudas_Suscripciones");
      let dataDeudas = hojaDeudas.getDataRange().getValues();
      let fila = parseInt(p.fila, 10);
      let idx = fila - 1;

      ss.getSheetByName("Caja_General").appendRow([
        "TX-PAG-" + idUnico, fechaHoy, "Egreso", "Pago Obligación", p.acreedor, parseFloat(p.monto) || 0, p.metodo
      ]);

      let hoyD = new Date();
      let marcaMes = (hoyD.getMonth() + 1).toString().padStart(2, '0') + "-" + hoyD.getFullYear();
      hojaDeudas.getRange(fila, 8).setValue("'" + marcaMes);

      let cuotaActual = parseInt(dataDeudas[idx][3], 10) || 0;
      let cuotaTotal = parseInt(dataDeudas[idx][4], 10) || 0;

      if (cuotaTotal > 0) {
        if (cuotaActual < cuotaTotal) {
          hojaDeudas.getRange(fila, 4).setValue(cuotaActual + 1);
        } else {
          hojaDeudas.getRange(fila, 7).setValue("Pagado");
        }
      }
    }
    else if (p.accion === "editar_deuda") {
      let hoja = ss.getSheetByName("Deudas_Suscripciones");
      let fila = parseInt(p.fila, 10);
      hoja.getRange(fila, 1).setValue(p.acreedor);
      hoja.getRange(fila, 2).setValue(p.montoTotal || "");
      hoja.getRange(fila, 3).setValue(p.montoCuota || "");
      hoja.getRange(fila, 4).setValue(p.cuotaActual || "");
      hoja.getRange(fila, 5).setValue(p.cuotasTotales || "");
      hoja.getRange(fila, 6).setValue(p.diaVenc || 1);
    }

    // --- NUEVO: POR COBRAR ---
    else if (p.accion === "por_cobrar") {
      let cliente = p.persona || p.cliente || "Cliente";
      let origen = p.origen || "Otro";
      let montoTotal = parseFloat(p.montoTotal) || 0;
      crearRegistroPorCobrar(
        ss, fechaHoy, idUnico,
        cliente, p.concepto, montoTotal,
        0, p.fechaEstimada || "",
        p.nota || "", origen, p.metodo || "Efectivo"
      );

      if (p.registrarGasto) {
        ss.getSheetByName("Caja_General").appendRow([
          "TX-ADE-" + idUnico,
          fechaHoy,
          "Egreso",
          "Adelanto / Por Cobrar",
          `${cliente} - ${p.concepto}`,
          montoTotal,
          p.metodo || "Efectivo"
        ]);
      }
    }
    else if (p.accion === "cobrar_por_cobrar") {
      let hojaCob = obtenerHojaPorCobrar(ss);
      let data = hojaCob.getDataRange().getValues();
      let montoCobro = parseFloat(p.montoCobrado) || 0;
      let conceptoCaja = p.conceptoCaja || "Cobro pendiente";

      for (let i = 1; i < data.length; i++) {
        if (data[i][0] == p.id) {
          let total = parseFloat(data[i][4]) || 0;
          let cobradoPrevio = parseFloat(data[i][5]) || 0;
          let nuevoCobrado = cobradoPrevio + montoCobro;
          let nuevoEstado = (nuevoCobrado >= total && total > 0) ? "Cobrado" : "Parcial";

          hojaCob.getRange(i + 1, 6).setValue(nuevoCobrado);
          hojaCob.getRange(i + 1, 8).setValue(nuevoEstado);
          conceptoCaja = `${data[i][2]} - ${data[i][3]}${nuevoEstado === "Parcial" ? " (Pago parcial)" : ""}`;
          break;
        }
      }

      if (montoCobro > 0) {
        ss.getSheetByName("Caja_General").appendRow([
          "TX-COB-" + idUnico,
          fechaHoy,
          "Ingreso",
          "Por Cobrar",
          conceptoCaja,
          montoCobro,
          p.metodo || "Efectivo"
        ]);
      }
    }
    else if (p.accion === "editar_por_cobrar") {
      let hojaCob = obtenerHojaPorCobrar(ss);
      let data = hojaCob.getDataRange().getValues();
      let montoTotal = parseFloat(p.montoTotal) || 0;
      let montoCobrado = parseFloat(p.montoCobrado) || 0;
      let estado = (montoCobrado >= montoTotal && montoTotal > 0)
        ? "Cobrado"
        : (montoCobrado > 0 ? "Parcial" : "Pendiente");
      let fechaEst = p.fechaEstimada ? "'" + String(p.fechaEstimada).trim() : "";

      for (let i = 1; i < data.length; i++) {
        if (data[i][0] == p.id) {
          hojaCob.getRange(i + 1, 3).setValue(p.persona);
          hojaCob.getRange(i + 1, 4).setValue(p.concepto);
          hojaCob.getRange(i + 1, 5).setValue(montoTotal);
          hojaCob.getRange(i + 1, 6).setValue(montoCobrado);
          hojaCob.getRange(i + 1, 7).setValue(fechaEst);
          hojaCob.getRange(i + 1, 8).setValue(estado);
          hojaCob.getRange(i + 1, 9).setValue(p.nota || "");
          if (p.origen !== undefined) hojaCob.getRange(i + 1, 10).setValue(p.origen || "Otro");
          break;
        }
      }
    }
    else if (p.accion === "eliminar_por_cobrar") {
      let hojaCob = obtenerHojaPorCobrar(ss);
      let data = hojaCob.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (data[i][0] == p.id) {
          hojaCob.deleteRow(i + 1);
          break;
        }
      }
    }

    return ContentService.createTextOutput(JSON.stringify({ "exito": true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ "exito": false, "error": error.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
