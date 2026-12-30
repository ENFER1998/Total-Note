// =========================================================================
// TOTAL NOTE v2.8 — Lógica Frontend
// Conectado al Web App de Google Apps Script del usuario
// =========================================================================

const URL_APPS_SCRIPT = "https://script.google.com/macros/s/AKfycbziOBMxs0Xy1tO4gc18j5ZchSU-e8cN3IEEL0U3kw1ymGl7Gf8XA-Fqwp0O2CIIljT13A/exec";

const NOMBRES_MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

const TITULOS_VISTA = {
  "vista-dashboard": "Total Note",
  "vista-cobrar": "Por Cobrar",
  "vista-inventario": "Inventario & Ventas",
  "vista-taller": "Taller",
  "vista-deudas": "Obligaciones",
  "vista-caja": "Movimientos de Caja"
};

const PALETA_GRAFICO = [
  "#7ba5a4", "#1f2734", "#f43f5e", "#f59e0b", "#10b981", "#4f7d7c", "#0ea5e9", "#94a3b8"
];

function fmt(valor) {
  const n = Math.round(parseFloat(valor) || 0);
  const abs = Math.abs(n).toLocaleString("es-PY");
  return n < 0 ? `-Gs. ${abs}` : `Gs. ${abs}`;
}

function escaparHTML(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function limpiarJS(txt) {
  return String(txt ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;");
}

// Estado global
let estadoDatos = null;
let stockDisponible = [];
let filtroCobrar = "pendientes";
let filtroStockCat = "Todos";
let filtroCajaTipo = "Todos";
let mesDashboard = new Date().getMonth();
let anioDashboard = new Date().getFullYear();

// ==================== INICIALIZACIÓN ====================
document.addEventListener("DOMContentLoaded", () => {
  aplicarTemaGuardado();
  aplicarPrivacidadGuardada();
  actualizarSubtituloFecha();

  const cache = localStorage.getItem("totalNote_datos");
  if (cache) {
    try {
      estadoDatos = JSON.parse(cache);
      actualizarUI(estadoDatos);
    } catch (e) {
      localStorage.removeItem("totalNote_datos");
    }
  }

  obtenerDatosAPI(false);
  setInterval(() => obtenerDatosAPI(true), 15000);
});

// ==================== TEMA & PRIVACIDAD ====================
function aplicarTemaGuardado() {
  const tema = localStorage.getItem("totalNote_theme") || "light";
  document.documentElement.setAttribute("data-theme", tema);
  actualizarIconoTema(tema);
}

function toggleTheme() {
  const actual = document.documentElement.getAttribute("data-theme") || "light";
  const nuevo = actual === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", nuevo);
  localStorage.setItem("totalNote_theme", nuevo);
  actualizarIconoTema(nuevo);
}

function actualizarIconoTema(tema) {
  const icTop = document.getElementById("theme-icon-top");
  const icSide = document.getElementById("theme-icon-side");
  const lblSide = document.getElementById("theme-label-side");
  const clase = tema === "dark" ? "fas fa-sun" : "fas fa-moon";
  if (icTop) icTop.className = clase;
  if (icSide) icSide.className = clase;
  if (lblSide) lblSide.innerText = tema === "dark" ? "Modo claro" : "Modo oscuro";
}

function aplicarPrivacidadGuardada() {
  const oculto = localStorage.getItem("totalNote_privacidad") === "1";
  document.body.classList.toggle("privacidad-activa", oculto);
  const ic = document.getElementById("icon-privacidad");
  if (ic) ic.className = oculto ? "fas fa-eye-slash" : "fas fa-eye";
}

function togglePrivacidad() {
  const oculto = !document.body.classList.contains("privacidad-activa");
  document.body.classList.toggle("privacidad-activa", oculto);
  localStorage.setItem("totalNote_privacidad", oculto ? "1" : "0");
  const ic = document.getElementById("icon-privacidad");
  if (ic) ic.className = oculto ? "fas fa-eye-slash" : "fas fa-eye";
}

function actualizarSubtituloFecha() {
  const hoy = new Date();
  const el = document.getElementById("topbar-date");
  if (el) {
    el.innerText = `${hoy.getDate()} de ${NOMBRES_MESES[hoy.getMonth()]} de ${hoy.getFullYear()}`;
  }
}

// ==================== NAVEGACIÓN & MODALES ====================
function toggleMenu() {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("menu-overlay").classList.toggle("mostrar");
}

function cerrarMenu() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("menu-overlay").classList.remove("mostrar");
}

function cambiarVista(vistaId) {
  document.querySelectorAll(".vista").forEach(v => v.classList.remove("activa"));
  const target = document.getElementById(vistaId);
  if (target) target.classList.add("activa");

  document.querySelectorAll(".nav-link, .bn-item").forEach(el => {
    el.classList.toggle("active", el.getAttribute("data-vista") === vistaId);
  });

  const titulo = document.getElementById("topbar-title");
  if (titulo) titulo.innerText = TITULOS_VISTA[vistaId] || "Total Note";

  cerrarMenu();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function abrirModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.add("mostrar");
}

function cerrarModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.remove("mostrar");
}

window.addEventListener("click", (e) => {
  if (e.target.classList.contains("modal")) e.target.classList.remove("mostrar");
});

function abrirCajaConTipo(tipo) {
  const sel = document.getElementById("caja-tipo");
  sel.value = tipo;
  cambiarCatCaja();
  abrirModal("modal-caja");
}

function cambiarCatCaja() {
  const tipo = document.getElementById("caja-tipo").value;
  const catInput = document.getElementById("caja-categoria");
  if (!catInput) return;
  if (tipo === "Ingreso" && !catInput.value) {
    catInput.value = "Ajuste Capital";
  } else if (tipo === "Egreso" && catInput.value === "Ajuste Capital") {
    catInput.value = "";
  }
}

function toggleMetodoInv() {
  const chk = document.getElementById("inv-gasto");
  const wrap = document.getElementById("inv-metodo-wrap");
  if (wrap) wrap.style.display = chk && chk.checked ? "block" : "none";
}

// ==================== COMPRESIÓN Y VISTA PREVIA DE MINIATURAS ====================
function setPreviewFoto(prefijo, src) {
  const box = document.getElementById(`${prefijo}-thumb-preview`);
  const hidden = document.getElementById(`${prefijo}-miniatura`);
  const btnClear = document.getElementById(`${prefijo}-foto-clear`);
  if (hidden) hidden.value = src || "";
  if (box) {
    if (src) {
      box.innerHTML = `<img src="${src}" alt="Miniatura">`;
    } else {
      box.innerHTML = `<i class="fas fa-image"></i>`;
    }
  }
  if (btnClear) btnClear.style.display = src ? "inline-flex" : "none";
}

function limpiarFoto(prefijo) {
  const fileInput = document.getElementById(`${prefijo}-foto-file`);
  if (fileInput) fileInput.value = "";
  setPreviewFoto(prefijo, "");
}

function procesarFotoInput(input, prefijo) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    mostrarToast("Elegí un archivo de imagen válido", true);
    input.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const maxSide = 1000;
      let w = img.width;
      let h = img.height;
      if (w > h && w > maxSide) {
        h = Math.round((h * maxSide) / w);
        w = maxSide;
      } else if (h >= w && h > maxSide) {
        w = Math.round((w * maxSide) / h);
        h = maxSide;
      }

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
      setPreviewFoto(prefijo, dataUrl);
      mostrarToast("Foto HD lista");
    };
    img.onerror = () => mostrarToast("No se pudo leer la imagen", true);
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function abrirFotoGrande(id) {
  if (!estadoDatos || !estadoDatos.listaInventario) return;
  const item = estadoDatos.listaInventario.find(p => String(p.id) === String(id));
  if (!item) return;

  const costo = parseFloat(item.costo) || 0;
  const precio = parseFloat(item.precio) || 0;
  const margen = precio - costo;
  const stockBajo = item.minimo > 0 && item.stock <= item.minimo;

  document.getElementById("foto-modal-title").innerText = item.tipo || "Detalle del artículo";
  document.getElementById("foto-modal-name").innerText = item.desc || "Sin descripción";
  document.getElementById("foto-modal-precio").innerText = fmt(precio);
  document.getElementById("foto-modal-costo").innerText = fmt(costo);
  document.getElementById("foto-modal-margen").innerText = (margen >= 0 ? "+" : "") + fmt(margen);

  const imgEl = document.getElementById("foto-modal-img");
  const frame = imgEl.parentElement;
  if (item.miniatura) {
    imgEl.src = item.miniatura;
    frame.style.display = "flex";
  } else {
    imgEl.src = "";
    frame.style.display = "none";
  }

  document.getElementById("foto-modal-badges").innerHTML = `
    <span class="badge-pill badge-neutral">${escaparHTML(item.tipo || "Artículo")}</span>
    <span class="badge-pill ${stockBajo ? "badge-rose" : "badge-emerald"}">Stock: ${item.stock} u.</span>
    ${item.minimo > 0 ? `<span class="badge-pill badge-neutral">Mín.: ${item.minimo} u.</span>` : ""}
  `;

  const btnEdit = document.getElementById("foto-btn-editar");
  if (btnEdit) {
    btnEdit.onclick = () => {
      cerrarModal("modal-foto");
      abrirEditInvById(item.id);
    };
  }

  const btnVender = document.getElementById("foto-btn-vender");
  if (btnVender) {
    btnVender.disabled = (parseInt(item.stock, 10) || 0) <= 0;
    btnVender.onclick = () => {
      cerrarModal("modal-foto");
      const sel = document.getElementById("ven-producto");
      if (sel) {
        sel.value = item.id;
        autocompletarPrecio();
      }
      abrirModal("modal-venta");
    };
  }

  abrirModal("modal-foto");
}

