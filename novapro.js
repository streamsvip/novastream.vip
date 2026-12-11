/* =========================
   CONFIG
========================= */

const firebaseConfig = {
  apiKey: "AIzaSyAFTFc35Dqm8St1bA7ffAcBRlk4DHkNljI",
  authDomain: "novastream-aeb9d.firebaseapp.com",
  databaseURL: "https://novastream-aeb9d-default-rtdb.firebaseio.com",
  projectId: "novastream-aeb9d",
  storageBucket: "novastream-aeb9d.firebasestorage.app",
  messagingSenderId: "101726393403",
  appId: "1:101726393403:web:65b43413b89d7c9968781e",
  measurementId: "G-WX6PRVKMB8"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db   = firebase.database();

/* Debe coincidir con NVA_COMISION_RETIRO del panel admin */
const NP_COMISION_RETIRO = 0.20;
const NP_TIPO_CAMBIO     = 3.40;
const NP_MIN_RETIRO      = 5;                     // USD
const NP_RETENCION_MS    = 24 * 60 * 60 * 1000;   // 24 h
const NP_DIAS_AVISO      = 5;                     // aviso de vencimiento

/* Monedas del precio (v14). Tasa = unidades por 1 USD.
   Para actualizar un tipo de cambio, cambia solo el número. */
const NP_MONEDAS = [
  { code: "USD", pais: "EE.UU.",   simbolo: "$",   tasa: 1,              dec: 2 },
  { code: "PEN", pais: "Perú",     simbolo: "S/",  tasa: NP_TIPO_CAMBIO, dec: 2 },
  { code: "MXN", pais: "México",   simbolo: "MX$", tasa: 18.60,          dec: 2 },
  { code: "BOB", pais: "Bolivia",  simbolo: "Bs",  tasa: 6.96,           dec: 2 },
  { code: "PYG", pais: "Paraguay", simbolo: "₲",   tasa: 6450,           dec: 0 }
];

const NP_URL_LOGIN    = "login";
const NP_URL_CATALOGO = "catalogo";
const NP_URL_ADMIN    = "novaadmin";

/* Niveles según el total histórico generado */
const NP_NIVELES = [
  { min: 0,    max: 40,   nombre: "🆕 Proveedor Básico",  clase: "" },
  { min: 40,   max: 150,  nombre: "🥉 Proveedor Bronce",  clase: "" },
  { min: 150,  max: 500,  nombre: "🥈 Proveedor Plata",   clase: "" },
  { min: 500,  max: 1500, nombre: "🥇 Proveedor Oro",     clase: "lvl-top" },
  { min: 1500, max: null, nombre: "💎 Proveedor Diamante",clase: "lvl-top" }
];

/* Motivos de reembolso que puede elegir el cliente (Mis compras) */
const NP_MOTIVOS_REEMBOLSO = {
  no_funciona:    "La cuenta no funciona / no deja ingresar",
  clave_cambiada: "Cambiaron la contraseña o el correo",
  perfil_ocupado: "El perfil está ocupado o fue eliminado",
  pantallas:      "Límite de pantallas o dispositivos",
  calidad:        "No es el plan o la calidad prometida",
  otro:           "Otro motivo"
};

/* =========================
   ESTADO
========================= */

let npUid = null;
let npPerfil  = { nombre:"Proveedor", usuario:"", correo:"", saldoUsd:0, estado:"activo" };
let npPublico = {};

let npCategorias   = {};
let npProductos    = {};
let npCuentas      = {};   // { productoId: { cuentaId: {...} } }
let npVentas       = {};
let npRetiros      = {};
let npMovimientos  = {};
let npReembolsos   = {};
let npRenovaciones = {};
let npTodosProductos   = {};   // para el modal de tienda (lectura pública)
let npTodosProveedores = {};

let npCuentasRefs   = {};
let npEditandoProd  = null;
let npNuevoProdId   = null;
let npImagenProducto = "";
let npImgTienda = {};          // caché de imágenes de la vista de tienda
let npCuentaEditPid = null;
let npPanelIniciado = false;

/* Pantalla de carga (v14): el panel se muestra cuando ya llegaron
   perfil, productos, stock de cada producto y ventas. */
const npCarga = { perfil: false, productos: false, cuentas: false, ventas: false,
  publico: false, categorias: false, retiros: false, movimientos: false,
  reembolsos: false, renovaciones: false, tickets: false };
let npCargaLista = false;

function npMarcarCarga(k){ npCarga[k] = true; npRevisarCarga(); }

function npRevisarCarga(){
  if (npCargaLista) return;
  if (npCarga.productos) npCarga.cuentas = Object.keys(npProductos).every(pid => npCuentas[pid] !== undefined);
  const claves = Object.keys(npCarga);
  const hechos = claves.filter(k => npCarga[k]).length;
  const barra = document.getElementById("npLoaderBarFill");
  if (barra) barra.style.width = Math.round(15 + (hechos / claves.length) * 85) + "%";
  if (hechos === claves.length) setTimeout(ocultarLoader, 150);
}

function ocultarLoader(){
  if (npCargaLista) return;
  npCargaLista = true;
  const l = document.getElementById("npLoader");
  const barra = document.getElementById("npLoaderBarFill");
  if (barra) barra.style.width = "100%";
  document.body.classList.remove("npCargandoPanel");
  if (l) { l.classList.add("oculto"); setTimeout(() => l.remove(), 450); }
}

/* Conexión lenta: se avisa; solo se entra incompleto si lo pides */
setTimeout(() => {
  if (npCargaLista) return;
  const t = document.getElementById("npLoaderTexto");
  if (t) t.textContent = "La conexión está lenta, ya casi…";
}, 6000);
setTimeout(() => {
  const caja = document.querySelector("#npLoader .npLoaderBox");
  if (npCargaLista || !caja) return;
  [["Reintentar", () => location.reload()], ["Entrar sin esperar", ocultarLoader]].forEach(([txt, fn]) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "npBtn npBtnGhost"; b.textContent = txt; b.onclick = fn;
    caja.appendChild(b);
  });
}, 25000);


/* =========================================================
   UTILIDADES
========================================================= */

function $(id){ return document.getElementById(id); }
function num(v){ return Number(v || 0); }
function red(v){ return Number(num(v).toFixed(2)); }
function usd(v){ return "$" + num(v).toFixed(2); }
function pen(v){ return "S/ " + (num(v) * NP_TIPO_CAMBIO).toFixed(2); }

