// ═══════════════════════════════════════════
// MOVIMIENTOS
// ═══════════════════════════════════════════
// ═══════════════════════════════════════════
// MENÚ LATERAL (reemplaza el tab bar inferior)
// ═══════════════════════════════════════════
function openSideMenu(){
  document.getElementById("side-menu").classList.add("open");
  document.getElementById("side-menu-overlay").classList.add("open");
}
function closeSideMenu(){
  document.getElementById("side-menu").classList.remove("open");
  document.getElementById("side-menu-overlay").classList.remove("open");
}
function toggleSideMenu(){
  const abierto=document.getElementById("side-menu").classList.contains("open");
  if(abierto) closeSideMenu(); else openSideMenu();
}

// Todas las pestañas viven en el MISMO documento (son divs que se muestran y ocultan con la
// clase .active), así que comparten UN solo scroll. Si no se toca, al cambiar de pestaña te
// quedás con el scroll de la anterior: entrabas a "Cargar" a mitad del formulario y el campo
// Importe quedaba arriba del borde de la pantalla.
// Acá se guarda a mano dónde dejaste cada pestaña para reponerlo al volver.
const scrollPorPagina={};
// "cargar" es un formulario, no una lista: siempre se abre arriba de todo, con el Importe a
// la vista. No tiene sentido devolverte al medio del formulario que ya guardaste.
const PAGINAS_SIEMPRE_ARRIBA=["cargar"];