function toggleMetodoPorCobrar() {
  const chk = document.getElementById("pc-descontar-caja");
  const wrap = document.getElementById("pc-metodo-wrap");
  if (wrap) wrap.style.display = chk.checked ? "block" : "none";
}

function togglePorCobrarVenta() {
  const sel = document.getElementById("ven-estado-pago");
  const wrap = document.getElementById("ven-pc-wrap");
  const cliInput = document.getElementById("ven-cliente");
  const metLbl = document.getElementById("ven-metodo-label");
  const esPC = sel && sel.value === "por_cobrar";
  if (wrap) wrap.style.display = esPC ? "block" : "none";
  if (cliInput) cliInput.required = esPC;
  if (metLbl) metLbl.innerText = esPC ? "Método de la seña (si entrega)" : "Método de pago";
}

function togglePorCobrarTaller() {
  const sel = document.getElementById("cob-estado-pago");
  const wrap = document.getElementById("cob-pc-wrap");
  const metLbl = document.getElementById("cob-metodo-label");
  const esPC = sel && sel.value === "por_cobrar";
  if (wrap) wrap.style.display = esPC ? "block" : "none";
  if (metLbl) metLbl.innerText = esPC ? "Método de la seña (si entrega)" : "Método de pago";
}

function toggleAlertas() {
  document.getElementById("contenedor-alertas").classList.toggle("abierto");
  document.getElementById("icono-alertas").classList.toggle("rotado");
}

function mostrarToast(mensaje, esError = false) {
  const toast = document.getElementById("toast-notificacion");
  const text = document.getElementById("toast-text");
  const icon = document.getElementById("toast-icon");
  text.innerText = mensaje;
  toast.classList.toggle("error", esError);
  icon.className = esError ? "fas fa-circle-exclamation" : "fas fa-circle-check";
  toast.classList.add("mostrar");
  setTimeout(() => toast.classList.remove("mostrar"), 3000);
}

// ==================== SYNC & FETCH ====================
function setSyncState(estado, texto) {
  const dotTop = document.getElementById("sync-dot-top");
  const sideText = document.getElementById("sync-text-side");
  const sideDot = document.querySelector("#sync-status-side .sync-dot");

  [dotTop, sideDot].forEach(d => {
    if (!d) return;
    d.classList.remove("syncing", "error");
    if (estado === "syncing") d.classList.add("syncing");
    if (estado === "error") d.classList.add("error");
  });
  if (sideText && texto) sideText.innerText = texto;
}

function recargarManual() {
  const btn = document.getElementById("btn-refresh");
  if (btn) btn.classList.add("spinning");
  obtenerDatosAPI(false).finally(() => {
    if (btn) setTimeout(() => btn.classList.remove("spinning"), 400);
  });
}

function obtenerDatosAPI(silencioso = false) {
  setSyncState("syncing", "Sincronizando...");
  return fetch(URL_APPS_SCRIPT)
    .then(r => r.json())
    .then(datos => {
      if (datos.error) throw new Error(datos.error);
      const cacheActual = localStorage.getItem("totalNote_datos");
      const nuevoJSON = JSON.stringify(datos);
      if (!silencioso || nuevoJSON !== cacheActual) {
        localStorage.setItem("totalNote_datos", nuevoJSON);
        estadoDatos = datos;
        actualizarUI(datos);
      }
      setSyncState("ok", "Sincronizado");
    })
    .catch(err => {
      console.warn("Error de sincronización:", err);
      setSyncState("error", "Sin conexión");
      if (!estadoDatos) {
        document.getElementById("loader").style.display = "none";
        document.getElementById("empty-offline").style.display = "block";
      }
    });
}

// ==================== NORMALIZADOR DE FECHAS ====================
function normalizarFechaStr(raw, fallback) {
  const txt = String(raw || "").trim();
  if (!txt || txt === "Sin fecha") return fallback;
  const s = txt.split(",")[0].split(" ")[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [a, m, d] = s.split("-");
    return `${d}/${m}/${a}`;
  }
  const p = s.includes("/") ? s.split("/") : s.split("-");
  if (p.length >= 3) {
    const d = p[0].padStart(2, "0");
    const m = p[1].padStart(2, "0");
    const a = p[2].substring(0, 4);
    if (!isNaN(Number(d)) && !isNaN(Number(m)) && a.length === 4) {
      return `${d}/${m}/${a}`;
    }
  }
  return fallback;
}

function obtenerClaveMes(fechaDDMMYYYY) {
  const partes = String(fechaDDMMYYYY || "").split("/");
  if (partes.length === 3) return `${partes[2]}-${partes[1]}`;
  return "";
}

// ==================== RENDER PRINCIPAL ====================
function actualizarUI(datos) {
  try {
    document.getElementById("loader").style.display = "none";
    document.getElementById("empty-offline").style.display = "none";
    document.getElementById("main-content").style.display = "block";

    const hoy = new Date();
    const fechaFijaHoy = `${String(hoy.getDate()).padStart(2, "0")}/${String(hoy.getMonth() + 1).padStart(2, "0")}/${hoy.getFullYear()}`;

    // Reparar fechas en listaCaja
    if (Array.isArray(datos.listaCaja)) {
      datos.listaCaja.forEach(mov => {
        mov.fecha = normalizarFechaStr(mov.fecha, fechaFijaHoy);
        if (!mov.metodo) mov.metodo = "Efectivo";
        if (!mov.categoria) mov.categoria = "Otros";
      });
    } else {
      datos.listaCaja = [];
    }

    if (!Array.isArray(datos.listaInventario)) datos.listaInventario = [];
    if (!Array.isArray(datos.listaTaller)) datos.listaTaller = [];
    if (!Array.isArray(datos.listaDeudas)) datos.listaDeudas = [];
    if (!Array.isArray(datos.listaPorCobrar)) datos.listaPorCobrar = [];

    poblarSelectorMesesCaja(datos.listaCaja);
    renderDashboard(datos);
    renderPorCobrar();
    renderInventario();
    renderTaller();
    renderDeudas(datos);
    renderCaja();
    actualizarBadgesNav(datos);
  } catch (err) {
    console.error("Error al renderizar Total Note:", err);
  }
}

function actualizarBadgesNav(datos) {
  const cantCobrar = (datos.listaPorCobrar || []).filter(i => i.estado !== "Cobrado").length;
  const bCob = document.getElementById("nav-badge-cobrar");
  if (bCob) {
    bCob.style.display = cantCobrar > 0 ? "inline-flex" : "none";
    bCob.innerText = cantCobrar;
  }

  const cantTaller = (datos.listaTaller || []).length;
  const bTal = document.getElementById("nav-badge-taller");
  if (bTal) {
    bTal.style.display = cantTaller > 0 ? "inline-flex" : "none";
    bTal.innerText = cantTaller;
  }

  const pagosLocales = JSON.parse(localStorage.getItem("pagos_locales") || "{}");
  const hoy = new Date();
  const claveMes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  const cantDeudas = (datos.listaDeudas || []).filter(d => !d.pagadoEsteMes && !pagosLocales[`${d.acreedor}_${claveMes}`]).length;
  const bDeu = document.getElementById("nav-badge-deudas");
  if (bDeu) {
    bDeu.style.display = cantDeudas > 0 ? "inline-flex" : "none";
    bDeu.innerText = cantDeudas;
  }
}