function esc(t){
  return String(t == null ? "" : t)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function escJS(v){ return String(v == null ? "" : v).replace(/\\/g,"\\\\").replace(/'/g,"\\'"); }

function norm(v){
  return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
}

function ts(v){
  if (typeof v === "number") return v;
  const ms = new Date(v || "").getTime();
  return isNaN(ms) ? 0 : ms;
}

function fechaCorta(v){
  if (!v) return "-";
  const d = new Date(typeof v === "number" ? v : String(v));
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("es-PE", { day:"2-digit", month:"2-digit", year:"2-digit" });
}
function fechaLarga(v){
  if (!v) return "-";
  const d = new Date(typeof v === "number" ? v : String(v));
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("es-PE", { day:"2-digit", month:"2-digit", year:"2-digit" }) +
         " " + d.toLocaleTimeString("es-PE", { hour:"2-digit", minute:"2-digit" });
}

function esHoy(v){
  const d = new Date(typeof v === "number" ? v : String(v));
  if (isNaN(d.getTime())) return false;
  const h = new Date();
  return d.getFullYear()===h.getFullYear() && d.getMonth()===h.getMonth() && d.getDate()===h.getDate();
}

function estadoDe(e, fb="pendiente"){ return String(e || fb).toLowerCase().trim(); }

function setTxt(id, v){ const el = $(id); if (el) el.textContent = v; }

function badge(t){
  const s = norm(t);
  let cls = "info";
  if (/aprob|activ|entregad|disponible|acept|complet/.test(s)) cls = "ok";
  else if (/pend/.test(s)) cls = "warn";
  else if (/rechaz|bloque|agotad|cancel/.test(s)) cls = "bad";
  return '<span class="npBadge ' + cls + '">' + esc(t) + '</span>';
}

/* =========================================================
   NOTIFICACIONES
========================================================= */

function notificar(titulo, mensaje, tipo){
  const wrap = $("npNotifyWrap");
  if (!wrap) { console.log(titulo, mensaje); return; }

  const iconos = { success:"✓", error:"✕", warning:"!", info:"i" };
  const t = tipo || "info";

  const item = document.createElement("div");
  item.className = "npNotifyItem " + t;
  item.innerHTML =
    '<div class="npNotifyIcon">' + (iconos[t] || "i") + '</div>' +
    '<div class="npNotifyContent"><strong>' + esc(titulo) + '</strong><p>' + esc(mensaje || "") + '</p></div>' +
    '<button class="npNotifyClose" type="button">✕</button>';

  item.querySelector(".npNotifyClose").addEventListener("click", () => item.remove());
  wrap.appendChild(item);
  setTimeout(() => item.remove(), 5200);
}

const ok    = (m, t) => notificar(t || "Listo", m, "success");
const err   = (m, t) => notificar(t || "Error", m, "error");
const avisa = (m, t) => notificar(t || "Atención", m, "warning");
const info  = (m, t) => notificar(t || "Información", m, "info");

/* =========================================================
   CONFIRMACIÓN (promesa)
========================================================= */

function confirmar(titulo, mensaje, icono){
  return new Promise((resolve) => {
    const ov = $("npConfirmOverlay");
    if (!ov) { resolve(window.confirm(titulo + "\n\n" + mensaje)); return; }

    $("npConfirmIcon").textContent = icono || "?";
    $("npConfirmTitle").textContent = titulo;
    $("npConfirmMessage").textContent = mensaje;

    const btnOk = $("npConfirmAccept");
    const btnNo = $("npConfirmCancel");

    /* Se clonan los botones para eliminar listeners previos */
    const nOk = btnOk.cloneNode(true);
    const nNo = btnNo.cloneNode(true);
    btnOk.parentNode.replaceChild(nOk, btnOk);
    btnNo.parentNode.replaceChild(nNo, btnNo);

    const cerrar = (r) => { ov.classList.remove("show"); resolve(r); };
    nOk.addEventListener("click", () => cerrar(true));
    nNo.addEventListener("click", () => cerrar(false));

    ov.classList.add("show");
  });
}

/* =========================================================
   NAVEGACIÓN
========================================================= */

const NP_TITULOS = {
  resumen:      ["Resumen", "Tu billetera, tus ventas y el estado de tu negocio, de un vistazo."],
  productos:    ["Productos / Cuentas", "Publica tus servicios y administra el stock disponible."],
  ventas:       ["Mis ventas", "Cada venta se acredita al 100% en tu saldo."],
  retiros:      ["Retiros", "Solicita tu dinero. Comisión fija del 20% al retirar."],
  reembolsos:   ["Reembolsos", "Solicitudes de devolución que afectan tus ventas."],
  renovaciones: ["Renovaciones", "Confirma las extensiones de acceso que piden tus clientes."],
  tickets:      ["Tickets de soporte", "Responde a tus clientes y lleva cada caso de En revisión a Resuelto."]
};

function irASeccion(seccion){
  document.querySelectorAll(".npMenuBtn[data-section]").forEach(b => {
    b.classList.toggle("activo", b.dataset.section === seccion);
  });
  document.querySelectorAll(".npSection").forEach(s => {
    s.classList.toggle("activa", s.id === "section-" + seccion);
  });

  const t = NP_TITULOS[seccion];
  if (t) { setTxt("npPageTitle", t[0]); setTxt("npPageSubtitle", t[1]); }

  cerrarMenuMovil();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function abrirMenuMovil(){
  const s = $("npSidebar"), o = $("npOverlayMovil");
  if (s) s.classList.add("show");
  if (o) o.classList.add("show");
}
function cerrarMenuMovil(){
  const s = $("npSidebar"), o = $("npOverlayMovil");
  if (s) s.classList.remove("show");
  if (o) o.classList.remove("show");
}

/* Modales */
function abrirModal(id){ const m = $(id); if (m) m.classList.add("show"); }
function cerrarModal(id){ const m = $(id); if (m) m.classList.remove("show"); }

function abrirModalSoporte(){ prepararFormSoporte(); abrirModal("npModalSoporte"); }
function cerrarModalSoporte(){ cerrarModal("npModalSoporte"); }
function abrirModalTienda(){ cargarTiendaPublica(); abrirModal("npModalTienda"); }
function cerrarModalTienda(){ cerrarModal("npModalTienda"); }
function abrirModalVencimientos(){ renderVencimientosModal(); abrirModal("npModalVencimientos"); }
function cerrarModalVencimientos(){ cerrarModal("npModalVencimientos"); }
function cerrarModalEditarCuenta(){ cerrarModal("npModalEditarCuenta"); npCuentaEditPid = null; }

/* =========================================================
   AUTENTICACIÓN + GUARDIA DE ROL
========================================================= */

auth.onAuthStateChanged(async (user) => {
  if (!user) { window.location.replace(NP_URL_LOGIN); return; }

  let perfil = {};
  try {
    const snap = await db.ref("usuarios/" + user.uid).get();
    perfil = snap.val() || {};
  } catch (e) {
    err("No se pudo verificar tu cuenta. Revisa tu conexión.");
    return;
  }

  if (String(perfil.estado || "activo").toLowerCase() === "bloqueado") {
    await auth.signOut();
    window.location.replace(NP_URL_LOGIN);
    return;
  }

  const rol = String(perfil.rol || "cliente").toLowerCase();
  if (rol === "admin")     { window.location.replace(NP_URL_ADMIN);    return; }
  if (rol !== "proveedor") { window.location.replace(NP_URL_CATALOGO); return; }

  npUid = user.uid;
  aplicarPerfil(perfil);

  if (!npPanelIniciado) { npPanelIniciado = true; iniciarPanel(); }
});

function aplicarPerfil(p){
  npPerfil = {
    nombre:   p.nombre || p.nombreCompleto || "Proveedor",
    usuario:  p.usuario || "",
    correo:   p.correo || p.email || "",
    saldoUsd: num(p.saldoUsd),
    estado:   String(p.estado || "activo").toLowerCase()
  };

  setTxt("npPerfilNombre", npPerfil.nombre);
  setTxt("npPerfilCorreo", npPerfil.correo || "-");
  pintarNombreTienda();
  pintarSaldos();
}

function cerrarSesionProveedor(){
  auth.signOut().finally(() => window.location.replace(NP_URL_LOGIN));
}

/* =========================================================
   CARGA DE DATOS (siempre con query por proveedorId)
========================================================= */

function iniciarPanel(){
  prepararFormularios();

  /* Perfil propio: lectura directa permitida */
  db.ref("usuarios/" + npUid).on("value", (s) => {
    const d = s.val();
    if (!d) return;
    if (String(d.estado||"activo").toLowerCase() === "bloqueado") { cerrarSesionProveedor(); return; }
    aplicarPerfil(d);
    npMarcarCarga("perfil");
  }, (e) => { console.error("perfil:", e.message); npMarcarCarga("perfil"); });

  /* Ficha pública propia */
  db.ref("proveedoresPublicos/" + npUid).on("value", (s) => {
    npPublico = s.val() || {};
    npMarcarCarga("publico");
    prepararFormSoporte();
    pintarNombreTienda();
  }, () => { npPublico = {}; pintarNombreTienda(); npMarcarCarga("publico"); });

  /* Categorías (lectura pública) → combo de plataformas.
     Esta es la MISMA lista que crea el administrador desde su
     panel en /categorias. */
  db.ref("categorias").on("value", (s) => {
    npCategorias = s.val() || {};
    npMarcarCarga("categorias");
    renderDatalistPlataformas();
  }, () => { npCategorias = {}; npMarcarCarga("categorias"); });

  /* Productos propios */
  db.ref("productos").orderByChild("proveedorId").equalTo(npUid).on("value", (s) => {
    npProductos = s.val() || {};
    console.log("✅ productos propios:", Object.keys(npProductos).length);
    sincronizarListenersCuentas();
    renderTablaProductos();
    renderSelectProductoCuentas();
    renderResumen();
    npMarcarCarga("productos");
  }, (e) => {
    npProductos = {};
    npMarcarCarga("productos");
    renderTablaProductos();
    err("No se pudieron leer tus productos: " + e.message);
  });

  /* Ventas propias */
  db.ref("ventas").orderByChild("proveedorId").equalTo(npUid).on("value", (s) => {
    npVentas = s.val() || {};
    console.log("✅ ventas:", Object.keys(npVentas).length);
    renderTablaVentas();
    renderResumen();
    renderRetiroCalculo();
    npMarcarCarga("ventas");
  }, (e) => { npVentas = {}; renderTablaVentas(); console.error("ventas:", e.message); npMarcarCarga("ventas"); });

  /* Retiros propios */
  db.ref("retirosProveedores").orderByChild("proveedorId").equalTo(npUid).on("value", (s) => {
    npRetiros = s.val() || {};
    npMarcarCarga("retiros");
    console.log("✅ retiros:", Object.keys(npRetiros).length);
    renderTablaRetiros();
    renderResumen();
    renderRetiroCalculo();
  }, (e) => { npRetiros = {}; renderTablaRetiros(); console.error("retiros:", e.message); npMarcarCarga("retiros"); });

  /* Movimientos de saldo: nodo propio */
  db.ref("movimientosSaldo/" + npUid).limitToLast(60).on("value", (s) => {
    npMovimientos = s.val() || {};
    npMarcarCarga("movimientos");
    renderMovimientos();
  }, () => { npMovimientos = {}; renderMovimientos(); npMarcarCarga("movimientos"); });

  /* Reembolsos que me afectan */
  db.ref("reembolsos").orderByChild("proveedorId").equalTo(npUid).on("value", (s) => {
    npReembolsos = s.val() || {};
    npMarcarCarga("reembolsos");
    renderReembolsos();
    renderResumen();
    renderTablaVentas();
  }, () => { npReembolsos = {}; renderReembolsos(); npMarcarCarga("reembolsos"); });

  /* Renovaciones de mis productos */
  db.ref("renovaciones").orderByChild("proveedorId").equalTo(npUid).on("value", (s) => {
    npRenovaciones = s.val() || {};
    npMarcarCarga("renovaciones");
    renderRenovaciones();
    renderResumen();
  }, () => { npRenovaciones = {}; renderRenovaciones(); npMarcarCarga("renovaciones"); });

  /* Tickets de soporte de mis clientes */
  escucharTicketsProv();

  generarNuevoIdProducto();
}

/* Cuentas: un listener por producto propio */
function sincronizarListenersCuentas(){
  const ids = Object.keys(npProductos);

  ids.forEach((pid) => {
    if (npCuentasRefs[pid]) return;
    const ref = db.ref("cuentas/" + pid);
    npCuentasRefs[pid] = ref;
    ref.on("value", (s) => {
      npCuentas[pid] = s.val() || {};
      if (npTkActual && npTkReempId !== npTkActual) pintarReemplazoTicket();
      renderTablaProductos();
      renderCuentasProducto();
      renderResumen();
      refrescarVencimientos();
      renderTablaVentas();
      npRevisarCarga();
    }, () => { npCuentas[pid] = {}; npRevisarCarga(); });
  });

  Object.keys(npCuentasRefs).forEach((pid) => {
    if (ids.includes(pid)) return;
    try { npCuentasRefs[pid].off(); } catch(e){}
    delete npCuentasRefs[pid];
    delete npCuentas[pid];
  });
}

/* =========================================================
   HELPERS DE NEGOCIO
========================================================= */

/* =========================================================
   VENCIMIENTO POR CALENDARIO (v14)
   1 mes = mismo día del mes siguiente (27/11 → 27/12), no 30 días.
   - Duraciones múltiplo de 365 → años (12 meses c/u)
   - Duraciones múltiplo de 30  → meses de calendario
   - Otras (7, 15, personalizadas) → días exactos
   - 3650 o más = permanente (se suman días tal cual)
   Si el mes siguiente no tiene ese día (31 → feb), vence el
   último día de ese mes.
========================================================= */
function sumarDuracion(inicioMs, dias){
  const ini = Number(inicioMs || 0);
  const d = Math.round(Number(dias || 0));
  if (!ini || d <= 0) return ini;
  if (d >= 3650) return ini + d * 24 * 60 * 60 * 1000;

  const f = new Date(ini);
  let meses = 0;
  if (d % 365 === 0) meses = (d / 365) * 12;
  else if (d % 30 === 0) meses = d / 30;

  if (meses > 0) {
    const dia = f.getDate();
    f.setDate(1);
    f.setMonth(f.getMonth() + meses);
    const ultimo = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
    f.setDate(Math.min(dia, ultimo));
  } else {
    f.setDate(f.getDate() + d);
  }
  return f.getTime();
}

function esIlimitado(p){ return !!p && p.stockIlimitado === true; }

function stockReal(pid){
  const c = npCuentas[pid] || {};
  return Object.values(c).filter(x => estadoDe(x.estado, "disponible") === "disponible").length;
}

function montoVenta(v){
  if (v.montoProveedorUsd !== undefined) return num(v.montoProveedorUsd);
  return num(v.precioUsd);
}

function comisionDe(m){ return red(num(m) * NP_COMISION_RETIRO); }
function netoDe(m){ return red(num(m) - comisionDe(m)); }

/* Saldo congelado: ventas de las últimas 24 h */
function saldoCongelado(){
  const limite = Date.now() - NP_RETENCION_MS;
  let total = 0;
  Object.values(npVentas).forEach(v => { if (ts(v.fecha) >= limite) total += montoVenta(v); });
  return red(total);
}

function retirosPendientesMonto(){
  let t = 0;
  Object.values(npRetiros).forEach(r => { if (estadoDe(r.estado) === "pendiente") t += num(r.montoUsd); });
  return red(t);
}

/* Lo que realmente puede pedir hoy */
function saldoDisponible(){
  const d = red(npPerfil.saldoUsd - saldoCongelado() - retirosPendientesMonto());
  return d > 0 ? d : 0;
}

function totalGenerado(){
  let t = 0;
  Object.values(npVentas).forEach(v => { t += montoVenta(v); });
  return red(t);
}

function nivelActual(generado){
  for (let i = NP_NIVELES.length - 1; i >= 0; i--) {
    if (generado >= NP_NIVELES[i].min) return NP_NIVELES[i];
  }
  return NP_NIVELES[0];
}

function pintarSaldos(){
  const s = npPerfil.saldoUsd;
  const disp = saldoDisponible();
  const cong = saldoCongelado();

  setTxt("npSaldoUsd", usd(s));
  setTxt("npSaldoPen", "≈ " + pen(s));
  setTxt("npHeroSaldoUsd", usd(s));
  setTxt("npHeroSaldoPen", "≈ " + pen(s));
  setTxt("npHeroSaldoDisponible", usd(disp));
  setTxt("npHeroSaldoCongelado", usd(cong));

  setTxt("npStatSaldoRetiros", usd(disp));
  setTxt("npStatSaldoCongelado", usd(cong));
  setTxt("npStatSaldoReembolsos", usd(s));
  setTxt("npStatSaldoRenovaciones", usd(s));
  setTxt("npRetiroDisponibleTexto", usd(disp));

  const noticia = $("npRetencionNoticeRetiros");
  if (noticia) {
    noticia.style.display = cong > 0 ? "flex" : "none";
    setTxt("npRetencionTextoMonto", usd(cong));
  }
}

/* =========================================================
   RESUMEN
========================================================= */

function renderResumen(){
  let vHoy = 0, vTot = 0, gen = 0;

  Object.values(npVentas).forEach(v => {
    vTot++;
    gen += montoVenta(v);
    if (esHoy(v.fecha)) vHoy++;
  });

  gen = red(gen);

  setTxt("npStatVentasHoy", String(vHoy));
  setTxt("npStatVentasTotales", String(vTot));
  setTxt("npStatTotalGenerado", usd(gen));
  setTxt("npStatVentasHoy2", String(vHoy));
  setTxt("npStatVentasTotales2", String(vTot));

  const pend = Object.values(npRetiros).filter(r => estadoDe(r.estado) === "pendiente").length;
  setTxt("npStatRetirosPend", String(pend));
  setTxt("npStatRetirosPend2", String(pend));

  /* Nivel */
  const nivel = nivelActual(gen);
  const chip1 = $("npNivelChip"), chip2 = $("npNivelChipHero");
  [chip1, chip2].forEach(c => {
    if (!c) return;
    c.textContent = nivel.nombre;
    c.classList.toggle("lvl-top", nivel.clase === "lvl-top");
  });

  const barra = $("npNivelProgresoBarra");
  if (nivel.max === null) {
    if (barra) barra.style.width = "100%";
    setTxt("npNivelProgresoTexto", usd(gen) + " generados · nivel máximo");
  } else {
    const rango = nivel.max - nivel.min;
    const avance = Math.min(100, Math.max(0, ((gen - nivel.min) / rango) * 100));
    if (barra) barra.style.width = avance.toFixed(1) + "%";
    setTxt("npNivelProgresoTexto", usd(gen) + " de " + usd(nivel.max) + " generados");
  }

  pintarSaldos();
  renderAvisoVencimientos();

  /* Badges del menú */
  const bR = $("npBadgeReembolsos");
  const nR = Object.values(npReembolsos).filter(r => estadoDe(r.estado) === "pendiente").length;
  if (bR) { bR.textContent = String(nR); bR.classList.toggle("visible", nR > 0); }

  const bN = $("npBadgeRenovaciones");
  const nN = Object.values(npRenovaciones).filter(r => estadoDe(r.estado) === "pendiente").length;
  if (bN) { bN.textContent = String(nN); bN.classList.toggle("visible", nN > 0); }

  setTxt("npStatReembolsosPend", String(nR));
  setTxt("npStatRenovacionesPend", String(nN));
}

function renderMovimientos(){
  const cont = $("npMovimientos");
  if (!cont) return;

  const ids = Object.keys(npMovimientos)
    .sort((a,b) => ts(npMovimientos[b].fecha) - ts(npMovimientos[a].fecha))
    .slice(0, 12);

  if (!ids.length) {
    cont.innerHTML = '<div class="npEmpty">Aún no hay movimientos registrados.</div>';
    return;
  }

  cont.innerHTML = ids.map(id => {
    const m = npMovimientos[id];
    const suma = m.signo === "+";
    const iconos = { venta:"💰", retiro:"🏦", reembolso:"↩️", ajuste:"⚙️", recarga:"💳" };
    return '<div class="npMov' + (suma ? "" : " neg") + '">' +
      '<div class="npMovIcon">' + (iconos[m.tipo] || "•") + '</div>' +
      '<div class="npMovInfo">' +
        '<strong>' + esc(m.tipo || "movimiento") + '</strong>' +
        '<span>' + esc(m.detalle || "-") + ' · ' + esc(fechaLarga(m.fecha)) + '</span>' +
      '</div>' +
      '<div class="npMovMonto">' + (suma ? "+" : "-") + usd(m.montoUsd) + '</div>' +
    '</div>';
  }).join("");
}

/* =========================================================
   AVISO DE VENCIMIENTOS  (v11)

   Cada cuenta entregada que vence dentro de NP_DIAS_AVISO días
   (o que ya venció) aparece en el aviso y en el modal hasta que
   el proveedor decide:

   · «Renovó»    → pasa a la lista «Renovaron» de su correo. Ahí
                   se aplica la nueva contraseña SOLO a las que
                   renovaron de ese correo y se reinicia su
                   vigencia. Luego desaparecen del modal.
   · «No renovó» → se descarta y desaparece del modal. No se le
                   cambia nada. Vuelve a aparecer solo si su
                   vigencia cambia (p. ej. si se renueva después).

   Campos que se guardan en /cuentas/{pid}/{cid}:
     renovado (true/false), avisoNoRenovo, avisoCicloVence
     (la fecha de vencimiento que se descartó), avisoFecha.
========================================================= */

const NP_MS_DIA = 24 * 60 * 60 * 1000;
let npVencVerDescartadas = false;

/* Todas las cuentas entregadas por vencer o vencidas,
   con su estado de decisión. */
function cuentasPorVencer(){
  const lista = [];
  const ahora = Date.now();

  Object.keys(npProductos).forEach(pid => {
    const p = npProductos[pid];
    const dur = num(p.duracionDias);
    if (dur <= 0 || dur >= 3650) return;      // sin vencimiento / permanente

    const cuentas = npCuentas[pid] || {};
    Object.keys(cuentas).forEach(cid => {
      const c = cuentas[cid];
      if (estadoDe(c.estado, "disponible") !== "usada") return;
      if (!c.fechaVenta) return;

      const vence = sumarDuracion(ts(c.fechaVenta), dur);
      const dias = Math.ceil((vence - ahora) / NP_MS_DIA);
      if (dias > NP_DIAS_AVISO) return;

      const descartada = c.avisoNoRenovo === true && num(c.avisoCicloVence) === vence;

      lista.push({
        pid, cid,
        producto: p.nombre || pid,
        correo: c.correo || "-",
        perfil: c.perfil || "",
        comprador: c.compradorNombre || "Cliente",
        vence, dias,
        renovado: c.renovado === true && !descartada,
        descartada
      });
    });
  });

  return lista.sort((a,b) => a.vence - b.vence);
}

/* ---------- Aviso del Resumen (se puede cerrar) ---------- */

function claveAvisoOculto(){ return "np_aviso_venc_oculto_" + (npUid || ""); }

/* Firma de lo que hay pendiente: si aparece algo nuevo, el aviso vuelve */
function firmaAvisoVenc(lista){
  return lista.filter(x => !x.descartada).map(x => x.pid + "|" + x.cid + "|" + x.vence + "|" + (x.renovado ? 1 : 0)).sort().join(",");
}

function ocultarAvisoVencimientos(event){
  if (event) event.stopPropagation();
  try { localStorage.setItem(claveAvisoOculto(), firmaAvisoVenc(cuentasPorVencer())); } catch(e){}
  renderAvisoVencimientos();
  info("Aviso ocultado. Volverá a aparecer cuando haya cuentas nuevas por vencer.");
}

function renderAvisoVencimientos(){
  const box = $("npAvisoVencimientos");
  if (!box) return;

  const lista = cuentasPorVencer();
  const pendientes = lista.filter(x => !x.descartada && !x.renovado);
  const renovados  = lista.filter(x => x.renovado);
  const icono = $("npAvisoVencIcono");

  if (!pendientes.length && !renovados.length) {
    box.style.display = "";
    box.classList.add("npAvisoOk");
    box.classList.remove("npAvisoSoloClave");
    if (icono) icono.textContent = "✓";
    setTxt("npAvisoVencTitulo", "Todo al día");
    setTxt("npAvisoVencSubtitulo", "No tienes cuentas entregadas por vencer pendientes de revisar.");
    return;
  }

  /* ¿El proveedor lo cerró y no hay nada nuevo desde entonces? */
  let oculto = "";
  try { oculto = localStorage.getItem(claveAvisoOculto()) || ""; } catch(e){}
  if (oculto && oculto === firmaAvisoVenc(lista)) {
    box.style.display = "none";
    return;
  }
  box.style.display = "";

  box.classList.remove("npAvisoOk");
  box.classList.toggle("npAvisoSoloClave", !pendientes.length && renovados.length > 0);

  const vencidas = pendientes.filter(x => x.dias < 0).length;
  const criticas = pendientes.filter(x => x.dias >= 0 && x.dias <= 1).length;

  if (pendientes.length) {
    if (icono) icono.textContent = "!";
    setTxt("npAvisoVencTitulo",
      pendientes.length + " cuenta(s) por revisar" + (vencidas ? " · " + vencidas + " vencida(s)" : ""));
    setTxt("npAvisoVencSubtitulo",
      (criticas ? criticas + " vencen hoy o mañana. " : "") +
      (renovados.length ? renovados.length + " renovaron y esperan nueva contraseña. " : "") +
      "Toca aquí para marcar quién renovó y quién no.");
  } else {
    if (icono) icono.textContent = "🔑";
    setTxt("npAvisoVencTitulo", renovados.length + " renovación(es) esperando nueva contraseña");
    setTxt("npAvisoVencSubtitulo", "Toca aquí para aplicar la nueva contraseña a quienes renovaron.");
  }
}

/* ---------- Modal ---------- */

function idGrupoVenc(pid, correo){
  return "g" + Array.from(pid + "|" + correo).reduce((a,c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0).toString(36).replace("-", "n");
}

function textoDias(x){
  if (x.dias < 0)  return "vencida hace " + Math.abs(x.dias) + " día(s)";
  if (x.dias === 0) return "vence hoy";
  if (x.dias === 1) return "vence mañana";
  return "vence en " + x.dias + " días";
}

function renderVencimientosModal(){
  const cont = $("npListaVencimientos");
  if (!cont) return;

  const lista = cuentasPorVencer();
  const activos = lista.filter(x => !x.descartada);
  const descartadas = lista.filter(x => x.descartada);
  const vencidasPend = activos.filter(x => !x.renovado && x.dias < 0).length;

  /* Barra superior */
  let html =
    '<div class="npVencToolbar">' +
      '<div class="npVencResumen">' +
        '<span><b>' + activos.filter(x => !x.renovado).length + '</b> por decidir</span>' +
        '<span><b>' + activos.filter(x => x.renovado).length + '</b> renovaron</span>' +
        '<span><b>' + descartadas.length + '</b> no renovaron</span>' +
      '</div>' +
      '<div class="npVencToolbarBtns">' +
        (vencidasPend
          ? '<button type="button" class="npBtnMini del" onclick="vaciarVencidas()">Vaciar vencidas (' + vencidasPend + ')</button>'
          : '') +
        (descartadas.length
          ? '<button type="button" class="npBtnMini toggle" onclick="toggleVerDescartadas()">' +
              (npVencVerDescartadas ? "Ocultar descartadas" : "Ver descartadas (" + descartadas.length + ")") + '</button>'
          : '') +
      '</div>' +
    '</div>';

  if (!activos.length && !(npVencVerDescartadas && descartadas.length)) {
    cont.innerHTML = html + '<div class="npEmpty">✓ No hay cuentas por vencer pendientes. Todo revisado.</div>';
    return;
  }

  /* Agrupar por producto + correo */
  const grupos = {};
  activos.forEach(x => {
    const k = x.pid + "||" + x.correo;
    if (!grupos[k]) grupos[k] = { pid: x.pid, producto: x.producto, correo: x.correo, pend: [], ren: [] };
    (x.renovado ? grupos[k].ren : grupos[k].pend).push(x);
  });

  html += Object.keys(grupos).map(k => {
    const g = grupos[k];
    const gid = idGrupoVenc(g.pid, g.correo);

    const filasPend = g.pend.map(x =>
      '<div class="npVencCliente">' +
        '<div class="npVencClienteInfo">' +
          '<strong>' + esc(x.comprador) + (x.perfil ? " · " + esc(x.perfil) : "") + '</strong>' +
          '<span class="npVencDiasBadge ' + (x.dias <= 1 ? "critico" : "pronto") + '">' +
            esc(textoDias(x)) + ' · ' + esc(fechaCorta(x.vence)) + '</span>' +
        '</div>' +
        '<div class="npVencRenovadoToggle">' +
          '<button type="button" class="npVencRenovadoBtn si" onclick="marcarRenovo(\'' + escJS(x.pid) + '\',\'' + escJS(x.cid) + '\')">✓ Renovó</button>' +
          '<button type="button" class="npVencRenovadoBtn no" onclick="marcarNoRenovo(\'' + escJS(x.pid) + '\',\'' + escJS(x.cid) + '\')">✕ No renovó</button>' +
        '</div>' +
      '</div>'
    ).join("");

    const bloqueRen = g.ren.length
      ? '<div class="npVencRenovaron">' +
          '<div class="npVencRenovaronHead">🔁 Renovaron (' + g.ren.length + ') · la nueva contraseña se aplica solo a estas</div>' +
          g.ren.map(x =>
            '<div class="npVencRenChip">' +
              '<span>' + esc(x.comprador) + (x.perfil ? " · " + esc(x.perfil) : "") + '</span>' +
              '<button type="button" onclick="deshacerRenovo(\'' + escJS(x.pid) + '\',\'' + escJS(x.cid) + '\')">Deshacer</button>' +
            '</div>'
          ).join("") +
          '<div class="npVencAplicarRow">' +
            '<input type="text" class="npMiniInput" id="clave_' + gid + '" placeholder="Nueva contraseña para los ' + g.ren.length + ' que renovaron">' +
            '<button type="button" class="npBtn npBtnCyan" onclick="aplicarClaveVencimiento(\'' + escJS(g.pid) + '\',\'' + escJS(g.correo) + '\',\'clave_' + gid + '\')">Aplicar y renovar</button>' +
          '</div>' +
          '<button type="button" class="npVencSinClave" onclick="renovarSinClave(\'' + escJS(g.pid) + '\',\'' + escJS(g.correo) + '\')">Renovar sin cambiar la contraseña</button>' +
        '</div>'
      : '';

    return '<div class="npVencGrupo">' +
      '<div class="npVencGrupoHead">' +
        '<div><h4>' + esc(g.producto) + '</h4><p>' + esc(g.correo) + '</p></div>' +
      '</div>' +
      (filasPend ? '<div class="npVencClientesLista">' + filasPend + '</div>' : '') +
      bloqueRen +
    '</div>';
  }).join("");

  /* Descartadas (para corregir un clic equivocado) */
  if (npVencVerDescartadas && descartadas.length) {
    html += '<div class="npVencGrupo npVencDescartadas">' +
      '<div class="npVencGrupoHead"><div><h4>No renovaron</h4><p>Ya no aparecen en el aviso. Puedes restaurarlas si te equivocaste.</p></div></div>' +
      '<div class="npVencClientesLista">' +
        descartadas.map(x =>
          '<div class="npVencCliente">' +
            '<div class="npVencClienteInfo">' +
              '<strong>' + esc(x.comprador) + (x.perfil ? " · " + esc(x.perfil) : "") + '</strong>' +
              '<span>' + esc(x.producto) + ' · ' + esc(x.correo) + ' · ' + esc(fechaCorta(x.vence)) + '</span>' +
            '</div>' +
            '<button type="button" class="npBtnMini edit" onclick="restaurarVencimiento(\'' + escJS(x.pid) + '\',\'' + escJS(x.cid) + '\')">Restaurar</button>' +
          '</div>'
        ).join("") +
      '</div>' +
    '</div>';
  }

  cont.innerHTML = html;
}

/* Refresca aviso + modal (si está abierto) */
function refrescarVencimientos(){
  renderAvisoVencimientos();
  const m = $("npModalVencimientos");
  if (m && m.classList.contains("show")) renderVencimientosModal();
}

/* Escribe en la cuenta y actualiza la caché local al instante */
async function escribirCuenta(pid, cid, cambios){
  const c = (npCuentas[pid] || {})[cid];
  if (c) Object.keys(cambios).forEach(k => {
    if (cambios[k] === null) delete c[k]; else c[k] = cambios[k];
  });
  refrescarVencimientos();
  await db.ref("cuentas/" + pid + "/" + cid).update(cambios);
}

function marcarRenovo(pid, cid){
  escribirCuenta(pid, cid, { renovado: true, avisoNoRenovo: null, avisoCicloVence: null, avisoFecha: Date.now() })
    .catch(e => err("No se pudo guardar: " + e.message));
}

function deshacerRenovo(pid, cid){
  escribirCuenta(pid, cid, { renovado: false })
    .catch(e => err("No se pudo guardar: " + e.message));
}

function marcarNoRenovo(pid, cid){
  const x = cuentasPorVencer().find(i => i.pid === pid && i.cid === cid);
  if (!x) return;
  escribirCuenta(pid, cid, {
    renovado: false,
    avisoNoRenovo: true,
    avisoCicloVence: x.vence,
    avisoAtendido: true,
    avisoFecha: Date.now()
  }).catch(e => err("No se pudo guardar: " + e.message));
}

function restaurarVencimiento(pid, cid){
  escribirCuenta(pid, cid, { avisoNoRenovo: null, avisoCicloVence: null, avisoAtendido: false })
    .catch(e => err("No se pudo restaurar: " + e.message));
}

function toggleVerDescartadas(){
  npVencVerDescartadas = !npVencVerDescartadas;
  renderVencimientosModal();
}

/* Marca como «No renovó» todas las que ya vencieron y nadie revisó */
async function vaciarVencidas(){
  const vencidas = cuentasPorVencer().filter(x => !x.descartada && !x.renovado && x.dias < 0);
  if (!vencidas.length) return;

  const seguro = await confirmar(
    "Vaciar vencidas",
    "Se marcarán " + vencidas.length + " cuenta(s) ya vencidas como «No renovó» y saldrán del aviso. " +
    "No se les cambia ningún dato. Podrás restaurarlas desde «Ver descartadas».",
    "🧹"
  );
  if (!seguro) return;

  const ahora = Date.now();
  const updates = {};
  vencidas.forEach(x => {
    const base = "cuentas/" + x.pid + "/" + x.cid + "/";
    updates[base + "renovado"] = false;
    updates[base + "avisoNoRenovo"] = true;
    updates[base + "avisoCicloVence"] = x.vence;
    updates[base + "avisoAtendido"] = true;
    updates[base + "avisoFecha"] = ahora;
  });

  try {
    await db.ref().update(updates);
    ok(vencidas.length + " cuenta(s) vencida(s) retiradas del aviso.");
  } catch (e) { err("No se pudo vaciar: " + e.message); }
}

/* Renueva las marcadas «Renovó» de ESE correo de ESE producto */
function updatesRenovacion(pid, objetivo, nuevaClave){
  const updates = {};
  const ahora = Date.now();
  const cuentas = npCuentas[pid] || {};
  objetivo.forEach(cid => {
    const base = "cuentas/" + pid + "/" + cid + "/";
    if (nuevaClave) updates[base + "clave"] = nuevaClave;
    updates[base + "fechaVenta"] = ahora;              // reinicia la vigencia
    updates[base + "renovado"] = false;
    updates[base + "avisoAtendido"] = true;
    updates[base + "avisoNoRenovo"] = null;
    updates[base + "avisoCicloVence"] = null;
    updates[base + "vecesRenovada"] = num((cuentas[cid] || {}).vecesRenovada) + 1;
    updates[base + "fechaUltimaRenovacion"] = ahora;
  });
  return updates;
}

function renovadosDeCorreo(pid, correo){
  return cuentasPorVencer()
    .filter(x => x.pid === pid && x.correo === correo && x.renovado)
    .map(x => x.cid);
}

async function aplicarClaveVencimiento(pid, correo, inputId){
  const input = $(inputId);
  const nueva = input ? String(input.value || "").trim() : "";
  if (nueva.length < 4) { avisa("Escribe una contraseña de al menos 4 caracteres."); if (input) input.focus(); return; }

  const objetivo = renovadosDeCorreo(pid, correo);
  if (!objetivo.length) { avisa("Marca primero quién renovó (botón «Renovó»)."); return; }

  const seguro = await confirmar(
    "Aplicar nueva contraseña",
    "Se cambiará la contraseña a " + objetivo.length + " cuenta(s) del correo " + correo +
    " que renovaron, y se reiniciará su vigencia. Las que no renovaron no se tocan.",
    "🔑"
  );
  if (!seguro) return;

  try {
    await db.ref().update(updatesRenovacion(pid, objetivo, nueva));
    ok("Contraseña aplicada y vigencia reiniciada en " + objetivo.length + " cuenta(s).");
  } catch (e) { err("No se pudo aplicar: " + e.message); }
}

async function renovarSinClave(pid, correo){
  const objetivo = renovadosDeCorreo(pid, correo);
  if (!objetivo.length) return;

  const seguro = await confirmar(
    "Renovar sin cambiar contraseña",
    "Se reiniciará la vigencia de " + objetivo.length + " cuenta(s) del correo " + correo + " sin modificar su contraseña.",
    "🔁"
  );
  if (!seguro) return;

  try {
    await db.ref().update(updatesRenovacion(pid, objetivo, ""));
    ok("Vigencia reiniciada en " + objetivo.length + " cuenta(s).");
  } catch (e) { err("No se pudo renovar: " + e.message); }
}

/* =========================================================
   NOMBRE DE LA TIENDA (v11)
   El nombre público del proveedor vive en
   /proveedoresPublicos/{uid}/nombre. Al cambiarlo:
   · se actualiza proveedorNombre en TODOS tus productos,
   · los productos nuevos ya lo toman (guardarProducto usa
     npPublico.nombre),
   · retiros y soporte también usan el nombre nuevo.
   Las ventas y compras ya realizadas conservan el nombre
   con el que se hicieron (son historial).
========================================================= */

function nombreTiendaActual(){ return npPublico.nombre || npPerfil.nombre || "Proveedor"; }

function pintarNombreTienda(){
  setTxt("npPerfilTienda", nombreTiendaActual());
}

function abrirModalNombreTienda(){
  const inp = $("npNombreTiendaInput");
  if (inp) inp.value = nombreTiendaActual();
  setTxt("npNombreTiendaConteo", Object.keys(npProductos).length + " producto(s) se actualizarán con el nuevo nombre.");
  abrirModal("npModalNombreTienda");
  if (inp) setTimeout(() => { inp.focus(); inp.select(); }, 60);
}
function cerrarModalNombreTienda(){ cerrarModal("npModalNombreTienda"); }

async function guardarNombreTienda(event){
  if (event) event.preventDefault();

  const inp = $("npNombreTiendaInput");
  const nuevo = String((inp || {}).value || "").replace(/\s+/g, " ").trim();
  const actual = nombreTiendaActual();

  if (nuevo.length < 3)  { avisa("El nombre debe tener al menos 3 caracteres."); return; }
  if (nuevo.length > 40) { avisa("El nombre puede tener como máximo 40 caracteres."); return; }
  if (nuevo === actual)  { avisa("Ese ya es tu nombre actual."); return; }

  const btn = $("npBtnGuardarNombreTienda");
  if (btn) { btn.disabled = true; btn.textContent = "Guardando..."; }

  try {
    /* No permitir el mismo nombre que otro proveedor */
    const snap = await db.ref("proveedoresPublicos").get();
    const todos = snap.val() || {};
    const repetido = Object.keys(todos).some(uid => uid !== npUid && norm((todos[uid] || {}).nombre) === norm(nuevo));
    if (repetido) { avisa("Ya existe otro proveedor con ese nombre. Elige uno distinto."); return; }

    const seguro = await confirmar(
      "Cambiar nombre de tienda",
      "Tu tienda pasará de «" + actual + "» a «" + nuevo + "». Se actualizarán tus " +
      Object.keys(npProductos).length + " producto(s) y los nuevos usarán este nombre.",
      "🏬"
    );
    if (!seguro) return;

    const ahora = Date.now();
    const updates = {};
    updates["proveedoresPublicos/" + npUid + "/nombre"] = nuevo;
    updates["proveedoresPublicos/" + npUid + "/actualizado"] = ahora;
    Object.keys(npProductos).forEach(pid => {
      updates["productos/" + pid + "/proveedorNombre"] = nuevo;
    });

    await db.ref().update(updates);

    npPublico.nombre = nuevo;
    pintarNombreTienda();
    cerrarModalNombreTienda();
    ok("Ahora tu tienda se llama «" + nuevo + "». " + Object.keys(npProductos).length + " producto(s) actualizados.");
  } catch (e) {
    err("No se pudo cambiar el nombre: " + e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Guardar nombre"; }
  }
}

/* =========================================================
   PRODUCTOS
========================================================= */

function generarNuevoIdProducto(){
  npNuevoProdId = db.ref("productos").push().key;
  setTxt("npProdIdTexto", npNuevoProdId);
}

/* =========================================================
   COMBO DE PLATAFORMA (categorías del admin)
========================================================= */

function categoriasOrdenadas(){
  return Object.values(npCategorias || {})
    .filter(c => c && c.nombre)
    .sort((a,b) => {
      const oa = Number(a.orden) || 9999;
      const ob = Number(b.orden) || 9999;
      if (oa !== ob) return oa - ob;
      return norm(a.nombre).localeCompare(norm(b.nombre));
    });
}

function renderDatalistPlataformas(){
  renderComboPanel();
  actualizarIndicadorPlataforma();
}

function renderComboPanel(){
  const panel = $("npComboPanel");
  if (!panel) return;

  const valor = String(($("prodPlataforma")||{}).value || "").trim();
  const filtro = norm(valor);
  const cats = categoriasOrdenadas();

  if (!cats.length) {
    panel.innerHTML = '<div class="npComboEmpty">El administrador todavía no creó categorías. Pídele que las cree desde su panel.</div>';
    return;
  }

  const visibles = filtro ? cats.filter(c => norm(c.nombre).includes(filtro)) : cats;

  let html = visibles.map(c => {
    const activa = norm(c.nombre) === filtro;
    return '<button type="button" class="npComboItem' + (activa ? " on" : "") + '" ' +
      'onclick="elegirCategoriaPlataforma(\'' + escJS(c.nombre) + '\')">' +
      (c.imagen ? '<img src="' + esc(c.imagen) + '" alt="">' : '<span class="npComboItemDot"></span>') +
      esc(c.nombre) +
    '</button>';
  }).join("");

  if (!visibles.length) {
    html = '<div class="npComboEmpty">No hay categorías que coincidan con «' + esc(valor) + '».</div>';
  }

  if (valor && !cats.some(c => norm(c.nombre) === filtro)) {
    html += '<div class="npComboItemNueva">➕ Se creará «' + esc(valor) + '» al guardar</div>';
  }

  panel.innerHTML = html;
}

function abrirComboPlataforma(){
  const wrap = $("npComboPlataforma");
  if (!wrap) return;
  renderComboPanel();
  wrap.classList.add("open");
}
function cerrarComboPlataforma(){
  const wrap = $("npComboPlataforma");
  if (wrap) wrap.classList.remove("open");
}

function elegirCategoriaPlataforma(nombre){
  const inp = $("prodPlataforma");
  if (!inp) return;
  inp.value = nombre;
  actualizarIndicadorPlataforma();
  cerrarComboPlataforma();
}

function actualizarIndicadorPlataforma(){
  const el = $("npPlataformaMatch");
  const valor = String(($("prodPlataforma")||{}).value || "").trim();
  const cats = categoriasOrdenadas();
  const encontrada = cats.find(c => norm(c.nombre) === norm(valor));

  if (!el) return;
  el.classList.remove("npPlataformaOk", "npPlataformaNueva");

  if (!valor) {
    el.textContent = "Escribe el nombre o toca el campo para elegir una categoría ya creada.";
    return;
  }

  if (encontrada) {
    el.textContent = "✓ Categoría seleccionada: «" + encontrada.nombre + "» (se usará su imagen del catálogo).";
    el.classList.add("npPlataformaOk");
  } else {
    el.textContent = "➕ Categoría nueva: se creará «" + valor + "» al guardar el producto.";
    el.classList.add("npPlataformaNueva");
  }
}

function conectarInputPlataforma(){
  const inp = $("prodPlataforma");
  const wrap = $("npComboPlataforma");
  const toggle = $("npComboToggle");
  if (!inp || inp.dataset.listo) return;

  inp.addEventListener("input", () => { actualizarIndicadorPlataforma(); renderComboPanel(); abrirComboPlataforma(); });
  inp.addEventListener("focus", abrirComboPlataforma);

  if (toggle) toggle.addEventListener("click", (e) => {
    e.preventDefault();
    const abierto = wrap && wrap.classList.contains("open");
    if (abierto) {
      cerrarComboPlataforma();
    } else {
      abrirComboPlataforma();
      inp.focus();
    }
  });

  document.addEventListener("click", (e) => {
    if (wrap && !wrap.contains(e.target)) cerrarComboPlataforma();
  });
  inp.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarComboPlataforma(); });

  inp.dataset.listo = "1";
}

/* Imagen de producto (v14): acepta CUALQUIER medida y la deja en un
   lienzo cuadrado fijo (800×800) para que todos los productos se vean
   del mismo tamaño en catálogo, tienda y compras.
   - Si ya es casi cuadrada, se usa completa.
   - Si es horizontal/vertical, se muestra COMPLETA (sin recortar) y el
     espacio sobrante se rellena con la misma imagen desenfocada. */
function comprimirImagen(file, lado){
  lado = lado || 800;
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("No se pudo leer el archivo."));
    fr.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error("El archivo no es una imagen válida."));
      img.onload = () => {
        const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        if (!iw || !ih) { reject(new Error("El archivo no es una imagen válida.")); return; }

        const cv = document.createElement("canvas");
        cv.width = lado; cv.height = lado;
        const ctx = cv.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.fillStyle = "#0e0f14"; ctx.fillRect(0, 0, lado, lado);

        const ratio = iw / ih;
        if (ratio > 0.92 && ratio < 1.08) {
          /* Casi cuadrada: cubre todo el lienzo */
          const k = Math.max(lado / iw, lado / ih);
          ctx.drawImage(img, (lado - iw * k) / 2, (lado - ih * k) / 2, iw * k, ih * k);
        } else {
          /* Fondo: la misma imagen, muy reducida y vuelta a ampliar = desenfoque
             (funciona en todos los navegadores, incluido Safari) */
          const mini = document.createElement("canvas");
          mini.width = 24; mini.height = 24;
          const mctx = mini.getContext("2d");
          const km = Math.max(24 / iw, 24 / ih);
          mctx.drawImage(img, (24 - iw * km) / 2, (24 - ih * km) / 2, iw * km, ih * km);
          ctx.drawImage(mini, -lado * 0.05, -lado * 0.05, lado * 1.1, lado * 1.1);
          ctx.fillStyle = "rgba(8,9,12,.45)"; ctx.fillRect(0, 0, lado, lado);

          /* Imagen completa centrada, con un pequeño margen */
          const util = lado * 0.94;
          const k = Math.min(util / iw, util / ih);
          const w = iw * k, h = ih * k;
          ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = lado * 0.03;
          ctx.drawImage(img, (lado - w) / 2, (lado - h) / 2, w, h);
          ctx.shadowBlur = 0;
        }
        resolve(cv.toDataURL("image/jpeg", 0.86));
      };
      img.src = e.target.result;
    };
    fr.readAsDataURL(file);
  });
}