// Las cards entran en cascada, no todas juntas.
//
// .card ya traía slideUpFade, pero las cards viven fijas en el HTML: la animación corría UNA vez,
// al cargar la app, y nunca más. Cambiando de pestaña no se veía nada. Acá se reinicia a mano y
// se le da a cada una un arranque escalonado, que es lo que hace que se lea como una secuencia
// y no como un bloque que parpadea.
//
// El retraso se topea a los 6 pasos: con ocho cards, escalonar todas hace que la última tarde
// casi medio segundo en aparecer y deja de sentirse ágil.
function animarEntradaDeCards(pageEl){
  if(!pageEl) return;
  // Si pediste menos movimiento en el sistema, no se toca nada: el CSS ya deja las animaciones
  // en .01ms, y poner delays acá las volvería a alargar.
  try{
    if(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  }catch(e){ /* matchMedia puede no existir en entornos de prueba */ }
  const cards=pageEl.querySelectorAll(".card");
  cards.forEach((c,i)=>{
    c.style.animation="none";
    void c.offsetWidth;            // fuerza un reflow: sin esto el navegador agrupa los dos
    c.style.animation="";          // cambios y la animación no se reinicia
    c.style.animationDelay=(Math.min(i,6)*40)+"ms";
  });
}

// ── Barra de navegación de abajo ──
// Movimientos, Tarjetas e Inversiones a un toque; el + del medio abre Cargar; "Más" abre una hoja con el resto. La pantalla actual se marca en la barra
// (y "Más" cuando estás en una de las que están ahí adentro).
const TABS_DIRECTAS=["mov","tc","inv","cargar"];
function actualizarTabbar(id){
  const bar=document.getElementById("tabbar"); if(!bar) return;
  const activa=TABS_DIRECTAS.includes(id) ? id : "mas";
  bar.querySelectorAll(".tab").forEach(t=>{ const on=t.dataset.tab===activa; t.classList.toggle("on",on); if(on) t.setAttribute("aria-current","page"); else t.removeAttribute("aria-current"); });
  // Un punto en Inversiones si la revisión encontró algo para mirar.
  const punto=document.getElementById("tab-inv-punto");
  if(punto) try{ punto.hidden=!(typeof revisionInversiones==="function" && revisionInversiones(movs, typeof revisionIgnorados==="function" ? revisionIgnorados() : []).length); }catch(e){ punto.hidden=true; }
}
function irATab(id){ showPage(id, document.querySelector('.nav-btn[onclick*="\''+id+'\'"]')); }
function abrirMas(){
  const actual=(document.querySelector(".page.active")||{}).id||"";
  document.querySelectorAll("#mas-lista .mas-item").forEach(b=>{ const on="page-"+b.dataset.mas===actual; b.classList.toggle("on",on); if(on) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current"); });
  document.getElementById("modal-mas").classList.add("open");
}
function cerrarMas(){ document.getElementById("modal-mas").classList.remove("open"); }
function irDesdeMas(destino){
  cerrarMas();
  if(destino==="cierre"){ if(typeof abrirCierreMes==="function") abrirCierreMes(); return; }
  if(destino==="patrimonio"){ if(typeof abrirPatrimonio==="function") abrirPatrimonio(); return; }
  if(destino==="etiquetas"){ abrirEtiquetas(); return; }
  if(destino==="ayuda"){ if(typeof abrirManual==="function") abrirManual(); return; }
  if(destino==="novedades"){ if(typeof verTodasLasNovedades==="function") verTodasLasNovedades(); return; }
  irATab(destino);
}
function showPage(id,btn){
  // Anotar dónde queda la pestaña que estás dejando, antes de ocultarla.
  const saliendo=document.querySelector(".page.active");
  if(saliendo) scrollPorPagina[saliendo.id.replace(/^page-/,"")]=window.scrollY;
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b=>{ b.classList.remove("active"); b.removeAttribute("aria-current"); });
  const entrando=document.getElementById("page-"+id);
  entrando.classList.add("active");
  animarEntradaDeCards(entrando);
  // [AAA navegacion] La pestaña activa del menú se marca siempre (también si se llegó por un atajo y no tocando el
  // ítem) y se anuncia como página actual.
  const navActivo=btn || document.querySelector('.nav-btn[onclick*="\''+id+'\'"]');
  if(navActivo){ navActivo.classList.add("active"); navActivo.setAttribute("aria-current","page"); }
  actualizarTabbar(id);
  if(typeof mostrarBarraDeAbajo==="function") mostrarBarraDeAbajo();
  // El FAB abre directo a Cargar — no tiene sentido mostrarlo ESTANDO ya en Cargar.
  // Se chequea que exista antes de tocarlo: si faltara, un TypeError acá cortaría toda la
  // función y la pantalla quedaría a medio renderizar.
  const fabEl=document.getElementById('fab-cargar');
  if(fabEl) fabEl.style.display = (id === 'cargar') ? 'none' : 'flex';
  // Movimientos, Tarjetas, Ahorros y Dashboard tienen su propio ☰ adentro de la barra
  // unificada (ver .mov-topbar): el botón flotante de siempre quedaría duplicado, uno al
  // lado del otro.
  const hamburgerEl=document.getElementById('hamburger-btn');
  if(hamburgerEl) hamburgerEl.style.display = (id === 'mov' || id === 'tc' || id === 'ahorro' || id === 'dash') ? 'none' : 'flex';
  // Solo se re-renderiza si los datos cambiaron desde la última vez que se pintó ESTA
  // pestaña. Si no, alcanza con las clases CSS de arriba (mostrar/ocultar) sin recalcular
  // ni reinyectar HTML — eso es lo caro, no el cambio de pestaña en sí.
  const yaAlDia = paginaVersionRenderizada[id]===datosVersion;
  if(id==="mov"){
    document.getElementById("mes-label").textContent=mesLbl(mesActual); // barato, siempre
    if(!yaAlDia) renderMovs();
  }
  if(id==="dash" && !yaAlDia) renderDash();
  if(id==="tc" && !yaAlDia) renderTarjetas();
  if(id==="inv" && !yaAlDia) renderInv();
  if(id==="ahorro" && !yaAlDia) renderAhorro();
  if(id==="import"){ renderImportHistory(); renderMigrarCambios(); renderTraspasos(); resumenRepararDatos(); } // liviano, y depende de importHistory (no cubierto por datosVersion)
  if(id==="config"){initSeccionesConfig();renderExportStats();renderCatManager();renderReglasManager();renderPresupManager();renderPinStatus();mostrarVersionApp();renderCuentasManager();renderSinCuentaCard();renderFuncionesConfig();renderPapeleraCard();renderTarjetasManager();renderEstadoBackup();renderVencConfig();renderInflacion();} // liviano
  if(["mov","dash","tc","inv","ahorro"].includes(id)) paginaVersionRenderizada[id]=datosVersion;
  // Reponer el scroll AL FINAL, no antes: los render de arriba cambian el alto de la página y
  // si se hace primero el navegador recorta la posición al alto viejo (más corto) y quedás
  // más arriba de donde estabas.
  window.scrollTo(0, PAGINAS_SIEMPRE_ARRIBA.includes(id) ? 0 : (scrollPorPagina[id]||0));
  if(id!=="cargar" && typeof compVolver!=="undefined"){ compVolver=false; compReemplaza=0; repitiendoId=null; }   // te fuiste sin guardar: ya no se vuelve a la comparación
  if(typeof guardarBorradorYa==="function") guardarBorradorYa();   // si dejaste algo a medio cargar, se guarda como borrador y se avisa en Movimientos
  if(typeof fabCargarMostrar==="function") fabCargarMostrar();   // el botón del perro vuelve a verse al cambiar de pantalla
}
// El menú lateral ya no tiene botón para "Cargar" (ver punto 1) — showPage() ahora
// acepta btn=null (ver el chequeo agregado ahí) para este caso.
function abrirCarga(){
  showPage('cargar', null);
  closeSideMenu();
}

// [AAA movimientos] El rótulo del mes solo es un botón (rol, foco y nombre) cuando hay un filtro de fechas que limpiar; antes era
// siempre un "botón" que decía "tocá para limpiar el filtro" aunque no hubiera ninguno.
function etiquetaMesAccesible(){
  const el=document.getElementById("mes-label");
  if(!el) return;
  if(filtroFecha){
    el.setAttribute("role","button"); el.setAttribute("tabindex","0");
    el.setAttribute("aria-label",`Filtro de fechas: ${filtroFecha.label}. Tocá para volver al mes`);
  } else {
    el.removeAttribute("role"); el.removeAttribute("tabindex"); el.removeAttribute("aria-label");
  }
}

function cambiarMes(d){
  if(filtroFecha) limpiarFiltroFecha(); // navegar mes desactiva el filtro custom
  mesActual = addMonths(mesActual, d);
  filtroMosaico="";
  document.getElementById("mes-label").textContent = mesLbl(mesActual);
  renderMovs();
  animarCambioDeMes(d, document.getElementById("mov-summary"), document.getElementById("tx-list"));
}

// ═══════════════════════════════════════════
// FILTRO POR FECHA (día específico / rango / mes / año)
// ═══════════════════════════════════════════
// null = comportamiento normal (usa mesActual). Si está seteado, reemplaza la selección de mes.
let filtroFecha = null;
let filtroFechaTab = "dia";

function openFiltroFechaModal(){
  // Poblar selector de año con años que tengan datos (o al menos el actual ± unos)
  const anioSel=document.getElementById("ff-anio");
  const anioActual=parseInt(currentYM().slice(0,4));
  const aniosConDatos=new Set(movs.map(m=>parseInt(String(m.fecha||"").slice(0,4))).filter(a=>!isNaN(a)));
  aniosConDatos.add(anioActual);
  const anios=Array.from(aniosConDatos).sort((a,b)=>b-a);
  anioSel.innerHTML=anios.map(a=>`<option value="${a}">${a}</option>`).join("");
  // Prefills razonables
  if(!document.getElementById("ff-dia").value) document.getElementById("ff-dia").value=currentYMD();
  if(!document.getElementById("ff-mes").value) document.getElementById("ff-mes").value=mesActual;
  setFiltroFechaTab(filtroFechaTab);
  document.getElementById("modal-filtro-fecha").classList.add("open");
}
function closeFiltroFechaModal(){
  document.getElementById("modal-filtro-fecha").classList.remove("open");
}
function setFiltroFechaTab(tab){
  filtroFechaTab=tab;
  ["dia","rango","mes","anio"].forEach(t=>{
    document.getElementById("ff-panel-"+t).style.display=(t===tab)?"block":"none";
    // [AAA movimientos] La pestaña elegida se marca con .active (mismo selector segmentado que Todos/Gastos/Ingresos) y aria-selected;
    // antes se pintaba con estilos en línea (fondo --accent y color:#fff fijo, que en oscuro dependía de una red de seguridad).
    const btn=document.getElementById("ff-tab-"+t);
    btn.classList.toggle("active", t===tab);
    btn.setAttribute("aria-selected", t===tab ? "true" : "false");
  });
}
// Flechas izquierda/derecha entre las pestañas de la hoja "Buscar por fecha" (patrón de tablist).
document.addEventListener("keydown", e=>{
  if(e.key!=="ArrowLeft" && e.key!=="ArrowRight") return;
  const t=e.target && e.target.closest && e.target.closest('#modal-filtro-fecha [role="tab"]');
  if(!t) return;
  const orden=["dia","rango","mes","anio"];
  const i=orden.indexOf(t.id.replace("ff-tab-",""));
  const nuevo=orden[(i+(e.key==="ArrowRight"?1:orden.length-1))%orden.length];
  e.preventDefault();
  setFiltroFechaTab(nuevo);
  document.getElementById("ff-tab-"+nuevo).focus();
});
function aplicarFiltroFecha(){
  let desde, hasta, label;
  if(filtroFechaTab==="dia"){
    const v=document.getElementById("ff-dia").value;
    if(!v){showToast("Elegí una fecha");return;}
    desde=v; hasta=v;
    label=v.split("-").reverse().join("/");
  } else if(filtroFechaTab==="rango"){
    const d=document.getElementById("ff-rango-desde").value;
    const h=document.getElementById("ff-rango-hasta").value;
    if(!d||!h){showToast("Completá ambas fechas");return;}
    if(d>h){showToast("La fecha 'desde' no puede ser posterior a 'hasta'");return;}
    desde=d; hasta=h;
    // formato corto (dd/mm/aa): un año completo entra en una línea a 360 px
    const corto=f=>{ const p=f.split("-"); return `${p[2]}/${p[1]}/${p[0].slice(2)}`; };
    label=`${corto(d)} — ${corto(h)}`;
  } else if(filtroFechaTab==="mes"){
    const v=document.getElementById("ff-mes").value;
    if(!v){showToast("Elegí un mes");return;}
    desde=v+"-01"; hasta=v+"-31";
    label=mesLbl(v);
  } else if(filtroFechaTab==="anio"){
    const v=document.getElementById("ff-anio").value;
    desde=v+"-01-01"; hasta=v+"-12-31";
    label="Año "+v;
  }
  filtroFecha={desde,hasta,label};
  closeFiltroFechaModal();
  // innerHTML (no textContent) para poder mostrar la "✕" como affordance visible de que
  // se puede tocar para volver al mes actual — antes esto ya funcionaba con un tap (el
  // onclick de #mes-label en index.html), pero sin ningún indicio visual el usuario no lo
  // descubría solo y volvía a abrir el modal para reconfigurar el mes manualmente.
  document.getElementById("mes-label").innerHTML=`<svg class="mov-icon-svg mov-icon-svg-sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg><span class="mes-label-txt">${label}</span> <span class="mes-label-x">✕</span>`;
  document.getElementById("btn-mes-prev").style.visibility="hidden";
  document.getElementById("btn-mes-next").style.visibility="hidden";
  etiquetaMesAccesible();
  renderMovs();
}
// Vuelve al modo normal (mes actual con flechas)
function limpiarFiltroFecha(){
  filtroFecha=null;
  document.getElementById("mes-label").textContent=mesLbl(mesActual);
  document.getElementById("btn-mes-prev").style.visibility="visible";
  document.getElementById("btn-mes-next").style.visibility="visible";
  etiquetaMesAccesible();
  renderMovs();
}
// Devuelve todos los movimientos (incluyendo virtuales de gastos frecuentes) cuya fecha
// cae dentro de [desde, hasta] inclusive, recorriendo mes a mes el rango.
function getMovsEnRango(desde, hasta){
  const [dY,dM]=desde.slice(0,7).split("-").map(Number);
  const [hY,hM]=hasta.slice(0,7).split("-").map(Number);
  const res=[];
  let y=dY, m=dM;
  while(y<hY || (y===hY && m<=hM)){
    const ym=y+"-"+String(m).padStart(2,"0");
    getMesMov(ym).forEach(mv=>{
      const f=String(mv.fecha||"").slice(0,10);
      if(f>=desde && f<=hasta) res.push(mv);
    });
    m++; if(m>12){m=1;y++;}
  }
  return res;
}
// Igual que getMovsEnRango pero para los movimientos virtuales de tarjetas
function getTcMovsEnRango(desde, hasta){
  const [dY,dM]=desde.slice(0,7).split("-").map(Number);
  const [hY,hM]=hasta.slice(0,7).split("-").map(Number);
  const res=[];
  let y=dY, m=dM;
  while(y<hY || (y===hY && m<=hM)){
    const ym=y+"-"+String(m).padStart(2,"0");
    getTcMovsEnMes(ym).forEach(mv=>{
      const f=String(mv.fecha||"").slice(0,10);
      if(f>=desde && f<=hasta) res.push(mv);
    });
    m++; if(m>12){m=1;y++;}
  }
  return res;
}

// El selector segmentado (#mov-filtros) se reconstruye entero en cada renderMovs() —igual que
// los sub-filtros de categoría/tarjeta de siempre—, así que alcanza con cambiar la variable y
// volver a renderizar: no hace falta tocar clases a mano sobre un botón puntual.
function setFiltro(f){
  // Reseteo sub-filtros cuando cambio el filtro principal
  if(f!=="Tarjeta") filtroTarjeta="";
  if(f!=="Gasto" && f!=="Ingreso") filtroCategoria="";
  filtro=f;
  filtroMosaico="";   // un foco de mosaico es de la solapa donde se eligió
  renderMovs();
}
// Aplica el sub-filtro por nombre de tarjeta (Visa, Mastercard, etc.)
function setFiltroTarjeta(t){
  filtroTarjeta=t;
  renderMovs();
}
// Filtro por cuenta (banco o billetera): "" = todas.
function setFiltroCuenta(c){
  filtroCuenta=c;
  renderMovs();
}
// Aplica el sub-filtro por categoría dentro de Gastos / Ingresos
function setFiltroCategoria(c){
  filtroCategoria=c;
  renderMovs();
}
// Vacía el campo y la búsqueda (botón del estado "sin resultados").
function limpiarBusquedaMovs(){
  const i=document.getElementById("mov-search");
  if(i){ i.value=""; i.focus(); }
  onSearchMovs();
}
function onSearchMovs(){
  searchQuery=(document.getElementById("mov-search").value||"").trim().toLowerCase();
  syncMovSearchBtn();
  renderMovs();
}
// ═══════════════════════════════════════════
// BUSCADOR COLAPSABLE (Movimientos)
// ═══════════════════════════════════════════
// El buscador vive detrás de la lupa: ocupa espacio solo cuando hace falta. Al cerrarlo se
// vacía (si no, quedaría un filtro invisible activo sin forma de saber por qué la lista está
// vacía). La lupa queda "activa" (fondo resaltado) con el panel abierto O con texto cargado,
// así no se pierde la señal de que hay un filtro de búsqueda aplicado al cerrar el panel.
function toggleMovSearch(){
  const row=document.getElementById("mov-search-row");
  const abrir = row.style.display==="none" || !row.style.display;
  row.style.display = abrir ? "block" : "none";
  if(abrir){
    document.getElementById("mov-search").focus();
  } else {
    document.getElementById("mov-search").value="";
    searchQuery="";
    renderMovs();
  }
  syncMovSearchBtn();
}
function syncMovSearchBtn(){
  const btn=document.getElementById("btn-mov-search");
  const row=document.getElementById("mov-search-row");
  if(!btn || !row) return;
  const abierto = row.style.display!=="none" && !!row.style.display;
  btn.classList.toggle("active", abierto || !!searchQuery);
}
// Aplica el filtro de búsqueda a un movimiento (busca en nota, cat, subcat, ticker, desc)
function matchSearch(m){
  if(!searchQuery) return true;
  const fields=[m.nota, m.cat, m.subcat, m.ticker, m.desc, m.tarjeta].filter(Boolean).join(" ").toLowerCase();
  return fields.includes(searchQuery);
}
// Helper para gastos frecuentes (tipo="Gasto" + frecuente=true):
// Calcula el monto aplicable en el mes ym, aplicando los aumentos cargados.
function getGastoFrecMontoEnMes(g, ym){
  let monto=g.moneda==="USD" ? (g.importeOrig||0) : (g.importe||0);
  if(Array.isArray(g.cambios)){
    const aplicables=g.cambios.filter(c=>c.desde<=ym).sort((a,b)=>a.desde.localeCompare(b.desde));
    if(aplicables.length) monto=aplicables[aplicables.length-1].monto;
  }
  return Math.round(monto*100)/100;
}

// ¿Está activo el gasto frecuente g en el mes ym?
function gastoFrecActivoEnMes(g, ym){
  if(!g.mesInicio) return false;
  if(ym<g.mesInicio) return false;
  if(g.mesFin && ym>g.mesFin) return false;
  return true;
}

// Marca/desmarca como pagado el mes ym de un gasto frecuente. Se guarda en g.pagos (un mapa
// mes -> pagado) separado del importe y de los aumentos: no pisa el historial de otros meses
// ni cambia cuánto vale la cuota, solo si esta ya se pagó.
function toggleFrecPagado(id, ym){
  const g=movs.find(x=>x.id===id && x.frecuente);
  if(!g) return;
  if(!g.pagos) g.pagos={};
  g.pagos[ym]=!g.pagos[ym];
  save();
  actualizarFilaFrecPagado(id, ym, g.pagos[ym]);
  actualizarFrecPorPagar();
  pintarFranjaVencimientos();
}

// Repinta EN EL LUGAR la fila ya montada de un gasto frecuente, en vez de llamar a
// renderMovs(). Un mes viejo con muchos movimientos se muestra por lotes (ver "LAZY LOADING"
// más abajo); un renderMovs() completo tira abajo los lotes que ya se cargaron con el scroll
// y arma un centinela nuevo arriba de donde estaba parado el usuario, que no vuelve a activarse
// si ya lo scrolleó de largo — quedaba "colgado" sin poder seguir cargando (bug reportado).
// El gasto frecuente aparece como mucho una vez por mes en la lista visible, así que alcanza
// con buscar la fila que matchea id+mes entre las montadas.
function actualizarFilaFrecPagado(id, ym, pagado, esTc){
  document.querySelectorAll("tx-item").forEach(el=>{
    const m=el._m;
    if(!m || m.id!==id || !!m._isTc!==!!esTc || String(m.fecha||"").slice(0,7)!==ym) return;
    m.pagado=pagado;
    const content=el.querySelector(".tx-item-content");
    if(content) content.innerHTML=construirCuerpoTxItem(m);
    el._conectarBadgePago();
  });
  // En el foco "Frecuentes por pagar" la barra cuenta los que siguen sin pagar (la fila pagada queda a la vista hasta el próximo repintado).
  if(filtroMosaico==="frec-por-pagar"){
    const n=[...document.querySelectorAll("#tx-list tx-item")].filter(e=>e._m && e._m._isFrecVirtual && e._m.tipo==="Gasto" && !e._m.pagado).length;
    const c=document.querySelector("#mov-foco-mosaico .mov-foco-n"); if(c) c.textContent=`${n} por pagar`;
  }
}

// ── Ingresos frecuentes (un sueldo, un alquiler cobrado) ──
// Se expanden mes a mes como los gastos frecuentes, pero el día de cobro importa: el ingreso de un mes entra al balance recién
// cuando llega su día (`diaCobro`, o el día de la fecha con que lo cargaste) o cuando lo marcás como cobrado. Así "Disponible" nunca
// cuenta plata que todavía no te pagaron, y los meses que vienen no suman ingresos que no existen.
const nombreFrecuente=m=>m && m.tipo==="Ingreso" ? "ingreso frecuente" : "gasto frecuente";
function diaCobroDe(m){
  const d=diaValido(m && m.diaCobro);
  return d!==null ? d : (diaValido(String(m&&m.fecha||"").slice(8,10)) || 1);
}
function fechaCobroFrec(m, ym){ return fechaVencimiento(ym, diaCobroDe(m)) || (ym+"-01"); }
// ¿Ya cuenta el ingreso frecuente `m` en el mes `ym`? (hoyISO: la fecha de hoy)
function ingresoFrecuenteCuenta(m, ym, hoyISO){
  return !!(m.pagos && m.pagos[ym]) || fechaCobroFrec(m, ym)<=hoyISO;
}
// Los ingresos frecuentes del mes que todavía no cuentan (no llegó su día y no los marcaste cobrados), por fecha.
function ingresosFrecPorCobrar(ym, hoyISO, lista){
  const hoy=hoyISO||hoyLocal();
  return (lista||movs).filter(m=>m.tipo==="Ingreso" && m.frecuente && gastoFrecActivoEnMes(m, ym) && !ingresoFrecuenteCuenta(m, ym, hoy))
    .map(m=>({id:m.id, ym, fecha:fechaCobroFrec(m, ym), monto:getGastoFrecMontoEnMes(m, ym), moneda:m.moneda==="USD"?"USD":"ARS",
              nombre:m.subcat && !SUBCAT_SIN_VALOR.includes(m.subcat) ? m.subcat : (m.cat||"Ingreso frecuente")}))
    .sort((a,b)=>a.fecha.localeCompare(b.fecha));
}
function marcarIngresoCobrado(id, ym){
  const g=movs.find(x=>x.id===id && x.frecuente && x.tipo==="Ingreso");
  if(!g) return;
  if(!g.pagos) g.pagos={};
  g.pagos[ym]=true;
  save();
  showToast("✓ Cobrado: ya suma a tu balance");
  renderMovs();
}
function porCobrarFranjaHTML(items, ym){
  if(!items.length) return "";
  const fmt=v=>v.moneda==="USD" ? `USD ${fmtNum2(v.monto)}` : fmtS(v.monto);
  const filas=items.map(v=>`<div class="venc-fila"><span class="venc-nombre">🔁 ${escapeHtml(v.nombre)}</span>
      <span class="venc-txt" style="color:var(--muted)">cobra el ${escapeHtml(fmtDiaMes(v.fecha))} · <strong>${fmt(v)}</strong></span>
      <button type="button" class="venc-ok venc-cobrado" aria-label="Marcar ${escapeHtml(v.nombre)} como cobrado" onclick="marcarIngresoCobrado(${Number(v.id)},${attrJS(v.ym)})">✓ Cobrado</button></div>`).join("");
  const titulo = !ym || ym===currentYM() ? "Por cobrar este mes" : `Por cobrar en ${mesLbl(ym).split(" ")[0].toLowerCase()}`;
  return `<div class="venc-franja venc-por-cobrar"><div class="venc-titulo">⏳ ${titulo}</div>${filas}</div>`;
}

function getMesMov(ym){
  const resultado=[];
  const hoy=hoyLocal();
  movs.forEach(m=>{
    // Gasto o ingreso frecuente: expandir a un movimiento virtual por cada mes activo
    if((m.tipo==="Gasto" || m.tipo==="Ingreso") && m.frecuente){
      if(!gastoFrecActivoEnMes(m, ym)) return;
      const esIng=m.tipo==="Ingreso";
      if(esIng && !ingresoFrecuenteCuenta(m, ym, hoy)) return;   // todavía no cobrado: ver ingresosFrecPorCobrar
      const monto=getGastoFrecMontoEnMes(m, ym);
      const isUSD=m.moneda==="USD";
      // Construyo una copia virtual con el monto vigente para ese mes
      resultado.push({
        ...m,
        _isFrecVirtual: true, // bandera para no permitir doble edición/eliminación
        importe: isUSD ? 0 : monto,
        importeOrig: isUSD ? monto : null,
        // La fecha virtual es el día 1 del mes o el mesInicio si es ese mismo mes
        fecha: esIng ? fechaCobroFrec(m, ym) : (ym===String(m.fecha||"").slice(0,7) ? m.fecha : (ym+"-01")),
        // El pago es por mes (m.pagos es {ym: true}), no por movimiento: el mismo gasto
        // frecuente puede estar pago en septiembre e impago en octubre.
        pagado: !!(m.pagos && m.pagos[ym])
      });
      return;
    }
    // Movimiento normal: aparece solo en el mes de su fecha
    if(!m.fecha) return;
    if(String(m.fecha).slice(0,7)===ym) resultado.push(m);
  });
  return resultado;
}

// Arma el HTML de UN item de la lista de movimientos. Extraída como función aparte (en vez de
// vivir inline dentro de un .map()) para poder reusarla tanto en el primer lote como en los
// lotes que se van agregando con el scroll (ver iniciarLazyLoadMovs).
// Arma el subtítulo de una fila juntando solo lo que APORTA algo.
// La fecha NO va: la fila ya vive debajo de un encabezado de fecha ("24 de septiembre"), así
// que repetirla adentro gastaba ancho sin decir nada nuevo. La subcategoría tampoco va cuando
// es "Otros" (el valor por defecto), porque salía idéntica en casi todos los renglones.
const SUBCAT_SIN_VALOR=["Otros","Otro","Sin subcategoría",""];
function subtituloFila(partes){
  return partes.filter(x=>x!==null && x!==undefined && String(x).trim()!=="").join(" · ");
}
// La cuenta (banco o billetera) de un movimiento, para mostrarla en la fila. "Cuentas" es la opción por defecto del
// selector, o sea "sin cuenta elegida": no dice nada, así que no se muestra.
const CUENTA_SIN_ELEGIR="Cuentas";
function cuentaVisible(m){
  const c=String((m&&m.cuenta)||"").trim();
  return c && c!==CUENTA_SIN_ELEGIR ? c : "";
}
// ── Filtro por cuenta ──
const SIN_CUENTA="__sin_cuenta__";
// La cuenta con la que se compara: la del movimiento y, en una compra con tarjeta, el banco asociado a la tarjeta.
const cuentaEfectiva=m=>cuentaVisible(m) || (m._isTc ? bancoDeTarjeta(m.tarjeta) : "");
const coincideCuenta=(m, filtro)=> filtro===SIN_CUENTA ? !cuentaEfectiva(m) : cuentaEfectiva(m)===filtro;
// Las cuentas que aparecen en `lista`, la más usada primero: [{cuenta, n}] ("" = sin cuenta elegida).
function cuentasDeLista(lista){
  const n={};
  (lista||[]).forEach(m=>{ const c=cuentaEfectiva(m); n[c]=(n[c]||0)+1; });
  return Object.entries(n).map(([cuenta,cant])=>({cuenta, n:cant})).sort((a,b)=>b.n-a.n || a.cuenta.localeCompare(b.cuenta));
}
// Lo que salió y lo que entró (en pesos) de `lista`: gastos e inversiones compradas salen; ingresos y rescates entran. Lo pagado
// con el fondo de ahorro y los traspasos no pasaron por la cuenta. Las compras con tarjeta no cuentan: se pagan con el resumen.
function resumenDeCuenta(lista){
  let salio=0, entro=0, n=0;
  (lista||[]).forEach(m=>{
    if(m._isTc) return;
    n++;
    if(m.tipo==="Ingreso") entro+=montoARS(m);
    else if(m.tipo==="Inversion"){ if(m.soloPosicion) return; if(isInvSalida(m)) entro+=(m.importe||0); else salio+=(m.importe||0); }
    else if(esGasto(m) && !esRetiroAhorro(m) && !esTraspaso(m)) salio+=montoARS(m);
  });
  const r2=x=>Math.round(x*100)/100;
  return {n, salio:r2(salio), entro:r2(entro)};
}
function nombreFiltroCuenta(f){ return f===SIN_CUENTA ? "Sin cuenta elegida" : f; }
// Dibuja los chips y el resumen del filtro. `base` es la lista de la solapa actual, ANTES de filtrar por cuenta.
function pintarFiltroCuenta(base, filtrada){
  const chips=document.getElementById("mov-cuenta-filtro"), res=document.getElementById("mov-cuenta-resumen");
  if(!chips) return;
  const aplica=filtro==="Todos"||filtro==="Gasto"||filtro==="Ingreso";
  const cuentas=aplica ? cuentasDeLista(base) : [];
  if(!aplica || (cuentas.length<2 && !filtroCuenta)){ chips.style.display="none"; chips.innerHTML=""; if(res){ res.style.display="none"; res.innerHTML=""; } return; }
  const opciones=cuentas.map(c=>({v:c.cuenta||SIN_CUENTA, txt:c.cuenta||"Sin cuenta", n:c.n}));
  if(filtroCuenta && !opciones.some(o=>o.v===filtroCuenta)) opciones.push({v:filtroCuenta, txt:nombreFiltroCuenta(filtroCuenta), n:0});
  chips.style.display="flex";
  chips.innerHTML=`<span class="filter-chip-label">🏦 Cuenta</span><span role="button" tabindex="0" class="filter-chip ${filtroCuenta===''?'active':''}" aria-pressed="${filtroCuenta===''}" onclick="setFiltroCuenta('')">Todas</span>`
    +opciones.map(o=>`<span role="button" tabindex="0" class="filter-chip ${filtroCuenta===o.v?'active':''}" aria-pressed="${filtroCuenta===o.v}" onclick="setFiltroCuenta(${attrJS(o.v)})"><span class="filter-chip-txt">${escapeHtml(o.txt)}</span> <span class="txt-muted">${o.n}</span></span>`).join("");
  if(!res) return;
  if(!filtroCuenta){ res.style.display="none"; res.innerHTML=""; return; }
  const r=resumenDeCuenta(filtrada);
  res.style.display="block";
  res.innerHTML=`<strong>${escapeHtml(nombreFiltroCuenta(filtroCuenta))}</strong> · ${r.n} ${r.n===1?"movimiento":"movimientos"} · Salió <strong>${fmtS(r.salio)}</strong> · Entró <strong>${fmtS(r.entro)}</strong> <span class="txt-muted">(en pesos)</span>`;
}

// La etiqueta que va al final del subtítulo de la fila: la cuenta (banco o billetera). En una compra con tarjeta se agrega
// el nombre de la tarjeta solo si el subtítulo todavía no lo dice, y el banco: el de la cuenta que cargaste en esa compra o,
// si no hay, el que le asociaste a la tarjeta en Configuración.
function etiquetaCuentaFila(m){
  const cuenta=cuentaVisible(m) || (m._isTc ? bancoDeTarjeta(m.tarjeta) : "");
  const partes=m._isTc ? [m.tarjeta && m.tarjeta!==m.subcat ? m.tarjeta : "", cuenta && cuenta!==m.tarjeta && cuenta!==m.subcat ? cuenta : ""] : [cuenta];
  const txt=partes.filter(x=>x && String(x).trim()).map(x=>escapeHtml(String(x).trim())).join(" · ");
  return txt ? ` <span class="tx-cuenta" title="Cuenta">${m._isTc?"":"🏦 "}${txt}</span>` : "";
}
function subcatVisible(subcat){
  const s=String(subcat||"").trim();
  return SUBCAT_SIN_VALOR.includes(s) ? "" : escapeHtml(s);
}
// Operación corta de un movimiento de Inversión, para el subtítulo ("SPY · Compra"): m.subcat
// se guarda como "{categoría} {operación}" (ver guardar() en form-cargar.js), a veces con el
// ticker repetido al final ("CEDEARs Compra SPY"). Se le saca el prefijo de categoría y, si
// termina en el propio ticker, también eso — así queda solo el verbo ("Compra", "Suscripción").
function operacionCortaInv(m){
  let op=String(m.subcat||"").trim();
  const prefijo=(m.cat||"")+" ";
  if(op.startsWith(prefijo)) op=op.slice(prefijo.length);
  const ticker=String(m.ticker||"").toUpperCase();
  if(ticker && op.toUpperCase().endsWith(" "+ticker)) op=op.slice(0, op.length-ticker.length-1);
  return op;
}

// La MISMA clasificación en cinco baldes (gasto/ingreso/inversion/tarjeta/save) que ya
// pintaba el círculo del ícono y el monto, ahora también en el borde izquierdo de la fila
// (ver connectedCallback de <tx-item>): antes cada fila era el mismo rectángulo blanco con
// el mismo borde gris, y con 20-30 movimientos en el mes la lista se volvía una pared de
// tarjetas casi idénticas — había que leer cada una para saber qué era. Se extrae a una
// función propia (antes era un if/else calcado dos veces, uno para el ícono y otro para el
// monto) para que el color de las tres partes de la fila no pueda desalinearse.
function claseTipoDeMov(m){
  const isInv=m.tipo==="Inversion";
  if(m._isTc) return "tarjeta";
  if(m.esAhorro===true || m.usaAhorro===true) return "save";
  if(isInv) return isInvSalida(m) ? "ingreso" : "gasto";
  return m.tipo.toLowerCase();
}

// Arma el HTML INTERNO de una fila (ícono, categoría, monto, botones) — la usa tanto el
// componente <tx-item> como, si hiciera falta, cualquier otro lugar que necesite el mismo look.
// Es EXACTAMENTE la misma lógica que antes vivía inline dentro de renderTxItemHTML.
function construirCuerpoTxItem(m){
    const isInv=m.tipo==="Inversion";
    const isTc=m._isTc;
    const isAhorro=m.esAhorro===true;
    const isRetiro=m.usaAhorro===true;
    // Para inversiones, el color/signo se decide por cash flow:
    // - Rescate/Cupón/Venta = ingreso al bolsillo (verde, +)
    // - Suscripción/Compra = gasto del bolsillo (rojo, -)
    const invEsIngreso=isInv && isInvSalida(m);
    const invEsGasto=isInv && !isInvSalida(m);
    const amtClass=claseTipoDeMov(m);
    let amt;
    let statusBadge=""; // botón de pago/impago de un gasto frecuente, debajo del monto
    if(isInv){
      const invSign=invEsIngreso?"+":"-";
      if(m.importeUSD>0) amt=`${invSign}USD ${fmtNum2(Math.round(m.importeUSD*100)/100)}`;
      else amt=`${invSign}${fmtS(m.importe||0)}`;
    } else if(isTc && m.beneficio){
      amt=m.moneda==="USD" ? `USD ${fmtNum2(-m.importe)}` : fmtS(-m.importe);   // sin signo: no es plata que entra, es un descuento del resumen (lo dice el badge)
    } else if(isTc && m.moneda==="USD"){
      amt=`-USD ${fmtNum2(Math.round(m.importe*100)/100)}`;
    } else if(m.moneda==="USD"&&m.importeOrig){
      const sign=m.tipo==="Gasto"?"-":"+";
      amt=`${sign}USD ${fmtNum2(Math.round(m.importeOrig*100)/100)}`;
    }
    // Un retiro es una COMPRA pagada con plata del fondo: se muestra con "-", igual que
    // cualquier gasto y que en los totales. El badge "DE AHORROS" aclara de dónde salió.
    else if(isRetiro) amt=`-${fmtS(m.importe)}`;
    else amt=`${isTc||m.tipo==="Gasto"?"-":"+"}${fmtS(m.importe)}`;
    // [AAA movimientos] `cat` = el texto del título (se acorta con "…" si no entra) y `catExtra` = sus badges (nunca se esconden):
    // antes iban juntos en un solo texto con elipsis y un título largo se llevaba puesto el "DE AHORROS" o el "USD".
    let cat,sub,catExtra="";
    if(isTc){
      cat=escapeHtml(m.desc);
      const monedaPref=m.moneda==="USD"?"USD ":"";
      const monedaBadge=m.moneda==="USD"?` <span class="badge badge-accent">USD</span>`:"";
      catExtra+=monedaBadge;
      if(m.beneficio) catExtra+=` <span class="badge badge-success">🎁 RESTA</span>`;
      if(m.frecuente){
        sub=subtituloFila([subcatVisible(m.subcat), "🔁 Mensual fijo"]);
        // Igual que en los gastos frecuentes comunes: un frecuente que pagás a mano cada mes se marca como pagado (por mes) debajo del monto.
        // Es una ayuda memoria: no cambia el balance ni el resumen de la tarjeta (ver toggleTcFrecPagado).
        const ymFrec=String(m.fecha||"").slice(0,7);
        statusBadge = m.pagado
          ? `<span class="badge badge-success js-toggle-pago" role="button" tabindex="0" aria-label="Pagado. Tocá para deshacerlo" data-ym="${ymFrec}">✓ Pagado</span>`
          : `<span class="badge badge-danger js-toggle-pago" role="button" tabindex="0" aria-label="Impago. Tocá para marcarlo pagado" data-ym="${ymFrec}">🔁 Marcar pagado</span>`;
      } else {
        const tot=m.moneda==="USD"?`USD ${fmtNum2(m.importeTotal)}`:fmtS(m.importeTotal);
        sub=subtituloFila([subcatVisible(m.subcat), m.beneficio && m.cuotasTotal===1 ? "Beneficio" : `Cuota ${m.nCuota}/${m.cuotasTotal}`, m.beneficio && m.cuotasTotal===1 ? "" : `${tot} total`]);
      }
    } else if(isInv){
      // Un rescate no es un ingreso y una suscripción no es un gasto: es plata tuya que entra o
      // sale de la inversión. El badge dice eso, no "INGRESO"/"GASTO", que contradecía el
      // balance —donde estas operaciones no suman ni restan— y era lo que más confundía.
      const invBadge=m.soloPosicion
        ?` <span class="badge badge-warning">📋 SOLO POSICIÓN</span>`
        :(typeof esMepSinLiquidar==="function" && esMepSinLiquidar(m))
        ?` <span class="badge badge-warning">⏳ SIN LIQUIDAR</span>`
        :invEsIngreso
        ?` <span class="badge badge-accent">📥 RECUPERO</span>`
        :` <span class="badge badge-accent">📤 INVERTIDO</span>`;
      cat=escapeHtml(m.cat);
      catExtra=invBadge;
      // El ticker pasa al subtítulo, junto con la operación corta (ver handoff de Movimientos):
      // m.subcat se guarda como "{categoría} {operación}" (p.ej. "CEDEARs Compra SPY"), así que
      // alcanza con sacarle el prefijo de la categoría y, si termina en el ticker, también eso.
      sub=subtituloFila([m.ticker?escapeHtml(m.ticker):"", escapeHtml(operacionCortaInv(m))]);
    } else {
      let badge="";
      // Las dos patas de un cambio van marcadas: sin el badge, en la lista se ven como un
      // gasto suelto y un ingreso suelto y no se entiende que son una sola operación. El
      // badge dice QUÉ operación fue (compra o venta); cuál de las dos mitades es ya lo dice
      // el color —rojo la que sale, verde la que entra— y repetirlo hacía tan largo el
      // título que se truncaba y el badge no llegaba a verse.
      // Como máximo UN badge en el título (ver handoff de Movimientos): la prioridad es
      // cambio > traspaso > ahorro > de-ahorros > recuperable. El de pago/impago de un gasto
      // frecuente ya NO es un badge de título — vive debajo del monto (ver statusBadge, abajo).
      const infoCambio = esPataDeCambio(m) ? leerCambio(patasDelCambio(m.cambioId, movs)) : null;
      if(esPataDeCambio(m)) badge=` <span class="badge badge-accent">💱 ${infoCambio && infoCambio.sentido==="venta" ? "VENTA" : "COMPRA"}</span>`;
      else if(esTraspaso(m)) badge=` <span class="badge badge-accent">↔️ TRASPASO</span>`;
      else if(isAhorro) badge=` <span class="badge badge-save">AHORRO</span>`;
      else if(isRetiro) badge=` <span class="badge badge-save">DE AHORROS</span>`;
      cat=escapeHtml(m.cat);
      catExtra=badge;
      if(!badge && m.recuperable>0 && !tieneRecuperable(m)) catExtra+=` <span class="badge badge-accent">🔁 ${fmtAbbr(m.recuperable)}</span>`;
      // El botón de pago/impago de un gasto frecuente (pedido del usuario, solo como ayuda
      // memoria: no cambia ningún cálculo) va debajo del monto, no en el título — ver el
      // texto que arma esta sección en el handoff de Movimientos. El texto en estado impago
      // no dice "Impago" solo, dice "Marcar pagado": un badge que solo INFORMABA el estado no
      // invitaba a tocarlo. Una vez pagado alcanza con informar ("✓ Pagado").
      if(m.frecuente && m.tipo==="Gasto"){
        const ym=String(m.fecha||"").slice(0,7);
        statusBadge = m.pagado
          ? `<span class="badge badge-success js-toggle-pago" role="button" tabindex="0" aria-label="Pagado. Tocá para deshacerlo" data-ym="${ym}">✓ Pagado</span>`
          : `<span class="badge badge-danger js-toggle-pago" role="button" tabindex="0" aria-label="Impago. Tocá para marcarlo pagado" data-ym="${ym}">🔁 Marcar pagado</span>`;
      }
      // Plata por recuperar (gasto compartido): botón "Cobrar" / "✓ Cobrado" debajo del monto (ver recuperable.js).
      if(tieneRecuperable(m)) statusBadge=botonRecuperableHTML(m);
      // En un cambio, el tipo de cambio es EL dato de la operación y en la fila no se veía
      // por ningún lado: hay que abrir el editor para saber a cuánto compraste. Se saca de
      // las dos patas juntas, así que se busca la hermana.
      if(esPataDeCambio(m)){
        sub=infoCambio && infoCambio.tc ? `${fmtS(infoCambio.tc)} por dólar` : "";
      } else {
        sub=subtituloFila([subcatVisible(m.subcat), m.frecuente && m.tipo==="Ingreso" ? "🔁 Mensual" : ""]);
      }
    }
    // El ícono en sí (el emoji) sigue necesitando sus propios casos; el COLOR (iconClass) es
    // el mismo balde de claseTipoDeMov(), para que nunca se desalinee con el borde de la fila.
    let icon;
    if(isTc) icon=m.beneficio ? "🎁" : "💳";
    else if(isAhorro) icon="🏦";
    else if(isRetiro) icon="💸";
    else if(invEsIngreso) icon="📥";
    else if(invEsGasto) icon="📤";
    else icon=getIcon(m.cat);
    const iconClass=claseTipoDeMov(m);
    return `<div class="tx-icon ${iconClass}">${icon}</div>
      <div class="tx-info">
        <div class="tx-cat"><span class="tx-cat-txt">${cat}</span>${catExtra}</div>
        <div class="tx-sub"><span class="tx-sub-txt">${subtituloFila([sub, !isTc&&m.nota?escapeHtml(m.nota.slice(0,24)):""])}</span>${etiquetaCuentaFila(m)}</div>
        ${!isTc?renderTagsChips(m):""}
      </div>
      <div class="tx-amount-wrap">
        <div class="tx-amount ${amtClass}${isTc && m.beneficio?" benef":""}">${amt}</div>
        ${statusBadge}
      </div>`;
}

// Caché de datos por fila: como <tx-item> se "upgradea" a partir de un string HTML (el que
// arma renderTxListaLazy), no puede recibir un objeto JS complejo por atributo — por eso cada
// fila guarda acá su movimiento y el placeholder solo lleva la clave para recuperarlo.
// Se vacía al arrancar cada render de lista completa (ver renderTxListaLazy) para no acumular.
const txItemDataCache=new Map();

// Devuelve el HTML placeholder de una fila (<tx-item>): guarda el movimiento en el caché y
// deja que el navegador "upgradee" la etiqueta al componente real cuando se inserta en el DOM.
function renderTxItemHTML(m){
  const isTc=!!m._isTc;
  const key=`${m.id}|${isTc?"tc":"mov"}|${m.fecha||""}`;
  txItemDataCache.set(key, m);
  return `<tx-item data-key="${key}"></tx-item>`;
}

// ── WEB COMPONENT <tx-item> ──
// Encapsula la fila de un movimiento: arma su propio HTML a partir del caché de datos,
// conecta los botones de editar/eliminar (mismas funciones globales de siempre) y agrega
// gestos de swipe (deslizar a la izquierda revela "Eliminar", a la derecha revela "Editar").
class TxItem extends HTMLElement{
  connectedCallback(){
    const key=this.dataset.key;
    const m=txItemDataCache.get(key);
    if(!m){ this.remove(); return; } // el dato ya no existe (raro, pero por las dudas)
    this._m=m;
    this._openState=0; // -1: revelado hacia la izq (eliminar) · 0: cerrado · 1: revelado hacia la der (editar)
    const isTc=!!m._isTc;
    this.innerHTML=`
      <div class="tx-swipe-bg tx-swipe-bg-left"><span class="tx-swipe-act">✎ Editar</span><span class="tx-swipe-act tx-swipe-repetir">🔁 Repetir</span></div>
      <div class="tx-swipe-bg tx-swipe-bg-right">🗑 Eliminar</div>
      <div class="tx-item tx-item-content tx-tipo-${claseTipoDeMov(m)}">${construirCuerpoTxItem(m)}</div>`;
    // Botones grandes de las zonas reveladas por swipe (además de los chiquitos de siempre,
    // que quedan intactos dentro de tx-item-content)
    const bgLeft=this.querySelector(".tx-swipe-bg-left");
    const bgRight=this.querySelector(".tx-swipe-bg-right");
    // El panel de la izquierda tiene dos botones: Editar (arriba) y Repetir (abajo, ver repetir.js).
    bgLeft.addEventListener("click", (e)=>{
      this._cerrar();
      if(e.target.closest && e.target.closest(".tx-swipe-repetir")){ repetirMovimiento(m.id, isTc); return; }
      if(isTc) openEditTcModal(m.id, String(m.fecha||"").slice(0,7)); else openEditModal(m.id);
    });
    bgRight.addEventListener("click", (e)=>{
      if(isTc) confirmarBorrarTc(m.id, String(m.fecha||"").slice(0,7));
      else borrarMov(m.id, e.currentTarget, String(m.fecha||"").slice(0,7)); // mismo botón: respeta el doble-toque de confirmación
    });
    // Badge de pago/impago de un gasto frecuente (ver construirCuerpoTxItem): no es un
    // onclick="" embebido en el HTML (esta fila ya se sacó de ese patrón, ver el badge de
    // arriba), sino un addEventListener igual que bgLeft/bgRight. stopPropagation evita que el
    // toque también dispare el cierre del swipe si la fila estuviera revelada.
    this._conectarBadgePago();
    this._conectarBadgeRecup();
    this._attachSwipe();
  }
  // Separado de connectedCallback para poder reconectarlo después de un repintado puntual
  // (ver actualizarFilaFrecPagado): el innerHTML nuevo trae un <span> nuevo, sin listener.
  _conectarBadgePago(){
    const pagoBtn=this.querySelector(".js-toggle-pago");
    if(pagoBtn){
      pagoBtn.addEventListener("click", e=>{
        e.stopPropagation();
        if(this._m._isTc) toggleTcFrecPagado(this._m.id, pagoBtn.dataset.ym);   // frecuente de tarjeta
        else toggleFrecPagado(this._m.id, pagoBtn.dataset.ym);
      });
    }
  }
  // El botón "Cobrar / ✓ Cobrado" de un gasto con monto recuperable (ver recuperable.js). Tras cobrar, la lista se repinta entera.
  _conectarBadgeRecup(){
    const recupBtn=this.querySelector(".js-toggle-recup");
    if(recupBtn) recupBtn.addEventListener("click", e=>{ e.stopPropagation(); toggleRecuperado(this._m.id); });
  }
  _cerrar(){
    const content=this.querySelector(".tx-item-content");
    content.style.transition="transform .18s ease";
    content.style.transform="translateX(0)";
    this._openState=0;
  }
  _attachSwipe(){
    const content=this.querySelector(".tx-item-content");
    // [AAA movimientos] Izquierda de la fila (se desliza a la derecha): Editar y Repetir LADO A LADO, 66×60 cada uno (132 px);
    // derecha: Eliminar (78 px). Antes iban apilados y medían 78×30.
    const REVEAL_L=132, REVEAL_R=78;
    const posDe=est=>est>0 ? REVEAL_L : est<0 ? -REVEAL_R : 0;
    const SLOP=12; // píxeles mínimos antes de decidir si es swipe horizontal o solo scroll
    let startX=0, startY=0, dx=0, dragging=false, locked=null; // locked: null=sin decidir, "h"=horizontal, "v"=vertical (ignorar)
    const mover=x=>{ content.style.transform=`translateX(${x}px)`; };
    const onStart=e=>{
      startX=e.touches[0].clientX;
      startY=e.touches[0].clientY;
      dragging=true;
      locked=null;
      content.style.transition="none";
    };
    const onMove=e=>{
      if(!dragging) return;
      const touch=e.touches[0];
      const rawDx=touch.clientX-startX;
      const rawDy=touch.clientY-startY;
      if(locked===null){
        // Todavía no decidimos la dirección: esperamos a que el dedo se mueva lo suficiente
        if(Math.abs(rawDx)<SLOP && Math.abs(rawDy)<SLOP) return;
        // Gana la dirección con mayor desplazamiento. Si es más vertical, esto es un scroll
        // normal de la página: no tocamos el translateX en todo el resto del gesto.
        locked = Math.abs(rawDx)>Math.abs(rawDy) ? "h" : "v";
      }
      if(locked==="v") return; // dejamos que el navegador scrollee normal
      dx=rawDx+posDe(this._openState);
      dx=Math.max(-REVEAL_R, Math.min(REVEAL_L, dx));
      mover(dx);
    };
    const onEnd=()=>{
      if(!dragging) return;
      dragging=false;
      content.style.transition="transform .18s ease";
      if(locked==="h"){
        // Umbral más exigente (75% del recorrido) para que haga falta un gesto deliberado
        if(dx<=-REVEAL_R*0.75){ mover(-REVEAL_R); this._openState=-1; }
        else if(dx>=REVEAL_L*0.75){ mover(REVEAL_L); this._openState=1; }
        else { mover(posDe(this._openState)); } // vuelve a como estaba (abierto o cerrado)
      }
      dx=0; locked=null;
    };
    content.addEventListener("touchstart", onStart, {passive:true});
    content.addEventListener("touchmove", onMove, {passive:true});
    content.addEventListener("touchend", onEnd);
    content.addEventListener("touchcancel", onEnd);
    // Si está revelado y tocás el contenido (no un botón), se cierra en vez de disparar el tap
    content.addEventListener("click", e=>{
      if(this._openState!==0){
        e.stopPropagation();
        e.preventDefault();
        this._cerrar();
      }
    }, true);
  }
}
customElements.define("tx-item", TxItem);

// Devuelve la etiqueta del separador de fecha: "Hoy", "Ayer", o "12 de septiembre"
function formatearFechaSeparador(fecha){
  if(!fecha) return "Sin fecha";
  const hoy=currentYMD();
  const ayerD=new Date();
  ayerD.setDate(ayerD.getDate()-1);
  const ayer=ayerD.getFullYear()+"-"+String(ayerD.getMonth()+1).padStart(2,"0")+"-"+String(ayerD.getDate()).padStart(2,"0");
  if(fecha===hoy) return "Hoy";
  if(fecha===ayer) return "Ayer";
  const partes=fecha.split("-").map(Number);
  const MESES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  return `${partes[2]} de ${MESES[partes[1]-1]}`;
}
// Neto del día en ARS, para el separador (ver handoff de Movimientos): ingresos − gastos, sin
// tarjetas ni patas de cambio (misma regla que getArrastre(), más abajo). En el filtro Tarjeta
// es la suma de lo que se cargó ese día (siempre "sale", por eso va con signo −). 0 no se muestra.
function formatearNetoDelDia(items){
  let neto;
  if(filtro==="Tarjeta"){
    neto = -items.filter(m=>m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0);
  } else {
    neto=0;
    items.forEach(m=>{
      if(m._isTc || esPataDeCambio(m) || m.moneda==="USD") return;
      if(esIngreso(m)) neto+=(m.importe||0);
      else if(esConsumo(m)) neto-=(m.importe||0);
    });
  }
  neto=Math.round(neto*100)/100;
  if(neto===0) return "";
  return (neto>0?"+":"−")+fmtS(Math.abs(neto));
}
// Recorre un lote de movimientos y arma su HTML agrupando cada día en su propio <div
// class="tx-day">, con el separador de fecha (+ el neto del día) encabezándolo. Como
// construirLotesPorDia() garantiza que un lote nunca corta un día a la mitad, cada lote abre y
// cierra sus propios grupos sin necesitar reabrir uno que ya quedó insertado en el DOM.
let txUltimaFechaSeparador=null;
function renderLoteConSeparadores(lote){
  let html="";
  let grupoAbierto=false;
  lote.forEach(m=>{
    const fechaItem=m.fecha||"";
    if(fechaItem!==txUltimaFechaSeparador){
      if(grupoAbierto) html+="</div>";
      txUltimaFechaSeparador=fechaItem;
      const itemsDelDia=lote.filter(x=>(x.fecha||"")===fechaItem);
      const netoTxt=formatearNetoDelDia(itemsDelDia);
      html+=`<div class="tx-date-sep"><span>${formatearFechaSeparador(fechaItem)}</span>${netoTxt?`<span class="tx-date-sep-net">${netoTxt}</span>`:""}</div>`;
      html+=`<div class="tx-day">`;
      grupoAbierto=true;
    }
    html+=renderTxItemHTML(m);
  });
  if(grupoAbierto) html+="</div>";
  return html;
}

// ═══════════════════════════════════════════
// LAZY LOADING de la lista de Movimientos
// ═══════════════════════════════════════════
// Renderizar de una sola vez un mes con cientos de movimientos puede trabar el DOM.
// Se renderiza un primer lote y, con un IntersectionObserver mirando un "centinela" al final
// de la lista, se van agregando más lotes a medida que el usuario scrollea.
const TX_LOTE_SIZE=25;
let txListObserver=null;
let txListaCompleta=[]; // la lista filtrada completa (show), para que el observer sepa qué falta
// Orden cronológico estricto: más reciente primero; a igual fecha, id más alto primero
// (estabilidad para que no "salten" de lugar entre renders).
function ordenCronologico(a, b){
  const dateA = a.fecha || "";
  const dateB = b.fecha || "";
  if (dateA !== dateB) return dateB.localeCompare(dateA);
  return (b.id || 0) - (a.id || 0);
}
// Arma lotes de ~tamanoObjetivo movimientos SIN cortar un día a la mitad: show ya viene
// ordenado cronológicamente, así que las fechas iguales quedan siempre juntas, y alcanza con
// seguir sumando al lote actual hasta terminar el día en curso antes de cerrarlo. Sin esto, el
// <div class="tx-day"> de un día que cae justo en el borde de dos lotes quedaría cerrado a
// mitad de camino y el resto aparecería en un grupo nuevo más abajo en vez de seguir el mismo.
function construirLotesPorDia(show, tamanoObjetivo){
  const lotes=[];
  let loteActual=[];
  let fechaActual=null;
  show.forEach(m=>{
    const f=m.fecha||"";
    if(f!==fechaActual && loteActual.length>=tamanoObjetivo){
      lotes.push(loteActual);
      loteActual=[];
    }
    fechaActual=f;
    loteActual.push(m);
  });
  if(loteActual.length) lotes.push(loteActual);
  return lotes;
}

function renderTxListaLazy(show){
  txListaCompleta=show;
  const list=document.getElementById("tx-list");
  // Si había un observer de un render anterior, lo desconecto (evita que se acumulen)
  if(txListObserver){ txListObserver.disconnect(); txListObserver=null; }
  txItemDataCache.clear(); // limpio la caché de datos de <tx-item> del render anterior
  txUltimaFechaSeparador=null; // reset: es un render de lista completa, arranca de cero
  const lotes=construirLotesPorDia(show, TX_LOTE_SIZE);
  list.innerHTML=renderLoteConSeparadores(lotes[0]||[]);
  if(lotes.length<=1) return; // entra todo en un lote, no hace falta centinela
  list.insertAdjacentHTML("beforeend", `<div id="tx-list-sentinel" style="padding:14px;text-align:center;color:var(--muted);font-size:12px">Cargando más…</div>`);
  let loteIdx=1;
  const sentinel=document.getElementById("tx-list-sentinel");
  txListObserver=new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting) return;
      if(loteIdx>=lotes.length) return;
      sentinel.insertAdjacentHTML("beforebegin", renderLoteConSeparadores(lotes[loteIdx]));
      loteIdx++;
      if(loteIdx>=lotes.length){
        txListObserver.disconnect();
        sentinel.remove();
      }
    });
  }, {rootMargin:"300px"});
  txListObserver.observe(sentinel);
}