// ==================== 1. DASHBOARD ====================
function cambiarMesDashboard(delta) {
  mesDashboard += delta;
  if (mesDashboard < 0) { mesDashboard = 11; anioDashboard--; }
  if (mesDashboard > 11) { mesDashboard = 0; anioDashboard++; }
  if (estadoDatos) renderDashboard(estadoDatos);
}

function renderDashboard(datos) {
  const mesStr = String(mesDashboard + 1).padStart(2, "0");
  const sufijoMes = `/${mesStr}/${anioDashboard}`;
  const nombreMes = NOMBRES_MESES[mesDashboard];

  document.getElementById("dash-mes-label").innerText = `${nombreMes} ${anioDashboard}`;
  document.getElementById("titulo-gastos-mes").innerText = `Gastos de ${nombreMes}`;

  const movsMes = datos.listaCaja.filter(m => m.fecha.includes(sufijoMes));
  const egresosMes = movsMes.filter(m => m.tipo === "Egreso");
  const ingresosTotal = movsMes.filter(m => m.tipo === "Ingreso").reduce((a, m) => a + (parseFloat(m.monto) || 0), 0);
  const egresosTotal = egresosMes.reduce((a, m) => a + (parseFloat(m.monto) || 0), 0);
  const neto = ingresosTotal - egresosTotal;

  const elNeto = document.getElementById("val-neto");
  elNeto.innerText = fmt(neto);
  elNeto.style.color = neto < 0 ? "#fb7185" : "#ffffff";

  document.getElementById("val-ingresos").innerText = fmt(ingresosTotal);
  document.getElementById("val-egresos").innerText = fmt(egresosTotal);
  document.getElementById("val-saldo").innerText = fmt(datos.saldoCaja || 0);
  document.getElementById("total-gastos-panel").innerText = fmt(egresosTotal);

  // KPIs
  const porCobrarActivos = datos.listaPorCobrar.filter(i => i.estado !== "Cobrado");
  const totalPorCobrar = porCobrarActivos.reduce((a, i) => a + (parseFloat(i.saldoPendiente) || Math.max(0, (i.montoTotal || 0) - (i.montoCobrado || 0))), 0);
  document.getElementById("val-por-cobrar").innerText = fmt(totalPorCobrar);
  document.getElementById("kpi-cobrar-count").innerText = `${porCobrarActivos.length} act.`;

  document.getElementById("val-capital").innerText = fmt(datos.capitalInventario || 0);
  document.getElementById("kpi-stock-count").innerText = `${datos.listaInventario.length} ítem`;

  document.getElementById("val-taller").innerText = fmt(datos.proyeccionTaller || 0);
  document.getElementById("kpi-taller-count").innerText = `${datos.listaTaller.length} eq.`;

  const pagosLocales = JSON.parse(localStorage.getItem("pagos_locales") || "{}");
  const hoy = new Date();
  const claveMesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  const deudasPend = datos.listaDeudas.filter(d => !d.pagadoEsteMes && !pagosLocales[`${d.acreedor}_${claveMesActual}`]);
  const totalDeudasPend = deudasPend.reduce((a, d) => a + (parseFloat(d.monto) || 0), 0);
  document.getElementById("val-deudas-pend").innerText = fmt(totalDeudasPend);
  document.getElementById("kpi-deudas-count").innerText = `${deudasPend.length} pend.`;

  renderDonutGastos(egresosMes, egresosTotal);
  renderAlertas(datos, pagosLocales, claveMesActual);
}

