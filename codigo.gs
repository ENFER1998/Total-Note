function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const hoy = new Date();
    const mesActual = hoy.getMonth();
    const anioActual = hoy.getFullYear();
    
    let dashboard = {
      saldoCaja: 0, ingresosMes: 0, egresosMes: 0, capitalInventario: 0, proyeccionTaller: 0,
      stockBajo: [], alertasDeuda: [], productosStock: [],
      listaInventario: [], listaTaller: [], listaDeudas: [], listaCaja: [], gastosDashboard: []
    };
    
    let desgloseGastos = {};
    let pagosMesAcreedores = new Set();

    const hojaCaja = ss.getSheetByName("Caja_General");
    if (hojaCaja) {
      const dataCaja = hojaCaja.getDataRange().getValues();
      for (let i = dataCaja.length - 1; i > 0; i--) {
        let filaMonto = parseFloat(dataCaja[i][5]) || 0;
        let tipo = dataCaja[i][2];
        let categoria = dataCaja[i][3];
        let concepto = dataCaja[i][4];
        let metodo = dataCaja[i][6] || "Efectivo";

        let fechaCelda = dataCaja[i][1];
        let fechaTx = null;
        let fechaStr = "";

        // SÚPER TRADUCTOR DE FECHAS
        if (fechaCelda instanceof Date) {
          fechaTx = fechaCelda;
          let d = fechaTx.getDate().toString().padStart(2, '0');
          let m = (fechaTx.getMonth() + 1).toString().padStart(2, '0');
          fechaStr = `${d}/${m}/${fechaTx.getFullYear()}`;
        } else if (fechaCelda) {
          // Limpiamos strings como "8/9/2026, 7:00" o "21/09/2026 18:00"
          let strLimpio = String(fechaCelda).trim().split(",")[0].split(" ")[0]; 
          let partes = strLimpio.includes("/") ? strLimpio.split("/") : strLimpio.split("-");
          
          if (partes.length >= 3) {
            let dia = parseInt(partes[0], 10);
            let mes = parseInt(partes[1], 10) - 1; 
            let anio = parseInt(partes[2].substring(0,4), 10);
            fechaTx = new Date(anio, mes, dia);
            // Forzamos formato perfecto para el frontend: DD/MM/YYYY
            fechaStr = `${dia.toString().padStart(2,'0')}/${(mes+1).toString().padStart(2,'0')}/${anio}`;
          } else {
            fechaStr = "Sin fecha";
          }
        }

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

        // Enviamos la transacción con la fecha limpia
        dashboard.listaCaja.push({
          fecha: fechaStr, tipo: tipo, categoria: categoria, concepto: concepto, monto: filaMonto, metodo: metodo
        });
      }
    }
    
    // ... RESTO DEL CÓDIGO ...
    const hojaInv = ss.getSheetByName("Inventario");
    if (hojaInv) {
      const dataInv = hojaInv.getDataRange().getValues();
      for (let i = 1; i < dataInv.length; i++) {
        let id = dataInv[i][0], tipo = dataInv[i][1], desc = dataInv[i][2];
        let costo = parseFloat(dataInv[i][3]) || 0, precio = parseFloat(dataInv[i][4]) || 0;
        let stock = parseInt(dataInv[i][5]) || 0;
        let min = (dataInv[i][6] === "" || dataInv[i][6] == null) ? 0 : parseInt(dataInv[i][6]);
        
        dashboard.capitalInventario += (costo * stock);
        if (stock > 0) dashboard.productosStock.push({ id: id, nombre: desc, precio: precio });
        if (stock <= min && min > 0) dashboard.stockBajo.push(`Quedan ${stock} u. de ${desc}`);
        dashboard.listaInventario.push({ id: id, tipo: tipo, desc: desc, costo: costo, precio: precio, stock: stock, minimo: min });
      }
    }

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

    const hojaDeudas = ss.getSheetByName("Deudas_Suscripciones");
    if (hojaDeudas) {
      const dataDeudas = hojaDeudas.getDataRange().getValues();
      let mesStr = (mesActual + 1).toString().padStart(2, '0');
      let marcaMesActual = mesStr + "-" + anioActual;

      for (let i = 1; i < dataDeudas.length; i++) {
        let estado = dataDeudas[i][6];
        if (estado !== "Pagado") {
          let acreedor = dataDeudas[i][0] ? dataDeudas[i][0].toString().trim() : "";
          let diaVenc = parseInt(dataDeudas[i][5]) || 1;
          let fechaVenc = new Date(hoy.getFullYear(), hoy.getMonth(), diaVenc);
          let difDias = Math.ceil((fechaVenc.getTime() - hoy.getTime()) / (1000 * 3600 * 24));
          let cuotas = dataDeudas[i][4] ? `(Cuota ${dataDeudas[i][3]}/${dataDeudas[i][4]})` : "(Mensual)";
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
            fila: i + 1, acreedor: acreedor, cuotaInfo: cuotas, monto: montoDeuda, venceEn: difDias, 
            montoTotal: dataDeudas[i][1], montoCuota: dataDeudas[i][2], cuotaActual: dataDeudas[i][3], 
            cuotasTotales: dataDeudas[i][4], diaVenc: dataDeudas[i][5], pagadoEsteMes: pagadoEsteMes
          });

          if (!pagadoEsteMes && difDias <= 5 && difDias >= -15) {
            dashboard.alertasDeuda.push({ acreedor: acreedor, cuotaInfo: cuotas, monto: montoDeuda, diasFaltantes: difDias });
          }
        }
      }
    }

    return ContentService.createTextOutput(JSON.stringify(dashboard)).setMimeType(ContentService.MimeType.JSON);
  } catch (error) { return ContentService.createTextOutput(JSON.stringify({"error": error.message})).setMimeType(ContentService.MimeType.JSON); }
}