// ═══════════════════════════════════════════
// MOSAICOS INTERACTIVOS: tocar uno filtra la lista a los movimientos que lo componen
// ═══════════════════════════════════════════
// Las cifras de los mosaicos NO cambian al filtrar (siguen siendo las del período); lo que cambia es la lista de abajo, que muestra solo lo del
// mosaico elegido, con una barra "Mostrando …" para quitar el filtro. Se combina con la búsqueda y con el filtro de cuenta.
let filtroMosaico="";   // clave del foco activo ("" = ninguno)
const FOCOS_MOSAICO={
  "frec-por-pagar":{titulo:"Frecuentes por pagar", ok:m=>!!m._isFrecVirtual && m.tipo==="Gasto" && !m.pagado, vacio:"No quedan frecuentes por pagar ✓", guia:"Ya marcaste como pagados todos los de este período."},
  "frec-por-cobrar":{titulo:"Frecuentes por cobrar", ok:m=>!!m._isFrecVirtual && m.tipo==="Ingreso", vacio:"Todavía no cobraste ningún ingreso frecuente", guia:"Los que faltan cobrar están en «Por cobrar este mes», arriba de la lista."},
  "invertido":{titulo:"Invertido", ok:m=>m.tipo==="Inversion" && !isInvSalida(m) && !(m.importeUSD>0)},
  "invertido-usd":{titulo:"Invertido USD", ok:m=>m.tipo==="Inversion" && !isInvSalida(m) && m.importeUSD>0},
  "inversiones":{titulo:"Inversiones", ok:m=>m.tipo==="Inversion"},
  "ahorrado":{titulo:"Ahorrado", ok:m=>m.esAhorro===true},
  "de-ahorros":{titulo:"De ahorros", ok:m=>m.usaAhorro===true},
  "ingresos-usd":{titulo:"Ingresos USD", ok:m=>m.tipo==="Ingreso" && m.moneda==="USD"},
  "gastos-usd":{titulo:"Gastos USD", ok:m=>(m.tipo==="Gasto" || !!m._isTc) && m.moneda==="USD" && m.usaAhorro!==true},
  "de-ahorros-usd":{titulo:"De ahorros USD", ok:m=>m.usaAhorro===true && m.moneda==="USD"}
};
function focoMosaico(clave){
  if(!clave) return null;
  if(FOCOS_MOSAICO[clave]) return FOCOS_MOSAICO[clave];
  if(clave.startsWith("ticker:")){ const t=clave.slice(7); return {titulo:t, ok:m=>m.tipo==="Inversion" && tickerClave(m.ticker)===tickerClave(t)}; }
  return null;
}
function mosaicoActivo(accion){
  if(!accion) return false;
  return accion.startsWith("tab:") ? filtro===accion.slice(4) : accion==="f:"+filtroMosaico;
}
function aplicarAccionMosaico(accion){
  if(accion.startsWith("tab:")){ setFiltro(accion.slice(4)); return; }
  if(accion==="abrir:inversiones"){ abrirInvPeriodo(); return; }
  if(accion==="abrir:findemes"){ abrirFinDeMes(); return; }
  if(!accion.startsWith("f:")) return;
  const clave=accion.slice(2);
  filtroMosaico = filtroMosaico===clave ? "" : clave;
  renderMovs();
  if(filtroMosaico){   // los mosaicos quedan arriba y la lista abajo: se lleva la vista hasta ella
    const el=document.getElementById("mov-foco-mosaico");
    if(el && el.scrollIntoView) el.scrollIntoView({behavior: prefiereMenosMovimiento() ? "auto" : "smooth", block:"start"});
  }
}
function quitarFocoMosaico(){ filtroMosaico=""; renderMovs(); }
function pintarFocoMosaico(foco, n){
  const el=document.getElementById("mov-foco-mosaico"); if(!el) return;
  if(!foco){ el.style.display="none"; el.innerHTML=""; return; }
  el.style.display="";
  el.innerHTML=`<div class="mov-foco" role="status"><span class="mov-foco-txt">Mostrando <strong>${escapeHtml(foco.titulo)}</strong> · <span class="mov-foco-n">${n} ${n===1?"movimiento":"movimientos"}</span></span>
    <button type="button" class="btn-sm" onclick="quitarFocoMosaico()">Ver todos</button></div>`;
}
// Tocar un mosaico (el listener global de render-comun.js ya convierte Enter/Espacio en click para todo role="button").
document.addEventListener("click", e=>{
  const t=e.target && e.target.closest ? e.target.closest("#mov-summary [data-accion]") : null;
  if(t) aplicarAccionMosaico(t.getAttribute("data-accion"));
});