function renderDonutGastos(listaEgresos, total) {
  const cont = document.getElementById("grafico-gastos");
  if (!cont) return;

  if (listaEgresos.length === 0 || total <= 0) {
    cont.innerHTML = `<div class="empty-state" style="padding:24px 16px;">
      <div class="empty-icon"><i class="fas fa-chart-pie"></i></div>
      <h3>Sin gastos este mes</h3>
      <p style="margin:0;">Cuando registres egresos vas a ver la distribución acá.</p>
    </div>`;
    return;
  }

  const totalEfectivo = listaEgresos
    .filter(m => String(m.metodo || "Efectivo").toLowerCase().includes("efect"))
    .reduce((a, m) => a + (parseFloat(m.monto) || 0), 0);
  const totalTransf = Math.max(0, total - totalEfectivo);

  const agrupado = listaEgresos.reduce((acc, mov) => {
    const cat = mov.categoria || "Otros";
    if (!acc[cat]) acc[cat] = { total: 0, movimientos: [] };
    const m = parseFloat(mov.monto) || 0;
    acc[cat].total += m;
    acc[cat].movimientos.push({
      concepto: mov.concepto || "Varios",
      fecha: mov.fecha || "",
      metodo: mov.metodo || "Efectivo",
      monto: m
    });
    return acc;
  }, {});

  const items = Object.keys(agrupado)
    .map(cat => ({
      categoria: cat,
      total: agrupado[cat].total,
      pct: (agrupado[cat].total / total) * 100,
      movimientos: agrupado[cat].movimientos
    }))
    .sort((a, b) => b.total - a.total);

  // Construir SVG Donut
  const r = 64;
  const cx = 85, cy = 85;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const segmentosSVG = items.map((item, idx) => {
    const color = PALETA_GRAFICO[idx % PALETA_GRAFICO.length];
    const dash = (item.pct / 100) * circ;
    const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="20"
      stroke-dasharray="${dash.toFixed(2)} ${(circ - dash).toFixed(2)}"
      stroke-dashoffset="${(-offset).toFixed(2)}"
      transform="rotate(-90 ${cx} ${cy})" />`;
    offset += dash;
    return seg;
  }).join("");

  const maxCat = items[0].total || 1;
  const listaHTML = items.map((g, idx) => {
    const color = PALETA_GRAFICO[idx % PALETA_GRAFICO.length];
    const barPct = (g.total / maxCat) * 100;
    return `
      <details class="cat-item">
        <summary>
          <div class="cat-top">
            <span class="cat-name">
              <span class="cat-dot" style="background:${color};"></span>
              <span>${escaparHTML(g.categoria)}</span>
              <span class="cat-pct">${g.pct.toFixed(0)}%</span>
            </span>
            <span class="tabular">${fmt(g.total)}</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${barPct.toFixed(1)}%; background:${color};"></div>
          </div>
        </summary>
        <div class="cat-details">
          ${g.movimientos.map(mv => `
            <div class="expense-row-detail">
              <div class="expense-row-left">
                <strong>${escaparHTML(mv.concepto)}</strong>
                <div class="expense-meta-pills">
                  <span><i class="far fa-calendar"></i> ${escaparHTML(mv.fecha)}</span>
                  <span class="badge-pill badge-neutral" style="padding:1px 7px; font-size:0.66rem;">${escaparHTML(mv.metodo)}</span>
                </div>
              </div>
              <strong class="tabular text-rose" style="white-space:nowrap;">-${fmt(mv.monto)}</strong>
            </div>
          `).join("")}
        </div>
      </details>
    `;
  }).join("");

  cont.innerHTML = `
    <div class="spending-method-bar">
      <span class="method-chip"><i class="fas fa-receipt text-muted"></i> Movimientos: <strong>${listaEgresos.length}</strong></span>
      <span class="method-chip"><i class="fas fa-money-bill-wave text-emerald"></i> Efectivo: <strong class="monto-sensible">${fmt(totalEfectivo)}</strong></span>
      <span class="method-chip"><i class="fas fa-building-columns text-indigo"></i> Transf.: <strong class="monto-sensible">${fmt(totalTransf)}</strong></span>
    </div>
    <div class="spending-layout">
      <div class="donut-wrap">
        <svg width="170" height="170" viewBox="0 0 170 170" aria-label="Gráfico de gastos">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--border)" stroke-width="20" />
          ${segmentosSVG}
        </svg>
        <div class="donut-center">
          <small>Total</small>
          <strong class="monto-sensible tabular">${items.length} cat.</strong>
        </div>
      </div>
      <div class="cat-list">${listaHTML}</div>
    </div>
  `;
}

function renderAlertas(datos, pagosLocales, claveMesActual) {
  const ul = document.getElementById("lista-alertas");
  const badge = document.getElementById("badge-alertas");
  if (!ul || !badge) return;

  let html = "";
  let total = 0;

  // Stock bajo
  (datos.stockBajo || []).forEach(aviso => {
    total++;
    html += `<li>
      <div class="item-left">
        <span class="avatar av-amber" style="width:36px;height:36px;"><i class="fas fa-box"></i></span>
        <div class="item-info">
          <div class="item-title" style="font-size:0.86rem;">${escaparHTML(aviso)}</div>
          <div class="item-meta">Stock bajo</div>
        </div>
      </div>
      <span class="badge-pill badge-amber">Reponer</span>
    </li>`;
  });

  // Deudas próximas o vencidas
  (datos.alertasDeuda || []).forEach(deuda => {
    const pagadoLocal = pagosLocales[`${deuda.acreedor}_${claveMesActual}`];
    const ref = (datos.listaDeudas || []).find(d => d.acreedor === deuda.acreedor);
    if (deuda.pagadoEsteMes || (ref && ref.pagadoEsteMes) || pagadoLocal) return;
    total++;
    const estado = deuda.diasFaltantes < 0 ? "Vencido" : (deuda.diasFaltantes === 0 ? "Hoy" : `${deuda.diasFaltantes} d.`);
    html += `<li>
      <div class="item-left">
        <span class="avatar av-rose" style="width:36px;height:36px;"><i class="fas fa-file-invoice-dollar"></i></span>
        <div class="item-info">
          <div class="item-title" style="font-size:0.86rem;">${escaparHTML(deuda.acreedor)}</div>
          <div class="item-meta">${escaparHTML(deuda.cuotaInfo)} · <strong class="monto-sensible">${fmt(deuda.monto)}</strong></div>
        </div>
      </div>
      <span class="badge-pill badge-rose">${estado}</span>
    </li>`;
  });

  // Por cobrar vencidos o próximos
  (datos.alertasPorCobrar || []).forEach(pc => {
    total++;
    const estado = pc.diasFaltantes < 0 ? "Vencido" : (pc.diasFaltantes === 0 ? "Hoy" : `${pc.diasFaltantes} d.`);
    html += `<li>
      <div class="item-left">
        <span class="avatar av-cyan" style="width:36px;height:36px;"><i class="fas fa-hand-holding-dollar"></i></span>
        <div class="item-info">
          <div class="item-title" style="font-size:0.86rem;">Cobrar a ${escaparHTML(pc.persona)}</div>
          <div class="item-meta">${escaparHTML(pc.concepto)} · <strong class="monto-sensible">${fmt(pc.saldoPendiente)}</strong></div>
        </div>
      </div>
      <span class="badge-pill ${pc.diasFaltantes < 0 ? "badge-rose" : "badge-cyan"}">${estado}</span>
    </li>`;
  });

  if (total === 0) {
    ul.innerHTML = `<li style="justify-content:center; color:var(--emerald); font-weight:700; font-size:0.88rem;">
      <i class="fas fa-circle-check"></i> Todo al día, sin alertas pendientes
    </li>`;
    badge.innerHTML = '<i class="fas fa-check"></i>';
    badge.className = "badge-pill badge-emerald";
  } else {
    ul.innerHTML = html;
    badge.innerText = total;
    badge.className = "badge-pill badge-rose";
  }
}

// ==================== 2. POR COBRAR ====================
function setFiltroCobrar(filtro) {
  filtroCobrar = filtro;
  document.querySelectorAll("#filtro-cobrar .seg-btn").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-filtro") === filtro);
  });
  renderPorCobrar();
}

function renderPorCobrar() {
  const cont = document.getElementById("lista-por-cobrar");
  if (!cont || !estadoDatos) return;

  const lista = estadoDatos.listaPorCobrar || [];
  const activos = lista.filter(i => i.estado !== "Cobrado");
  const totalPend = activos.reduce((a, i) => a + (parseFloat(i.saldoPendiente) || Math.max(0, i.montoTotal - i.montoCobrado)), 0);
  const totalRec = lista.reduce((a, i) => a + (parseFloat(i.montoCobrado) || 0), 0);

  document.getElementById("cobrar-total-pendiente").innerText = fmt(totalPend);
  document.getElementById("cobrar-cant-activos").innerText = activos.length;
  document.getElementById("cobrar-total-recuperado").innerText = fmt(totalRec);

  const q = (document.getElementById("buscar-cobrar")?.value || "").trim().toLowerCase();
  const filtrada = lista.filter(item => {
    if (filtroCobrar === "pendientes" && item.estado === "Cobrado") return false;
    if (filtroCobrar === "cobrados" && item.estado !== "Cobrado") return false;
    if (q) {
      const txt = `${item.persona} ${item.concepto} ${item.nota || ""}`.toLowerCase();
      if (!txt.includes(q)) return false;
    }
    return true;
  });

  if (filtrada.length === 0) {
    cont.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><i class="fas fa-hand-holding-dollar"></i></div>
      <h3>${filtroCobrar === "cobrados" ? "Aún no hay cobros cerrados" : "Nada pendiente por cobrar"}</h3>
      <p>Cargá una venta o reparación a crédito, o registrá manualmente un saldo pendiente de cliente.</p>
      <button class="btn btn-cyan" onclick="abrirModal('modal-por-cobrar')"><i class="fas fa-plus"></i> Nuevo registro</button>
    </div>`;
    return;
  }

  cont.innerHTML = filtrada.map(item => {
    const total = parseFloat(item.montoTotal) || 0;
    const cobrado = parseFloat(item.montoCobrado) || 0;
    const saldo = Math.max(0, total - cobrado);
    const pct = total > 0 ? Math.min(100, (cobrado / total) * 100) : 0;
    const inicial = (item.persona || "?").trim().charAt(0).toUpperCase();
    const vencido = item.estado !== "Cobrado" && item.diasParaCobro !== null && item.diasParaCobro < 0;

    let badge = `<span class="badge-pill badge-cyan">Pendiente</span>`;
    let avClass = "av-cyan";
    let barColor = "var(--cyan)";
    if (item.estado === "Cobrado") {
      badge = `<span class="badge-pill badge-emerald"><i class="fas fa-check"></i> Cobrado</span>`;
      avClass = "av-emerald";
      barColor = "var(--emerald)";
    } else if (vencido) {
      badge = `<span class="badge-pill badge-rose">Vencido</span>`;
      avClass = "av-rose";
      barColor = "var(--rose)";
    } else if (item.estado === "Parcial") {
      badge = `<span class="badge-pill badge-amber">Parcial</span>`;
      avClass = "av-amber";
      barColor = "var(--amber)";
    }

    const metaFecha = item.fechaEstimadaStr
      ? `<span><i class="far fa-clock"></i> Est: ${escaparHTML(item.fechaEstimadaStr)}</span>`
      : "";

    return `
      <div class="item-card">
        <div class="item-card-row">
          <div class="item-left">
            <div class="avatar ${avClass}">${escaparHTML(inicial)}</div>
            <div class="item-info">
              <div class="item-title">${escaparHTML(item.persona)} · ${escaparHTML(item.concepto)}</div>
              <div class="item-meta">
                ${badge}
                ${item.origen ? `<span class="badge-pill badge-neutral">${escaparHTML(item.origen)}</span>` : ""}
                <span><i class="far fa-calendar"></i> ${escaparHTML(item.fecha)}</span>
                ${metaFecha}
              </div>
              ${item.nota ? `<div class="item-meta" style="margin-top:3px;"><i class="far fa-note-sticky"></i> ${escaparHTML(item.nota)}</div>` : ""}
            </div>
          </div>
          <div class="item-right">
            <div class="item-amount monto-sensible ${item.estado === "Cobrado" ? "text-emerald" : ""}">${fmt(item.estado === "Cobrado" ? total : saldo)}</div>
            <small class="text-muted" style="font-size:0.7rem;">${item.estado === "Cobrado" ? "Total" : "Pendiente"}</small>
          </div>
        </div>

        ${total > 0 ? `
          <div>
            <div class="progress-meta">
              <span class="monto-sensible">Cobrado: ${fmt(cobrado)} de ${fmt(total)}</span>
              <span>${pct.toFixed(0)}%</span>
            </div>
            <div class="bar-track" style="margin-top:0;">
              <div class="bar-fill" style="width:${pct.toFixed(1)}%; background:${barColor};"></div>
            </div>
          </div>
        ` : ""}

        <div class="item-actions">
          <button class="btn btn-soft btn-sm" onclick="abrirEditPorCobrar('${limpiarJS(item.id)}', '${limpiarJS(item.persona)}', '${limpiarJS(item.concepto)}', ${total}, ${cobrado}, '${limpiarJS(item.fechaEstimada || "")}', '${limpiarJS(item.nota || "")}', '${limpiarJS(item.origen || "Otro")}')">
            <i class="fas fa-pen"></i> Editar
          </button>
          ${item.estado !== "Cobrado" ? `
            <button class="btn btn-emerald btn-sm" onclick="abrirCobroPendiente('${limpiarJS(item.id)}', '${limpiarJS(item.persona)}', '${limpiarJS(item.concepto)}', ${saldo})">
              <i class="fas fa-circle-check"></i> Cobrar
            </button>
          ` : ""}
        </div>
      </div>
    `;
  }).join("");
}