function doPost(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let p = JSON.parse(e.postData.contents);
    
    // Forzamos un formato de fecha limpio desde el inicio
    let fechaHoy = Utilities.formatDate(new Date(), "America/Asuncion", "dd/MM/yyyy HH:mm:ss");
    let idUnico = Math.floor(Math.random() * 100000);

    if (p.accion === "venta") {
      ss.getSheetByName("Caja_General").appendRow(["TX-VEN-"+idUnico, fechaHoy, "Ingreso", "Ventas", p.producto, p.total, p.metodo]);
      let hojaInv = ss.getSheetByName("Inventario");
      let dataInv = hojaInv.getDataRange().getValues();
      for (let i = 1; i < dataInv.length; i++) {
        if (dataInv[i][0] == p.idProducto) { hojaInv.getRange(i + 1, 6).setValue((parseInt(dataInv[i][5]) || 0) - parseInt(p.cantidad)); break; }
      }
    } 
    else if (p.accion === "caja") ss.getSheetByName("Caja_General").appendRow(["TX-"+p.tipo.substring(0,3)+"-"+idUnico, fechaHoy, p.tipo, p.categoria, p.concepto, p.monto, p.metodo]);
    else if (p.accion === "taller") ss.getSheetByName("Taller").appendRow(["REP-"+idUnico, fechaHoy, p.cliente, p.equipo, p.falla, "Pendiente", 0, p.presupuesto]);
    else if (p.accion === "cobrar_taller") {
      let hojaTal = ss.getSheetByName("Taller");
      let dataTal = hojaTal.getDataRange().getValues();
      for (let i = 1; i < dataTal.length; i++) {
        if (dataTal[i][0] == p.idOrden) { hojaTal.getRange(i + 1, 6).setValue("Entregado"); hojaTal.getRange(i + 1, 8).setValue(p.montoCobrado); break; }
      }
      ss.getSheetByName("Caja_General").appendRow(["TX-TAL-"+idUnico, fechaHoy, "Ingreso", "Servicio Técnico", p.concepto, p.montoCobrado, p.metodo]);
    }
    else if (p.accion === "inventario") {
      ss.getSheetByName("Inventario").appendRow(["PROD-"+idUnico, p.tipo, p.descripcion, p.costo, p.precio, p.stock, p.minimo]);
      if(p.registrarGasto) ss.getSheetByName("Caja_General").appendRow(["TX-COM-"+idUnico, fechaHoy, "Egreso", "Compra Mercadería", p.descripcion, (p.costo * p.stock), "Efectivo"]);
    }
    else if (p.accion === "deuda") ss.getSheetByName("Deudas_Suscripciones").appendRow([p.acreedor, p.montoTotal, p.montoCuota, p.cuotaActual, p.cuotasTotales, p.diaVenc, "Pendiente", ""]);
    
    else if (p.accion === "pagar_deuda") {
      let hojaDeudas = ss.getSheetByName("Deudas_Suscripciones");
      let dataDeudas = hojaDeudas.getDataRange().getValues();
      let fila = parseInt(p.fila); 
      let idx = fila - 1;
      
      ss.getSheetByName("Caja_General").appendRow(["TX-PAG-"+idUnico, fechaHoy, "Egreso", "Pago Obligación", p.acreedor, p.monto, p.metodo]);
      
      let hoyD = new Date();
      let marcaMes = (hoyD.getMonth() + 1).toString().padStart(2, '0') + "-" + hoyD.getFullYear();
      hojaDeudas.getRange(fila, 8).setValue("'" + marcaMes); 
      
      let cuotaActual = parseInt(dataDeudas[idx][3]) || 0;
      let cuotaTotal = parseInt(dataDeudas[idx][4]) || 0;
      
      if (cuotaTotal > 0) { 
        if (cuotaActual < cuotaTotal) {
          hojaDeudas.getRange(fila, 4).setValue(cuotaActual + 1); 
        } else {
          hojaDeudas.getRange(fila, 7).setValue("Pagado"); 
        }
      }
    }
    
    else if (p.accion === "editar_inventario") {
      let hoja = ss.getSheetByName("Inventario"); let data = hoja.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (data[i][0] == p.id) { hoja.getRange(i+1, 2).setValue(p.tipo); hoja.getRange(i+1, 3).setValue(p.descripcion); hoja.getRange(i+1, 4).setValue(p.costo); hoja.getRange(i+1, 5).setValue(p.precio); hoja.getRange(i+1, 6).setValue(p.stock); hoja.getRange(i+1, 7).setValue(p.minimo); break; }
      }
    }
    else if (p.accion === "editar_taller") {
      let hoja = ss.getSheetByName("Taller"); let data = hoja.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (data[i][0] == p.id) { hoja.getRange(i+1, 3).setValue(p.cliente); hoja.getRange(i+1, 4).setValue(p.equipo); hoja.getRange(i+1, 5).setValue(p.falla); hoja.getRange(i+1, 8).setValue(p.presupuesto); break; }
      }
    }
    else if (p.accion === "editar_deuda") {
      let hoja = ss.getSheetByName("Deudas_Suscripciones");
      hoja.getRange(p.fila, 1).setValue(p.acreedor); hoja.getRange(p.fila, 2).setValue(p.montoTotal); hoja.getRange(p.fila, 3).setValue(p.montoCuota); hoja.getRange(p.fila, 4).setValue(p.cuotaActual); hoja.getRange(p.fila, 5).setValue(p.cuotasTotales); hoja.getRange(p.fila, 6).setValue(p.diaVenc);
    }
    return ContentService.createTextOutput(JSON.stringify({ "exito": true })).setMimeType(ContentService.MimeType.JSON);
  } catch (error) { return ContentService.createTextOutput(JSON.stringify({ "exito": false, "error": error.message })).setMimeType(ContentService.MimeType.JSON); }
}