// ═══════════════════════════════════════════
// HOJA "INVERSIONES" DEL PERÍODO: cada instrumento y cómo rindió
// ═══════════════════════════════════════════
let invPeriodoSnap=null;   // {lista, desde, hasta, etiqueta, anio} del último resumen pintado
let invPeriodoVista="mes";   // "mes" (el período que estabas mirando) o "anio" (todo el año de ese período)
function abrirInvPeriodo(){
  if(!invPeriodoSnap) return;
  invPeriodoVista="mes";
  pintarInvPeriodo();
  document.getElementById("modal-inv-periodo").classList.add("open");
}
function setInvPeriodoVista(v){ if(v!=="mes" && v!=="anio") return; invPeriodoVista=v; pintarInvPeriodo(); }
function pintarInvPeriodo(){
  const snap=invPeriodoSnap; if(!snap) return;
  const anio=invPeriodoVista==="anio";
  // Todo el año: las inversiones de enero a diciembre de ese año (el resultado mira toda la historia, así que una venta de marzo cuenta contra lo comprado en 2025).
  const lista=anio ? movs.filter(m=>m && m.tipo==="Inversion" && String(m.fecha||"").slice(0,4)===snap.anio) : snap.lista;
  const desde=anio ? snap.anio+"-01" : snap.desde, hasta=anio ? snap.anio+"-12" : snap.hasta;
  const filas=rendimientoPorInstrumento(lista, desde, hasta, resultadoInv().eventos, calcularPosiciones(movs, preciosActuales, hoyLocal(), splitsInv));
  const signo=n=>(n>0?"+":n<0?"−":"");
  const money=(n,usd)=>usd ? "USD "+fmtNum2(Math.abs(n)) : fmtTotal(Math.abs(n));
  const color=n=>n>0?"var(--success)":n<0?"var(--danger)":"var(--muted)";
  const tot={resARS:0,resUSD:0,pusoARS:0,pusoUSD:0,cobroARS:0,cobroUSD:0};
  filas.forEach(f=>Object.keys(tot).forEach(k=>tot[k]+=f[k]));
  const stat=(lbl,val,col)=>`<div class="invp-stat"><span class="invp-lbl">${lbl}</span><strong${col?` style="color:${col}"`:""}>${val}</strong></div>`;
  const resTxt=(ars,usd)=>[Math.round(ars)!==0?signo(ars)+fmtTotal(Math.abs(ars)):"", Math.abs(usd)>=0.01?signo(usd)+"USD "+fmtNum2(Math.abs(usd)):""].filter(Boolean).join(" · ") || "$0";
  let html=`<div class="seg-filter invp-vistas" role="tablist" aria-label="Período del detalle">
    <button type="button" class="seg-btn${anio?"":" active"}" role="tab" aria-selected="${!anio}" onclick="setInvPeriodoVista('mes')">${snap.etiqueta.startsWith("de ")?"Este mes":"Este período"}</button>
    <button type="button" class="seg-btn${anio?" active":""}" role="tab" aria-selected="${anio}" onclick="setInvPeriodoVista('anio')">Todo ${snap.anio}</button>
  </div>
  <div class="invp-resumen">
    ${stat("Resultado",resTxt(tot.resARS,tot.resUSD),color(tot.resARS||tot.resUSD))}
    ${tot.pusoARS||tot.pusoUSD?stat("Pusiste",[tot.pusoARS?fmtTotal(tot.pusoARS):"",tot.pusoUSD?"USD "+fmtNum2(tot.pusoUSD):""].filter(Boolean).join(" · ")):""}
    ${tot.cobroARS||tot.cobroUSD?stat("Cobraste",[tot.cobroARS?fmtTotal(tot.cobroARS):"",tot.cobroUSD?"USD "+fmtNum2(tot.cobroUSD):""].filter(Boolean).join(" · ")):""}
  </div>`;
  if(!filas.length) html+=`<p class="txt-md txt-muted" style="padding:12px 0">No hay inversiones ${anio?"en "+snap.anio:snap.etiqueta}.</p>`;
  html+=filas.map(f=>{
    const res=f.usd ? f.resUSD : f.resARS, neto=f.usd ? f.netoUSD : f.netoARS;
    const puso=f.usd ? f.pusoUSD : f.pusoARS, cobro=f.usd ? f.cobroUSD : f.cobroARS;
    const hayRes=Math.abs(res)>=0.01;
    const hoy=f.pos && f.pos.valorActual!==null
      ? `<span class="invp-hoy">En cartera: ${fmtCantidad(f.pos.cartera)} nom. · hoy ${money(f.pos.valorActual,f.pos.usd)} · <strong style="color:${color(f.pos.rend)}">${signo(f.pos.rend)}${money(f.pos.rend,f.pos.usd)}${f.pos.rendPct!==null?" ("+fmtPctPos(f.pos.rendPct)+")":""}</strong> sin realizar</span>`
      : (f.pos ? `<span class="invp-hoy txt-muted">En cartera: ${fmtCantidad(f.pos.cartera)} nom. · cargá el precio de hoy en Inversiones › Cartera para ver cuánto rinde</span>` : "");
    // En la vista del año la fila no filtra la lista (que sigue siendo del mes que estás mirando): solo informa.
    const abre=anio ? "" : ` onclick="verInstrumentoDelPeriodo(${attrJS(f.ticker)})"`;
    const etiq=escapeHtml(`${f.ticker}: ${hayRes?"resultado "+signo(res)+money(res,f.usd):"sin resultado"}${anio?"":". Tocá para ver sus movimientos"}`);
    return `<${anio?"div":"button type=\"button\""} class="invp-fila${anio?" invp-fila-info":""}"${abre} aria-label="${etiq}">
      <span class="invp-cab"><span class="invp-nom">${escapeHtml(f.ticker)}<small>${escapeHtml(f.cat)}</small></span>
        <strong class="invp-res" style="color:${color(res)}">${hayRes?signo(res)+money(res,f.usd):"—"}</strong></span>
      <span class="invp-det">${puso?"Pusiste "+money(puso,f.usd):""}${puso&&cobro?" · ":""}${cobro?"Cobraste "+money(cobro,f.usd):""}${neto?` · Neto ${signo(neto)}${money(neto,f.usd)}`:""}${hayRes?"":" · sin ventas ni rescates con resultado"}</span>
      ${hoy}
    </${anio?"div":"button"}>`;
  }).join("");
  document.getElementById("inv-periodo-titulo").textContent=anio ? `Inversiones de ${snap.anio}` : `Inversiones ${snap.etiqueta}`;
  document.getElementById("inv-periodo-contenido").innerHTML=html;
  const ver=document.getElementById("inv-periodo-ver"); if(ver) ver.style.display=anio ? "none" : "";
}
function cerrarInvPeriodo(){ document.getElementById("modal-inv-periodo").classList.remove("open"); }
// Desde la hoja: filtra la lista de Movimientos a los movimientos de ese instrumento.
function verInstrumentoDelPeriodo(ticker){
  cerrarInvPeriodo();
  filtroMosaico="";
  aplicarAccionMosaico("f:ticker:"+ticker);
}
function verTodasLasInversiones(){ cerrarInvPeriodo(); filtroMosaico=""; aplicarAccionMosaico("f:inversiones"); }