// ==================== 3. INVENTARIO & VENTAS ====================
function setFiltroStock(cat) {
  filtroStockCat = cat;
  document.querySelectorAll("#filtro-stock .seg-btn").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-cat") === cat);
  });
  renderInventario();
}

function renderInventario() {
  const cont = document.getElementById("ul-stock");
  if (!cont || !estadoDatos) return;

  stockDisponible = estadoDatos.productosStock || [];
  const selectVenta = document.getElementById("ven-producto");
  if (selectVenta) {
    selectVenta.innerHTML = '<option value="">Seleccioná un producto...</option>';
    stockDisponible.forEach(prod => {
      selectVenta.innerHTML += `<option value="${escaparHTML(prod.id)}">${escaparHTML(prod.nombre)} — ${fmt(prod.precio)}</option>`;
    });
  }

  const q = (document.getElementById("buscar-stock")?.value || "").trim().toLowerCase();
  const items = (estadoDatos.listaInventario || []).filter(item => {
    if (filtroStockCat !== "Todos" && item.tipo !== filtroStockCat) return false;
    if (q && !`${item.desc} ${item.tipo}`.toLowerCase().includes(q)) return false;
    return true;
  });

  let html = "";
  if (items.length === 0) {
    html += `<div class="empty-state">
      <div class="empty-icon"><i class="fas fa-boxes-stacked"></i></div>
      <h3>Sin productos para mostrar</h3>
      <p>Probá cambiando el filtro o agregá un nuevo artículo.</p>
    </div>`;
  } else {
    html += items.map(item => {
      const margen = (parseFloat(item.precio) || 0) - (parseFloat(item.costo) || 0);
      const stockBajo = item.minimo > 0 && item.stock <= item.minimo;
      const badgeCls = stockBajo ? "badge-rose" : "badge-indigo";
      const avCls = item.tipo === "Notebook" ? "av-indigo" : (item.tipo === "Repuesto" ? "av-amber" : "av-cyan");
      const icono = item.tipo === "Notebook" ? "fa-laptop" : (item.tipo === "Repuesto" ? "fa-microchip" : "fa-plug");
      const mediaHTML = item.miniatura
        ? `<img src="${escaparHTML(item.miniatura)}" alt="${escaparHTML(item.desc)}" class="item-thumb" onclick="abrirFotoGrande('${limpiarJS(item.id)}')">`
        : `<div class="avatar ${avCls}" style="width:48px;height:48px;"><i class="fas ${icono}"></i></div>`;

      return `
        <div class="item-card">
          <div class="item-card-row">
            <div class="item-left">
              ${mediaHTML}
              <div class="item-info">
                <div class="item-title">${escaparHTML(item.desc)}</div>
                <div class="item-meta">
                  <span class="badge-pill badge-neutral">${escaparHTML(item.tipo)}</span>
                  <span class="monto-sensible">Costo: ${fmt(item.costo)}</span>
                  <span class="text-emerald monto-sensible">Margen: +${fmt(margen)}</span>
                </div>
              </div>
            </div>
            <div class="item-right">
              <div class="item-amount monto-sensible">${fmt(item.precio)}</div>
              <span class="badge-pill ${badgeCls}">${item.stock} u.</span>
            </div>
          </div>
          <div class="item-actions">
            <button class="btn btn-soft btn-sm" onclick="abrirEditInvById('${limpiarJS(item.id)}')">
              <i class="fas fa-pen"></i> Editar
            </button>
          </div>
        </div>
      `;
    }).join("");
  }

  // Historial de ventas desplegable
  const ventasList = (estadoDatos.listaCaja || []).filter(m => m.categoria === "Ventas" && m.tipo === "Ingreso");
  const totalVentas = ventasList.reduce((acc, v) => acc + (parseFloat(v.monto) || 0), 0);

  html += `
    <details class="accordion-card" style="margin-top:8px;">
      <summary>
        <span><i class="fas fa-cart-shopping text-emerald" style="margin-right:8px;"></i>Historial de Ventas (${ventasList.length})</span>
        <span class="text-emerald monto-sensible tabular">${fmt(totalVentas)}</span>
      </summary>
      <div class="accordion-body">
        ${ventasList.length > 0 ? ventasList.map(v => `
          <div class="item-card" style="padding:11px 13px;">
            <div class="item-card-row">
              <div class="item-info">
                <div class="item-title" style="font-size:0.88rem;">${escaparHTML(v.concepto)}</div>
                <div class="item-meta"><span>${escaparHTML(v.fecha)}</span> · <span class="badge-pill badge-neutral">${escaparHTML(v.metodo)}</span></div>
              </div>
              <strong class="text-emerald monto-sensible tabular">+${fmt(v.monto)}</strong>
            </div>
          </div>
        `).join("") : `<p class="text-muted" style="text-align:center; margin:6px 0; font-size:0.84rem;">No hay ventas registradas aún.</p>`}
      </div>
    </details>
  `;

  cont.innerHTML = html;
}

