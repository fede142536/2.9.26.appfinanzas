// ═══════════════════════════════════════════
// COMPRA DE DÓLARES MEP PENDIENTE DE LIQUIDAR
// ═══════════════════════════════════════════
// Comprar dólares por MEP no es instantáneo: hoy pagás los pesos y los dólares te llegan al día siguiente. La compra se carga con los pesos y la casilla «Operación MEP» (queda como
// inversión MEP, ver cambio-moneda.js) y, cuando llegan los dólares, se completa desde el editor: ahí pasa a ser un cambio de moneda.
// Los pesos ya salen del balance desde que cargás la compra (ver resultado-inversiones.js). Lo que faltaba era no olvidarse del segundo paso, así que mientras la compra no tenga
// dólares queda marcada «sin liquidar», con un aviso en Movimientos y un atajo directo al campo de dólares.

// Las compras MEP en pesos a las que todavía no se les cargaron los dólares. Pura. Las más viejas primero.
function mepPendientes(lista){
  return (lista||[]).filter(m=>esCompraMepEditable(m) && !((m.importeUSD||0)>0))
    .sort((a,b)=>String(a.fecha||"").localeCompare(String(b.fecha||"")) || (a.id-b.id));
}
const esMepSinLiquidar=m=>!!m && esCompraMepEditable(m) && !((m.importeUSD||0)>0);

// Resumen para el aviso. `hoy` es "YYYY-MM-DD". Una compra de un día anterior ya debería estar liquidada: se destaca. Pura.
function resumenMepPendiente(lista, hoy){
  const p=mepPendientes(lista);
  const demoradas=p.filter(m=>String(m.fecha||"").slice(0,10)<String(hoy||""));
  return {n:p.length, items:p, totalARS:p.reduce((s,m)=>s+(m.importe||0),0), demoradas:demoradas.length};
}

const fechaCorta=iso=>{ const [y,m,d]=String(iso||"").slice(0,10).split("-"); return d&&m ? `${d}/${m}` : ""; };

function pintarAvisoMep(){
  const el=document.getElementById("mov-mep-aviso");
  if(!el) return;
  const aplica=typeof filtro!=="undefined" && filtro==="Todos" && !filtroFecha;
  const r=aplica ? resumenMepPendiente(movs, hoyLocal()) : {n:0, items:[]};
  if(!r.n){ el.style.display="none"; el.innerHTML=""; return; }
  const filas=r.items.slice(0,3).map(m=>{
    const tarde=String(m.fecha||"").slice(0,10)<hoyLocal();
    return `<div class="cierre-aviso${tarde?" cierre-aviso-tarde":""}"><span>💵 Compra de dólares MEP por <strong>${fmtS(m.importe)}</strong> (${escapeHtml(fechaCorta(m.fecha))}): ${tarde?"ya deberían haber llegado los dólares, cargalos para cerrarla.":"cuando te lleguen los dólares, cargalos acá."}</span>
      <button type="button" class="btn-sm" onclick="cargarDolaresMep(${m.id})">Cargar dólares</button></div>`;
  }).join("");
  const mas=r.n>3 ? `<p class="txt-micro txt-muted" style="margin:4px 2px 0">Y ${r.n-3} más sin liquidar.</p>` : "";
  el.style.display="block";
  el.innerHTML=filas+mas;
}

// Abre la compra en el editor, parada en el campo de dólares recibidos.
function cargarDolaresMep(id){
  openEditModal(id);
  setTimeout(()=>{
    const campo=document.getElementById("edit-mep-usd");
    if(!campo) return;
    campo.scrollIntoView({block:"center"});
    try{ campo.focus(); }catch(e){ /* sin foco */ }
  }, 350);
}