// ═══════════════════════════════════════════
// RESUMEN: número + mosaicos (handoff Movimientos, opción 3b)
// ═══════════════════════════════════════════
// Una card por dato, con el fondo tintado del color del tipo (par --X/--X-light que ya existe
// en styles.css: nada de colores nuevos). "Cantidad" es la excepción: va en --text sobre
// --bg, no sobre un tinte de color, porque no es ni un color de tipo ni una de --X-light.
// `attr` (opcional): atributos extra para el <div> raíz, p. ej. data-mosaico="…" para poder
// encontrarlo y repintarlo en el lugar sin armar el resumen entero (ver actualizarFrecPorPagar).
// `accion` (opcional): vuelve el mosaico un botón que filtra la lista a lo que lo compone ("tab:Gasto" cambia de solapa; "f:<clave>" aplica un foco, ver
// FOCOS_MOSAICO). Lleva role/aria-pressed y NO cambia su class (otros lugares buscan 'class="mov-mosaic"' exacto): el estado va en atributos.
function mosaicoHTML(glyph, name, color, val, sub, attr, accion){
  const neutro = color==="var(--text)";
  // [AAA movimientos] El mosaico neutro (Cantidad, Gastos USD) ya no es del color del fondo de la página (no se veía como tarjeta):
  // lleva superficie y aro propios (data-tono="neutro", ver styles.css). Un atributo y no una clase: otros lugares buscan
  // 'class="mov-mosaic"' exacto para ensancharlo (mosaicosGridHTML, actualizarFrecPorPagar).
  const estilo = neutro ? "" : ` style="background:${color.replace(")", "-light)")}"`;
  // --n = largo del texto de la cifra: styles.css la achica (cqw) para que un importe de 12 dígitos entre entero en vez de cortarse con "…".
  const largo = String(val).replace(/<[^>]*>/g,"").length;
  const interactivo = accion ? ` data-accion="${escapeHtml(accion)}" role="button" tabindex="0" aria-pressed="${mosaicoActivo(accion)?"true":"false"}" aria-label="${escapeHtml(name)}: ${escapeHtml(String(val).replace(/<[^>]*>/g,""))}. Tocá para ver solo esos movimientos"` : "";
  return `<div class="mov-mosaic"${estilo}${neutro?' data-tono="neutro"':""}${attr?" "+attr:""}${interactivo}>
    <div class="mov-mosaic-top">
      <span class="mov-mosaic-glyph" style="color:${color}">${glyph}</span>
      <span class="mov-mosaic-name" style="color:${color}">${escapeHtml(name)}</span>
    </div>
    <span class="mov-mosaic-val" style="--n:${largo}">${val}</span>
    ${sub?`<span class="mov-mosaic-sub">${escapeHtml(sub)}</span>`:""}
  </div>`;
}
// ═══════════════════════════════════════════
// GASTOS FRECUENTES POR PAGAR
// ═══════════════════════════════════════════
// Lo que falta pagar de los gastos frecuentes del período: los que todavía no se tildaron como
// pagados. Marcar uno como pagado lo saca de la cuenta (ver toggleFrecPagado). No cambia el
// balance — el "pagado" es una ayuda memoria — solo esta cifra. Función pura sobre la lista del
// período (los frecuentes llegan expandidos por mes, con `_isFrecVirtual` y `pagado`).
function frecuentesPorPagar(lista){
  // Solo GASTOS frecuentes: un ingreso frecuente no se "paga", se cobra (ver frecuentesPorCobrar) y antes se contaba acá como impago para siempre.
  const frec=(lista||[]).filter(m=>m._isFrecVirtual && m.tipo==="Gasto");
  const sin=frec.filter(m=>!m.pagado);
  const ars=sin.filter(m=>m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0);
  const usd=sin.filter(m=>m.moneda==="USD").reduce((s,m)=>s+(m.importeOrig||0),0);
  return {total:frec.length, pendientes:sin.length,
          ars:Math.round(ars*100)/100, usd:Math.round(usd*100)/100};
}

// El mosaico, o "" si el período no tiene gastos frecuentes (no hay nada que informar).
function frecPorPagarMosaicoHTML(r){
  if(!r.total) return "";
  const listo=r.pendientes===0;
  const soloUsd=r.usd>0 && !r.ars;
  const val=soloUsd ? `USD ${fmtNum2(r.usd)}` : fmtTotal(r.ars);
  let sub;
  if(listo) sub="Todo pagado ✓";
  else sub=`${r.pendientes} de ${r.total} sin pagar${r.usd>0&&!soloUsd?` · + USD ${fmtNum2(r.usd)}`:""}`;
  return mosaicoHTML("🔁","Frecuentes por pagar", listo?"var(--success)":"var(--warning)", val, sub,
    'data-mosaico="frec-por-pagar"', "f:frec-por-pagar");
}

// INGRESOS frecuentes del mes (un sueldo, un alquiler cobrado): se COBRAN, no se pagan. Entran al balance recién cuando llega su día o los marcás
// cobrados (ver ingresoFrecuenteCuenta); "sin cobrar" son los que todavía no cuentan, los mismos que muestra la franja «Por cobrar este mes».
function frecuentesPorCobrar(ym, hoyISO){
  const hoy=hoyISO||hoyLocal();
  const activos=movs.filter(m=>m.tipo==="Ingreso" && m.frecuente && gastoFrecActivoEnMes(m, ym));
  const pend=ingresosFrecPorCobrar(ym, hoy);
  const suma=(lista,usd)=>Math.round(lista.reduce((t,v)=>t+((v.moneda==="USD")===usd?(v.monto||0):0),0)*100)/100;
  return {total:activos.length, pendientes:pend.length, ars:suma(pend,false), usd:suma(pend,true)};
}
function frecPorCobrarMosaicoHTML(r){
  if(!r.total) return "";
  const listo=r.pendientes===0;
  const soloUsd=r.usd>0 && !r.ars;
  const val=listo ? `${r.total} ${r.total===1?"cobrado":"cobrados"}` : (soloUsd ? `USD ${fmtNum2(r.usd)}` : fmtTotal(r.ars));
  const sub=listo ? "Todo cobrado ✓" : `${r.pendientes} de ${r.total} sin cobrar${r.usd>0&&!soloUsd?` · + USD ${fmtNum2(r.usd)}`:""}`;
  return mosaicoHTML("📥","Frecuentes por cobrar", listo?"var(--success)":"var(--warning)", val, sub, 'data-mosaico="frec-por-cobrar"', "f:frec-por-cobrar");
}

// La lista sobre la que se calcula lo que se ve: el mes (o el período) y, en Gastos con una
// categoría elegida, solo esa categoría — igual que los demás mosaicos de esa pestaña.
function listaDelResumenFrec(){
  const lista=filtroFecha ? getMovsEnRango(filtroFecha.desde, filtroFecha.hasta) : getMesMov(mesActual);
  return (filtro==="Gasto" && filtroCategoria) ? lista.filter(m=>m.cat===filtroCategoria) : lista;
}

// La franja de próximos vencimientos (tarjetas y frecuentes sin pagar) va en la línea informativa
// de arriba de la lista, solo en "Todos", mirando el mes actual: avisar de lo que vence en un mes
// que ya pasó no sirve de nada. Se repinta sola al tildar un frecuente como pagado.
function pintarFranjaVencimientos(){
  if(typeof pintarAvisoCalendario==="function") pintarAvisoCalendario();
  if(typeof pintarAvisoCierre==="function") pintarAvisoCierre();
  if(typeof pintarAvisoAnual==="function") pintarAvisoAnual();
  if(typeof pintarAvisoRepetidos==="function") pintarAvisoRepetidos();
  if(typeof pintarAvisoMep==="function") pintarAvisoMep();
  if(typeof pintarAvisoRespaldo==="function") pintarAvisoRespaldo();
  if(typeof pintarAvisoConciliar==="function") pintarAvisoConciliar();
  if(typeof pintarAvisoEfectivo==="function") pintarAvisoEfectivo();
  const el=document.getElementById("mov-arrastre");
  if(!el) return;
  const aplica=filtro==="Todos" && !filtroFecha && mesActual===currentYM() && (typeof funcionActiva!=="function" || funcionActiva("vencimientos"));
  // Los vencimientos son del mes en curso (avisar de lo que vence en un mes que ya pasó no sirve), pero lo que falta COBRAR se ve en el mes que mirás:
  // un ingreso frecuente de diciembre no está en la lista hasta que llega su día, y sin esta franja no figuraba en ningún lado.
  const verCobrar=filtro==="Todos" && !filtroFecha;
  const html=(aplica ? vencimientosFranjaHTML(proximosVencimientos(hoyLocal(), movs, leerVencTc(), undefined, undefined, VENC_VENCIDOS_LARGO), undefined, vencFranjaAbierta) : "")
    + (verCobrar ? porCobrarFranjaHTML(ingresosFrecPorCobrar(mesActual, hoyLocal()), mesActual) : "");
  if(html){ el.className="venc-wrap"; el.innerHTML=html; el.style.display="block"; }
  else if(filtro==="Todos"){ el.className="info-line"; el.innerHTML=""; el.style.display="none"; }   // sin restos de la franja anterior
}

// Repinta SOLO el mosaico, en el lugar: un renderMovs() completo tira abajo los lotes de la lista
// ya cargados con el scroll (ver actualizarFilaFrecPagado). Si el mosaico no está, no hace nada.
function actualizarFrecPorPagar(){
  const el=document.querySelector('#mov-summary [data-mosaico="frec-por-pagar"]');
  if(!el) return;
  const html=frecPorPagarMosaicoHTML(frecuentesPorPagar(listaDelResumenFrec()));
  if(!html) return;
  const tmp=document.createElement("div");
  tmp.innerHTML=html;
  const nuevo=tmp.firstElementChild;
  if(el.classList.contains("mov-mosaic-wide")) nuevo.classList.add("mov-mosaic-wide");
  el.replaceWith(nuevo);
}

// Arma la grilla a partir de una lista de mosaicos ya armados (mosaicoHTML): si la cantidad es
// impar, el último ocupa las dos columnas en vez de quedar solo en la primera (ver handoff).
function mosaicosGridHTML(mosaicos){
  if(!mosaicos.length) return "";
  // Un mosaico con data-ancho="2" (la card Inversiones, con más para decir) ocupa las dos columnas; la paridad se cuenta solo entre los angostos.
  const items=mosaicos.map(h=>h.includes('data-ancho="2"') ? h.replace('class="mov-mosaic"','class="mov-mosaic mov-mosaic-wide"') : h);
  const angostos=items.map((h,i)=>({h,i})).filter(x=>!x.h.includes("mov-mosaic-wide"));
  if(angostos.length%2===1){
    const u=angostos[angostos.length-1].i;
    items[u]=items[u].replace('class="mov-mosaic"','class="mov-mosaic mov-mosaic-wide"');
  }
  return `<div class="mov-mosaic-grid">${items.join("")}</div>`;
}