// ==================== 4. TALLER ====================
function renderTaller() {
  const cont = document.getElementById("ul-taller");
  if (!cont || !estadoDatos) return;

  const q = (document.getElementById("buscar-taller")?.value || "").trim().toLowerCase();
  const items = (estadoDatos.listaTaller || []).filter(item => {
    if (!q) return true;
    return `${item.cliente} ${item.equipo} ${item.falla}`.toLowerCase().includes(q);
  });

  if (items.length === 0) {
    cont.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><i class="fas fa-screwdriver-wrench"></i></div>
      <h3>No hay equipos pendientes</h3>
      <p>Todo entregado o sin coincidencias en la búsqueda.</p>
    </div>`;
    return;
  }

  cont.innerHTML = items.map(item => `
    <div class="item-card">
      <div class="item-card-row">
        <div class="item-left">
          <div class="avatar av-amber"><i class="fas fa-laptop-medical"></i></div>
          <div class="item-info">
            <div class="item-title">${escaparHTML(item.cliente)}</div>
            <div class="item-meta"><strong>${escaparHTML(item.equipo)}</strong> · ${escaparHTML(item.falla)}</div>
          </div>
        </div>
        <div class="item-right">
          <div class="item-amount text-amber monto-sensible">${fmt(item.presupuesto)}</div>
          <span class="badge-pill badge-amber">${escaparHTML(item.estado || "Pendiente")}</span>
        </div>
      </div>
      <div class="item-actions">
        <button class="btn btn-soft btn-sm" onclick="abrirEditTaller('${limpiarJS(item.id)}', '${limpiarJS(item.cliente)}', '${limpiarJS(item.equipo)}', '${limpiarJS(item.falla)}', ${item.presupuesto})">
          <i class="fas fa-pen"></i> Editar
        </button>
        <button class="btn btn-emerald btn-sm" onclick="abrirCobro('${limpiarJS(item.id)}', '${limpiarJS(item.cliente)}', '${limpiarJS(item.equipo)}', ${item.presupuesto})">
          <i class="fas fa-circle-check"></i> Cobrar / Entregar
        </button>
      </div>
    </div>
  `).join("");
}

// ==================== 5. DEUDAS & OBLIGACIONES ====================
function renderDeudas(datos) {
  const cont = document.getElementById("ul-deudas");
  if (!cont) return;

  const pagosLocales = JSON.parse(localStorage.getItem("pagos_locales") || "{}");
  const hoy = new Date();
  const claveMes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;

  const lista = datos.listaDeudas || [];
  let pendMes = 0, pagMes = 0;
  lista.forEach(d => {
    const pagado = d.pagadoEsteMes || pagosLocales[`${d.acreedor}_${claveMes}`];
    if (pagado) pagMes += parseFloat(d.monto) || 0;
    else pendMes += parseFloat(d.monto) || 0;
  });

  document.getElementById("deudas-pendiente-mes").innerText = fmt(pendMes);
  document.getElementById("deudas-pagado-mes").innerText = fmt(pagMes);

  if (lista.length === 0) {
    cont.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><i class="fas fa-file-invoice-dollar"></i></div>
      <h3>Sin obligaciones activas</h3>
      <p>Registrá servicios, préstamos o tarjetas para controlar vencimientos.</p>
    </div>`;
    return;
  }

  cont.innerHTML = lista.map(item => {
    const estaPagado = item.pagadoEsteMes || pagosLocales[`${item.acreedor}_${claveMes}`];
    const vencido = !estaPagado && item.venceEn < 0;
    const proximo = !estaPagado && item.venceEn <= 5;
    const textoVenc = vencido ? "¡Vencido!" : (item.venceEn === 0 ? "Vence hoy" : `En ${item.venceEn} d.`);
    const badge = estaPagado
      ? `<span class="badge-pill badge-emerald"><i class="fas fa-check"></i> Al día</span>`
      : `<span class="badge-pill ${vencido || proximo ? "badge-rose" : "badge-neutral"}">${textoVenc}</span>`;

    const cAct = parseInt(item.cuotaActual, 10) || 0;
    const cTot = parseInt(item.cuotasTotales, 10) || 0;
    const pctCuota = cTot > 0 ? Math.min(100, (cAct / cTot) * 100) : 0;

    return `
      <div class="item-card">
        <div class="item-card-row">
          <div class="item-left">
            <div class="avatar ${estaPagado ? "av-emerald" : "av-rose"}">
              <i class="fas ${estaPagado ? "fa-check" : "fa-calendar-day"}"></i>
            </div>
            <div class="item-info">
              <div class="item-title">${escaparHTML(item.acreedor)}</div>
              <div class="item-meta">
                ${badge}
                <span>${escaparHTML(item.cuotaInfo)}</span>
                <span>Día ${escaparHTML(item.diaVenc)}</span>
              </div>
            </div>
          </div>
          <div class="item-right">
            <div class="item-amount monto-sensible">${fmt(item.monto)}</div>
          </div>
        </div>

        ${cTot > 0 ? `
          <div>
            <div class="progress-meta">
              <span>Progreso de cuotas</span>
              <span>${cAct}/${cTot}</span>
            </div>
            <div class="bar-track" style="margin-top:0;">
              <div class="bar-fill" style="width:${pctCuota.toFixed(1)}%; background:${estaPagado ? "var(--emerald)" : "var(--indigo)"};"></div>
            </div>
          </div>
        ` : ""}

        <div class="item-actions">
          <button class="btn btn-soft btn-sm" onclick="abrirEditDeuda(${item.fila}, '${limpiarJS(item.acreedor)}', '${limpiarJS(item.montoTotal)}', '${limpiarJS(item.montoCuota)}', '${limpiarJS(item.cuotaActual)}', '${limpiarJS(item.cuotasTotales)}', '${limpiarJS(item.diaVenc)}')">
            <i class="fas fa-pen"></i> Editar
          </button>
          ${estaPagado
            ? `<button class="btn btn-soft btn-sm" disabled><i class="fas fa-check text-emerald"></i> Pagado</button>`
            : `<button class="btn btn-primary btn-sm" onclick="abrirPagoDeuda(${item.fila}, '${limpiarJS(item.acreedor)}', ${item.monto})">Pagar cuota</button>`
          }
        </div>
      </div>
    `;
  }).join("");
}

// ==================== 6. CAJA ====================
function poblarSelectorMesesCaja(listaCaja) {
  const sel = document.getElementById("filtro-caja-mes");
  if (!sel) return;
  const valorPrev = sel.value;

  const mesesSet = new Set();
  const hoy = new Date();
  mesesSet.add(`${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`);
  listaCaja.forEach(m => {
    const k = obtenerClaveMes(m.fecha);
    if (k) mesesSet.add(k);
  });

  const ordenados = Array.from(mesesSet).sort().reverse();
  sel.innerHTML = `<option value="TODOS">Todos los meses</option>` +
    ordenados.map(k => {
      const [a, m] = k.split("-");
      return `<option value="${k}">${NOMBRES_MESES[parseInt(m, 10) - 1]} ${a}</option>`;
    }).join("");

  if (valorPrev && (valorPrev === "TODOS" || mesesSet.has(valorPrev))) {
    sel.value = valorPrev;
  } else {
    sel.value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  }
}

function setFiltroCajaTipo(tipo) {
  filtroCajaTipo = tipo;
  document.querySelectorAll("#filtro-caja-tipo .seg-btn").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-tipo") === tipo);
  });
  renderCaja();
}