async function manejarImagenProducto(file){
  if (!file) return;
  if (file.type && !/^image\//.test(file.type)) { avisa("El archivo debe ser una imagen (JPG, PNG o WEBP)."); return; }
  if (file.size > 25*1024*1024) { avisa("La imagen es demasiado pesada (máximo 25 MB)."); return; }

  try {
    setTxt("npImgNombreArchivo", "Procesando imagen…");
    npImagenProducto = await comprimirImagen(file, 800);
    const prev = $("npImgPreview");
    if (prev) prev.innerHTML = '<img src="' + npImagenProducto + '" alt="">';
    setTxt("npImgNombreArchivo", file.name);
    const q = $("npBtnQuitarImagen"); if (q) q.style.display = "";
  } catch (e) { err(e.message); }
}

function quitarImagenProducto(){
  npImagenProducto = "";
  const prev = $("npImgPreview");
  if (prev) prev.innerHTML = "🖼️";
  setTxt("npImgNombreArchivo", "Ningún archivo seleccionado");
  const inp = $("prodImagenArchivo"); if (inp) inp.value = "";
  const q = $("npBtnQuitarImagen"); if (q) q.style.display = "none";
}

function monedaPorCodigo(code){ return NP_MONEDAS.find(m => m.code === code) || NP_MONEDAS[0]; }
function monedaElegida(){ return monedaPorCodigo(($("prodMoneda") || {}).value || "USD"); }

function fmtMoneda(usdValor, m){
  const v = num(usdValor) * m.tasa;
  return m.simbolo + " " + v.toLocaleString("es-PE", { minimumFractionDigits: m.dec, maximumFractionDigits: m.dec });
}

/* Precio escrito en la moneda elegida → USD (lo que se guarda) */
function precioEnUsd(){
  const monto = num(($("prodPrecio") || {}).value);
  return red(monto / monedaElegida().tasa);
}

function prepararSelectMoneda(){
  const sel = $("prodMoneda");
  if (!sel || sel.options.length) return;
  sel.innerHTML = NP_MONEDAS.map(m => '<option value="' + m.code + '">' + m.code + ' · ' + m.simbolo + '</option>').join("");
  sel.dataset.prev = "USD";
  sel.addEventListener("change", () => {
    /* Mantiene el mismo valor en dólares al cambiar de moneda */
    const inp = $("prodPrecio");
    const ant = monedaPorCodigo(sel.dataset.prev);
    const nueva = monedaElegida();
    if (inp && inp.value !== "") {
      const usdV = num(inp.value) / ant.tasa;
      inp.value = (usdV * nueva.tasa).toFixed(nueva.dec);
    }
    if (inp) inp.step = nueva.dec ? "0.01" : "1";
    sel.dataset.prev = nueva.code;
    actualizarFxPrecio();
  });
}

function fijarMonedaUsd(){
  const sel = $("prodMoneda");
  if (sel) { sel.value = "USD"; sel.dataset.prev = "USD"; }
  const inp = $("prodPrecio"); if (inp) inp.step = "0.01";
}

function actualizarFxPrecio(){
  const usdV = precioEnUsd();
  const elegida = monedaElegida();
  const cont = $("npFxMonedas");
  if (cont) cont.innerHTML = NP_MONEDAS.map(m =>
    '<div class="npFxMoneda' + (m.code === elegida.code ? " on" : "") + '">' +
      '<span>' + m.pais + '</span><strong>' + fmtMoneda(usdV, m) + '</strong>' +
    '</div>').join("");
  setTxt("npFxGuardado", usdV > 0
    ? (elegida.code === "USD" ? "Se guarda como " + usd(usdV) + " USD." : "Se guarda como " + usd(usdV) + " USD (1 USD = " + elegida.simbolo + " " + elegida.tasa + ").")
    : "Escribe el precio en la moneda que prefieras. Se guarda en dólares.");
}

/* Duración: select fijo o fecha personalizada */
function actualizarDuracion(){
  const sel  = $("prodDuracion");
  const wrap = $("npDuracionPersonalizadaWrap");
  const hid  = $("prodDuracionDiasCalculado");
  if (!sel) return;

  if (sel.value === "personalizado") {
    if (wrap) wrap.classList.add("show");
    const f = $("prodDuracionFecha");
    const fecha = f ? f.value : "";

    if (!fecha) {
      setTxt("npDuracionEquivalenciaTexto", "Selecciona una fecha (mínimo 7 días).");
      if (hid) hid.value = "";
      return;
    }

    const dias = Math.ceil((new Date(fecha + "T23:59:59").getTime() - Date.now()) / (24*60*60*1000));
    if (dias < 7) {
      setTxt("npDuracionEquivalenciaTexto", "⚠ La fecha debe estar al menos 7 días adelante.");
      if (hid) hid.value = "";
      return;
    }

    setTxt("npDuracionEquivalenciaTexto", "Equivale a " + dias + " días de vigencia.");
    if (hid) hid.value = String(dias);
  } else {
    if (wrap) wrap.classList.remove("show");
    if (hid) hid.value = sel.value;
  }
}

function duracionElegida(){
  const hid = $("prodDuracionDiasCalculado");
  if (hid && hid.value) return parseInt(hid.value, 10);
  const sel = $("prodDuracion");
  if (sel && sel.value !== "personalizado") return parseInt(sel.value, 10);
  return 0;
}

/* Toggles genéricos (modo entrega, reembolso, renovable, soporte) */
function conectarToggle(grupoId, dataAttr, hiddenId, onCambio){
  const grupo = $(grupoId);
  if (!grupo || grupo.dataset.listo) return;

  grupo.addEventListener("click", (e) => {
    const btn = e.target.closest(".npToggleBtn");
    if (!btn) return;
    grupo.querySelectorAll(".npToggleBtn").forEach(b => b.classList.remove("on"));
    btn.classList.add("on");
    const hid = $(hiddenId);
    if (hid) hid.value = btn.dataset[dataAttr];
    if (onCambio) onCambio(btn.dataset[dataAttr]);
  });

  grupo.dataset.listo = "1";
}

function setToggle(grupoId, dataAttr, hiddenId, valor){
  const grupo = $(grupoId);
  if (!grupo) return;
  grupo.querySelectorAll(".npToggleBtn").forEach(b => {
    b.classList.toggle("on", b.dataset[dataAttr] === valor);
  });
  const hid = $(hiddenId);
  if (hid) hid.value = valor;
}

function limpiarFormProducto(){
  npEditandoProd = null;
  npImagenProducto = "";

  ["prodNombre","prodPlataforma","prodPrecio","prodDescripcion","prodReglas"].forEach(id => {
    const el = $(id); if (el) el.value = "";
  });

  actualizarIndicadorPlataforma();

  const dur = $("prodDuracion");     if (dur) dur.value = "30";
  const df  = $("prodDuracionFecha");if (df)  df.value  = "";

  setToggle("npGrupoModoEntrega", "modo", "prodModoEntrega", "automatico");
  setToggle("npGrupoReembolso", "reembolso", "prodAplicaReembolso", "si");
  setToggle("npGrupoEsRenovable", "renovable", "prodEsRenovable", "si");

  quitarImagenProducto();
  fijarMonedaUsd();
  actualizarDuracion();
  actualizarFxPrecio();

  setTxt("npTituloFormProducto", "Crear producto");
  setTxt("npBtnGuardarProducto", "Guardar producto");
  const c = $("npBtnCancelarEdicionProducto"); if (c) c.style.display = "none";

  generarNuevoIdProducto();
}

async function guardarProducto(event){
  if (event) event.preventDefault();

  const nombre      = String(($("prodNombre")||{}).value || "").trim();
  const plataforma  = String(($("prodPlataforma")||{}).value || "").trim();
  const precio      = precioEnUsd();
  const modoEntrega = String(($("prodModoEntrega")||{}).value || "automatico");
  const reembolso   = String(($("prodAplicaReembolso")||{}).value || "si");
  const esRenovable = String(($("prodEsRenovable")||{}).value || "si");
  const descripcion = String(($("prodDescripcion")||{}).value || "").trim();
  const reglas      = String(($("prodReglas")||{}).value || "").trim();
  const dias        = duracionElegida();

  if (!nombre)       { avisa("Escribe el nombre del producto."); return; }
  if (!plataforma)   { avisa("Indica la plataforma (así se agrupa en el catálogo)."); return; }
  if (!(precio > 0)) { avisa("El precio debe ser mayor a 0."); return; }
  if (!dias)         { avisa("Selecciona una duración válida."); return; }
  if (!npEditandoProd && !npImagenProducto) { avisa("Sube una imagen para el producto."); return; }

  const btn = $("npBtnGuardarProducto");
  if (btn) { btn.disabled = true; btn.textContent = "Guardando..."; }

  try {
    const editando = !!npEditandoProd;
    const id = editando ? npEditandoProd : npNuevoProdId;
    const ant = editando ? (npProductos[id] || {}) : {};
    const ilimitado = editando ? (ant.stockIlimitado === true) : false;

    const data = {
      proveedorId:     npUid,                                    // ⚠ obligatorio por reglas
      proveedorNombre: npPublico.nombre || npPerfil.nombre,
      nombre:          nombre,
      plataforma:      plataforma,
      precioUsd:       precio,
      duracionDias:    ilimitado ? 0 : dias,
      stockIlimitado:  ilimitado,
      descripcion:     descripcion || "Sin descripción disponible.",
      reglas:          reglas,
      modoEntrega:     modoEntrega,
      aplicaReembolso: reembolso,
      esRenovable:     esRenovable === "si",
      activo:          ant.activo !== undefined ? ant.activo !== false : true,
      stock:           ilimitado ? 0 : stockReal(id),
      fechaCreacion:   editando ? (num(ant.fechaCreacion) || Date.now()) : Date.now()
    };

    /* v13: la imagen se guarda aparte en /productosImg/{id} para que el
       catálogo cargue rápido. Si el producto todavía la tenía embebida,
       se mueve automáticamente al guardar. */
    const imgAnterior = String(ant.imagen || "");
    let imgNueva = npImagenProducto || "";
    if (!imgNueva && imgAnterior.indexOf("data:") === 0) imgNueva = imgAnterior;

    if (imgNueva) data.imgV = Date.now();
    else if (ant.imgV) data.imgV = ant.imgV;
    else if (imgAnterior) data.imagen = imgAnterior;          // URL externa

    try {
      await db.ref("productos/" + id).set(data);
      console.log("✅ productos OK");
    } catch (e) {
      console.error("❌ FALLÓ EN productos:", e.message);
      throw e;
    }

    if (imgNueva) {
      try {
        await db.ref("productosImg/" + id).set(imgNueva);
      } catch (e) {
        console.error("❌ FALLÓ EN productosImg:", e.message);
        throw new Error("El producto se guardó, pero la imagen no (" + e.message + "). Revisa que publicaste las reglas nuevas.");
      }
    }

    if (!ilimitado) {
      try {
        await db.ref("stock/" + id).set(data.stock);
        console.log("✅ stock OK");
      } catch (e) {
        console.error("❌ FALLÓ EN stock:", e.message);
        throw e;
      }
    }

    ok(editando ? "Producto actualizado correctamente."
                : "Producto publicado. Ahora carga su stock en la pestaña «Cuentas».");
    limpiarFormProducto();
  } catch (e) {
    err("No se pudo guardar: " + e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = npEditandoProd ? "Guardar cambios" : "Guardar producto"; }
  }
}

function editarProducto(id){
  const p = npProductos[id];
  if (!p) return;

  npEditandoProd = id;
  npImagenProducto = "";

  setTxt("npProdIdTexto", id);
  $("prodNombre").value      = p.nombre || "";
  $("prodPlataforma").value  = p.plataforma || "";
  renderDatalistPlataformas();
  fijarMonedaUsd();
  $("prodPrecio").value      = num(p.precioUsd).toFixed(2);
  $("prodDescripcion").value = p.descripcion || "";
  $("prodReglas").value      = p.reglas || "";

  setToggle("npGrupoModoEntrega", "modo", "prodModoEntrega", p.modoEntrega || "automatico");
  setToggle("npGrupoReembolso", "reembolso", "prodAplicaReembolso", p.aplicaReembolso || "si");
  setToggle("npGrupoEsRenovable", "renovable", "prodEsRenovable", p.esRenovable === false ? "no" : "si");

  const dias = String(num(p.duracionDias));
  const sel = $("prodDuracion");
  const existe = Array.from(sel.options).some(o => o.value === dias);
  if (existe) { sel.value = dias; }
  else {
    sel.value = "personalizado";
    const f = new Date(Date.now() + num(p.duracionDias) * 24*60*60*1000);
    $("prodDuracionFecha").value = f.toISOString().slice(0,10);
  }
  actualizarDuracion();
  actualizarFxPrecio();

  const prev = $("npImgPreview");
  const tieneImg = !!(p.imagen || p.imgV);
  if (prev) prev.innerHTML = p.imagen ? '<img src="' + esc(p.imagen) + '" alt="">' : "🖼️";
  if (prev && !p.imagen && p.imgV) {
    db.ref("productosImg/" + id).get().then(s => {
      const d = String(s.val() || "");
      if (d && npEditandoProd === id) prev.innerHTML = '<img src="' + esc(d) + '" alt="">';
    }).catch(() => {});
  }
  setTxt("npImgNombreArchivo", tieneImg ? "Imagen actual (opcional cambiarla)" : "Ningún archivo seleccionado");

  setTxt("npTituloFormProducto", "Editar producto");
  setTxt("npBtnGuardarProducto", "Guardar cambios");
  const c = $("npBtnCancelarEdicionProducto"); if (c) c.style.display = "";

  irASeccion("productos");
  cambiarSubpanel("npPanelProductos");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function toggleActivoProducto(id){
  const p = npProductos[id];
  if (!p) return;
  const nuevo = p.activo === false;

  db.ref("productos/" + id + "/activo").set(nuevo)
    .then(() => ok(nuevo ? "Producto activado y visible en el catálogo." : "Producto pausado."))
    .catch(e => err("No se pudo cambiar el estado: " + e.message));
}

async function eliminarProducto(id){
  const p = npProductos[id] || {};
  const cuentas = npCuentas[id] || {};
  const vendidas = Object.values(cuentas).filter(c => estadoDe(c.estado,"disponible") !== "disponible").length;

  const seguro = await confirmar(
    "Eliminar producto",
    "Se borrará «" + (p.nombre || id) + "» y sus cuentas disponibles." +
    (vendidas ? " Las " + vendidas + " cuenta(s) ya vendida(s) se conservan para tus clientes." : ""),
    "🗑️"
  );
  if (!seguro) return;

  const updates = {};
  updates["productos/" + id] = null;
  updates["stock/" + id] = null;
  updates["productosImg/" + id] = null;
  Object.keys(cuentas).forEach(cid => {
    if (estadoDe(cuentas[cid].estado, "disponible") === "disponible") {
      updates["cuentas/" + id + "/" + cid] = null;
    }
  });

  try { await db.ref().update(updates); ok("Producto eliminado."); }
  catch (e) { err("No se pudo eliminar: " + e.message); }
}

/* Mis productos (v14): buscador + categorías + estado.
   En celular la tabla se ve como tarjetas (sin deslizar). */
let npProdFiltro = { q: "", cat: "todas", estado: "todos" };

function estadoProducto(id){
  const p = npProductos[id] || {};
  if (p.activo === false) return "pausado";
  return esIlimitado(p) || stockReal(id) > 0 ? "activo" : "agotado";
}

/* Chips de categoría con conteo (se arma a partir de una lista de ids) */
function chipsCategorias(ids, actual, fnNombre){
  const cuenta = {};
  ids.forEach(id => {
    const c = String((npProductos[id] || {}).plataforma || "Sin categoría").trim() || "Sin categoría";
    cuenta[c] = (cuenta[c] || 0) + 1;
  });
  const cats = Object.keys(cuenta).sort((a, b) => a.localeCompare(b, "es"));
  return '<button type="button" class="npChip' + (actual === "todas" ? " on" : "") + '" onclick="' + fnNombre + '(\'todas\')">Todas<b>' + ids.length + '</b></button>' +
    cats.map(c => '<button type="button" class="npChip' + (actual === c ? " on" : "") + '" onclick="' + fnNombre + '(\'' + escJS(c) + '\')">' +
      esc(c) + '<b>' + cuenta[c] + '</b></button>').join("");
}

function filtrarProdCategoria(c){ npProdFiltro.cat = c; renderTablaProductos(); }
function filtrarProdEstado(e){ npProdFiltro.estado = e; renderTablaProductos(); }

/* Copia el texto de cada <th> al data-label de sus celdas (vista tarjeta) */
function etiquetarTabla(tbody){
  if (!tbody) return;
  const tabla = tbody.closest("table");
  const ths = tabla ? Array.from(tabla.querySelectorAll("thead th")).map(th => th.textContent.trim()) : [];
  tbody.querySelectorAll("tr").forEach(tr => {
    Array.from(tr.children).forEach((td, i) => { if (ths[i] && !td.hasAttribute("data-label")) td.setAttribute("data-label", ths[i]); });
  });
}

function renderTablaProductos(){
  const tbody = $("npTablaProductos");
  if (!tbody) return;

  const todos = Object.keys(npProductos)
    .sort((a,b) => norm(npProductos[a].nombre).localeCompare(norm(npProductos[b].nombre)));

  if (npProdFiltro.cat !== "todas" &&
      !todos.some(id => (String(npProductos[id].plataforma || "Sin categoría").trim() || "Sin categoría") === npProdFiltro.cat)) {
    npProdFiltro.cat = "todas";
  }

  /* Categorías (respetan la búsqueda) */
  const q = norm(npProdFiltro.q);
  const porTexto = todos.filter(id => {
    const p = npProductos[id];
    return !q || norm([p.nombre, p.plataforma, id].join(" ")).includes(q);
  });
  const cats = $("npProdCats");
  if (cats) cats.innerHTML = todos.length ? chipsCategorias(porTexto, npProdFiltro.cat, "filtrarProdCategoria") : "";

  const porCat = porTexto.filter(id => npProdFiltro.cat === "todas" ||
    (String(npProductos[id].plataforma || "Sin categoría").trim() || "Sin categoría") === npProdFiltro.cat);

  const cuentaEst = { todos: porCat.length, activo: 0, agotado: 0, pausado: 0 };
  porCat.forEach(id => { cuentaEst[estadoProducto(id)]++; });
  const est = $("npProdEstados");
  if (est) est.innerHTML = todos.length ? [["todos","Todos"],["activo","Activos"],["agotado","Agotados"],["pausado","Pausados"]]
    .map(([k, t]) => '<button type="button" class="npChip mini ' + k + (npProdFiltro.estado === k ? " on" : "") + '" onclick="filtrarProdEstado(\'' + k + '\')">' + t + '<b>' + cuentaEst[k] + '</b></button>').join("") : "";

  const ids = porCat.filter(id => npProdFiltro.estado === "todos" || estadoProducto(id) === npProdFiltro.estado);
  setTxt("npProdConteo", todos.length ? "Mostrando " + ids.length + " de " + todos.length + " producto" + (todos.length === 1 ? "" : "s") + "." : "");

  if (!todos.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="npTdEmpty"><div class="npEmpty">Aún no tienes productos registrados.</div></td></tr>';
    return;
  }
  if (!ids.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="npTdEmpty"><div class="npEmpty">No hay productos con estos filtros.</div></td></tr>';
    return;
  }

  tbody.innerHTML = ids.map(id => {
    const p = npProductos[id];
    const ilim = esIlimitado(p);
    const s = ilim ? "∞" : stockReal(id);
    const activo = p.activo !== false;
    const estado = activo ? (ilim || s > 0 ? "Activo" : "Agotado") : "Pausado";
    const renovable = p.esRenovable === false ? "No" : "Sí";

    return '<tr>' +
      '<td class="txt npTdTitulo"><strong>' + esc(p.nombre || id) + '</strong><span class="npTdSub">' + esc(p.plataforma || "Sin categoría") + '</span></td>' +
      '<td class="npTdId" style="font-size:10.5px;">' + esc(id.slice(0,12)) + '…</td>' +
      '<td class="txt npTdPlat">' + esc(p.plataforma || "-") + '</td>' +
      '<td class="txt">' + renovable + '</td>' +
      '<td class="txt">' + (p.modoEntrega === "manual" ? "Manual" : "Automático") + '</td>' +
      '<td class="txt">' + (p.aplicaReembolso === "no" ? "No" : "Sí") + '</td>' +
      '<td>' + usd(p.precioUsd) + '<br><span style="font-size:10px;opacity:.6;">' + pen(p.precioUsd) + '</span></td>' +
      '<td><strong>' + s + '</strong></td>' +
      '<td>' + badge(estado) + '</td>' +
      '<td class="npTdAcciones"><div class="npActionRow">' +
        '<button class="npBtnMini edit" onclick="editarProducto(\'' + escJS(id) + '\')">Editar</button>' +
        '<button class="npBtnMini toggle" onclick="toggleActivoProducto(\'' + escJS(id) + '\')">' + (activo ? "Pausar" : "Activar") + '</button>' +
        '<button class="npBtnMini del" onclick="eliminarProducto(\'' + escJS(id) + '\')">Borrar</button>' +
      '</div></td>' +
    '</tr>';
  }).join("");
  etiquetarTabla(tbody);
}

/* =========================================================
   CUENTAS (STOCK)
========================================================= */

function renderSelectProductoCuentas(){
  const sel = $("npCuentaProducto");
  if (!sel) return;

  const actual = sel.value;
  const ids = Object.keys(npProductos)
    .filter(id => !esIlimitado(npProductos[id]))
    .sort((a,b) => norm(npProductos[a].nombre).localeCompare(norm(npProductos[b].nombre)));

  sel.innerHTML = '<option value="">Selecciona producto</option>' +
    ids.map(id => '<option value="' + esc(id) + '">' +
      esc(npProductos[id].nombre) + (npProductos[id].plataforma ? " · " + esc(npProductos[id].plataforma) : "") +
    '</option>').join("");

  if (actual && ids.includes(actual)) sel.value = actual;
  renderCuentasProducto();
}

/* Selector de producto para cargar stock (v14).
   Todo queda abierto en pantalla: la búsqueda y las categorías
   filtran la lista al instante, sin desplegables que se cierran. */
let npPick = { q: "", cat: "todas" };

function productosConStock(){
  return Object.keys(npProductos)
    .filter(id => !esIlimitado(npProductos[id]))
    .sort((a,b) => norm(npProductos[a].nombre).localeCompare(norm(npProductos[b].nombre)));
}

function filtrarPickCategoria(c){ npPick.cat = c; renderPickerCuentas(); }

function disponiblesDe(pid){
  const c = npCuentas[pid] || {};
  return Object.keys(c).filter(cid => estadoDe(c[cid].estado, "disponible") === "disponible").length;
}

function renderPickerCuentas(){
  const lista = $("npPickLista");
  if (!lista) return;
  const sel = $("npCuentaProducto");
  const actual = sel ? sel.value : "";
  const todos = productosConStock();

  const cab = $("npPickSel");
  if (cab) {
    const p = npProductos[actual];
    cab.classList.toggle("on", !!p);
    cab.innerHTML = p
      ? '<span class="npPickSelIco">✓</span><div><small>Cargando stock en</small><strong>' + esc(p.nombre) + '</strong><em>' +
          esc(p.plataforma || "Sin categoría") + ' · ' + disponiblesDe(actual) + ' disponibles</em></div>' +
        '<button type="button" class="npBtnMini toggle" onclick="elegirProductoCuentas(\'\')">Cambiar</button>'
      : '<span>Ningún producto seleccionado. Elige uno de la lista.</span>';
  }

  if (npPick.cat !== "todas" &&
      !todos.some(id => (String(npProductos[id].plataforma || "Sin categoría").trim() || "Sin categoría") === npPick.cat)) npPick.cat = "todas";

  const q = norm(npPick.q);
  const porTexto = todos.filter(id => !q || norm([npProductos[id].nombre, npProductos[id].plataforma, id].join(" ")).includes(q));
  const cats = $("npPickCats");
  if (cats) cats.innerHTML = todos.length ? chipsCategorias(porTexto, npPick.cat, "filtrarPickCategoria") : "";

  const ids = porTexto.filter(id => npPick.cat === "todas" ||
    (String(npProductos[id].plataforma || "Sin categoría").trim() || "Sin categoría") === npPick.cat);

  if (!todos.length) { lista.innerHTML = '<div class="npEmpty">Primero crea un producto en la pestaña «Productos».</div>'; return; }
  if (!ids.length)   { lista.innerHTML = '<div class="npEmpty">No hay productos que coincidan.</div>'; return; }

  lista.innerHTML = ids.map(id => {
    const p = npProductos[id];
    const disp = disponiblesDe(id);
    return '<button type="button" class="npPickItem' + (id === actual ? " on" : "") + (p.activo === false ? " pausado" : "") +
      '" onclick="elegirProductoCuentas(\'' + escJS(id) + '\')">' +
      '<div class="npPickItemTxt"><strong>' + esc(p.nombre || id) + '</strong><span>' + esc(p.plataforma || "Sin categoría") +
        (p.activo === false ? ' · Pausado' : '') + '</span></div>' +
      '<span class="npPickStock' + (disp ? "" : " cero") + '">' + disp + '<small>disp.</small></span>' +
    '</button>';
  }).join("");
}

function elegirProductoCuentas(id){
  const sel = $("npCuentaProducto");
  if (!sel) return;
  sel.value = id || "";
  const w = $("npCorreoResultadoWrap"); if (w) w.style.display = "none";
  renderCuentasProducto();
  if (id && window.innerWidth < 820) {
    const f = $("formCargaMasiva");
    if (f) setTimeout(() => f.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
}

/* Parser flexible: acepta "Correo: x Contraseña: y Perfil: z PIN: n"
   y también "x | y | z | n" o separado por tabs/comas. */
function parsearLineaCuenta(linea){
  const original = String(linea || "").trim();
  if (!original) return null;

  const buscar = (etiquetas) => {
    for (const et of etiquetas) {
      const re = new RegExp(et + "\\s*[:=]\\s*([^\\s|;,]+)", "i");
      const m = original.match(re);
      if (m) return m[1].trim();
    }
    return "";
  };

  let correo = buscar(["correo","email","usuario","user","cuenta"]);
  let clave  = buscar(["contrase[nñ]a","clave","password","pass","pwd"]);
  let perfil = buscar(["perfil","profile"]);
  let pin    = buscar(["pin","c[oó]digo"]);

  if (!correo && !clave) {
    const partes = original.split(/[|;,\t]+/).map(x => x.trim()).filter(Boolean);
    correo = partes[0] || "";
    clave  = partes[1] || "";
    perfil = partes[2] || "";
    pin    = partes[3] || "";
  }

  if (!correo && !clave) return null;
  return { correo, clave, perfil, pin };
}

async function cargarCuentasMasivo(event){
  if (event) event.preventDefault();

  const pid = String(($("npCuentaProducto")||{}).value || "").trim();
  if (!pid || !npProductos[pid]) { avisa("Selecciona primero el producto al que pertenece el stock."); return; }

  const texto = String(($("npCuentasMasivasTexto")||{}).value || "").trim();
  if (!texto) { avisa("Pega al menos una línea con los datos de la cuenta."); return; }

  const filas = texto.split(/\r?\n/).map(parsearLineaCuenta).filter(Boolean);
  if (!filas.length) { avisa("No se pudo interpretar ninguna línea. Revisa el formato."); return; }

  try {
    const updates = {};
    const ahora = Date.now();

    filas.forEach(f => {
      const cid = db.ref("cuentas/" + pid).push().key;
      updates["cuentas/" + pid + "/" + cid] = {
        correo: f.correo,
        clave: f.clave,
        perfil: f.perfil,
        pin: f.pin,
        estado: "disponible",
        fechaCreacion: ahora
      };
    });

    const nuevoStock = stockReal(pid) + filas.length;
    updates["productos/" + pid + "/stock"] = nuevoStock;
    updates["stock/" + pid] = nuevoStock;

    await db.ref().update(updates);

    const ta = $("npCuentasMasivasTexto"); if (ta) ta.value = "";
    ok(filas.length + " cuenta(s) agregada(s). Stock del producto: " + nuevoStock + ".");
  } catch (e) {
    err("No se pudo cargar el stock: " + e.message);
  }
}

/* En "Cuentas usadas" se muestran las marcas "Reemplazada xN" y
   "Renovada xN", y el botón dice "Reemplazar". */
function renderCuentasProducto(){
  renderPickerCuentas();
  const pid = String(($("npCuentaProducto")||{}).value || "").trim();
  const tbDisp = $("npTablaCuentasDisponibles");
  const tbUsad = $("npTablaCuentasUsadas");
  const selCorreo = $("npCorreoCambioClave");

  setTxt("npMiniProductoActivo", pid && npProductos[pid] ? npProductos[pid].nombre : "-");

  if (!pid) {
    if (tbDisp) tbDisp.innerHTML = '<tr><td colspan="7" class="npTdEmpty"><div class="npEmpty">Selecciona un producto para ver su stock.</div></td></tr>';
    if (tbUsad) tbUsad.innerHTML = '<tr><td colspan="7" class="npTdEmpty"><div class="npEmpty">Selecciona un producto para ver su historial.</div></td></tr>';
    if (selCorreo) selCorreo.innerHTML = '<option value="">Selecciona producto primero</option>';
    setTxt("npMiniTotalCuentas","0"); setTxt("npMiniDisponibles","0"); setTxt("npMiniUsadas","0");
    return;
  }

  const cuentas = npCuentas[pid] || {};
  const ids = Object.keys(cuentas);
  const disp = ids.filter(cid => estadoDe(cuentas[cid].estado,"disponible") === "disponible");
  const usad = ids.filter(cid => estadoDe(cuentas[cid].estado,"disponible") !== "disponible");

  setTxt("npMiniTotalCuentas", String(ids.length));
  setTxt("npMiniDisponibles", String(disp.length));
  setTxt("npMiniUsadas", String(usad.length));

  /* ---- Disponibles ---- */
  if (tbDisp) {
    if (!disp.length) {
      tbDisp.innerHTML = '<tr><td colspan="7" class="npTdEmpty"><div class="npEmpty">No hay cuentas disponibles todavía.</div></td></tr>';
    } else {
      disp.sort((a,b) => ts(cuentas[b].fechaCreacion) - ts(cuentas[a].fechaCreacion));
      tbDisp.innerHTML = disp.map(cid => {
        const c = cuentas[cid];
        return '<tr>' +
          '<td>' + esc(c.correo || "-") + '</td>' +
          '<td>' + esc(c.clave || "-") + '</td>' +
          '<td>' + esc(c.perfil || "-") + '</td>' +
          '<td>' + esc(c.pin || "-") + '</td>' +
          '<td>' + badge("Disponible") + '</td>' +
          '<td>' + esc(fechaCorta(c.fechaCreacion)) + '</td>' +
          '<td><div class="npActionRow">' +
            '<button class="npBtnMini edit" onclick="abrirModalEditarCuenta(\'' + escJS(pid) + '\',\'' + escJS(cid) + '\')">Editar</button>' +
            '<button class="npBtnMini del" onclick="eliminarCuenta(\'' + escJS(pid) + '\',\'' + escJS(cid) + '\')">Borrar</button>' +
          '</div></td>' +
        '</tr>';
      }).join("");
    }
  }

  /* ---- Usadas ---- */
  if (tbUsad) {
    if (!usad.length) {
      tbUsad.innerHTML = '<tr><td colspan="7" class="npTdEmpty"><div class="npEmpty">No hay cuentas usadas todavía.</div></td></tr>';
    } else {
      usad.sort((a,b) => ts(cuentas[b].fechaVenta) - ts(cuentas[a].fechaVenta));
      const dur = num(npProductos[pid].duracionDias);

      tbUsad.innerHTML = usad.map(cid => {
        const c = cuentas[cid];
        const vence = c.fechaVenta && dur > 0 ? sumarDuracion(ts(c.fechaVenta), dur) : 0;
        const expirada = vence && vence < Date.now();

        const marcas = [];
        if (num(c.reemplazos) > 0) {
          marcas.push('<span class="npBadge info" title="Último cambio: ' + esc(fechaLarga(c.fechaReemplazo)) + '">Reemplazada' +
            (num(c.reemplazos) > 1 ? " x" + num(c.reemplazos) : "") + '</span>');
        }
        if (num(c.vecesRenovada) > 0) {
          marcas.push('<span class="npBadge ok" title="Última: ' + esc(fechaLarga(c.fechaUltimaRenovacion)) + '">Renovada' +
            (num(c.vecesRenovada) > 1 ? " x" + num(c.vecesRenovada) : "") + '</span>');
        }

        return '<tr>' +
          '<td>' + esc(c.correo || "-") + '</td>' +
          '<td>' + esc(c.perfil || "-") + '</td>' +
          '<td class="txt">' + esc(c.compradorNombre || "-") + '</td>' +
          '<td>' + esc(fechaCorta(c.fechaVenta)) + '</td>' +
          '<td>' + (vence ? esc(fechaCorta(vence)) : "-") + '</td>' +
          '<td><div style="display:flex;gap:5px;flex-wrap:wrap;">' + badge(expirada ? "Expirada" : "Activa") + marcas.join("") + '</div></td>' +
          '<td><div class="npActionRow">' +
            '<button class="npBtnMini edit" onclick="abrirModalEditarCuenta(\'' + escJS(pid) + '\',\'' + escJS(cid) + '\')">🔄 Reemplazar</button>' +
          '</div></td>' +
        '</tr>';
      }).join("");
    }
  }

  etiquetarTabla(tbDisp);
  etiquetarTabla(tbUsad);

  /* ---- Select de correos para cambio de clave ---- */
  if (selCorreo) {
    const correos = {};
    ids.forEach(cid => {
      const co = cuentas[cid].correo || "";
      if (!co) return;
      if (!correos[co]) correos[co] = { total:0, usadas:0 };
      correos[co].total++;
      if (estadoDe(cuentas[cid].estado,"disponible") !== "disponible") correos[co].usadas++;
    });

    const claves = Object.keys(correos).sort();
    selCorreo.innerHTML = claves.length
      ? '<option value="">Selecciona un correo</option>' + claves.map(co =>
          '<option value="' + esc(co) + '">' + esc(co) + ' · ' + correos[co].total + ' cuenta(s)</option>').join("")
      : '<option value="">Este producto no tiene cuentas cargadas</option>';
  }
}

/* Si la cuenta YA fue entregada, el modal pasa a modo
   "Reemplazar cuenta entregada". */
function abrirModalEditarCuenta(pid, cid){
  const c = (npCuentas[pid] || {})[cid];
  if (!c) return;

  npCuentaEditPid = pid;
  $("ecCuentaId").value    = cid;
  $("ecCorreo").value      = c.correo || "";
  $("ecClave").value       = c.clave || "";
  $("ecPerfil").value      = c.perfil || "";
  $("ecPin").value         = c.pin || "";
  $("ecObservacion").value = c.observacion || "";

  const entregada = estadoDe(c.estado, "disponible") !== "disponible";
  const h3 = document.querySelector("#npModalEditarCuenta .npModalHead h3");
  const p  = document.querySelector("#npModalEditarCuenta .npModalHead p");
  const ic = document.querySelector("#npModalEditarCuenta .npCuentaModalIcono");

  if (h3) h3.textContent = entregada ? "Reemplazar cuenta entregada" : "Editar cuenta";
  if (p)  p.textContent  = entregada
    ? "Entregada a " + (c.compradorNombre || "un cliente") + ". Al guardar, verá los datos nuevos en «Mis compras» con la marca de cuenta reemplazada."
    : "Actualiza los datos de esta unidad de stock.";
  if (ic) ic.textContent = entregada ? "🔄" : "✏️";

  const obs = $("ecObservacion");
  if (obs) obs.placeholder = entregada ? "Motivo del reemplazo (opcional)" : "";

  abrirModal("npModalEditarCuenta");
}

/* Si la cuenta está entregada se guarda la marca de reemplazo
   (reemplazada, tipoCambio, fechaReemplazo, reemplazos e
   historialReemplazos). Mis compras la lee EN VIVO y muestra
   "Cuenta reemplazada" / "Datos actualizados". */
async function guardarCuentaEditada(event){
  if (event) event.preventDefault();

  const pid = npCuentaEditPid;
  const cid = String(($("ecCuentaId")||{}).value || "");
  if (!pid || !cid) return;

  const actual = (npCuentas[pid] || {})[cid] || {};

  const correo      = String(($("ecCorreo")||{}).value || "").trim();
  const clave       = String(($("ecClave")||{}).value || "").trim();
  const perfil      = String(($("ecPerfil")||{}).value || "").trim();
  const pin         = String(($("ecPin")||{}).value || "").trim();
  const observacion = String(($("ecObservacion")||{}).value || "").trim();

  if (!correo) { avisa("El correo no puede quedar vacío."); return; }

  const entregada    = estadoDe(actual.estado, "disponible") !== "disponible";
  const cambioCorreo = correo !== (actual.correo || "");
  const cambioDatos  = cambioCorreo ||
                       clave  !== (actual.clave  || "") ||
                       perfil !== (actual.perfil || "") ||
                       pin    !== (actual.pin    || "");

  let data = { correo, clave, perfil, pin, observacion };

  if (entregada && cambioDatos) {
    const seguro = await confirmar(
      cambioCorreo ? "Reemplazar cuenta entregada" : "Actualizar datos de la cuenta entregada",
      (actual.compradorNombre || "El cliente") + " verá los datos nuevos en «Mis compras» y el acceso aparecerá marcado como " +
      (cambioCorreo ? "«Cuenta reemplazada»." : "«Datos actualizados»."),
      "🔄"
    );
    if (!seguro) return;

    data = datosReemplazo(pid, cid, actual, { correo, clave, perfil, pin }, observacion);
  }

  try {
    await db.ref("cuentas/" + pid + "/" + cid).update(data);
    ok(entregada && cambioDatos
      ? (cambioCorreo ? "Cuenta reemplazada. El cliente ya ve los datos nuevos." : "Datos actualizados. El cliente ya ve el cambio.")
      : "Cuenta actualizada.");
    cerrarModalEditarCuenta();
  } catch (e) {
    err("No se pudo guardar: " + e.message);
  }
}

/* Arma los campos de un reemplazo sobre una cuenta ENTREGADA.
   Mis compras lee estas marcas en vivo y muestra
   «Cuenta reemplazada» / «Datos actualizados». */
function datosReemplazo(pid, cid, actual, nuevos, nota){
  const ahora = Date.now();
  const cambioCorreo = String(nuevos.correo || "") !== String(actual.correo || "");
  const histKey = db.ref("cuentas/" + pid + "/" + cid + "/historialReemplazos").push().key;
  const data = {
    correo:         nuevos.correo || "",
    clave:          nuevos.clave  || "",
    perfil:         nuevos.perfil || "",
    pin:            nuevos.pin    || "",
    observacion:    nota || actual.observacion || "",
    reemplazada:    true,
    tipoCambio:     cambioCorreo ? "cuenta" : "credenciales",
    fechaReemplazo: ahora,
    reemplazos:     num(actual.reemplazos) + 1
  };
  data["historialReemplazos/" + histKey] = {
    tipo:           data.tipoCambio,
    correoAnterior: actual.correo || "",
    perfilAnterior: actual.perfil || "",
    correoNuevo:    data.correo,
    perfilNuevo:    data.perfil,
    nota:           nota || "",
    fecha:          ahora
  };
  return data;
}

async function eliminarCuenta(pid, cid){
  const c = (npCuentas[pid] || {})[cid] || {};
  if (estadoDe(c.estado,"disponible") !== "disponible") {
    avisa("No puedes borrar una cuenta ya entregada a un cliente.");
    return;
  }

  const seguro = await confirmar("Eliminar cuenta", "Se quitará esta unidad del stock disponible.", "🗑️");
  if (!seguro) return;

  const nuevoStock = Math.max(0, stockReal(pid) - 1);
  const updates = {};
  updates["cuentas/" + pid + "/" + cid] = null;
  updates["productos/" + pid + "/stock"] = nuevoStock;
  updates["stock/" + pid] = nuevoStock;

  try { await db.ref().update(updates); ok("Cuenta eliminada. Stock: " + nuevoStock + "."); }
  catch (e) { err("No se pudo eliminar: " + e.message); }
}

async function borrarCantidadCuentas(){
  const pid = String(($("npCuentaProducto")||{}).value || "").trim();
  if (!pid) { avisa("Selecciona primero un producto."); return; }

  const cant = parseInt(($("npCantidadBorrar")||{}).value || "0", 10);
  if (!cant || cant < 1) { avisa("Indica cuántas cuentas quieres borrar."); return; }

  const cuentas = npCuentas[pid] || {};
  const disp = Object.keys(cuentas)
    .filter(cid => estadoDe(cuentas[cid].estado,"disponible") === "disponible")
    .sort((a,b) => ts(cuentas[a].fechaCreacion) - ts(cuentas[b].fechaCreacion));

  if (!disp.length) { avisa("No hay cuentas disponibles para borrar."); return; }

  const aBorrar = disp.slice(0, Math.min(cant, disp.length));

  const seguro = await confirmar(
    "Borrar " + aBorrar.length + " cuenta(s)",
    "Se eliminarán las más antiguas del stock disponible. Las vendidas no se tocan.",
    "🗑️"
  );
  if (!seguro) return;

  const nuevoStock = Math.max(0, stockReal(pid) - aBorrar.length);
  const updates = {};
  aBorrar.forEach(cid => { updates["cuentas/" + pid + "/" + cid] = null; });
  updates["productos/" + pid + "/stock"] = nuevoStock;
  updates["stock/" + pid] = nuevoStock;

  try {
    await db.ref().update(updates);
    const inp = $("npCantidadBorrar"); if (inp) inp.value = "";
    ok(aBorrar.length + " cuenta(s) eliminada(s). Stock: " + nuevoStock + ".");
  } catch (e) { err("No se pudo eliminar: " + e.message); }
}

/* ---- Cambio de clave por correo ---- */
async function cambiarClavePorCorreo(event){
  if (event) event.preventDefault();

  const pid = String(($("npCuentaProducto")||{}).value || "").trim();
  const correo = String(($("npCorreoCambioClave")||{}).value || "").trim();
  const nueva = String(($("npNuevaClavePorCorreo")||{}).value || "").trim();

  if (!pid)    { avisa("Selecciona primero un producto."); return; }
  if (!correo) { avisa("Elige el correo al que aplicar el cambio."); return; }
  if (nueva.length < 4) { avisa("La contraseña debe tener al menos 4 caracteres."); return; }

  const cuentas = npCuentas[pid] || {};
  const objetivo = Object.keys(cuentas).filter(cid => (cuentas[cid].correo || "") === correo);

  if (!objetivo.length) { avisa("No se encontraron cuentas con ese correo."); return; }

  const seguro = await confirmar(
    "Cambiar contraseña",
    "Se aplicará la nueva contraseña a las " + objetivo.length + " cuenta(s) del correo " + correo + ".",
    "🔑"
  );
  if (!seguro) return;

  const updates = {};
  objetivo.forEach(cid => { updates["cuentas/" + pid + "/" + cid + "/clave"] = nueva; });

  try {
    await db.ref().update(updates);

    const wrap = $("npCorreoResultadoWrap");
    const box  = $("npCorreoResultadoBox");
    if (wrap && box) {
      const chips = objetivo.map(cid => {
        const c = cuentas[cid];
        const usada = estadoDe(c.estado,"disponible") !== "disponible";
        return '<span class="npCorreoCuentaChip ' + (usada ? "usada" : "disponible") + '">' +
          esc(c.perfil || "sin perfil") + (usada ? " · " + esc(c.compradorNombre || "vendida") : " · libre") +
        '</span>';
      }).join("");

      box.innerHTML = '<strong>✓ Contraseña actualizada en ' + objetivo.length + ' cuenta(s)</strong><br>' +
                      'Correo: <strong>' + esc(correo) + '</strong><br>' + chips;
      wrap.style.display = "";
    }

    const inp = $("npNuevaClavePorCorreo"); if (inp) inp.value = "";
    ok("Contraseña aplicada a " + objetivo.length + " cuenta(s).");
  } catch (e) {
    err("No se pudo aplicar: " + e.message);
  }
}

/* =========================================================
   VENTAS
========================================================= */

/* =========================================================
   MIS VENTAS (v16)
   Cada venta se une con la cuenta que se entregó, para mostrar
   correo, vencimiento y estado, y poder editarla aquí mismo.

   Cómo se une una venta con su cuenta (sin tocar la compra):
   - Por producto + cliente.
   - Las ventas reembolsadas (reembolso aprobado de esa compra)
     ya no tienen cuenta: la cuenta volvió al stock.
   - El resto se empareja con las cuentas que ese cliente tiene
     hoy de ese producto, de la más reciente a la más antigua.
========================================================= */

let npVentasFiltro = { q: "", cat: "todas", estado: "todas", limite: 40 };

const NP_VENTA_ESTADOS = {
  activa:      { txt: "Activa",               cls: "ok"   },
  porVencer:   { txt: "Por vencer",           cls: "warn" },
  vencida:     { txt: "Vencida",              cls: "bad"  },
  reembolsoPend:{ txt: "Reembolso en revisión", cls: "warn" },
  reembolsada: { txt: "Reembolsada",          cls: "violeta" }
};

function filasVentas(){
  const ahora = Date.now();

  /* Reembolsos por compra + producto */
  const reemb = {};
  Object.values(npReembolsos).forEach(r => {
    if (!r || !r.compraId) return;
    const k = r.compraId + "|" + (r.productoId || "");
    (reemb[k] = reemb[k] || []).push(r);
  });

  /* Ventas agrupadas por producto + cliente (más reciente primero) */
  const grupos = {};
  Object.keys(npVentas).forEach(id => {
    const v = npVentas[id];
    if (!v) return;
    const k = (v.productoId || "") + "|" + (v.clienteId || "");
    (grupos[k] = grupos[k] || []).push(id);
  });

  const filas = [];
  Object.keys(grupos).forEach(k => {
    const [pid, cli] = k.split("|");
    const p = npProductos[pid] || {};
    const dur = num(p.duracionDias);
    const ids = grupos[k].sort((a, b) => ts(npVentas[b].fecha) - ts(npVentas[a].fecha));

    /* Cuentas que este cliente tiene hoy de este producto */
    const cuentas = npCuentas[pid] || {};
    const suyas = Object.keys(cuentas)
      .filter(cid => cuentas[cid] && cuentas[cid].compradorId === cli && estadoDe(cuentas[cid].estado, "disponible") === "usada")
      .sort((a, b) => ts(cuentas[b].fechaVenta) - ts(cuentas[a].fechaVenta));

    const usados = {};   // reembolsos ya asignados por compra
    ids.forEach(id => {
      const v = npVentas[id];
      const kr = (v.compraId || "") + "|" + pid;
      const lista = reemb[kr] || [];
      usados[kr] = usados[kr] || 0;
      const r = lista[usados[kr]];

      let estado, cuenta = null, cid = "";
      if (r && estadoDe(r.estado) === "aprobado") {
        usados[kr]++;
        estado = "reembolsada";
      } else {
        if (r && estadoDe(r.estado) === "pendiente") usados[kr]++;
        if (suyas.length) { cid = suyas.shift(); cuenta = cuentas[cid]; }
        estado = r && estadoDe(r.estado) === "pendiente" ? "reembolsoPend" : null;
      }

      const inicio = cuenta && cuenta.fechaVenta ? ts(cuenta.fechaVenta) : ts(v.fecha);
      const vence = estado === "reembolsada" || dur <= 0 || dur >= 3650 ? 0 : sumarDuracion(inicio, dur);
      const dias = vence ? Math.ceil((vence - ahora) / NP_MS_DIA) : null;

      if (!estado) {
        if (!vence) estado = "activa";
        else if (vence <= ahora) estado = "vencida";
        else if (dias <= NP_DIAS_AVISO) estado = "porVencer";
        else estado = "activa";
      }

      filas.push({
        id, v, pid, cid, cuenta,
        servicio: v.productoNombre || p.nombre || pid || "-",
        plataforma: String(v.plataforma || p.plataforma || "Sin categoría").trim() || "Sin categoría",
        vence, dias, estado,
        monto: montoVenta(v)
      });
    });
  });

  return filas.sort((a, b) => ts(b.v.fecha) - ts(a.v.fecha));
}

function filtrarVentasEstado(e){
  npVentasFiltro.estado = e;
  npVentasFiltro.limite = 40;
  renderTablaVentas();
  const t = $("npVentasBuscar");
  if (t && e !== "todas") t.closest(".npPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}
function filtrarVentasCategoria(c){ npVentasFiltro.cat = c; npVentasFiltro.limite = 40; renderTablaVentas(); }
function verMasVentas(){ npVentasFiltro.limite += 40; renderTablaVentas(); }

function textoVence(f){
  if (f.estado === "reembolsada") return '<span class="npVence muted">—</span>';
  if (!f.vence) return '<span class="npVence muted">Sin vencimiento</span>';
  let sub;
  if (f.dias < 0)        sub = "Venció hace " + Math.abs(f.dias) + " día" + (Math.abs(f.dias) === 1 ? "" : "s");
  else if (f.dias === 0) sub = "Vence hoy";
  else if (f.dias === 1) sub = "Vence mañana";
  else                   sub = "En " + f.dias + " días";
  const cls = f.estado === "vencida" ? "bad" : f.estado === "porVencer" ? "warn" : "";
  return '<span class="npVence ' + cls + '"><strong>' + esc(fechaCorta(f.vence)) + '</strong><small>' + sub + '</small></span>';
}

async function copiarCuentaVenta(pid, cid){
  const c = (npCuentas[pid] || {})[cid];
  if (!c) return;
  const txt = [
    (npProductos[pid] || {}).nombre || "",
    "Correo: " + (c.correo || ""),
    c.clave  ? "Contraseña: " + c.clave : "",
    c.perfil ? "Perfil: " + c.perfil : "",
    c.pin    ? "PIN: " + c.pin : ""
  ].filter(Boolean).join("\n");
  try { await navigator.clipboard.writeText(txt); ok("Datos de la cuenta copiados."); }
  catch (e) { avisa("No se pudo copiar. Copia los datos manualmente."); }
}

function renderTablaVentas(){
  const tbody = $("npTablaVentas");
  if (!tbody) return;

  const todas = filasVentas();
  const limite = Date.now() - NP_RETENCION_MS;

  /* Contadores de las tarjetas (sobre todas las ventas) */
  const tot = { activa: 0, porVencer: 0, vencida: 0, reembolsada: 0, reembolsoPend: 0 };
  todas.forEach(f => { tot[f.estado]++; });
  setTxt("npVStatActivas", String(tot.activa + tot.reembolsoPend));
  setTxt("npVStatPorVencer", String(tot.porVencer));
  setTxt("npVStatVencidas", String(tot.vencida));
  document.querySelectorAll(".npVStat").forEach(b => b.classList.remove("on"));
  const sel = document.querySelector(".npVStat." + npVentasFiltro.estado);
  if (sel) sel.classList.add("on");

  if (!todas.length) {
    ["npVentasCats","npVentasEstados"].forEach(id => { const e = $(id); if (e) e.innerHTML = ""; });
    setTxt("npVentasConteo", "");
    tbody.innerHTML = '<tr><td colspan="8" class="npTdEmpty"><div class="npEmpty">Todavía no hay ventas registradas.</div></td></tr>';
    const mas = $("npVentasMas"); if (mas) mas.innerHTML = "";
    return;
  }

  /* Búsqueda: correo de la cuenta, cliente, servicio, plataforma */
  const q = norm(npVentasFiltro.q);
  const porTexto = todas.filter(f => !q || norm([
    f.servicio, f.plataforma, f.v.clienteNombre, f.v.clienteCorreo,
    f.cuenta && f.cuenta.correo, f.cuenta && f.cuenta.perfil
  ].join(" ")).includes(q));

  /* Categorías */
  const cuentaCat = {};
  porTexto.forEach(f => { cuentaCat[f.plataforma] = (cuentaCat[f.plataforma] || 0) + 1; });
  const cats = Object.keys(cuentaCat).sort((a, b) => a.localeCompare(b, "es"));
  if (npVentasFiltro.cat !== "todas" && !cuentaCat[npVentasFiltro.cat]) npVentasFiltro.cat = "todas";
  const boxCats = $("npVentasCats");
  if (boxCats) boxCats.innerHTML =
    '<button type="button" class="npChip' + (npVentasFiltro.cat === "todas" ? " on" : "") + '" onclick="filtrarVentasCategoria(\'todas\')">Todos los servicios<b>' + porTexto.length + '</b></button>' +
    cats.map(c => '<button type="button" class="npChip' + (npVentasFiltro.cat === c ? " on" : "") + '" onclick="filtrarVentasCategoria(\'' + escJS(c) + '\')">' +
      esc(c) + '<b>' + cuentaCat[c] + '</b></button>').join("");

  const porCat = porTexto.filter(f => npVentasFiltro.cat === "todas" || f.plataforma === npVentasFiltro.cat);

  /* Estados */
  const cEst = { todas: porCat.length, activa: 0, porVencer: 0, vencida: 0, reembolsada: 0 };
  porCat.forEach(f => { cEst[f.estado === "reembolsoPend" ? "activa" : f.estado]++; });
  const boxEst = $("npVentasEstados");
  if (boxEst) boxEst.innerHTML = [["todas","Todas"],["activa","Activas"],["porVencer","Por vencer"],["vencida","Vencidas"],["reembolsada","Reembolsadas"]]
    .map(([k, t]) => '<button type="button" class="npChip mini v-' + k + (npVentasFiltro.estado === k ? " on" : "") +
      '" onclick="filtrarVentasEstado(\'' + k + '\')">' + t + '<b>' + cEst[k] + '</b></button>').join("");

  const filas = porCat.filter(f => npVentasFiltro.estado === "todas" ||
    (npVentasFiltro.estado === "activa" ? (f.estado === "activa" || f.estado === "reembolsoPend") : f.estado === npVentasFiltro.estado));

  setTxt("npVentasConteo", "Mostrando " + Math.min(filas.length, npVentasFiltro.limite) + " de " + filas.length +
    " venta" + (filas.length === 1 ? "" : "s") + (filas.length !== todas.length ? " (de " + todas.length + " en total)" : "") + ".");

  if (!filas.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="npTdEmpty"><div class="npEmpty">No hay ventas con estos filtros.</div></td></tr>';
    const mas = $("npVentasMas"); if (mas) mas.innerHTML = "";
    return;
  }

  tbody.innerHTML = filas.slice(0, npVentasFiltro.limite).map(f => {
    const v = f.v, c = f.cuenta;
    const est = NP_VENTA_ESTADOS[f.estado];
    const estTxt = f.estado === "porVencer" && f.dias != null
      ? (f.dias <= 0 ? "Vence hoy" : "Vence en " + f.dias + " d") : est.txt;
    const congelada = ts(v.fecha) >= limite;

    const cuentaHtml = c
      ? '<div class="npVCuenta"><strong>' + esc(c.correo || "-") + '</strong><small>' +
          [c.clave ? "Clave: " + esc(c.clave) : "", c.perfil ? "Perfil " + esc(c.perfil) : "", c.pin ? "PIN " + esc(c.pin) : ""]
            .filter(Boolean).join(" · ") + '</small>' +
          (c.reemplazada ? '<span class="npVTag">🔄 Reemplazada</span>' : '') +
        '</div>'
      : '<span class="npVence muted">' + (f.estado === "reembolsada" ? "Volvió a tu stock" : "Sin cuenta de stock") + '</span>';

    return '<tr class="npVFila ' + f.estado + '">' +
      '<td class="txt"><strong>' + esc(f.servicio) + '</strong><span class="npTdSub">' + esc(f.plataforma) + '</span></td>' +
      '<td class="txt">' + cuentaHtml + '</td>' +
      '<td class="txt"><div class="npVCuenta"><strong>' + esc(v.clienteNombre || "-") + '</strong>' +
        (v.clienteCorreo ? '<small>' + esc(v.clienteCorreo) + '</small>' : '') + '</div></td>' +
      '<td><span class="npVence"><strong>' + esc(fechaCorta(v.fecha)) + '</strong><small>' + esc(new Date(ts(v.fecha)).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })) + '</small></span></td>' +
      '<td>' + textoVence(f) + '</td>' +
      '<td><span class="npBadge ' + est.cls + '">' + esc(estTxt) + '</span></td>' +
      '<td><span class="npVence"><strong style="color:#bdfff6;">' + usd(f.monto) + '</strong><small>' +
        (congelada ? "⏳ Congelado 24h" : "✓ Retirable") + '</small></span></td>' +
      '<td><div class="npActionRow">' +
        (c
          ? '<button class="npBtnMini edit" onclick="abrirModalEditarCuenta(\'' + escJS(f.pid) + '\',\'' + escJS(f.cid) + '\')">✏️ Editar</button>' +
            '<button class="npBtnMini toggle" onclick="copiarCuentaVenta(\'' + escJS(f.pid) + '\',\'' + escJS(f.cid) + '\')">📋 Copiar</button>'
          : '<span class="npVence muted">—</span>') +
      '</div></td>' +
    '</tr>';
  }).join("");
  etiquetarTabla(tbody);

  const mas = $("npVentasMas");
  if (mas) mas.innerHTML = filas.length > npVentasFiltro.limite
    ? '<button type="button" class="npBtn npBtnGhost" onclick="verMasVentas()">Ver más ventas (' + (filas.length - npVentasFiltro.limite) + ' restantes)</button>'
    : "";
}

/* =========================================================
   RETIROS
========================================================= */

function renderRetiroCalculo(){
  const input = $("retiroMonto");
  const monto = red(input ? input.value : 0);
  const com = comisionDe(monto);
  const neto = red(monto - com);

  setTxt("npFxTextoRetiro", pen(monto));
  setTxt("npRetiroLineaMonto", usd(monto));
  setTxt("npRetiroLineaMontoPen", "≈ " + pen(monto));
  setTxt("npRetiroLineaComision", "-" + usd(com));
  setTxt("npRetiroLineaComisionPen", "≈ " + pen(com));
  setTxt("npRetiroLineaNeto", usd(neto));
  setTxt("npRetiroLineaNetoPen", "≈ " + pen(neto));

  pintarSaldos();
}

async function solicitarRetiro(event){
  if (event) event.preventDefault();

  const input = $("retiroMonto");
  const monto = red(input ? input.value : 0);
  const metodo = String(($("retiroMetodo")||{}).value || "").trim();
  const dato = String(($("retiroDatoPago")||{}).value || "").trim();
  const disponible = saldoDisponible();

  if (!(monto > 0))          { avisa("Ingresa un monto válido."); return; }
  if (monto < NP_MIN_RETIRO) { avisa("El retiro mínimo es " + usd(NP_MIN_RETIRO) + "."); return; }
  if (monto > disponible)    {
    avisa("Solo tienes " + usd(disponible) + " disponibles. Hay " + usd(saldoCongelado()) + " congelados por la ventana de 24 h.");
    return;
  }
  if (!metodo)       { avisa("Elige el método de pago."); return; }
  if (dato.length < 6) { avisa("Escribe el número o dato de pago completo."); return; }

  const com = comisionDe(monto);
  const neto = red(monto - com);

  const seguro = await confirmar(
    "Confirmar retiro",
    "Solicitas " + usd(monto) + ". Se descuenta la comisión del 20% (" + usd(com) + ") " +
    "y recibirás " + usd(neto) + " (" + pen(neto) + ") por " + metodo + " a: " + dato,
    "🏦"
  );
  if (!seguro) return;

  try {
    await db.ref("retirosProveedores").push({
      proveedorId:        npUid,
      proveedorNombre:    npPublico.nombre || npPerfil.nombre,
      montoUsd:           monto,
      comisionPorcentaje: NP_COMISION_RETIRO * 100,
      comisionUsd:        com,
      netoUsd:            neto,
      netoPen:            red(neto * NP_TIPO_CAMBIO),
      metodo:             metodo,
      datoPago:           dato,
      estado:             "pendiente",
      fechaSolicitud:     Date.now()
    });

    if (input) input.value = "";
    renderRetiroCalculo();
    ok("Solicitud enviada. Recibirás " + usd(neto) + " cuando el administrador la apruebe.", "Retiro solicitado");
  } catch (e) {
    err("No se pudo enviar la solicitud: " + e.message);
  }
}

async function cancelarRetiro(id){
  const r = npRetiros[id];
  if (!r || estadoDe(r.estado) !== "pendiente") { avisa("Solo puedes cancelar retiros pendientes."); return; }

  const seguro = await confirmar("Cancelar retiro", "Se eliminará esta solicitud de " + usd(r.montoUsd) + ".", "✕");
  if (!seguro) return;

  db.ref("retirosProveedores/" + id).remove()
    .then(() => ok("Solicitud cancelada."))
    .catch(e => err("No se pudo cancelar: " + e.message));
}

function renderTablaRetiros(){
  const tbody = $("npTablaRetiros");
  if (!tbody) return;

  const ids = Object.keys(npRetiros).sort((a,b) => ts(npRetiros[b].fechaSolicitud) - ts(npRetiros[a].fechaSolicitud));

  if (!ids.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="npTdEmpty"><div class="npEmpty">Aún no has enviado solicitudes.</div></td></tr>';
    return;
  }

  tbody.innerHTML = ids.map(id => {
    const r = npRetiros[id];
    const estado = estadoDe(r.estado);
    const monto = num(r.montoUsd);
    const com = r.comisionUsd !== undefined ? num(r.comisionUsd) : comisionDe(monto);
    const neto = r.netoUsd !== undefined ? num(r.netoUsd) : red(monto - com);

    const extra = estado === "pendiente"
      ? '<br><button class="npBtnMini del" style="margin-top:5px;" onclick="cancelarRetiro(\'' + escJS(id) + '\')">Cancelar</button>'
      : (r.motivoRechazo ? '<br><span style="font-size:10px;color:#ffb8c1;">' + esc(r.motivoRechazo) + '</span>' : "");

    return '<tr>' +
      '<td>' + esc(fechaLarga(r.fechaSolicitud)) + '</td>' +
      '<td>' + usd(monto) + '</td>' +
      '<td style="color:#ffb8c1;">-' + usd(com) + '</td>' +
      '<td><strong style="color:#f3a53c;">' + usd(neto) + '</strong></td>' +
      '<td>' + pen(neto) + '</td>' +
      '<td class="txt">' + esc(r.metodo || "-") + '<br><span style="font-size:10px;opacity:.65;">' + esc(r.datoPago || "") + '</span></td>' +
      '<td>' + badge(estado) + extra + '</td>' +
    '</tr>';
  }).join("");
  etiquetarTabla(tbody);
}

/* =========================================================
   REEMBOLSOS
   El proveedor ve el motivo elegido por el cliente, su mensaje,
   la cuenta afectada, la fecha de compra y la vigencia que le
   quedaba. Puede ACEPTAR o RECHAZAR (con motivo).
   Al ACEPTAR, si la solicitud trae productoId + cuentaId, esa
   cuenta vuelve al stock disponible y el stock se actualiza.

   ⚠️ Las reglas de Firebase deben permitir que el proveedor
   dueño actualice /reembolsos/{id} (estado, motivoRechazo,
   fechaResolucion, resueltoPor) mientras esté "pendiente", y
   que escriba en /cuentas/{pid}/{cid} al revertir la venta.
========================================================= */

function renderReembolsos(){
  const cont = $("npListaReembolsos");
  if (!cont) return;

  const ids = Object.keys(npReembolsos).sort((a,b) => {
    const pa = estadoDe(npReembolsos[a].estado) === "pendiente" ? 0 : 1;
    const pb = estadoDe(npReembolsos[b].estado) === "pendiente" ? 0 : 1;
    if (pa !== pb) return pa - pb;                       // pendientes primero
    return ts(npReembolsos[b].fecha) - ts(npReembolsos[a].fecha);
  });

  if (!ids.length) {
    cont.innerHTML = '<div class="npEmpty">No hay solicitudes de reembolso por ahora.</div>';
    return;
  }

  cont.innerHTML = ids.map(id => {
    const r = npReembolsos[id];
    const estado = estadoDe(r.estado);
    const titulo = r.motivoTitulo || NP_MOTIVOS_REEMBOLSO[r.motivoTipo] || "Motivo no especificado";

    const datos =
      '<div class="npDataList" style="margin-top:10px;">' +
        '<div class="npDataRow"><span>Motivo</span><strong>' + esc(titulo) + '</strong></div>' +
        (r.cuentaCorreo ? '<div class="npDataRow"><span>Cuenta</span><strong>' + esc(r.cuentaCorreo) +
          (r.cuentaPerfil ? ' · ' + esc(r.cuentaPerfil) : '') + '</strong></div>' : '') +
        (r.fechaCompra ? '<div class="npDataRow"><span>Comprado</span><strong>' + esc(fechaLarga(r.fechaCompra)) + '</strong></div>' : '') +
        (r.diasRestantes !== undefined ? '<div class="npDataRow"><span>Vigencia restante al pedirlo</span><strong>' +
          num(r.diasRestantes) + ' día(s)</strong></div>' : '') +
      '</div>';

    const acciones = estado === "pendiente"
      ? '<div class="npVencAplicarRow" style="grid-template-columns:1fr;margin-top:10px;">' +
          '<textarea class="npMiniInput" id="reembRechazoMotivo_' + esc(id) + '" rows="2" ' +
            'placeholder="Motivo del rechazo (solo si vas a rechazar, mínimo 8 caracteres)"></textarea>' +
        '</div>' +
        '<div class="npVencAplicarRow" style="grid-template-columns:1fr 1fr;margin-top:8px;">' +
          '<button class="npBtn npBtnCyan" onclick="resolverReembolso(\'' + escJS(id) + '\',\'aprobado\')">✓ Aceptar reembolso</button>' +
          '<button class="npBtn npBtnGhost" onclick="resolverReembolso(\'' + escJS(id) + '\',\'rechazado\')">✕ Rechazar</button>' +
        '</div>'
      : '';

    return '<div class="npVencGrupo">' +
      '<div class="npVencGrupoHead">' +
        '<div>' +
          '<h4>' + esc(r.productoNombre || r.productoId || "Producto") + '</h4>' +
          '<p>' + esc(r.clienteNombre || "Cliente") + ' · ' + esc(fechaLarga(r.fecha)) + '</p>' +
        '</div>' +
        '<div style="text-align:right;">' +
          '<div style="font-family:var(--font-mono);font-size:17px;color:#ffb8c1;font-weight:800;">-' + usd(r.montoUsd) + '</div>' +
          badge(estado) +
        '</div>' +
      '</div>' +
      datos +
      '<div class="npNotice" style="margin-top:8px;">' +
        '<strong>Mensaje del cliente:</strong> ' + esc(r.motivo || "Sin especificar") +
        (estado === "pendiente"
          ? '<br><br>⏳ Revisa el motivo y decide. Si aceptas, la cuenta vuelve a tu stock: verifica que funcione antes de revenderla, o bórrala si está caída.'
          : (estado === "aprobado"
              ? '<br><br>↩️ Reembolso aceptado. El cliente ya lo ve como «Reembolsado» y no puede ver la cuenta.'
              : '<br><br>✓ Reembolso rechazado. El cliente verá el motivo que escribiste.')) +
        (r.motivoRechazo ? '<br><span style="color:#ffb8c1;">Motivo del rechazo: ' + esc(r.motivoRechazo) + '</span>' : "") +
      '</div>' +
      acciones +
    '</div>';
  }).join("");
}

/* =========================================================
   resolverReembolso (v12)
   El dueño del producto acepta o rechaza desde su panel.

   Al ACEPTAR, en UNA sola operación atómica (todo o nada):
     1. reembolso → estado "aprobado"
     2. proveedor → se le resta el monto de su saldo + movimiento "-"
     3. cliente   → se le suma el monto a su saldo + movimiento "+"
                    (marca usuarios/{cliente}/ultimoReembolso = id,
                    que es lo que las reglas usan para autorizarlo)
     4. la cuenta entregada vuelve al stock del proveedor

   Las reglas de Firebase solo permiten subir el saldo del cliente
   si en esa misma escritura el dueño del producto aprueba un
   reembolso PENDIENTE de ese cliente, y por su monto como máximo.
========================================================= */
async function resolverReembolso(id, nuevoEstado){
  const r = npReembolsos[id];
  if (!r || estadoDe(r.estado) !== "pendiente") return;

  const aceptar = nuevoEstado === "aprobado";
  const inputMotivo = $("reembRechazoMotivo_" + id);
  const motivoRechazo = inputMotivo ? String(inputMotivo.value || "").trim().slice(0, 380) : "";

  if (!aceptar && motivoRechazo.length < 8) {
    avisa("Escribe el motivo del rechazo con un poco más de detalle (mínimo 8 caracteres).");
    if (inputMotivo) inputMotivo.focus();
    return;
  }

  const monto = red(num(r.montoUsd));

  if (aceptar && !r.clienteId) {
    err("Esta solicitud no tiene el cliente asociado. Pide a administración que la revise.");
    return;
  }
  if (aceptar && !(monto > 0)) {
    err("El monto del reembolso no es válido.");
    return;
  }

  /* Saldos REALES del servidor (no la caché) */
  let saldoProv = npPerfil.saldoUsd;
  let saldoCli = 0;
  if (aceptar) {
    try {
      const [sp, sc] = await Promise.all([
        db.ref("usuarios/" + npUid + "/saldoUsd").get(),
        db.ref("usuarios/" + r.clienteId + "/saldoUsd").get()
      ]);
      saldoProv = num(sp.val());
      saldoCli  = num(sc.val());
    } catch (e) { err("No se pudo verificar los saldos: " + e.message); return; }

    if (saldoProv < monto) {
      avisa("Tu saldo actual (" + usd(saldoProv) + ") no alcanza para cubrir este reembolso de " + usd(monto) + ".");
      return;
    }
  }

  /* v16: la cuenta solo vuelve al stock si sigue en manos de ESTE
     cliente. Si ya se revendió (a él o a otro), no se toca. */
  const cuentaR = r.productoId && r.cuentaId && npCuentas[r.productoId] ? npCuentas[r.productoId][r.cuentaId] : null;
  const devuelveCuenta = !!(aceptar && cuentaR &&
                         estadoDe(cuentaR.estado, "disponible") === "usada" &&
                         cuentaR.compradorId === r.clienteId &&
                         (!r.fechaCompra || !cuentaR.fechaVenta || ts(cuentaR.fechaVenta) <= num(r.fechaCompra) + 60000 ||
                          ts(cuentaR.fechaVenta) <= num(r.fecha)));

  const seguro = await confirmar(
    aceptar ? "Aceptar reembolso" : "Rechazar reembolso",
    aceptar
      ? "Se descontará " + usd(monto) + " de tu saldo y se acreditará a " + (r.clienteNombre || "el cliente") +
        " en este momento. Esta acción no se puede deshacer." +
        (devuelveCuenta ? " La cuenta entregada volverá a tu stock disponible." : "")
      : "El reembolso quedará marcado como rechazado y el cliente verá el motivo que escribiste.",
    aceptar ? "✓" : "✕"
  );
  if (!seguro) return;

  const ahora = Date.now();
  const updates = {};

  updates["reembolsos/" + id + "/estado"] = nuevoEstado;
  updates["reembolsos/" + id + "/fechaResolucion"] = ahora;
  updates["reembolsos/" + id + "/resueltoPor"] = "proveedor";
  if (!aceptar) updates["reembolsos/" + id + "/motivoRechazo"] = motivoRechazo;

  if (aceptar) {
    const detalleProd = r.productoNombre || "producto";

    /* 2. Proveedor: resta + movimiento */
    const movProvKey = db.ref("movimientosSaldo/" + npUid).push().key;
    updates["usuarios/" + npUid + "/saldoUsd"] = red(saldoProv - monto);
    updates["movimientosSaldo/" + npUid + "/" + movProvKey] = {
      tipo: "reembolso",
      detalle: "Reembolso · " + detalleProd + " · " + (r.clienteNombre || "cliente"),
      montoUsd: monto,
      signo: "-",
      reembolsoId: id,
      fecha: ahora
    };

    /* 3. Cliente: suma + marca + movimiento */
    const movCliKey = db.ref("movimientosSaldo/" + r.clienteId).push().key;
    updates["usuarios/" + r.clienteId + "/saldoUsd"] = red(saldoCli + monto);
    updates["usuarios/" + r.clienteId + "/ultimoReembolso"] = id;
    updates["movimientosSaldo/" + r.clienteId + "/" + movCliKey] = {
      tipo: "reembolso",
      detalle: "Reembolso · " + detalleProd,
      montoUsd: monto,
      signo: "+",
      reembolsoId: id,
      fecha: ahora
    };
    updates["reembolsos/" + id + "/acreditadoCliente"] = true;
    updates["reembolsos/" + id + "/fechaAcreditacion"] = ahora;

    /* 4. Devolver la cuenta al stock */
    if (devuelveCuenta) {
      const pid = r.productoId, cid = r.cuentaId;
      const base = "cuentas/" + pid + "/" + cid + "/";
      updates[base + "estado"] = "disponible";
      updates[base + "compradorId"] = null;
      updates[base + "compradorNombre"] = null;
      updates[base + "fechaVenta"] = null;
      updates[base + "renovado"] = null;
      updates[base + "avisoAtendido"] = null;
      updates[base + "avisoNoRenovo"] = null;
      updates[base + "avisoCicloVence"] = null;

      if (npProductos[pid] && !esIlimitado(npProductos[pid])) {
        const nuevoStock = stockReal(pid) + 1;
        updates["productos/" + pid + "/stock"] = nuevoStock;
        updates["stock/" + pid] = nuevoStock;
      }
    }
  }

  try {
    await db.ref().update(updates);
    ok(aceptar
      ? "Reembolso aceptado. Se descontaron " + usd(monto) + " de tu saldo y ya se acreditaron a " +
        (r.clienteNombre || "el cliente") + "." + (devuelveCuenta ? " La cuenta volvió a tu stock disponible." : "")
      : "Reembolso rechazado.");
  } catch (e) {
    const permiso = /permission/i.test(e.message || "");
    err(permiso
      ? "Firebase rechazó la operación. Revisa que hayas publicado las reglas nuevas (v12). " +
        "Si el cliente hizo un movimiento justo ahora, vuelve a intentarlo. No se aplicó ningún cambio."
      : "No se pudo procesar: " + e.message + ". No se aplicó ningún cambio.");
  }
}

/* =========================================================
   RENOVACIONES
========================================================= */

function renderRenovaciones(){
  const cont = $("npListaRenovaciones");
  if (!cont) return;

  const ids = Object.keys(npRenovaciones).sort((a,b) => ts(npRenovaciones[b].fecha) - ts(npRenovaciones[a].fecha));

  if (!ids.length) {
    cont.innerHTML = '<div class="npEmpty">No hay solicitudes de renovación por ahora.</div>';
    return;
  }

  cont.innerHTML = ids.map(id => {
    const r = npRenovaciones[id];
    const estado = estadoDe(r.estado);

    const acciones = estado === "pendiente"
      ? '<div class="npVencAplicarRow" style="grid-template-columns:1fr 1fr;margin-top:10px;">' +
          '<button class="npBtn npBtnCyan" onclick="resolverRenovacion(\'' + escJS(id) + '\',\'aceptada\')">✓ Ya renové su acceso</button>' +
          '<button class="npBtn npBtnGhost" onclick="resolverRenovacion(\'' + escJS(id) + '\',\'cancelada\')">✕ No puedo renovar</button>' +
        '</div>'
      : '';

    return '<div class="npVencGrupo">' +
      '<div class="npVencGrupoHead">' +
        '<div>' +
          '<h4>' + esc(r.productoNombre || r.productoId || "Producto") + '</h4>' +
          '<p>' + esc(r.clienteNombre || "Cliente") + ' · ' + esc(fechaLarga(r.fecha)) + '</p>' +
        '</div>' +
        '<div style="text-align:right;">' +
          '<div style="font-family:var(--font-mono);font-size:17px;color:#bdfff6;font-weight:800;">+' + usd(r.montoUsd) + '</div>' +
          badge(estado) +
        '</div>' +
      '</div>' +
      '<div class="npNotice" style="margin-top:8px;">' +
        'Pide extender <strong>' + num(r.duracionDias) + ' días</strong> más.' +
        (r.cuentaId ? '<br>Cuenta: <strong>' + esc(r.cuentaId.slice(0,10)) + '…</strong>' : "") +
        (estado === "pendiente"
          ? '<br><br>💰 El cliente ya pagó. El monto está acreditado en tu saldo. Solo confirma que extendiste su acceso.'
          : (estado === "aceptada"
              ? '<br><br>✓ Renovación confirmada. El cliente la ve como «Cuenta renovada».'
              : '<br><br>✕ Renovación cancelada. El administrador devolverá el saldo al cliente.')) +
      '</div>' +
      acciones +
    '</div>';
  }).join("");
}

/* Al confirmar, además de reiniciar la vigencia, guarda
   vecesRenovada y fechaUltimaRenovacion en la cuenta. */
async function resolverRenovacion(id, nuevoEstado){
  const r = npRenovaciones[id];
  if (!r || estadoDe(r.estado) !== "pendiente") return;

  const aceptar = nuevoEstado === "aceptada";

  const seguro = await confirmar(
    aceptar ? "Confirmar renovación" : "Cancelar renovación",
    aceptar
      ? "¿Ya extendiste el acceso de " + (r.clienteNombre || "el cliente") + " por " + num(r.duracionDias) + " días? " +
        "El cliente verá su acceso marcado como «Cuenta renovada»."
      : "El administrador devolverá el saldo al cliente y se te descontará el monto acreditado.",
    aceptar ? "✓" : "✕"
  );
  if (!seguro) return;

  const ahora = Date.now();
  const updates = {};
  updates["renovaciones/" + id + "/estado"] = nuevoEstado;
  updates["renovaciones/" + id + "/fechaResolucion"] = ahora;

  if (aceptar && r.productoId && r.cuentaId && npProductos[r.productoId]) {
    const base = "cuentas/" + r.productoId + "/" + r.cuentaId + "/";
    const cAct = (npCuentas[r.productoId] || {})[r.cuentaId] || {};
    updates[base + "renovado"] = false;
    updates[base + "fechaVenta"] = ahora;
    updates[base + "avisoAtendido"] = true;
    updates[base + "vecesRenovada"] = num(cAct.vecesRenovada) + 1;
    updates[base + "fechaUltimaRenovacion"] = ahora;
    updates[base + "avisoNoRenovo"] = null;
    updates[base + "avisoCicloVence"] = null;
  }

  try {
    await db.ref().update(updates);
    ok(aceptar ? "Renovación confirmada. El cliente ya la ve como «Cuenta renovada»." : "Renovación cancelada.");
  } catch (e) {
    err("No se pudo procesar: " + e.message);
  }
}

/* =========================================================
   TICKETS DE SOPORTE (v13)
   Los abre el cliente desde «Mis compras». Aquí el proveedor
   responde y mueve la etapa: En revisión → Pendiente → Resuelto.
   Al responder, el ticket pasa solo a «Pendiente».
========================================================= */

const NP_TK_ESTADOS = { revision: "En revisión", pendiente: "Pendiente", resuelto: "Resuelto" };

let npTickets = {};
let npTkActual = null;
let npTkFiltro = "todos";
let npTkIniciado = false;
let npTkEnviando = false;

function npTkNumero(id){ return "#" + String(id || "").slice(-6).toUpperCase(); }
function npTkEstado(t){
  const e = String((t && t.estado) || "revision").toLowerCase();
  return NP_TK_ESTADOS[e] ? e : "revision";
}
function npTkMensajes(t){
  const m = (t && t.mensajes) || {};
  return Object.keys(m).map(k => Object.assign({ id: k }, m[k] || {}))
    .sort((a, b) => num(a.fecha) - num(b.fecha));
}
function npTkPasos(estado){
  const orden = ["revision", "pendiente", "resuelto"];
  const idx = orden.indexOf(estado);
  return orden.map((e, i) => {
    const hecho = i < idx || (idx === 2 && i === 2);
    const cls = hecho ? " hecho" : (i === idx ? " actual" : "");
    return '<div class="tkPaso' + cls + '"><span>' + (hecho ? "✓" : (i + 1)) + '</span><small>' + NP_TK_ESTADOS[e] + '</small></div>';
  }).join('<div class="tkPasoLinea"></div>');
}

/* Necesita atención: nuevo (en revisión) o con mensaje sin leer */
function npTkAtencion(t){ return !!t && (t.noLeidoProveedor === true || npTkEstado(t) === "revision"); }

function escucharTicketsProv(){
  db.ref("tickets").orderByChild("proveedorId").equalTo(npUid).on("value", (s) => {
    const antes = npTickets;
    npTickets = s.val() || {};
    npMarcarCarga("tickets");

    if (npTkIniciado) {
      Object.keys(npTickets).forEach(id => {
        const t = npTickets[id], a = antes[id];
        if (!a) notificar("🎫 Nuevo ticket", (t.clienteNombre || "Un cliente") + " · " + (t.productoNombre || "producto"), "info");
        else if (t.noLeidoProveedor && !a.noLeidoProveedor && npTkActual !== id) {
          notificar("💬 Nuevo mensaje", "Ticket " + npTkNumero(id) + " · " + (t.clienteNombre || "cliente"), "info");
        }
      });
    }
    npTkIniciado = true;

    renderTicketsProv();
    const m = $("npModalTicket");
    if (npTkActual && m && m.classList.contains("show")) { pintarTicketProv(); marcarLeidoProv(npTkActual); }
  }, (e) => { npMarcarCarga("tickets");
    npTickets = {};
    renderTicketsProv();
    console.error("tickets:", e && e.message);
  });
}

function renderTicketsProv(){
  const ids = Object.keys(npTickets).filter(id => npTickets[id])
    .sort((a, b) => {
      const pa = npTkAtencion(npTickets[a]) ? 0 : 1, pb = npTkAtencion(npTickets[b]) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return ts(npTickets[b].actualizado) - ts(npTickets[a].actualizado);
    });

  const cuenta = { todos: ids.length, revision: 0, pendiente: 0, resuelto: 0 };
  ids.forEach(id => { cuenta[npTkEstado(npTickets[id])]++; });

  setTxt("npTkStatRevision", String(cuenta.revision));
  setTxt("npTkStatPendiente", String(cuenta.pendiente));
  setTxt("npTkStatResuelto", String(cuenta.resuelto));

  const atencion = ids.filter(id => npTkAtencion(npTickets[id])).length;
  const badge = $("npBadgeTickets");
  if (badge) { badge.textContent = String(atencion); badge.classList.toggle("visible", atencion > 0); }

  const filtros = $("npTkFiltros");
  if (filtros) {
    filtros.innerHTML = [["todos","Todos"],["revision","En revisión"],["pendiente","Pendientes"],["resuelto","Resueltos"]]
      .map(([k, t]) => '<button type="button" class="tkFiltroBtn' + (npTkFiltro === k ? " activo" : "") +
        '" onclick="filtrarTicketsProv(\'' + k + '\')">' + t + '<b>' + cuenta[k] + '</b></button>').join("");
  }

  const cont = $("npListaTickets");
  if (!cont) return;

  const q = norm(($("npTkBuscar") || {}).value || "");
  const visibles = ids.filter(id => {
    const t = npTickets[id];
    if (npTkFiltro !== "todos" && npTkEstado(t) !== npTkFiltro) return false;
    if (q && !norm([npTkNumero(id), t.clienteNombre, t.productoNombre, t.cuentaCorreo, t.motivoTitulo].join(" ")).includes(q)) return false;
    return true;
  });

  if (!visibles.length) {
    cont.innerHTML = '<div class="npEmpty">' + (ids.length ? "No hay tickets con este filtro." :
      "Aún no tienes tickets. Cuando un cliente tenga un problema con tu producto, te llegará aquí.") + '</div>';
    return;
  }

  cont.innerHTML = visibles.map(id => {
    const t = npTickets[id];
    const est = npTkEstado(t);
    const msgs = npTkMensajes(t).filter(m => m.tipo !== "estado");
    const ult = msgs[msgs.length - 1];
    return '<button type="button" class="tkItem' + (t.noLeidoProveedor ? " noLeido" : "") + '" onclick="abrirTicketProv(\'' + escJS(id) + '\')">' +
      '<div class="tkItemTop"><span class="tkItemTitulo">' + esc(t.productoNombre || "Producto") + ' · ' + esc(t.clienteNombre || "Cliente") + '</span>' +
        '<span class="tkBadge ' + est + '">' + NP_TK_ESTADOS[est] + '</span></div>' +
      '<div class="tkItemMeta">' + npTkNumero(id) + ' · ' + esc(t.motivoTitulo || "Consulta") + ' · ' + esc(fechaLarga(t.actualizado)) + '</div>' +
      (ult ? '<div class="tkItemSnippet">' + esc((ult.autor === "proveedor" ? "Tú: " : (ult.autor === "admin" ? "Soporte NovaStream: " : "")) + ult.texto) + '</div>' : '') +
      (t.noLeidoProveedor ? '<span class="tkPunto">Mensaje sin leer</span>' : '') +
    '</button>';
  }).join("");
}

function filtrarTicketsProv(f){ npTkFiltro = f; renderTicketsProv(); }

function abrirTicketProv(id){
  if (!npTickets[id]) return;
  npTkActual = id;
  const r = $("npTkRespuesta"); if (r) r.value = "";
  pintarTicketProv();
  abrirModal("npModalTicket");
  marcarLeidoProv(id);
}

function cerrarTicketProv(){ cerrarModal("npModalTicket"); npTkActual = null; npTkReempId = null; }

/* =========================================================
   REEMPLAZAR CREDENCIALES DESDE EL TICKET (v14)
   El proveedor cambia la cuenta del cliente sin salir del
   ticket: editando los datos o tomando una cuenta libre del
   stock del mismo producto (esa cuenta sale del stock).
========================================================= */

let npTkReempId = null;          // ticket para el que se pintó el bloque
let npTkReempModo = "editar";    // "editar" | "stock"
let npTkReempEnviando = false;

function cuentaDelTicket(t){
  if (!t || !t.productoId || !t.cuentaId) return null;
  const c = (npCuentas[t.productoId] || {})[t.cuentaId];
  return c ? { pid: t.productoId, cid: t.cuentaId, c } : null;
}

function cuentasLibres(pid){
  const cuentas = npCuentas[pid] || {};
  return Object.keys(cuentas)
    .filter(cid => estadoDe(cuentas[cid].estado, "disponible") === "disponible")
    .map(cid => Object.assign({ cid }, cuentas[cid]))
    .sort((a, b) => ts(a.fechaCreacion) - ts(b.fechaCreacion));
}

function pintarReemplazoTicket(){
  const box = $("npTkReemplazo");
  if (!box) return;
  npTkReempId = npTkActual;
  const t = npTickets[npTkActual];
  const ref = cuentaDelTicket(t);

  if (!ref) {
    box.innerHTML = t && t.cuentaId
      ? '<div class="tkRmAviso">Esta cuenta ya no está en tu stock (pudo ser reembolsada o borrada), así que no se puede reemplazar desde aquí.</div>'
      : "";
    return;
  }

  const c = ref.c;
  const libres = cuentasLibres(ref.pid);
  if (npTkReempModo === "stock" && !libres.length) npTkReempModo = "editar";

  box.innerHTML =
    '<details class="tkRm">' +
      '<summary><span>🔄 Reemplazar credenciales</span><small>Cambia la cuenta del cliente aquí mismo</small></summary>' +
      '<div class="tkRmBody">' +
        '<div class="tkRmActual"><span>Ahora tiene</span><strong>' + esc(c.correo || "-") +
          (c.clave ? ' · ' + esc(c.clave) : '') + (c.perfil ? ' · Perfil ' + esc(c.perfil) : '') + (c.pin ? ' · PIN ' + esc(c.pin) : '') +
        '</strong></div>' +
        '<div class="tkRmModos">' +
          '<button type="button" class="tkRmModo' + (npTkReempModo === "editar" ? " on" : "") + '" onclick="modoReemplazoTicket(\'editar\')">✏️ Escribir datos nuevos</button>' +
          '<button type="button" class="tkRmModo' + (npTkReempModo === "stock" ? " on" : "") + '"' + (libres.length ? "" : " disabled") +
            ' onclick="modoReemplazoTicket(\'stock\')">📦 Usar cuenta del stock (' + libres.length + ')</button>' +
        '</div>' +
        (npTkReempModo === "stock"
          ? '<div class="tkCampo"><label>Cuenta libre de este producto</label><select id="npTkRmStock">' +
              libres.map(x => '<option value="' + esc(x.cid) + '">' + esc(x.correo || "-") +
                (x.perfil ? ' · Perfil ' + esc(x.perfil) : '') + (x.pin ? ' · PIN ' + esc(x.pin) : '') + '</option>').join("") +
            '</select><small class="tkRmAyuda">Esa cuenta sale del stock y queda asignada a este cliente.</small></div>'
          : '<div class="tkRmGrid">' +
              '<div class="tkCampo full"><label>Correo / usuario</label><input type="text" id="npTkRmCorreo" value="' + esc(c.correo || "") + '" /></div>' +
              '<div class="tkCampo"><label>Contraseña</label><input type="text" id="npTkRmClave" value="' + esc(c.clave || "") + '" /></div>' +
              '<div class="tkCampo"><label>Perfil</label><input type="text" id="npTkRmPerfil" value="' + esc(c.perfil || "") + '" /></div>' +
              '<div class="tkCampo"><label>PIN</label><input type="text" id="npTkRmPin" value="' + esc(c.pin || "") + '" /></div>' +
            '</div>') +
        '<div class="tkCampo"><label>Nota (opcional)</label><input type="text" id="npTkRmNota" maxlength="160" placeholder="Ej. La cuenta anterior se cayó" /></div>' +
        '<label class="tkRmCheck"><input type="checkbox" id="npTkRmAvisar" checked /> Avisar al cliente en este ticket</label>' +
        '<button type="button" class="tkBtn primario tkRmBtn" id="npTkRmAplicar" onclick="aplicarReemplazoTicket()">Aplicar reemplazo</button>' +
      '</div>' +
    '</details>';
}

function modoReemplazoTicket(modo){
  npTkReempModo = modo;
  pintarReemplazoTicket();
  const d = document.querySelector("#npTkReemplazo details");
  if (d) d.open = true;
}

async function aplicarReemplazoTicket(){
  if (npTkReempEnviando) return;
  const tid = npTkActual;
  const t = npTickets[tid];
  const ref = cuentaDelTicket(t);
  if (!ref) { avisa("No se encontró la cuenta de este ticket."); return; }

  const val = (id) => String(($(id) || {}).value || "").trim();
  const nota = val("npTkRmNota");
  const avisar = !!($("npTkRmAvisar") || {}).checked;
  const updates = {};
  let nuevos;

  if (npTkReempModo === "stock") {
    const scid = val("npTkRmStock");
    const libre = (npCuentas[ref.pid] || {})[scid];
    if (!libre || estadoDe(libre.estado, "disponible") !== "disponible") { avisa("Esa cuenta ya no está disponible. Elige otra."); pintarReemplazoTicket(); return; }
    nuevos = { correo: libre.correo || "", clave: libre.clave || "", perfil: libre.perfil || "", pin: libre.pin || "" };
    const nuevoStock = Math.max(0, stockReal(ref.pid) - 1);
    updates["cuentas/" + ref.pid + "/" + scid] = null;
    updates["productos/" + ref.pid + "/stock"] = nuevoStock;
    updates["stock/" + ref.pid] = nuevoStock;
  } else {
    nuevos = { correo: val("npTkRmCorreo"), clave: val("npTkRmClave"), perfil: val("npTkRmPerfil"), pin: val("npTkRmPin") };
    if (!nuevos.correo) { avisa("El correo no puede quedar vacío."); return; }
    const a = ref.c;
    if (nuevos.correo === (a.correo || "") && nuevos.clave === (a.clave || "") &&
        nuevos.perfil === (a.perfil || "") && nuevos.pin === (a.pin || "")) {
      avisa("No cambiaste ningún dato."); return;
    }
  }

  const seguro = await confirmar("Reemplazar credenciales",
    (t.clienteNombre || "El cliente") + " verá los datos nuevos al instante en «Mis compras».", "🔄");
  if (!seguro) return;

  const data = datosReemplazo(ref.pid, ref.cid, ref.c, nuevos, nota);
  Object.keys(data).forEach(k => { updates["cuentas/" + ref.pid + "/" + ref.cid + "/" + k] = data[k]; });

  npTkReempEnviando = true;
  const btn = $("npTkRmAplicar"); if (btn) { btn.disabled = true; btn.textContent = "Aplicando..."; }

  try {
    await db.ref().update(updates);
  } catch (e) {
    err("No se pudo reemplazar: " + e.message);
    npTkReempEnviando = false;
    if (btn) { btn.disabled = false; btn.textContent = "Aplicar reemplazo"; }
    return;
  }

  /* Datos visibles en el ticket + aviso al cliente */
  try {
    const ahora = Date.now();
    const base = "tickets/" + tid + "/";
    const up = {};
    up[base + "cuentaCorreo"] = nuevos.correo;
    up[base + "cuentaPerfil"] = nuevos.perfil;
    up[base + "actualizado"]  = ahora;
    if (avisar) {
      const mid = db.ref(base + "mensajes").push().key;
      up[base + "mensajes/" + mid] = {
        autor: "proveedor", autorId: npUid, autorNombre: nombreTiendaActual(), fecha: ahora,
        texto: "🔄 Te reemplacé las credenciales de este acceso. Ya puedes ver los datos nuevos en «Mis compras»." + (nota ? " Nota: " + nota : "")
      };
      up[base + "estado"] = npTkEstado(t) === "resuelto" ? "resuelto" : "pendiente";
      up[base + "ultimoAutor"] = "proveedor";
      up[base + "noLeidoCliente"] = true;
      up[base + "noLeidoProveedor"] = false;
    }
    await db.ref().update(up);
  } catch (e) {
    console.error("ticket tras reemplazo:", e && e.message);
  }

  npTkReempEnviando = false;
  ok("Credenciales reemplazadas. El cliente ya ve los datos nuevos.");
  npTkReempModo = "editar";
  if (npTkActual === tid) npTkReempId = null;   // se repinta cuando llegan las cuentas nuevas
}

function marcarLeidoProv(id){
  const t = npTickets[id];
  if (t && t.noLeidoProveedor) db.ref("tickets/" + id + "/noLeidoProveedor").set(false).catch(() => {});
}

function pintarTicketProv(){
  const t = npTickets[npTkActual];
  if (!t) { cerrarTicketProv(); return; }
  const est = npTkEstado(t);

  setTxt("npTkTitulo", (t.productoNombre || "Producto") + " · " + npTkNumero(npTkActual));
  const sub = $("npTkSub");
  if (sub) sub.innerHTML = '<span class="tkBadge ' + est + '">' + NP_TK_ESTADOS[est] + '</span> &nbsp;Abierto el ' + esc(fechaLarga(t.fecha));

  const info = $("npTkInfo");
  if (info) info.innerHTML =
    '<div class="tkInfoItem"><span>Cliente</span><strong>' + esc(t.clienteNombre || "-") + '</strong></div>' +
    '<div class="tkInfoItem"><span>Motivo</span><strong>' + esc(t.motivoTitulo || "Consulta") + '</strong></div>' +
    '<div class="tkInfoItem full"><span>Cuenta afectada</span><strong>' + esc(t.cuentaCorreo || "-") +
      (t.cuentaPerfil ? " · " + esc(t.cuentaPerfil) : "") + '</strong></div>';

  if (npTkReempId !== npTkActual) pintarReemplazoTicket();

  const pasos = $("npTkPasos"); if (pasos) pasos.innerHTML = npTkPasos(est);

  const hilo = $("npTkMensajes");
  if (hilo) {
    const msgs = npTkMensajes(t);
    hilo.innerHTML = msgs.length ? msgs.map(m => {
      if (m.tipo === "estado") return '<div class="tkMsg sistema"><div class="tkMsgTexto">' + esc(m.texto) + ' · ' + esc(fechaLarga(m.fecha)) + '</div></div>';
      const mio = m.autor === "proveedor";
      const autor = mio ? "Tú" : (m.autor === "admin" ? "Soporte NovaStream" : (m.autorNombre || t.clienteNombre || "Cliente"));
      return '<div class="tkMsg ' + (mio ? "mio" : "otro") + (m.autor === "admin" ? " admin" : "") + '">' +
        '<span class="tkMsgAutor">' + esc(autor) + '</span>' +
        '<div class="tkMsgTexto">' + esc(m.texto) + '</div>' +
        '<span class="tkMsgFecha">' + esc(fechaLarga(m.fecha)) + '</span></div>';
    }).join("") : '<div class="tkVacio">Sin mensajes.</div>';
    hilo.scrollTop = hilo.scrollHeight;
  }

  const bE = $("npTkEstadoBtn");
  if (bE) bE.textContent = est === "resuelto" ? "↺ Reabrir (pendiente)" : "✓ Marcar como resuelto";
  const r = $("npTkRespuesta");
  if (r) r.placeholder = est === "resuelto" ? "Escribe para reabrir el ticket..." : "Escribe tu respuesta al cliente...";
}

async function responderTicketProv(){
  if (npTkEnviando || !npTkActual) return;
  const texto = String(($("npTkRespuesta") || {}).value || "").trim();
  if (texto.length < 2) { avisa("Escribe tu respuesta."); return; }

  npTkEnviando = true;
  const btn = $("npTkEnviar"); if (btn) btn.disabled = true;

  try {
    const ahora = Date.now();
    const base = "tickets/" + npTkActual + "/";
    const mid = db.ref(base + "mensajes").push().key;
    const up = {};
    up[base + "mensajes/" + mid] = { autor: "proveedor", autorId: npUid, autorNombre: nombreTiendaActual(), texto: texto.slice(0, 1000), fecha: ahora };
    up[base + "estado"] = "pendiente";
    up[base + "actualizado"] = ahora;
    up[base + "ultimoAutor"] = "proveedor";
    up[base + "noLeidoCliente"] = true;
    up[base + "noLeidoProveedor"] = false;
    await db.ref().update(up);
    $("npTkRespuesta").value = "";
  } catch (e) {
    err("No se pudo enviar la respuesta: " + e.message);
  } finally {
    npTkEnviando = false;
    if (btn) btn.disabled = false;
  }
}

async function cambiarEstadoTicketProv(){
  const t = npTickets[npTkActual];
  if (!t) return;
  const resolver = npTkEstado(t) !== "resuelto";
  const nuevo = resolver ? "resuelto" : "pendiente";

  if (resolver) {
    const seguro = await confirmar("Marcar como resuelto", "El cliente verá el ticket como «Resuelto». Si vuelve a escribir, se reabre solo.", "✓");
    if (!seguro) return;
  }

  const ahora = Date.now();
  const base = "tickets/" + npTkActual + "/";
  const mid = db.ref(base + "mensajes").push().key;
  const up = {};
  up[base + "estado"] = nuevo;
  up[base + "actualizado"] = ahora;
  up[base + "ultimoAutor"] = "proveedor";
  up[base + "noLeidoCliente"] = true;
  up[base + "mensajes/" + mid] = {
    autor: "proveedor", autorId: npUid, autorNombre: nombreTiendaActual(), tipo: "estado", fecha: ahora,
    texto: resolver ? "El proveedor marcó el ticket como resuelto" : "El proveedor reabrió el ticket"
  };

  try { await db.ref().update(up); ok(resolver ? "Ticket resuelto." : "Ticket reabierto."); }
  catch (e) { err("No se pudo cambiar la etapa: " + e.message); }
}

/* =========================================================
   SOPORTE WHATSAPP
========================================================= */

function prepararFormSoporte(){
  const inp = $("npSoporteNumero");
  if (inp && !inp.dataset.tocado) inp.value = npPublico.whatsappSoporte || "";
  setToggle("npGrupoSoporteActivo", "soporte", "npSoporteActivo",
            npPublico.soporteActivo === false ? "no" : "si");
}

async function guardarSoporte(event){
  if (event) event.preventDefault();

  const wsp = String(($("npSoporteNumero")||{}).value || "").replace(/\D/g, "");
  const activo = String(($("npSoporteActivo")||{}).value || "si") === "si";

  if (wsp && (wsp.length < 9 || wsp.length > 15)) {
    avisa("El número debe incluir el código de país. Ej: 51987654321");
    return;
  }

  try {
    await db.ref("proveedoresPublicos/" + npUid).update({
      nombre: npPublico.nombre || npPerfil.nombre,
      correo: npPerfil.correo,
      whatsappSoporte: wsp,
      soporteActivo: activo,
      actualizado: Date.now()
    });
    ok("Número de soporte guardado. Ya se muestra en el catálogo.");
    cerrarModalSoporte();
  } catch (e) {
    err("No se pudo guardar: " + e.message);
  }
}

/* =========================================================
   MODAL TIENDA (vista pública)
========================================================= */

function cargarTiendaPublica(){
  const grid = $("npTiendaGrid");
  if (grid) grid.innerHTML = '<div class="npEmpty">Cargando productos…</div>';

  Promise.all([
    db.ref("productos").get(),
    db.ref("proveedoresPublicos").get()
  ]).then(([sp, spp]) => {
    npTodosProductos   = sp.val() || {};
    npTodosProveedores = spp.val() || {};
    renderTienda();
  }).catch(() => {
    if (grid) grid.innerHTML = '<div class="npEmpty">No se pudo cargar el catálogo.</div>';
  });
}

function renderTienda(){
  const grid = $("npTiendaGrid");
  if (!grid) return;

  const fProd = norm(($("npBuscarTiendaProducto")||{}).value || "");
  const fProv = norm(($("npBuscarTiendaProveedor")||{}).value || "");

  let ids = Object.keys(npTodosProductos).filter(id => {
    const p = npTodosProductos[id];
    if (!p || p.activo === false || !p.nombre) return false;
    if (fProd && !norm(p.nombre + " " + (p.plataforma||"")).includes(fProd)) return false;
    if (fProv && !norm(p.proveedorNombre || "").includes(fProv)) return false;
    return true;
  });

  setTxt("npTextoResultadoTienda", "Mostrando " + ids.length + " producto(s) activo(s).");

  if (!ids.length) {
    grid.innerHTML = '<div class="npEmpty">No se encontraron productos con esos filtros.</div>';
    return;
  }

  ids.sort((a,b) => norm(npTodosProductos[a].nombre).localeCompare(norm(npTodosProductos[b].nombre)));

  grid.innerHTML = ids.map(id => {
    const p = npTodosProductos[id];
    const ilim = p.stockIlimitado === true;
    const stock = ilim ? "Ilimitado" : num(p.stock);
    const mio = p.proveedorId === npUid;
    const renovableBadge = p.esRenovable === false
      ? '<span class="npBadge bad" style="font-size:9px;">No renovable</span>'
      : '<span class="npBadge ok" style="font-size:9px;">Renovable</span>';

    return '<div class="npCard npTiendaCard" data-id="' + esc(id) + '">' +
      '<div class="npTiendaImg">' +
        (p.imagen
          ? '<img src="' + esc(p.imagen) + '" alt="" style="width:100%;height:100%;object-fit:cover;">'
          : (p.imgV ? '<img data-np-img="' + esc(id) + '" alt="" style="width:100%;height:100%;object-fit:cover;opacity:0;">' : "🖼️")) +
      '</div>' +
      '<div class="npTiendaBody">' +
        '<h4>' + esc(p.nombre) + (mio ? ' <span class="npBadge info" style="font-size:9px;" data-html2canvas-ignore="true">Tuyo</span>' : "") + '</h4>' +
        '<div style="margin:-2px 0 2px;">' + renovableBadge + '</div>' +
        '<div class="npTiendaMeta">' +
          'Plataforma: <strong>' + esc(p.plataforma || "-") + '</strong><br>' +
          'Proveedor: <strong>' + esc(p.proveedorNombre || "NovaStream") + '</strong><br>' +
          'Stock: <strong>' + esc(String(stock)) + '</strong>' +
          (num(p.duracionDias) > 0 ? ' · ' + num(p.duracionDias) + ' días' : "") +
        '</div>' +
        '<div class="npTiendaPrecio">' +
          '<strong>' + usd(p.precioUsd) + '</strong><span>' + pen(p.precioUsd) + '</span>' +
        '</div>' +
        '<button type="button" class="npBtnMini edit npTiendaCapturaBtn" style="width:100%;margin-top:2px;" ' +
          'data-html2canvas-ignore="true" onclick="capturarProductoTienda(\'' + escJS(id) + '\')">📸 Captura de este producto</button>' +
      '</div>' +
    '</div>';
  }).join("");

  /* Imágenes guardadas aparte: se piden solo las que faltan */
  grid.querySelectorAll("img[data-np-img]").forEach(img => {
    const pid = img.getAttribute("data-np-img");
    const pintar = (d) => { if (d) { img.src = d; img.style.opacity = 1; } };
    if (npImgTienda[pid]) { pintar(npImgTienda[pid]); return; }
    db.ref("productosImg/" + pid).get()
      .then(s => { npImgTienda[pid] = String(s.val() || ""); pintar(npImgTienda[pid]); })
      .catch(() => {});
  });
}

/* Captura SOLO la tarjeta del producto indicado */
async function capturarProductoTienda(id){
  const card = document.querySelector('.npTiendaCard[data-id="' + id + '"]');
  if (!card) { err("No se encontró la tarjeta del producto."); return; }

  if (typeof html2canvas !== "function") {
    err("No se pudo cargar la herramienta de captura.");
    return;
  }

  const btn = card.querySelector(".npTiendaCapturaBtn");
  const textoOriginal = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "Generando..."; }

  try {
    const canvas = await html2canvas(card, {
      backgroundColor: "#0f1117",
      useCORS: true,
      scale: Math.min(2, window.devicePixelRatio || 1.5),
      ignoreElements: (el) => el.hasAttribute && el.hasAttribute("data-html2canvas-ignore")
    });

    const nombreArchivo = ((npTodosProductos[id] || {}).nombre || "producto")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);

    const link = document.createElement("a");
    link.download = "novastream-" + nombreArchivo + "-" + Date.now() + ".png";
    link.href = canvas.toDataURL("image/png");
    link.click();

    ok("Captura guardada.");
  } catch (e) {
    err("No se pudo generar la captura: " + e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = textoOriginal || "📸 Captura de este producto"; }
  }
}

/* =========================================================
   SUBPANELES (Productos / Cuentas)
========================================================= */

function cambiarSubpanel(panelId){
  document.querySelectorAll(".npSubToggleBtn[data-subpanel]").forEach(b => {
    b.classList.toggle("activo", b.dataset.subpanel === panelId);
  });
  document.querySelectorAll(".npSubPanel").forEach(p => {
    p.classList.toggle("activo", p.id === panelId);
  });
}

/* =========================================================
   AVISO DE SCROLL EN TABLAS (solo móvil)
========================================================= */

function inyectarAvisosScroll(){
  document.querySelectorAll(".npTableWrap").forEach(w => {
    if (w.dataset.hint) return;
    const hint = document.createElement("div");
    hint.className = "npScrollHint";
    hint.innerHTML = '<b>⇠</b> Desliza para ver todos los datos <b>⇢</b>';
    w.parentNode.insertBefore(hint, w);
    w.dataset.hint = "1";
  });
}

/* =========================================================
   ARRANQUE
========================================================= */

function prepararFormularios(){

  /* --- Menú lateral --- */
  document.querySelectorAll(".npMenuBtn[data-section]").forEach(b => {
    b.addEventListener("click", () => irASeccion(b.dataset.section));
  });

  const btnSop = $("npBtnSoporte");
  if (btnSop) btnSop.addEventListener("click", abrirModalSoporte);

  const btnSalir = $("npBtnCerrarSesion");
  if (btnSalir) btnSalir.addEventListener("click", async () => {
    const s = await confirmar("Cerrar sesión", "¿Deseas salir de tu panel de proveedor?", "🚪");
    if (s) cerrarSesionProveedor();
  });

  /* --- Subpaneles --- */
  document.querySelectorAll(".npSubToggleBtn[data-subpanel]").forEach(b => {
    b.addEventListener("click", () => cambiarSubpanel(b.dataset.subpanel));
  });

  /* --- Actualizar --- */
  const btnAct = $("npBtnActualizar");
  if (btnAct) btnAct.addEventListener("click", () => {
    renderTablaProductos(); renderCuentasProducto(); renderTablaVentas();
    renderTablaRetiros(); renderMovimientos(); renderReembolsos();
    renderRenovaciones(); renderResumen();
    info("Datos actualizados.");
  });

  /* --- Formulario producto --- */
  const fp = $("formProducto");
  if (fp) fp.addEventListener("submit", guardarProducto);

  const btnCancel = $("npBtnCancelarEdicionProducto");
  if (btnCancel) btnCancel.addEventListener("click", limpiarFormProducto);

  prepararSelectMoneda();
  const precio = $("prodPrecio");
  if (precio) precio.addEventListener("input", actualizarFxPrecio);
  actualizarFxPrecio();

  const dur = $("prodDuracion");
  if (dur) dur.addEventListener("change", actualizarDuracion);

  const durF = $("prodDuracionFecha");
  if (durF) durF.addEventListener("change", actualizarDuracion);

  conectarToggle("npGrupoModoEntrega", "modo", "prodModoEntrega", (v) => {
    setTxt("npModoEntregaHelp", v === "manual"
      ? "Manual: tú entregas el acceso al cliente por soporte."
      : "Automático: el cliente recibe el acceso al instante.");
  });
  conectarToggle("npGrupoReembolso", "reembolso", "prodAplicaReembolso");
  conectarToggle("npGrupoEsRenovable", "renovable", "prodEsRenovable");
  conectarToggle("npGrupoSoporteActivo", "soporte", "npSoporteActivo");
  conectarInputPlataforma();

  /* --- Imagen --- */
  const btnImg = $("npBtnSubirImagen");
  const inpImg = $("prodImagenArchivo");
  if (btnImg && inpImg) btnImg.addEventListener("click", () => inpImg.click());
  if (inpImg) inpImg.addEventListener("change", (e) => manejarImagenProducto(e.target.files[0]));

  const btnQuitar = $("npBtnQuitarImagen");
  if (btnQuitar) btnQuitar.addEventListener("click", quitarImagenProducto);

  /* --- Cuentas --- */
  const selCta = $("npCuentaProducto");
  if (selCta) selCta.addEventListener("change", () => {
    renderCuentasProducto();
    const w = $("npCorreoResultadoWrap"); if (w) w.style.display = "none";
  });

  const pickQ = $("npPickBuscar");
  if (pickQ) pickQ.addEventListener("input", () => { npPick.q = pickQ.value; renderPickerCuentas(); });

  const ventQ = $("npVentasBuscar");
  if (ventQ) ventQ.addEventListener("input", () => { npVentasFiltro.q = ventQ.value; npVentasFiltro.limite = 40; renderTablaVentas(); });

  const prodQ = $("npProdBuscar");
  if (prodQ) prodQ.addEventListener("input", () => { npProdFiltro.q = prodQ.value; renderTablaProductos(); });

  const fMasiva = $("formCargaMasiva");
  if (fMasiva) fMasiva.addEventListener("submit", cargarCuentasMasivo);

  const fClave = $("formCambioClavePorCorreo");
  if (fClave) fClave.addEventListener("submit", cambiarClavePorCorreo);

  const btnBorrarCant = $("npBtnBorrarCantidad");
  if (btnBorrarCant) btnBorrarCant.addEventListener("click", borrarCantidadCuentas);

  const fEdit = $("formEditarCuenta");
  if (fEdit) fEdit.addEventListener("submit", guardarCuentaEditada);

  /* --- Retiros --- */
  const fRet = $("formRetiro");
  if (fRet) fRet.addEventListener("submit", solicitarRetiro);

  const inpRet = $("retiroMonto");
  if (inpRet) inpRet.addEventListener("input", renderRetiroCalculo);

  const quick = $("npRetiroQuick");
  if (quick) quick.addEventListener("click", (e) => {
    const b = e.target.closest(".npQuickBtn");
    if (!b) return;
    const pct = num(b.dataset.porcentaje) / 100;
    const monto = red(saldoDisponible() * pct);
    if (inpRet) inpRet.value = monto > 0 ? monto.toFixed(2) : "";
    renderRetiroCalculo();
  });

  const grupoMetodo = $("npGrupoMetodoRetiro");
  if (grupoMetodo) grupoMetodo.addEventListener("click", (e) => {
    const b = e.target.closest(".npMetodoBtn");
    if (!b) return;
    grupoMetodo.querySelectorAll(".npMetodoBtn").forEach(x => x.classList.remove("on"));
    b.classList.add("on");
    const hid = $("retiroMetodo");
    if (hid) hid.value = b.dataset.metodo;
  });

  /* --- Nombre de tienda --- */
  const fNom = $("formNombreTienda");
  if (fNom) fNom.addEventListener("submit", guardarNombreTienda);

  const btnNom = $("npBtnCambiarNombreTienda");
  if (btnNom) btnNom.addEventListener("click", abrirModalNombreTienda);

  const btnNomMenu = $("npBtnNombreTiendaMenu");
  if (btnNomMenu) btnNomMenu.addEventListener("click", () => { cerrarMenuMovil(); abrirModalNombreTienda(); });

  /* --- Soporte --- */
  const fSop = $("formSoporte");
  if (fSop) fSop.addEventListener("submit", guardarSoporte);

  const inpSop = $("npSoporteNumero");
  if (inpSop) inpSop.addEventListener("input", function(){ this.dataset.tocado = "1"; });

  /* --- Refrescar listas --- */
  const bR = $("npBtnRefrescarReembolsos");
  if (bR) bR.addEventListener("click", () => { renderReembolsos(); info("Reembolsos actualizados."); });

  const bN = $("npBtnRefrescarRenovaciones");
  if (bN) bN.addEventListener("click", () => { renderRenovaciones(); info("Renovaciones actualizadas."); });

  /* --- Tienda --- */
  ["npBuscarTiendaProducto","npBuscarTiendaProveedor"].forEach(id => {
    const el = $(id);
    if (el) el.addEventListener("input", renderTienda);
  });

  const btnLimpiar = $("npBtnLimpiarTienda");
  if (btnLimpiar) btnLimpiar.addEventListener("click", () => {
    const a = $("npBuscarTiendaProducto"); if (a) a.value = "";
    const b = $("npBuscarTiendaProveedor"); if (b) b.value = "";
    renderTienda();
  });

  /* --- Cerrar modales al hacer clic fuera --- */
  /* --- Tickets --- */
  const btnTkEnv = $("npTkEnviar");
  if (btnTkEnv) btnTkEnv.addEventListener("click", responderTicketProv);
  const btnTkEst = $("npTkEstadoBtn");
  if (btnTkEst) btnTkEst.addEventListener("click", cambiarEstadoTicketProv);
  const inpTkBus = $("npTkBuscar");
  if (inpTkBus) inpTkBus.addEventListener("input", renderTicketsProv);
  const txtTk = $("npTkRespuesta");
  if (txtTk) txtTk.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) responderTicketProv(); });

  ["npModalSoporte","npModalTienda","npModalVencimientos","npModalEditarCuenta","npModalNombreTienda","npModalTicket"].forEach(id => {
    const m = $(id);
    if (m) m.addEventListener("mousedown", (e) => { if (e.target === m) m.classList.remove("show"); });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    ["npModalSoporte","npModalTienda","npModalVencimientos","npModalEditarCuenta","npModalNombreTienda","npModalTicket","npConfirmOverlay"]
      .forEach(id => { const m = $(id); if (m) m.classList.remove("show"); });
    cerrarMenuMovil();
  });

  inyectarAvisosScroll();
  actualizarDuracion();
  actualizarFxPrecio();
}