let ultimoBalanceAnimado=null;
let ultimaClaveLista=null;   // período de la última lista pintada: las filas se animan solo cuando cambia (no en cada filtro)   // "período|cifra" del último balance animado (ver más abajo)
function renderMovs(){
  const mesMovs = filtroFecha ? getMovsEnRango(filtroFecha.desde, filtroFecha.hasta) : getMesMov(mesActual);
  const mesTcs = filtroFecha ? getTcMovsEnRango(filtroFecha.desde, filtroFecha.hasta) : getTcMovsEnMes(mesActual);
  // Las tarjetas NO afectan el saldo: solo se muestran como informativas
  // Ingresos del mes
  const ing=mesMovs.filter(m=>m.tipo==="Ingreso").reduce((s,m)=>s+m.importe,0);
  // TODO gasto cuenta como gasto (ver el modelo en estado-categorias.js): el consumo normal,
  // los depósitos al fondo y las compras pagadas con ahorros. Los otros dos arrays son
  // subconjuntos, solo para los chips informativos y para sumar el retiro como ingreso.
  const gastosArr=mesMovs.filter(esGasto);
  const ahorrosArr=mesMovs.filter(esDepositoAhorro);
  const retirosArr=mesMovs.filter(esRetiroAhorro);
  // Las sumas y el balance salen de totalesDePlata() (estado-categorias.js), que es la única
  // que sabe la regla y la única que se puede probar sin levantar la pantalla entera.
  // La ganancia de inversión del período sale de resultado-inversiones.js, que mira TODA la
  // historia: por una lista de un mes suelto no se puede saber si una venta fue ganancia.
  const ganInv = filtroFecha
    ? gananciaInvEntre(String(filtroFecha.desde).slice(0,7), String(filtroFecha.hasta).slice(0,7))
    : gananciaInvDelMes(mesActual);
  const flujoInv = filtroFecha ? null : flujoInvDelMes(mesActual);
  const totales=totalesDePlata(mesMovs, ganInv);
  const gas=totales.gastos;
  const aho=totales.depositos;
  const retirado=totales.retiros;
  // Inversiones del mes: impactan el balance desde la perspectiva de cash flow
  // - Suscripción/Compra → sale cash (resta del balance, igual que un gasto)
  // - Rescate/Venta → entra cash (suma al balance, igual que un ingreso)
  const invsMes=mesMovs.filter(m=>m.tipo==="Inversion");
  const invIngresos=totales.invEntra;
  const invGastos=totales.invSale;
  // Balance del mes = cuánto cambió la plata que tenés a mano.
  // ENTRA: ingresos + retiros del fondo + rescates de inversión.
  // SALE : todos los gastos (incluidos los depósitos al fondo y las compras con ahorros)
  //        + compras/suscripciones de inversión.
  // El retiro entra y su compra sale, así que se cancelan y el fondo baja: eso es lo que pasó.
  // Antes el retiro sumaba como ingreso y la compra no restaba nunca, así que el balance
  // quedaba inflado en exactamente la plata que sacabas del fondo.
  // Las tarjetas no afectan el balance.
  const balMes=totales.balance;

  // ── SELECTOR SEGMENTADO (reemplaza .filter-row): se reconstruye entero en cada render, con
  // la cantidad de movimientos de cada filtro — igual que ya hacían los sub-filtros de
  // categoría/tarjeta de siempre. Los conteos son del balde completo, sin pisarlos con los
  // sub-filtros de categoría/tarjeta ni con la búsqueda. ──
  const segCounts={
    Todos: mesMovs.length+mesTcs.length,
    Gasto: mesMovs.filter(m=>(m.tipo==="Gasto")||(m.tipo==="Inversion"&&!isInvSalida(m))).length,
    Ingreso: mesMovs.filter(m=>(m.tipo==="Ingreso")||(m.tipo==="Inversion"&&isInvSalida(m))).length,
    Tarjeta: mesTcs.length
  };
  const segLabels=[["Todos","Todos"],["Gasto","Gastos"],["Ingreso","Ingresos"],["Tarjeta","Tarjetas"]];
  document.getElementById("mov-filtros").innerHTML = segLabels.map(([key,label])=>
    `<button type="button" class="seg-btn${filtro===key?' active':''}" aria-pressed="${filtro===key}" onclick="setFiltro('${key}')">${label}<span class="seg-btn-count">${segCounts[key]}</span></button>`
  ).join("");

  // ── RESUMEN ADAPTADO AL FILTRO ──
  const arrastreEl=document.getElementById("mov-arrastre");
  arrastreEl.className="info-line"; // Tarjeta lo cambia más abajo; el resto usa esta por default
  const periodoTxt = filtroFecha ? "en el período" : `en ${mesLbl(mesActual)}`;
  if(filtro==="Tarjeta"){
    // Sub-filtro por nombre de tarjeta (Visa, Mastercard, etc.)
    // Listamos las tarjetas únicas que aparecen este mes
    const tarjetasUnicas=Array.from(new Set(mesTcs.map(m=>m.tarjeta).filter(Boolean))).sort();
    // Si la tarjeta seleccionada no está en el mes actual, reset
    if(filtroTarjeta && !tarjetasUnicas.includes(filtroTarjeta)){
      filtroTarjeta="";
    }
    // Render del sub-filtro
    const subFiltroEl=document.getElementById("mov-tarjeta-filtro");
    if(tarjetasUnicas.length>1){
      subFiltroEl.innerHTML=`
        <span role="button" tabindex="0" class="filter-chip ${filtroTarjeta===''?'active':''}" aria-pressed="${filtroTarjeta===''}" onclick="setFiltroTarjeta('')">Todas</span>
        ${tarjetasUnicas.map(t=>`<span role="button" tabindex="0" class="filter-chip ${filtroTarjeta===t?'active':''}" aria-pressed="${filtroTarjeta===t}" onclick="setFiltroTarjeta(${attrJS(t)})">${escapeHtml(t)}</span>`).join("")}`;
      subFiltroEl.style.display="flex";
    } else {
      subFiltroEl.style.display="none";
    }

    // Aplicar sub-filtro: si hay tarjeta seleccionada, filtramos
    const mesTcsFiltrados = filtroTarjeta
      ? mesTcs.filter(m=>m.tarjeta===filtroTarjeta)
      : mesTcs;

    // Vista específica de tarjetas: total mes (ARS y USD por separado), cantidad
    const mesTcsARS=mesTcsFiltrados.filter(m=>m.moneda!=="USD");
    const mesTcsUSD=mesTcsFiltrados.filter(m=>m.moneda==="USD");
    const totalTcARS=mesTcsARS.reduce((s,m)=>s+m.importe,0);
    const totalTcUSD=mesTcsUSD.reduce((s,m)=>s+m.importe,0);
    const benefTc=mesTcsFiltrados.filter(m=>m.beneficio), cantTc=mesTcsFiltrados.length-benefTc.length;
    // El desglose por tarjeta (antes, barras + leyenda acá mismo) ya vive en su propia pestaña
    // (Tarjetas → "Por tarjeta"): repetirlo acá era la misma cuenta dos veces. Lo único que
    // queda del resumen es la cantidad de compras y en cuántas tarjetas (ver handoff).
    const nTarjetasUnicas=new Set(mesTcsFiltrados.map(m=>m.tarjeta).filter(Boolean)).size;

    let html=`<div class="mov-summary-num">
      <span class="mov-summary-label">Tarjetas ${periodoTxt}</span>
      <span class="mov-summary-val" style="--n:${fmtTotal(totalTcARS).length};color:var(--warning)">${fmtTotal(totalTcARS)}</span>
    </div>`;
    const mosTc=[];
    if(cantTc){
      mosTc.push(mosaicoHTML("#","Compras","var(--warning)",String(cantTc),
        `en ${nTarjetasUnicas} ${nTarjetasUnicas===1?"tarjeta":"tarjetas"}`));
    }
    if(benefTc.length){
      const bA=-benefTc.filter(m=>m.moneda!=="USD").reduce((s,m)=>s+m.importe,0), bU=-benefTc.filter(m=>m.moneda==="USD").reduce((s,m)=>s+m.importe,0);
      mosTc.push(mosaicoHTML("🎁","Beneficios","var(--success)", bA||!bU ? fmtTotal(bA) : `USD ${fmtNum2(bU)}`, `ya descontados${bA&&bU?` · y USD ${fmtNum2(bU)}`:""}`));
    }
    if(totalTcUSD!==0){
      mosTc.push(mosaicoHTML("$","Tarjetas USD","var(--warning)",`USD ${fmtNum2(totalTcUSD)}`,""));
    }
    html+=mosaicosGridHTML(mosTc);
    document.getElementById("mov-summary").innerHTML=html;
    // Línea informativa específica de tarjetas: ya no tiene superficie propia (ver handoff).
    arrastreEl.className="mov-tarjeta-info";
    const nFrec=mesTcsFiltrados.filter(m=>m.frecuente).length;
    const nCuotas=cantTc-nFrec;
    if(mesTcsFiltrados.length){
      const tarjLbl=filtroTarjeta?` · ${escapeHtml(filtroTarjeta)}`:"";
      arrastreEl.innerHTML=`💳 ${nCuotas} ${nCuotas===1?"cuota":"cuotas"} · 🔁 ${nFrec} ${nFrec===1?"frecuente":"frecuentes"}${tarjLbl} · No impacta el saldo`;
      arrastreEl.style.display="block";
    } else {
      arrastreEl.innerHTML=filtroTarjeta?`Sin movimientos de ${escapeHtml(filtroTarjeta)} en ${mesLbl(mesActual)}`:`Sin movimientos de tarjeta en ${mesLbl(mesActual)}`;
      arrastreEl.style.display="block";
    }
    document.getElementById("mov-cat-filtro").style.display="none";
  } else if(filtro==="Gasto"){
    // Vista de gastos: la LISTA muestra TODO lo que aparece como gasto (gastos, ahorros, retiros, suscripciones inv).
    // Pero el CHIP principal "Gastos" suma solo gastos REALES (consumo neto), siguiendo la convención:
    // - Depósitos al ahorro no son gasto (sigue siendo plata tuya)
    // - Retiros del ahorro no son gasto (son ingresos, vuelven a la mano)
    // - Suscripciones de inversión no son gasto (sigue siendo plata tuya)
    const gastosVisibles=mesMovs.filter(m=>m.tipo==="Gasto");
    const invSuscripciones=mesMovs.filter(m=>m.tipo==="Inversion"&&!isInvSalida(m));
    const todoGastosOriginal=[...gastosVisibles, ...invSuscripciones];

    // Sub-filtro por categoría: extraer categorías únicas del mes
    const catsUnicas=Array.from(new Set(todoGastosOriginal.map(m=>m.cat).filter(Boolean))).sort();
    if(filtroCategoria && !catsUnicas.includes(filtroCategoria)) filtroCategoria="";
    const catFilterEl=document.getElementById("mov-cat-filtro");
    if(catsUnicas.length>1){
      catFilterEl.innerHTML=`
        <span role="button" tabindex="0" class="filter-chip ${filtroCategoria===''?'active':''}" aria-pressed="${filtroCategoria===''}" onclick="setFiltroCategoria('')">Todas</span>
        ${catsUnicas.map(c=>`<span role="button" tabindex="0" class="filter-chip ${filtroCategoria===c?'active':''}" aria-pressed="${filtroCategoria===c}" onclick="setFiltroCategoria(${attrJS(c)})">${getIcon(c,"")} ${escapeHtml(c)}</span>`).join("")}`;
      catFilterEl.style.display="flex";
    } else {
      catFilterEl.style.display="none";
    }

    // Aplicar sub-filtro
    const todoGastos = filtroCategoria ? todoGastosOriginal.filter(m=>m.cat===filtroCategoria) : todoGastosOriginal;

    // Sumas para mostrar chips claros:
    // - "Gastos" = gastos puros + compras/suscripciones de inversión (consumo real + plata que salió al mercado)
    // - "Ahorrado" = depósitos al fondo (informativo, sigue siendo neutral)
    // El chip grande suma SOLO consumo. Guardar plata —en el fondo o en una inversión— no es
    // gastarla: esos montos van a sus propios chips, abajo, y no se suman acá.
    const ahorradoARS=todoGastos.filter(m=>esDepositoAhorro(m)&&m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0);
    const suscripcionesARS=todoGastos.filter(m=>m.tipo==="Inversion"&&m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0);
    const suscripcionesUSD=todoGastos.filter(m=>m.tipo==="Inversion"&&(m.importeUSD||0)>0).reduce((s,m)=>s+m.importeUSD,0);
    // Con una categoría elegida el chip suma LO QUE SE VE en la lista, igual que en Ingresos.
    // Si no, al filtrar por una categoría de ahorro o de inversión el chip marcaba $0 con la
    // lista llena de movimientos, porque esos montos no son consumo.
    // Sin sub-filtro, además, se suma la PÉRDIDA reconocida de inversión del mes (si la hubo):
    // misma regla que ya usa la pestaña Ingresos con la ganancia (ver el chip "📊 Resultado
    // inv." de acá abajo), para que una pérdida se vea reflejada en algún lado y no solo en el
    // texto de "Todos" — antes de esto, una pérdida no aparecía en Ingresos NI en Gastos.
    const gananciaARS=filtroCategoria?0:(ganInv.ars||0);
    const gananciaUSD=filtroCategoria?0:(ganInv.usd||0);
    const gastosTotalARS = filtroCategoria
      ? todoGastos.filter(m=>m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0)
      : todoGastos.filter(m=>esConsumo(m)&&m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0) + Math.max(-gananciaARS,0);
    const gastosTotalUSD = filtroCategoria
      ? todoGastos.reduce((s,m)=>s+(m.moneda==="USD"?(m.importeOrig||0):0)+(m.tipo==="Inversion"?(m.importeUSD||0):0),0)
      : todoGastos.filter(m=>esConsumo(m)&&m.moneda==="USD"&&m.importeOrig).reduce((s,m)=>s+m.importeOrig,0) + Math.max(-gananciaUSD,0);

    const labelTxt=filtroCategoria?escapeHtml(filtroCategoria):`Gastado ${periodoTxt}`;
    let html=`<div class="mov-summary-num">
      <span class="mov-summary-label">${labelTxt}</span>
      <span class="mov-summary-val" style="--n:${fmtTotal(gastosTotalARS).length};color:var(--danger)">${fmtTotal(gastosTotalARS)}</span>
    </div>`;
    const mosGasto=[];
    if(gastosTotalUSD>0) mosGasto.push(mosaicoHTML("$","Gastos USD","var(--text)",`USD ${fmtNum2(gastosTotalUSD)}`,""));
    const mosFrecG=frecPorPagarMosaicoHTML(frecuentesPorPagar(todoGastos));
    if(mosFrecG) mosGasto.push(mosFrecG);
    // Mosaicos informativos cuando no hay sub-filtro de categoría (desglose de qué compone el total)
    if(!filtroCategoria){
      if(Math.round(gananciaARS)!==0){
        const colorRes=gananciaARS>=0?"var(--success)":"var(--danger)";
        mosGasto.push(mosaicoHTML("📊","Resultado inv.",colorRes,(gananciaARS>=0?"+":"")+fmtTotal(gananciaARS),""));
      }
      if(ahorradoARS>0){
        mosGasto.push(mosaicoHTML("🏦","Ahorrado","var(--save)",fmtTotal(ahorradoARS),
          gastosTotalARS?Math.round(ahorradoARS/gastosTotalARS*100)+"% del total":"", null, "f:ahorrado"));
      }
      // En verde, no en rojo: poner plata en una inversión no es perderla.
      if(suscripcionesARS>0){
        mosGasto.push(mosaicoHTML("◈","Invertido","var(--invest)",fmtTotal(suscripcionesARS),"", null, "f:invertido"));
      }
      if(suscripcionesUSD>0){
        mosGasto.push(mosaicoHTML("◈","Invertido USD","var(--invest)",`USD ${fmtNum2(suscripcionesUSD)}`,"", null, "f:invertido-usd"));
      }
    }
    mosGasto.push(mosaicoHTML("#","Cantidad","var(--text)",String(todoGastos.length),"movimientos"));
    html+=mosaicosGridHTML(mosGasto);
    document.getElementById("mov-summary").innerHTML=html;
    arrastreEl.style.display="none";
    document.getElementById("mov-tarjeta-filtro").style.display="none";
  } else if(filtro==="Ingreso"){
    // Vista de ingresos: TODO lo que cuenta como "plata que entró a la mano"
    // - Ingresos normales
    // - Rescates/cupones de inversión (entran al bolsillo)
    // - Retiros del ahorro (usaAhorro): son tipo="Gasto" internamente, pero la plata vuelve a la mano,
    //   así que para que el total coincida con el chip de la vista Todos, también se incluyen acá.
    // La LISTA sigue mostrando todo lo que trae plata a la mano (rescates y retiros incluidos),
    // porque eso es lo que querés poder mirar. Los CHIPS, en cambio, suman solo ingresos de
    // verdad: un rescate es tu propia plata volviendo, no un ingreso.
    const ingresosArr=mesMovs.filter(m=>m.tipo==="Ingreso");
    const invRescates=mesMovs.filter(m=>m.tipo==="Inversion"&&isInvSalida(m));
    const retirosAhorro=mesMovs.filter(esRetiroAhorro);
    const todoIngresosOriginal=[...ingresosArr, ...invRescates, ...retirosAhorro];

    // Sub-filtro por categoría
    const catsUnicas=Array.from(new Set(todoIngresosOriginal.map(m=>m.cat).filter(Boolean))).sort();
    if(filtroCategoria && !catsUnicas.includes(filtroCategoria)) filtroCategoria="";
    const catFilterEl=document.getElementById("mov-cat-filtro");
    if(catsUnicas.length>1){
      catFilterEl.innerHTML=`
        <span role="button" tabindex="0" class="filter-chip ${filtroCategoria===''?'active':''}" aria-pressed="${filtroCategoria===''}" onclick="setFiltroCategoria('')">Todas</span>
        ${catsUnicas.map(c=>`<span role="button" tabindex="0" class="filter-chip ${filtroCategoria===c?'active':''}" aria-pressed="${filtroCategoria===c}" onclick="setFiltroCategoria(${attrJS(c)})">${getIcon(c,"")} ${escapeHtml(c)}</span>`).join("")}`;
      catFilterEl.style.display="flex";
    } else {
      catFilterEl.style.display="none";
    }

    const todoIngresos = filtroCategoria ? todoIngresosOriginal.filter(m=>m.cat===filtroCategoria) : todoIngresosOriginal;

    // Con una categoría elegida, el chip tiene que ser la suma de LO QUE SE VE en la lista: si
    // decís "Salario", el número al lado tiene que ser tu salario. La ganancia de inversión es
    // del mes entero, no de una categoría, así que sumarla ahí hacía que "Salario" mostrara
    // $1.655.232 cuando el único movimiento era de $1.607.621 — el resto era la ganancia del FCI.
    // Sin filtro, en cambio, el chip responde "cuánto entró de verdad": ingresos + ganancia.
    const ingTotalARS = filtroCategoria
      ? todoIngresos.filter(m=>m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0)
      : todoIngresos.filter(m=>m.tipo==="Ingreso"&&m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0) + Math.max(ganInv.ars||0, 0);
    const ingTotalUSD = filtroCategoria
      ? todoIngresos.reduce((s,m)=>s+(m.moneda==="USD"?(m.importeOrig||0):0)+(m.tipo==="Inversion"?(m.importeUSD||0):0),0)
      : todoIngresos.filter(m=>m.tipo==="Ingreso"&&m.moneda==="USD"&&m.importeOrig).reduce((s,m)=>s+m.importeOrig,0) + Math.max(ganInv.usd||0, 0);
    const labelIngTxt=filtroCategoria?escapeHtml(filtroCategoria):`Ingresó ${periodoTxt}`;
    let html=`<div class="mov-summary-num">
      <span class="mov-summary-label">${labelIngTxt}</span>
      <span class="mov-summary-val" style="--n:${fmtTotal(ingTotalARS).length};color:var(--success)">${fmtTotal(ingTotalARS)}</span>
    </div>`;
    const mosIng=[];
    if(ingTotalUSD>0) mosIng.push(mosaicoHTML("↓","Ingresos USD","var(--success)",`USD ${fmtNum2(ingTotalUSD)}`,"por cambio"));
    // Solo cuando no hay sub-filtro de categoría, para no confundir con totales parciales.
    if(!filtroCategoria){
      // El resultado del mes NO es rescates − suscripciones: eso es el flujo, y da negativo
      // cualquier mes en que pongas plata sin sacarla, como si hubieras perdido. Es la ganancia
      // reconocida: primero recuperás capital, después ganás.
      if(Math.round(ganInv.ars)!==0){
        const colorRes=ganInv.ars>=0?"var(--success)":"var(--danger)";
        mosIng.push(mosaicoHTML("📊","Resultado inv.",colorRes,(ganInv.ars>=0?"+":"")+fmtTotal(ganInv.ars),""));
      }
      const recuperado=todoIngresos.filter(m=>m.tipo==="Inversion"&&m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0);
      if(recuperado>0){
        mosIng.push(mosaicoHTML("◈","Recuperado","var(--invest)",fmtTotal(recuperado),""));
      }
      const delFondo=todoIngresos.filter(m=>esRetiroAhorro(m)&&m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0);
      if(delFondo>0){
        mosIng.push(mosaicoHTML("💸","Del fondo","var(--save)",fmtTotal(delFondo),""));
      }
    }
    mosIng.push(mosaicoHTML("#","Cantidad","var(--text)",String(todoIngresos.length),""));
    html+=mosaicosGridHTML(mosIng);
    document.getElementById("mov-summary").innerHTML=html;
    arrastreEl.style.display="none";
    document.getElementById("mov-tarjeta-filtro").style.display="none";
  } else {
    // Vista "Todos": ingresos / gastos / balance del mes, más un chip por cada ticker operado.
    //
    // Ingresos y Gastos quedan LIMPIOS del FLUJO BRUTO de inversión (comprar/vender). Los montos
    // que movés al mercado son de otra escala que tu sueldo y el supermercado: mezclados ahí
    // tapan la única lectura que se mira todos los días, que es cuánto entró y cuánto se fue por
    // consumo. Ese flujo bruto se ve aparte, en el chip "◈ Invertido" y en un chip por ticker.
    //
    // Lo que SÍ entra a Ingresos/Gastos es el RESULTADO reconocido de esas inversiones (ganancia
    // o pérdida, no el capital que se mueve): antes esta pestaña no lo sumaba en ningún lado —
    // solo aparecía como texto informativo más abajo ("◈ Resultado: +$X") — mientras que la
    // pestaña Ingresos SÍ lo sumaba a su Ingresos. Mismo mes, mismo dato, dos Ingresos distintos
    // (bug reportado por el usuario). Ahora usan la misma regla en las dos pestañas: una
    // ganancia suma a Ingresos, una pérdida suma a Gastos — igual que ya hace totalesDePlata()
    // con ingresosTotal/gastosTotal (estado-categorias.js).
    //
    //     Balance = Ingresos − Gastos   (con el resultado de inversión ya adentro de los dos)
    //
    // INGRESOS: ingresos puros + los retiros del fondo que se consumieron + la ganancia (si la
    //           hubo). El retiro entra a la mano y su compra sale, así que se cancelan solos y
    //           el fondo baja: es lo que pasó. Un traspaso no entra por ningún lado — no lo
    //           gastaste, solo cambió de bolsillo.
    // GASTOS  : consumo (esConsumo) + la pérdida (si la hubo).
    // La cuenta vive en resumenDePeriodo() (estado-categorias.js): el Dashboard y el reporte PDF
    // usan la misma, así que el balance no puede dar distinto según dónde lo mires.
    // En un rango de varios meses, lo arrastrado como «Resto mes pasado» cuenta una sola vez (ver restosRepetidos).
    const repetidos=filtroFecha ? restosRepetidos(mesMovs) : [];
    const listaBal=repetidos.length ? mesMovs.filter(m=>!repetidos.includes(m)) : mesMovs;
    const rp=resumenDePeriodo(listaBal, ganInv);
    const gananciaUSD=ganInv.usd||0;
    const ingTotal=rp.ingresos;
    const gasTotal=rp.gastos;

    // Un chip por ticker: neto = rescates − suscripciones. Negativo significa "hay plata puesta
    // ahí, todavía sin rescatar", no que hayas perdido; por eso va en color de inversión y no en
    // rojo de gasto. netoInv es la suma de todos los tickers juntos: el FLUJO de caja del mes
    // (cuánto se puso menos cuánto se sacó), que es una cuenta DISTINTA de la ganancia de arriba
    // — comprar algo que todavía no vendiste mueve caja pero no es ni ganancia ni pérdida.
    const netosTicker=netoPorTickerDelPeriodo(mesMovs);
    const netoInv=netoInvTotal(mesMovs);

    // Cuánto se puso a trabajar en el mercado este mes, todos los activos juntos (el chip por
    // ticker ya lo desglosa uno por uno; este suma todo para no tener que sumarlos a mano).
    const invertidoARS=totales.invSale;
    const invertidoUSD=mesMovs.filter(m=>m.tipo==="Inversion"&&!isInvSalida(m)).reduce((s,m)=>s+(m.importeUSD||0),0);

    // Lo que pusiste a trabajar este mes en el fondo de ahorro (las inversiones ya tienen su chip).
    const guardado=aho;

    // Misma separación en dólares, con el mismo resultado de inversión adentro.
    // Lo que pagaste con tus ahorros en dólares NO es un ingreso ni un gasto de dólares nuevos: son dólares que ya tenías. Va aparte, en «De ahorros USD». Antes sumaba a Ingresos USD (y
    // a Gastos USD): si comprabas USD 31 y pagabas USD 27 con ahorros, Ingresos USD decía 58.
    const deAhorrosUSD=Math.round(mesMovs.filter(m=>esRetiroAhorro(m)&&esConsumo(m)&&m.moneda==="USD"&&m.importeOrig).reduce((s,m)=>s+m.importeOrig,0)*100)/100;
    const gastosUSDTotal=Math.round((mesMovs.filter(m=>esConsumo(m)&&!esRetiroAhorro(m)&&m.moneda==="USD"&&m.importeOrig).reduce((s,m)=>s+m.importeOrig,0)+Math.max(-gananciaUSD,0))*100)/100;
    const ingresosUSDTotal=Math.round((mesMovs.filter(m=>m.tipo==="Ingreso"&&m.moneda==="USD"&&m.importeOrig).reduce((s,m)=>s+m.importeOrig,0)
      + Math.max(gananciaUSD,0))*100)/100;

    // Contexto "X% de lo que entró" (ver handoff): se calcula sobre lo que entró este período.
    const pctDeIngreso=v=>ingTotal?Math.round(v/ingTotal*100)+"% de lo que entró":"";
    const nMovsIngreso=mesMovs.filter(m=>m.tipo==="Ingreso").length;
    // "N compras · TICKER (o el ticker principal)" del mosaico de Invertido USD.
    const comprasUSD=mesMovs.filter(m=>m.tipo==="Inversion"&&!isInvSalida(m)&&(m.importeUSD||0)>0);
    const porTickerUSD={};
    comprasUSD.forEach(m=>{ porTickerUSD[m.ticker]=(porTickerUSD[m.ticker]||0)+m.importeUSD; });
    const tickerPrincipalUSD=Object.entries(porTickerUSD).sort((a,b)=>b[1]-a[1])[0];
    const subInvertidoUSD=comprasUSD.length
      ? `${comprasUSD.length} ${comprasUSD.length===1?"compra":"compras"}${tickerPrincipalUSD?" · "+tickerPrincipalUSD[0]:""}`
      : "";

    // El número grande es lo DISPONIBLE: el balance menos lo que se mandó al fondo de ahorro. Lo
    // ahorrado no se pierde de vista (sigue su mosaico "Ahorrado"), pero esa plata ya no está a
    // mano. Las inversiones no se descuentan acá: solo cuenta su resultado, como en el balance.
    // Si armaste tu propio balance (js/balance-personalizado.js), ese es el número grande; si no, el de siempre. `bp` se calcula igual para tener la hoja lista.
    const bp=typeof balancePersParaVista==="function" ? balancePersParaVista(listaBal, ganInv, mesTcs) : {activo:false};
    const disponible=bp.activo ? bp.total : rp.disponible;
    const balLabel=bp.activo ? "Mi balance" : (filtroFecha?"Balance del período":"Balance del mes");
    let html=`<div class="mov-summary-num">
      <span class="mov-summary-label">${balLabel}</span>
      <span class="mov-summary-val" id="chip-mov-bal" style="--n:${fmtTotal(disponible).length};color:${disponible>=0?"var(--success)":"var(--danger)"}">${fmtTotal(0)}</span>
      ${bp.activo?`<span class="mov-summary-sub">Con ${bp.tildados} de ${bp.cantidad} conceptos tildados</span>`:""}
      ${repetidos.length?`<span class="mov-summary-sub">${TEXTO_RESTO(repetidos.reduce((s,m)=>s+montoARS(m),0))}</span>`:""}
      ${!bp.activo && guardado>0?`<span class="mov-summary-sub">Disponible, ya descontado lo ahorrado (${fmtTotal(guardado)})</span>`:""}
      ${!bp.activo && rp.retiradoAMano>0?`<span class="mov-summary-sub">Incluye ${fmtTotal(rp.retiradoAMano)} que sacaste de tus ahorros</span>`:""}
      ${!bp.activo && Math.abs(rp.inversionNeta)>=1?`<span class="mov-summary-sub">${rp.inversionNeta<0?"Descontado":"Sumado"} ${fmtTotal(Math.abs(rp.inversionNeta))} por cedears, acciones y dólares MEP (${rp.inversionNeta<0?"compras menos lo que vendiste":"ventas menos lo que compraste"})</span>`:""}
      <button type="button" class="bal-pers-btn" onclick="abrirBalancePers()">⚙️ Personalizar balance</button>
      <button type="button" class="bal-pers-btn" onclick="abrirConciliarMes(mesActual)">⚖️ Conciliar con mi plata real</button>
    </div>`;
    const mosTodos=[];
    mosTodos.push(mosaicoHTML("↓","Ingresos","var(--success)",fmtTotal(ingTotal),
      `${nMovsIngreso} ${nMovsIngreso===1?"movimiento":"movimientos"}`, null, "tab:Ingreso"));
    mosTodos.push(mosaicoHTML("↑","Gastos","var(--danger)",fmtTotal(gasTotal),pctDeIngreso(gasTotal), null, "tab:Gasto"));
    // Movimientos más liviano: fijos solo Ingresos, Gastos y Fin de mes; los frecuentes aparecen cuando queda alguno por pagar o cobrar.
    const rFrec=frecuentesPorPagar(mesMovs);
    if(rFrec.pendientes>0) mosTodos.push(frecPorPagarMosaicoHTML(rFrec));
    if(!filtroFecha){ const rCob=frecuentesPorCobrar(mesActual); if(rCob.pendientes>0) mosTodos.push(frecPorCobrarMosaicoHTML(rCob)); }
    // ¿Llego a fin de mes? Solo en el mes en curso (ver fin-de-mes.js).
    if(!filtroFecha && mesActual===currentYM() && typeof finDeMesMosaicoHTML==="function"){ const mosFdm=finDeMesMosaicoHTML(); if(mosFdm) mosTodos.splice(2,0,mosFdm); }
    if(guardado>0){
      mosTodos.push(mosaicoHTML("🏦","Ahorrado","var(--save)",fmtTotal(guardado),pctDeIngreso(guardado), null, "f:ahorrado"));
    }
    // "Sacado de ahorros" ya no va aparte: lo dice el renglón de abajo del balance, y el mosaico "De ahorros" lleva al detalle.
    // Todo lo de inversiones va en UNA card (antes eran cinco o seis sueltas: invertido, resultado, neto y una por ticker). Al tocarla se abre el detalle de cada
    // instrumento: cuánto pusiste, cuánto cobraste y cómo rindió (ver abrirInvPeriodo). Los filtros por ticker de la lista siguen en esa hoja.
    const hayCobrosInv=mesMovs.some(m=>m.tipo==="Inversion"&&isInvSalida(m));
    const hayInvPeriodo=mesMovs.some(m=>m.tipo==="Inversion");
    invPeriodoSnap={lista:mesMovs, desde:filtroFecha?String(filtroFecha.desde).slice(0,7):mesActual, hasta:filtroFecha?String(filtroFecha.hasta).slice(0,7):mesActual,
      etiqueta:filtroFecha?"del período":"de "+mesLbl(mesActual), anio:String(filtroFecha?filtroFecha.desde:mesActual).slice(0,4)};
    if(hayInvPeriodo){
      const signo=n=>(n>0?"+":n<0?"−":"");
      const colorRes=Math.round(ganInv.ars)>0?"var(--success)":Math.round(ganInv.ars)<0?"var(--danger)":"var(--muted)";
      const partesSub=[];
      if(invertidoARS>0) partesSub.push(`Invertido ${fmtTotal(invertidoARS)}`);
      if(invertidoUSD>=0.01) partesSub.push(`Invertido USD ${fmtNum2(invertidoUSD)}`);
      if(Math.round(netoInv.ars)!==0) partesSub.push(`Neto ${signo(netoInv.ars)}${fmtTotal(Math.abs(netoInv.ars))}`);
      if(Math.abs(netoInv.usd)>=0.01) partesSub.push(`Neto USD ${signo(netoInv.usd)}${fmtNum2(Math.abs(netoInv.usd))}`);
      // El resultado es lo importante; si todavía no hubo ventas ni rescates, la cifra grande es lo invertido.
      const hayResultado=Math.round(ganInv.ars)!==0 || Math.abs(ganInv.usd||0)>=0.01 || hayCobrosInv;
      const valor=hayResultado
        ? `<span style="color:${colorRes}">${signo(Math.round(ganInv.ars))}${fmtTotal(Math.abs(ganInv.ars))}</span>`
        : fmtTotal(invertidoARS||0);
      const sub=(hayResultado ? "Resultado · " : "")+partesSub.join(" · ");
      mosTodos.push(mosaicoHTML("📊","Inversiones","var(--invest)",valor,sub, 'data-ancho="2"', "abrir:inversiones"));
    }
    if(ingresosUSDTotal>0){
      mosTodos.push(mosaicoHTML("↓","Ingresos USD","var(--success)",`USD ${fmtNum2(ingresosUSDTotal)}`,"", null, "f:ingresos-usd"));
    }
    if(gastosUSDTotal>0){
      mosTodos.push(mosaicoHTML("↑","Gastos USD","var(--danger)",`USD ${fmtNum2(gastosUSDTotal)}`,"", null, "f:gastos-usd"));
    }
    if(retirado>0){
      mosTodos.push(mosaicoHTML("💸","De ahorros","var(--save)",fmtTotal(retirado),"", null, "f:de-ahorros"));
    }
    if(deAhorrosUSD>0){
      mosTodos.push(mosaicoHTML("💸","De ahorros USD","var(--save)",`USD ${fmtNum2(deAhorrosUSD)}`,"", null, "f:de-ahorros-usd"));
    }
    // Lo que falta cobrar de los gastos compartidos (ver recuperable.js)
    const mosRecup=recuperarMosaicoHTML(pendienteDeRecuperar(mesMovs));
    if(mosRecup) mosTodos.push(mosRecup);
    html+=mosaicosGridHTML(mosTodos);
    document.getElementById("mov-summary").innerHTML=html;
    // [AAA movimientos] El balance "cuenta" hasta su valor solo cuando cambia de período o de cifra: antes volvía a contar desde $0
    // en CADA toque de un filtro o chip (parpadeo sin aportar nada), y no respetaba "reducir movimiento".
    const elBal=document.getElementById("chip-mov-bal");
    const claveBal=(filtroFecha ? filtroFecha.desde+"|"+filtroFecha.hasta : mesActual)+"|"+disponible;
    if(prefiereMenosMovimiento() || claveBal===ultimoBalanceAnimado) elBal.textContent=fmtTotal(disponible);
    else animarNumero(elBal, disponible, 700, fmtTotal);
    ultimoBalanceAnimado=claveBal;
    document.getElementById("mov-tarjeta-filtro").style.display="none";
    document.getElementById("mov-cat-filtro").style.display="none";
    arrastreEl.style.display="none";
    pintarFranjaVencimientos();
  }

  // ── RESUMEN DE PRESUPUESTOS (solo cuando filtro = Gasto) ──
  const presupEl=document.getElementById("mov-presup-resumen");
  const presupCats=Object.keys(presupuestos);
  if(filtro==="Gasto" && presupCats.length){
    // Calcular gasto del mes seleccionado por categoría con presupuesto
    const gastoCat={};
    mesMovs.forEach(m=>{
      if(!esGasto(m)) return;
      gastoCat[m.cat]=(gastoCat[m.cat]||0)+m.importe;
    });
    let html=`<div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-sm);padding:10px 12px">
      <div class="seccion-label mb-8">📊 Presupuestos del mes</div>`;
    presupCats.sort().forEach(cat=>{
      const tope=presupuestos[cat];
      const gastado=gastoCat[cat]||0;
      const pct=Math.min(100, Math.round(gastado/tope*100));
      let color="var(--success)";
      if(pct>=100) color="var(--danger)";
      else if(pct>=80) color="var(--warning)";
      html+=`<div style="margin-bottom:6px">
        <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:2px">
          <span>${getIcon(cat)} ${escapeHtml(cat)}</span>
          <span style="color:${color};font-weight:600">${pct}%</span>
        </div>
        <div style="background:var(--bg);height:5px;border-radius:3px;overflow:hidden">
          <div style="height:100%;width:${pct}%;background:${color}"></div>
        </div>
      </div>`;
    });
    html+=`</div>`;
    presupEl.innerHTML=html;
    presupEl.style.display="block";
  } else {
    presupEl.style.display="none";
  }

  // Combinar y filtrar
  // Las inversiones aparecen según su impacto en cash flow:
  //   - Suscripciones/compras → con los Gastos (sale cash)
  //   - Rescates/ventas → con los Ingresos (entra cash)
  // En la pestaña Inversiones se ven todas con su lógica de portfolio.
  const todosMovsConInv = [...mesMovs, ...mesTcs].sort(ordenCronologico);
  let show;
  if(filtro==="Todos") show=todosMovsConInv;
  else if(filtro==="Tarjeta") show = filtroTarjeta ? mesTcs.filter(m=>m.tarjeta===filtroTarjeta) : mesTcs;
  else if(filtro==="Gasto"){
    // Gastos normales + suscripciones/compras (salidas de cash)
    show=mesMovs.filter(m=>(m.tipo==="Gasto") || (m.tipo==="Inversion"&&!isInvSalida(m)));
    if(filtroCategoria) show=show.filter(m=>m.cat===filtroCategoria);
  } else if(filtro==="Ingreso"){
    // Ingresos normales + rescates/ventas (entradas de cash)
    show=mesMovs.filter(m=>(m.tipo==="Ingreso") || (m.tipo==="Inversion"&&isInvSalida(m)));
    if(filtroCategoria) show=show.filter(m=>m.cat===filtroCategoria);
  }
  // Ordenar SIEMPRE, sea cual sea la solapa. Antes solo se ordenaba la lista de "Todos": las
  // de Gastos, Ingresos y Tarjetas salían en el orden del array `movs`, que es el orden en que
  // los fuiste cargando. Como un movimiento nuevo se agrega al final, aparecía al fondo de la
  // lista en vez de arriba bajo "Hoy" — y con la carga por lotes quedaba directamente fuera de
  // la primera pantalla. Los encabezados de fecha, que se arman recorriendo la lista en orden,
  // salían además salteados y repetidos.
  show=show.slice().sort(ordenCronologico);
  // Aplicar búsqueda
  if(searchQuery) show=show.filter(matchSearch);
  // Foco de un mosaico tocado: la lista se reduce a lo que lo compone (las cifras de arriba no cambian).
  const foco=focoMosaico(filtroMosaico);
  if(filtroMosaico && !foco) filtroMosaico="";
  if(foco) show=show.filter(foco.ok);
  pintarFocoMosaico(foco, show.length);
  // Filtro por cuenta: los chips se arman con lo de la solapa (antes de filtrar), así se ve entre qué cuentas elegir.
  const antesDeCuenta=show;
  if(filtroCuenta && (filtro==="Todos"||filtro==="Gasto"||filtro==="Ingreso")) show=show.filter(m=>coincideCuenta(m, filtroCuenta));
  pintarFiltroCuenta(antesDeCuenta, show);
  // [AAA movimientos] La búsqueda dice cuántos encontró ahí mismo, bajo el campo: antes el aviso de "sin resultados" quedaba
  // varias pantallas más abajo, detrás de los mosaicos, y parecía que no pasaba nada.
  const cuentaBusq=document.getElementById("mov-search-count");
  if(cuentaBusq) cuentaBusq.textContent = searchQuery ? (show.length ? `${show.length} ${show.length===1?"resultado":"resultados"}` : "Sin resultados") : "";
  const list=document.getElementById("tx-list");
  if(!show.length){
    // [AAA movimientos] Cada vacío dice por qué y qué hacer (antes: solo "Sin movimientos este mes", sin salida). El texto de
    // usuario (búsqueda, rango) pasa por escapeHtml; la etiqueta del rango sale de aplicarFiltroFecha() y ya es fecha o mes.
    const vacio=(icono, titulo, guia, boton)=>`<div class="empty"><div class="empty-icon">${icono}</div><div class="empty-titulo">${titulo}</div>${guia?`<div class="empty-guia">${guia}</div>`:""}${boton||""}</div>`;
    const botonCargar=`<button type="button" class="btn-primary empty-cta" onclick="abrirCarga()">Cargar un movimiento</button>`;
    const boton=(txt,fn)=>`<button type="button" class="btn-primary empty-cta" onclick="${fn}">${txt}</button>`;
    if(foco) list.innerHTML=vacio("✅", foco.vacio||`Sin movimientos de ${escapeHtml(foco.titulo)}`, foco.guia||"No hay movimientos de este tipo con los filtros de ahora.", boton("Ver todos","quitarFocoMosaico()"));
    else if(searchQuery) list.innerHTML=vacio("🔍", `Sin resultados para "${escapeHtml(searchQuery)}"`, "Probá con otra palabra: la búsqueda mira nota, categoría, subcategoría y ticker.", boton("Borrar búsqueda","limpiarBusquedaMovs()"));
    else if(filtroFecha) list.innerHTML=vacio(`<svg class="mov-icon-svg" style="width:44px;height:44px;margin:0 auto" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>`, `Sin movimientos en ${escapeHtml(filtroFecha.label)}`, "No hay nada cargado en esas fechas.", boton("Volver al mes","limpiarFiltroFecha()"));
    else if(!movs.length && !tcs.length) list.innerHTML=vacio("📭", "Todavía no cargaste nada", "Cuando cargues tu primer gasto o ingreso, lo vas a ver acá, ordenado por día.", botonCargar);
    else list.innerHTML=vacio("📭", "Sin movimientos este mes", filtro==="Todos" ? "Nada cargado en este período. Podés cargar uno ahora o mirar otro mes." : "No hay movimientos de este tipo en este mes.", filtro==="Todos" ? botonCargar : boton("Ver todos","setFiltro('Todos')"));
    return;
  }
  // [AAA movimientos] Las filas entran con animación solo en la primera carga y al cambiar de mes o de período; filtrar o tocar un chip
  // las repinta sin moverlas.
  const claveLista=filtroFecha ? filtroFecha.desde+"|"+filtroFecha.hasta : mesActual;
  list.classList.toggle("anima", claveLista!==ultimaClaveLista);
  ultimaClaveLista=claveLista;
  renderTxListaLazy(show);
}
async function borrarMov(id, btn, ymVisto){
  const m=movs.find(x=>x.id===id);
  // Un cambio de moneda son DOS movimientos ligados (los pesos que salen y los dólares que
  // entran). Borrar uno solo deja la mitad huérfana y descuadra el balance para siempre, así
  // que se borran juntos y se avisa antes.
  if(m && esPataDeCambio(m)){
    const info=leerCambio(patasDelCambio(m.cambioId, movs));
    const detalle = info
      ? `${fmtS(info.montoARS)} ↔ USD ${fmtNum2(info.montoUSD)}${info.tc?` (a ${fmtS(info.tc)} por dólar)`:""}`
      : "las dos patas";
    if(!await mostrarConfirm(`Este movimiento es la mitad de un cambio de moneda.\n\n${detalle}\n\nSe eliminan las dos mitades juntas: borrar una sola dejaría el balance descuadrado.`,
      {titulo:"Eliminar el cambio", textoOk:"Eliminar las dos", peligroso:true})) return;
    // Si esta compra se había guardado al fondo (ver crearDepositoAhorroUSD), ese depósito no
    // comparte cambioId con las dos patas — sin este filtro extra quedaría huérfano, sumando
    // para siempre a un Fondo USD de un cambio que ya no existe.
    eliminarConDeshacer("mov", x=>x.cambioId===m.cambioId || x.origenCambioId===m.cambioId, "Cambio de moneda eliminado");
    renderMovs();
    return;
  }
  // Un gasto o ingreso frecuente es UN registro que se repite todos los meses: eliminarlo desde un mes se llevaría también los anteriores. Misma regla que en las tarjetas
  // (ver eliminarFrecuente): se da de baja desde el mes que mirás y el historial se mantiene.
  if(m && m.frecuente){
    return eliminarFrecuente("mov", m, ymVisto);
  }
  // Confirmación con doble toque para movimientos normales
  if(btn && btn.dataset.confirm!=="1"){
    btn.dataset.confirm="1";
    btn.style.color="var(--danger)";
    btn.style.fontWeight="bold";
    btn.textContent="?";
    setTimeout(()=>{
      if(btn){btn.dataset.confirm="0";btn.style.color="";btn.style.fontWeight="";btn.textContent="×";}
    },2500);
    return;
  }
  // Una venta cargada con "Sale de mis ahorros" lleva un retiro del fondo ligado: se van juntos para no dejar el fondo descuadrado.
  const ligados=movs.some(x=>x.origenInvId===id || x.origenIngresoId===id);
  const conDevolucion=movs.some(x=>x.devolucionDeId===id);   // el ingreso de "Cobrar" de un gasto recuperable se va con su gasto
  eliminarConDeshacer("mov", x=>x.id===id || x.origenInvId===id || x.origenIngresoId===id || x.devolucionDeId===id, ligados ? "Eliminado junto con su movimiento del fondo" : conDevolucion ? "Gasto eliminado junto con su devolución" : "Movimiento eliminado");
  renderMovs();
}
// ── Eliminar algo FRECUENTE (gasto, ingreso o tarjeta): una sola regla para los tres ──
// Un frecuente es UN registro que se repite todos los meses. Eliminarlo "desde un mes" se llevaba también los meses anteriores y el historial quedaba distinto. Por eso:
//  · se ofrece darlo de baja DESDE el mes que estás viendo (`mesFin` = el mes anterior): los meses anteriores se mantienen;
//  · «Eliminar todo…» queda como segunda opción, con otra confirmación;
//  · si estás mirando su primer mes no hay historial que cuidar: se elimina directo.
// Todo va a la papelera (30 días) y al aviso «Deshacer». `kind`: "mov" (gasto o ingreso) o "tc" (tarjeta).
async function eliminarFrecuente(kind, item, ymVisto){
  const esTc=kind==="tc";
  const ym=/^\d{4}-\d{2}$/.test(String(ymVisto||"")) ? ymVisto : ((typeof mesActual==="string" && mesActual) ? mesActual : currentYM());
  const nombre=esTc ? "gasto frecuente con tarjeta" : nombreFrecuente(item);
  const Nombre=nombre.charAt(0).toUpperCase()+nombre.slice(1);
  const desc=item.desc || item.cat || "";
  const usd=item.moneda==="USD";
  const importe=esTc ? item.total : item.importe;
  const detalle=importe>0 ? ` (${usd ? "USD "+fmtNum2(usd && !esTc && item.importeOrig ? item.importeOrig : importe) : fmt(importe)} por mes)` : "";
  const sujeto=desc ? `«${desc}»` : `Este ${nombre}`;
  const id=item.id;
  const refrescar=()=>{
    renderMovs();
    if(esTc && document.getElementById("page-tc") && document.getElementById("page-tc").classList.contains("active")) renderTarjetas();
  };
  const borrarTodo=async (msg)=>{
    if(!await mostrarConfirm(msg, {textoOk:"Eliminar todo", peligroso:true})) return;
    eliminarConDeshacer(kind, x=>x.id===id, `${Nombre} eliminado`);
    refrescar();
  };
  if(!item.mesInicio || ym<=item.mesInicio){
    return borrarTodo(`¿Eliminar ${sujeto}, ${nombre}${detalle}?`);
  }
  const baja=await mostrarConfirm(`${sujeto} es un ${nombre} mensual${detalle}.\n\n¿Querés darlo de baja desde ${mesLbl(ym)}? Los meses anteriores se mantienen en tu historial.`,
    {textoOk:"Dar de baja", textoCancelar:"Eliminar todo…"});
  if(baja){
    const revertir=capturarCampos([item], ["mesFin"]);
    item.mesFin=addMonths(ym,-1);
    save();
    ofrecerDeshacerCambio(`${Nombre} dado de baja desde ${mesLbl(ym)} ✓`, revertir);
    refrescar();
    return;
  }
  return borrarTodo(`⚠️ Vas a eliminar ${sujeto} con todos sus meses, incluido el historial anterior a ${mesLbl(ym)}. ¿Confirmás?`);
}