function renderCaja() {
  const cont = document.getElementById("ul-caja");
  if (!cont || !estadoDatos) return;

  const mesSel = document.getElementById("filtro-caja-mes")?.value || "TODOS";
  const q = (document.getElementById("buscar-caja")?.value || "").trim().toLowerCase();

  const filtrados = (estadoDatos.listaCaja || []).filter(m => {
    if (mesSel !== "TODOS" && obtenerClaveMes(m.fecha) !== mesSel) return false;
    if (filtroCajaTipo !== "Todos" && m.tipo !== filtroCajaTipo) return false;
    if (q && !`${m.concepto} ${m.categoria} ${m.metodo}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const entradas = filtrados.filter(m => m.tipo === "Ingreso");
  const salidas = filtrados.filter(m => m.tipo === "Egreso");
  const sumIn = entradas.reduce((a, m) => a + (parseFloat(m.monto) || 0), 0);
  const sumOut = salidas.reduce((a, m) => a + (parseFloat(m.monto) || 0), 0);

  document.getElementById("caja-sum-in").innerText = fmt(sumIn);
  document.getElementById("caja-sum-out").innerText = fmt(sumOut);
  const elNeto = document.getElementById("caja-sum-neto");
  elNeto.innerText = fmt(sumIn - sumOut);
  elNeto.className = `monto-sensible ${(sumIn - sumOut) < 0 ? "text-rose" : "text-emerald"}`;

  let efNet = 0, trNet = 0;
  filtrados.forEach(m => {
    const val = (parseFloat(m.monto) || 0) * (m.tipo === "Ingreso" ? 1 : -1);
    if (String(m.metodo || "Efectivo").toLowerCase().includes("efect")) efNet += val;
    else trNet += val;
  });
  const elEf = document.getElementById("caja-efectivo-neto");
  const elTr = document.getElementById("caja-transf-neto");
  if (elEf) {
    elEf.innerText = fmt(efNet);
    elEf.className = `monto-sensible ${efNet < 0 ? "text-rose" : "text-emerald"}`;
  }
  if (elTr) {
    elTr.innerText = fmt(trNet);
    elTr.className = `monto-sensible ${trNet < 0 ? "text-rose" : "text-emerald"}`;
  }

  if (filtrados.length === 0) {
    cont.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><i class="fas fa-wallet"></i></div>
      <h3>Sin movimientos</h3>
      <p>No hay registros para el filtro seleccionado.</p>
    </div>`;
    return;
  }

  let html = "";

  // Salidas agrupadas
  if (salidas.length > 0) {
    const porCat = salidas.reduce((acc, mov) => {
      if (!acc[mov.categoria]) acc[mov.categoria] = { total: 0, items: [] };
      acc[mov.categoria].total += parseFloat(mov.monto) || 0;
      acc[mov.categoria].items.push(mov);
      return acc;
    }, {});

    html += `
      <details class="accordion-card" open>
        <summary>
          <span class="text-rose"><i class="fas fa-arrow-trend-down" style="margin-right:8px;"></i>Salidas (${salidas.length})</span>
          <span class="text-rose monto-sensible tabular">-${fmt(sumOut)}</span>
        </summary>
        <div class="accordion-body">
          ${Object.keys(porCat).sort((a, b) => porCat[b].total - porCat[a].total).map(cat => `
            <details class="cat-item">
              <summary>
                <div class="cat-top">
                  <span><i class="fas fa-folder text-muted" style="margin-right:6px;"></i>${escaparHTML(cat)} (${porCat[cat].items.length})</span>
                  <span class="text-rose monto-sensible tabular">${fmt(porCat[cat].total)}</span>
                </div>
              </summary>
              <div class="cat-details">
                ${porCat[cat].items.map(d => `
                  <div class="cat-detail-row">
                    <span>
                      <strong style="color:var(--text);">${escaparHTML(d.concepto)}</strong><br>
                      <small class="text-muted">${escaparHTML(d.fecha)} · ${escaparHTML(d.metodo)}</small>
                    </span>
                    <strong class="text-rose monto-sensible tabular">-${fmt(d.monto)}</strong>
                  </div>
                `).join("")}
              </div>
            </details>
          `).join("")}
        </div>
      </details>
    `;
  }

  // Entradas
  if (entradas.length > 0) {
    html += `
      <details class="accordion-card" ${salidas.length === 0 ? "open" : ""}>
        <summary>
          <span class="text-emerald"><i class="fas fa-arrow-trend-up" style="margin-right:8px;"></i>Entradas (${entradas.length})</span>
          <span class="text-emerald monto-sensible tabular">+${fmt(sumIn)}</span>
        </summary>
        <div class="accordion-body">
          ${entradas.map(ing => `
            <div class="item-card" style="padding:11px 13px;">
              <div class="item-card-row">
                <div class="item-info">
                  <div class="item-title" style="font-size:0.88rem;">${escaparHTML(ing.concepto)}</div>
                  <div class="item-meta">
                    <span class="badge-pill badge-neutral">${escaparHTML(ing.categoria)}</span>
                    <span>${escaparHTML(ing.fecha)}</span>
                    <span>${escaparHTML(ing.metodo)}</span>
                  </div>
                </div>
                <strong class="text-emerald monto-sensible tabular">+${fmt(ing.monto)}</strong>
              </div>
            </div>
          `).join("")}
        </div>
      </details>
    `;
  }

  cont.innerHTML = html;
}

// ==================== HELPERS DE MODALES ====================
function autocompletarPrecio() {
  const id = document.getElementById("ven-producto").value;
  const prod = stockDisponible.find(p => p.id == id);
  const cant = parseInt(document.getElementById("ven-cantidad").value, 10) || 1;
  const prev = document.getElementById("ven-preview");
  const prevImg = document.getElementById("ven-preview-img");
  const prevName = document.getElementById("ven-preview-name");
  const prevStock = document.getElementById("ven-preview-stock");

  if (prod) {
    document.getElementById("ven-total").value = prod.precio * cant;
    if (prev) {
      if (prod.miniatura) {
        prevImg.src = prod.miniatura;
        prevImg.style.display = "block";
      } else {
        prevImg.style.display = "none";
      }
      prevName.innerText = prod.nombre;
      prevStock.innerText = `Stock disponible: ${prod.stock ?? "-"} u. · Unit.: ${fmt(prod.precio)}`;
      prev.style.display = "flex";
    }
  } else if (prev) {
    prev.style.display = "none";
  }
}

function abrirEditInvById(id) {
  if (!estadoDatos || !estadoDatos.listaInventario) return;
  const item = estadoDatos.listaInventario.find(p => String(p.id) === String(id));
  if (!item) return;
  document.getElementById("ei-id").value = item.id;
  document.getElementById("ei-tipo").value = item.tipo;
  document.getElementById("ei-desc").value = item.desc;
  document.getElementById("ei-costo").value = item.costo;
  document.getElementById("ei-precio").value = item.precio;
  document.getElementById("ei-stock").value = item.stock;
  document.getElementById("ei-min").value = item.minimo;
  const fileInput = document.getElementById("ei-foto-file");
  if (fileInput) fileInput.value = "";
  setPreviewFoto("ei", item.miniatura || "");
  abrirModal("modal-edit-inv");
}

function abrirCobro(id, cli, eq, pres) {
  document.getElementById("cob-id").value = id;
  document.getElementById("cob-cliente").value = cli;
  document.getElementById("cob-equipo").value = eq;
  document.getElementById("cob-info").value = `${cli} - ${eq}`;
  document.getElementById("cob-monto").value = pres;
  document.getElementById("cob-estado-pago").value = "contado";
  document.getElementById("cob-pago-inicial").value = 0;
  document.getElementById("cob-fecha-est").value = "";
  document.getElementById("cob-nota").value = "";
  togglePorCobrarTaller();
  abrirModal("modal-cobro");
}

function abrirPagoDeuda(fila, acreedor, monto) {
  document.getElementById("pag-fila").value = fila;
  document.getElementById("pag-acreedor").value = acreedor;
  document.getElementById("pag-monto").value = monto || "";
  document.getElementById("pag-info").innerText = `Destino: ${acreedor}`;
  abrirModal("modal-pago-confirmar");
}

function abrirEditInv(id, tipo, desc, costo, precio, stock, min) {
  document.getElementById("ei-id").value = id;
  document.getElementById("ei-tipo").value = tipo;
  document.getElementById("ei-desc").value = desc;
  document.getElementById("ei-costo").value = costo;
  document.getElementById("ei-precio").value = precio;
  document.getElementById("ei-stock").value = stock;
  document.getElementById("ei-min").value = min;
  abrirModal("modal-edit-inv");
}

function abrirEditTaller(id, cli, eq, falla, pres) {
  document.getElementById("et-id").value = id;
  document.getElementById("et-cliente").value = cli;
  document.getElementById("et-equipo").value = eq;
  document.getElementById("et-falla").value = falla;
  document.getElementById("et-presupuesto").value = pres;
  abrirModal("modal-edit-taller");
}

function abrirEditDeuda(fila, acre, total, cuota, act, tot, dia) {
  document.getElementById("ed-fila").value = fila;
  document.getElementById("ed-acreedor").value = acre;
  document.getElementById("ed-total").value = total;
  document.getElementById("ed-monto").value = cuota;
  document.getElementById("ed-cuota-actual").value = act;
  document.getElementById("ed-cuota-total").value = tot;
  document.getElementById("ed-dia").value = dia;
  abrirModal("modal-edit-deuda");
}

function abrirCobroPendiente(id, persona, concepto, saldo) {
  document.getElementById("cp-id").value = id;
  document.getElementById("cp-info").innerText = `${persona} · ${concepto} (Saldo: ${fmt(saldo)})`;
  document.getElementById("cp-monto").value = saldo;
  abrirModal("modal-cobrar-pendiente");
}

function abrirEditPorCobrar(id, persona, concepto, total, cobrado, fechaEst, nota, origen) {
  document.getElementById("epc-id").value = id;
  document.getElementById("epc-persona").value = persona;
  document.getElementById("epc-concepto").value = concepto;
  document.getElementById("epc-total").value = total;
  document.getElementById("epc-cobrado").value = cobrado;
  document.getElementById("epc-fecha-est").value = fechaEst || "";
  document.getElementById("epc-nota").value = nota || "";
  const selOri = document.getElementById("epc-origen");
  if (selOri) selOri.value = origen || "Otro";
  abrirModal("modal-edit-cobrar");
}

// ==================== ENVÍOS AL BACKEND ====================
function enviarVenta(e) {
  e.preventDefault();
  const sel = document.getElementById("ven-producto");
  const prodNombre = sel.options[sel.selectedIndex].text.split(" — ")[0];
  const estadoPago = document.getElementById("ven-estado-pago").value;
  procesarEnvio({
    accion: "venta",
    idProducto: sel.value,
    producto: prodNombre,
    cantidad: document.getElementById("ven-cantidad").value,
    total: document.getElementById("ven-total").value,
    metodo: document.getElementById("ven-metodo").value,
    estadoPago: estadoPago,
    cliente: document.getElementById("ven-cliente").value,
    pagoInicial: document.getElementById("ven-pago-inicial").value || 0,
    fechaEstimada: document.getElementById("ven-fecha-est").value || "",
    nota: document.getElementById("ven-nota").value || ""
  }, "modal-venta", "form-venta", "btn-ven", () => {
    const prev = document.getElementById("ven-preview");
    if (prev) prev.style.display = "none";
    togglePorCobrarVenta();
  });
}

function enviarCaja(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "caja",
    tipo: document.getElementById("caja-tipo").value,
    categoria: document.getElementById("caja-categoria").value,
    concepto: document.getElementById("caja-concepto").value,
    monto: document.getElementById("caja-monto").value,
    metodo: document.getElementById("caja-metodo").value
  }, "modal-caja", "form-caja", "btn-caja");
}

function enviarTaller(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "taller",
    cliente: document.getElementById("tal-cliente").value,
    equipo: document.getElementById("tal-equipo").value,
    falla: document.getElementById("tal-falla").value,
    presupuesto: document.getElementById("tal-presupuesto").value
  }, "modal-taller", "form-taller", "btn-tal");
}