/* =========================================================
   EXPONER FUNCIONES USADAS EN onclick DEL HTML
========================================================= */

window.irASeccion            = irASeccion;
window.abrirMenuMovil        = abrirMenuMovil;
window.cerrarMenuMovil       = cerrarMenuMovil;
window.abrirModalTienda      = abrirModalTienda;
window.cerrarModalTienda     = cerrarModalTienda;
window.abrirModalSoporte     = abrirModalSoporte;
window.cerrarModalSoporte    = cerrarModalSoporte;
window.abrirModalVencimientos  = abrirModalVencimientos;
window.cerrarModalVencimientos = cerrarModalVencimientos;
window.abrirModalEditarCuenta  = abrirModalEditarCuenta;
window.cerrarModalEditarCuenta = cerrarModalEditarCuenta;
window.editarProducto        = editarProducto;
window.toggleActivoProducto  = toggleActivoProducto;
window.eliminarProducto      = eliminarProducto;
window.eliminarCuenta        = eliminarCuenta;
window.cancelarRetiro        = cancelarRetiro;
window.resolverRenovacion    = resolverRenovacion;
window.resolverReembolso     = resolverReembolso;
window.marcarRenovo          = marcarRenovo;
window.aplicarClaveVencimiento = aplicarClaveVencimiento;
window.marcarNoRenovo        = marcarNoRenovo;
window.deshacerRenovo        = deshacerRenovo;
window.restaurarVencimiento  = restaurarVencimiento;
window.toggleVerDescartadas  = toggleVerDescartadas;
window.vaciarVencidas        = vaciarVencidas;
window.renovarSinClave       = renovarSinClave;
window.ocultarAvisoVencimientos = ocultarAvisoVencimientos;
window.abrirModalNombreTienda   = abrirModalNombreTienda;
window.cerrarModalNombreTienda  = cerrarModalNombreTienda;
window.abrirTicketProv          = abrirTicketProv;
window.cerrarTicketProv         = cerrarTicketProv;
window.filtrarTicketsProv       = filtrarTicketsProv;
window.capturarProductoTienda  = capturarProductoTienda;
window.elegirCategoriaPlataforma = elegirCategoriaPlataforma;

/* =========================================================
   FLUIDEZ: varios pedidos de redibujo seguidos = uno solo
========================================================= */
["renderResumen", "renderTablaProductos", "renderCuentasProducto", "renderTablaVentas", "renderRetiroCalculo", "renderTablaRetiros", "renderMovimientos", "renderReembolsos", "renderRenovaciones", "refrescarVencimientos"].forEach((nombre) => {
  const original = window[nombre];
  let pendiente = 0;
  window[nombre] = function () {
    if (pendiente) return;
    pendiente = setTimeout(() => { pendiente = 0; original(); }, 40);
  };
});