// Borrar una compra con tarjeta. Si es un gasto frecuente ver eliminarFrecuente; una compra en cuotas es un solo hecho: se avisa que se va entera y de qué meses a qué meses.
async function confirmarBorrarTc(id, ymVisto){
  const t=tcs.find(x=>x.id===id);
  if(!t) return;
  if(t.frecuente) return eliminarFrecuente("tc", t, ymVisto);
  const moneda=t.moneda==="USD" ? "USD " : "";
  const monto=t.moneda==="USD" ? fmtNum2(t.total) : fmt(t.total);
  const refrescar=()=>{
    renderMovs();
    if(document.getElementById("page-tc")&&document.getElementById("page-tc").classList.contains("active")) renderTarjetas();
  };
  const cuotas=Math.max(1, t.cuotasTotal||1);
  if(cuotas>1 && t.mesInicio){
    if(!await mostrarConfirm(`"${t.desc}" es ${t.beneficio ? "un beneficio" : "una compra"} en ${cuotas} cuotas (${moneda}${monto}), de ${mesLbl(t.mesInicio)} a ${mesLbl(addMonths(t.mesInicio, cuotas-1))}.\n\nSe elimina ${t.beneficio ? "entero" : "la compra entera"}, también las cuotas de los meses anteriores. ¿Confirmás?`, {textoOk:"Eliminar todo", peligroso:true})) return;
    eliminarConDeshacer("tc", x=>x.id===id, t.beneficio ? "Beneficio eliminado" : "Compra con tarjeta eliminada");
    refrescar();
    return;
  }
  if(await mostrarConfirm(`¿Eliminar "${t.desc}" (${cuotas} ${cuotas===1?"cuota":"cuotas"}, ${moneda}${monto})?`, {textoOk:"Eliminar", peligroso:true})){
    eliminarConDeshacer("tc", x=>x.id===id, t.beneficio ? "Beneficio eliminado" : "Compra con tarjeta eliminada");
    refrescar();
  }
}