function enviarInventario(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "inventario",
    tipo: document.getElementById("inv-tipo").value,
    descripcion: document.getElementById("inv-desc").value,
    costo: document.getElementById("inv-costo").value,
    precio: document.getElementById("inv-precio").value,
    stock: document.getElementById("inv-stock").value,
    minimo: document.getElementById("inv-min").value,
    miniatura: document.getElementById("inv-miniatura").value || "",
    registrarGasto: document.getElementById("inv-gasto").checked,
    metodo: document.getElementById("inv-metodo").value
  }, "modal-inventario", "form-inventario", "btn-inv", () => {
    limpiarFoto("inv");
    toggleMetodoInv();
  });
}

function enviarCobroTaller(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "cobrar_taller",
    idOrden: document.getElementById("cob-id").value,
    cliente: document.getElementById("cob-cliente").value,
    equipo: document.getElementById("cob-equipo").value,
    concepto: document.getElementById("cob-info").value,
    montoCobrado: document.getElementById("cob-monto").value,
    metodo: document.getElementById("cob-metodo").value,
    estadoPago: document.getElementById("cob-estado-pago").value,
    pagoInicial: document.getElementById("cob-pago-inicial").value || 0,
    fechaEstimada: document.getElementById("cob-fecha-est").value || "",
    nota: document.getElementById("cob-nota").value || ""
  }, "modal-cobro", "form-cobro", "btn-cob", () => {
    togglePorCobrarTaller();
  });
}

function enviarEditInv(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "editar_inventario",
    id: document.getElementById("ei-id").value,
    tipo: document.getElementById("ei-tipo").value,
    descripcion: document.getElementById("ei-desc").value,
    costo: document.getElementById("ei-costo").value,
    precio: document.getElementById("ei-precio").value,
    stock: document.getElementById("ei-stock").value,
    minimo: document.getElementById("ei-min").value,
    miniatura: document.getElementById("ei-miniatura").value || ""
  }, "modal-edit-inv", "form-edit-inv", "btn-ei", () => {
    limpiarFoto("ei");
  });
}

function enviarEditTaller(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "editar_taller",
    id: document.getElementById("et-id").value,
    cliente: document.getElementById("et-cliente").value,
    equipo: document.getElementById("et-equipo").value,
    falla: document.getElementById("et-falla").value,
    presupuesto: document.getElementById("et-presupuesto").value
  }, "modal-edit-taller", "form-edit-taller", "btn-et");
}

function enviarEditDeuda(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "editar_deuda",
    fila: document.getElementById("ed-fila").value,
    acreedor: document.getElementById("ed-acreedor").value,
    montoTotal: document.getElementById("ed-total").value || "",
    montoCuota: document.getElementById("ed-monto").value || "",
    cuotaActual: document.getElementById("ed-cuota-actual").value || "",
    cuotasTotales: document.getElementById("ed-cuota-total").value || "",
    diaVenc: document.getElementById("ed-dia").value
  }, "modal-edit-deuda", "form-edit-deuda", "btn-ed");
}

function enviarDeuda(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "deuda",
    categoria: document.getElementById("deu-categoria").value,
    acreedor: document.getElementById("deu-acreedor").value,
    montoTotal: document.getElementById("deu-monto-total").value,
    cuotaActual: document.getElementById("deu-cuota-actual").value,
    cuotasTotales: document.getElementById("deu-cuota-total").value,
    montoCuota: document.getElementById("deu-monto-cuota").value,
    diaVenc: document.getElementById("deu-dia").value
  }, "modal-deuda", "form-deuda", "btn-deu");
}

function enviarPagoDeuda(e) {
  e.preventDefault();
  const acreedor = document.getElementById("pag-acreedor").value;
  procesarEnvio({
    accion: "pagar_deuda",
    fila: document.getElementById("pag-fila").value,
    acreedor: acreedor,
    monto: document.getElementById("pag-monto").value,
    metodo: document.getElementById("pag-metodo").value
  }, "modal-pago-confirmar", "form-pago-deuda", "btn-pagar", () => {
    const pagosLocales = JSON.parse(localStorage.getItem("pagos_locales") || "{}");
    const hoy = new Date();
    const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
    pagosLocales[`${acreedor}_${mesActual}`] = true;
    localStorage.setItem("pagos_locales", JSON.stringify(pagosLocales));
  });
}

// --- NUEVOS: POR COBRAR ---
function enviarPorCobrar(e) {
  e.preventDefault();
  const descontar = document.getElementById("pc-descontar-caja").checked;
  procesarEnvio({
    accion: "por_cobrar",
    persona: document.getElementById("pc-persona").value,
    origen: document.getElementById("pc-origen").value,
    concepto: document.getElementById("pc-concepto").value,
    montoTotal: document.getElementById("pc-monto").value,
    fechaEstimada: document.getElementById("pc-fecha-est").value,
    nota: document.getElementById("pc-nota").value,
    registrarGasto: descontar,
    metodo: document.getElementById("pc-metodo").value
  }, "modal-por-cobrar", "form-por-cobrar", "btn-pc", () => {
    toggleMetodoPorCobrar();
  });
}

function enviarCobroPendiente(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "cobrar_por_cobrar",
    id: document.getElementById("cp-id").value,
    montoCobrado: document.getElementById("cp-monto").value,
    metodo: document.getElementById("cp-metodo").value
  }, "modal-cobrar-pendiente", "form-cobrar-pendiente", "btn-cp");
}

function enviarEditPorCobrar(e) {
  e.preventDefault();
  procesarEnvio({
    accion: "editar_por_cobrar",
    id: document.getElementById("epc-id").value,
    persona: document.getElementById("epc-persona").value,
    origen: document.getElementById("epc-origen").value,
    concepto: document.getElementById("epc-concepto").value,
    montoTotal: document.getElementById("epc-total").value,
    montoCobrado: document.getElementById("epc-cobrado").value,
    fechaEstimada: document.getElementById("epc-fecha-est").value,
    nota: document.getElementById("epc-nota").value
  }, "modal-edit-cobrar", "form-edit-cobrar", "btn-epc");
}

function eliminarPorCobrar() {
  const id = document.getElementById("epc-id").value;
  if (!id || !confirm("¿Seguro que querés eliminar este registro de Por Cobrar?")) return;
  procesarEnvio({
    accion: "eliminar_por_cobrar",
    id: id
  }, "modal-edit-cobrar", "form-edit-cobrar", "btn-del-pc");
}

function procesarEnvio(datos, idModal, idForm, idBtn, callbackExito = null) {
  const btn = document.getElementById(idBtn);
  const textoOrig = btn ? btn.innerHTML : "";
  if (btn) {
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';
    btn.disabled = true;
  }

  fetch(URL_APPS_SCRIPT, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(datos)
  })
    .then(r => r.json())
    .then(res => {
      if (res.exito) {
        cerrarModal(idModal);
        const f = document.getElementById(idForm);
        if (f) f.reset();
        mostrarToast("¡Guardado correctamente!");
        if (callbackExito) callbackExito();
        obtenerDatosAPI(false);
      } else {
        mostrarToast("Error: " + (res.error || "No se pudo guardar"), true);
      }
    })
    .catch(() => {
      mostrarToast("Error de red al guardar", true);
    })
    .finally(() => {
      if (btn) {
        btn.innerHTML = textoOrig;
        btn.disabled = false;
      }
    });
}


// ==================== PWA: INSTALACIÓN & SERVICE WORKER ====================
let eventoInstalacionPWA = null;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  eventoInstalacionPWA = e;
  const btn = document.getElementById("btn-instalar-pwa");
  if (btn) btn.style.display = "flex";
});

window.addEventListener("appinstalled", () => {
  eventoInstalacionPWA = null;
  const btn = document.getElementById("btn-instalar-pwa");
  if (btn) btn.style.display = "none";
  mostrarToast("Total Note instalada");
});

function instalarPWA() {
  if (!eventoInstalacionPWA) {
    mostrarToast("Usá el ícono de instalar en la barra de Chrome");
    return;
  }
  eventoInstalacionPWA.prompt();
  eventoInstalacionPWA.userChoice.then(() => {
    eventoInstalacionPWA = null;
    const btn = document.getElementById("btn-instalar-pwa");
    if (btn) btn.style.display = "none";
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("No se pudo registrar el Service Worker:", err);
    });
  });
}