// Calcula el balance acumulado de TODOS los meses estrictamente anteriores al mes ymActual.
// Las tarjetas NO se incluyen porque no afectan el saldo (se pagan al cargar el resumen).
function getArrastre(ymActual){
  // El arrastre se acumula desde enero del año del mes actual hasta el mes anterior.
  // Cada 1° de enero se reinicia a 0.
  let acum=0;
  const yrActual=String(ymActual).slice(0,4);
  movs.forEach(m=>{
    const ym=String(m.fecha||"").slice(0,7);
    if(!ym||ym>=ymActual) return;
    // Solo movimientos del mismo año
    if(ym.slice(0,4)!==yrActual) return;
    // Misma regla que el balance del mes: guardar plata no es gastarla, y las inversiones no son
    // ingreso ni gasto. Antes sumaba los rescates y restaba las suscripciones enteros, así que el
    // arrastre subía y bajaba con cada rotación sin que hubiera cambiado nada.
    if(esIngreso(m)) acum+=m.importe;
    else if(esConsumo(m)) acum-=m.importe;
  });
  // Y aparte, el resultado de las inversiones de esos meses: lo único que sí movió el patrimonio.
  acum += gananciaInvEntre(yrActual+"-01", addMonths(ymActual,-1)).ars;
  return Math.round(acum*100)/100;
}

