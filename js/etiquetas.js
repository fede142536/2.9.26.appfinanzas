// ═══════════════════════════════════════════
// CUÁNTO SUMÓ CADA ETIQUETA
// ═══════════════════════════════════════════
// Una etiqueta es un #algo escrito en la nota (o en la descripción de una compra con tarjeta). Cruza las categorías: #vacaciones suma la nafta, la comida y los peajes.
// Cuenta la compra entera el día que la hiciste, aunque se pague en cuotas, y un gasto fijo una vez por cada mes que ya pasó.
const claveEtiqueta=t=>String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();   // #Córdoba y #cordoba son la misma

// Pura salvo por los helpers de frecuentes. Devuelve [{clave, nombre, ars, usd, entroArs, entroUsd, devuelven, desde, hasta, cats:[{cat,ars}], items:[…]}], lo más reciente primero.
function totalesPorEtiqueta(lista, tarjetas, hoyYM){
  const mapa=new Map();
  const sumar=(tags, it)=>tags.forEach(t=>{
    const k=claveEtiqueta(t); let e=mapa.get(k);
    if(!e) mapa.set(k, e={clave:k, nombre:t, ars:0, usd:0, entroArs:0, entroUsd:0, devuelven:0, desde:it.fecha, hasta:it.fecha, cats:new Map(), items:[]});
    if(it.signo<0){ if(it.moneda==="USD") e.usd+=it.monto; else { e.ars+=it.monto; e.cats.set(it.cat,(e.cats.get(it.cat)||0)+it.monto); } }
    if(it.signo>0){ if(it.moneda==="USD") e.entroUsd+=it.monto; else e.entroArs+=it.monto; }
    e.devuelven+=it.devuelven||0;
    if(it.fecha<e.desde) e.desde=it.fecha; if(it.fecha>e.hasta) e.hasta=it.fecha;
    e.items.push(it);
  });
  const meses=(m,activo)=>{ const out=[]; for(let ym=m.mesInicio||String(m.fecha||"").slice(0,7); ym && ym<=hoyYM && out.length<600; ym=addMonths(ym,1)) if(activo(ym)) out.push(ym); return out; };
  (lista||[]).forEach(m=>{
    const tags=extraerTags(m.nota); if(!tags.length) return;
    const usd=m.tipo==="Inversion" ? m.importeUSD>0 && !(m.importe>0) : m.moneda==="USD";
    const b={id:m.id, tc:false, moneda:usd?"USD":"ARS", cat:m.cat||"Sin categoría", texto:m.nota, signo:esConsumo(m) ? -1 : m.tipo==="Ingreso" ? 1 : 0};   // apartar plata o invertirla no es gastarla: se lista, pero no suma
    if(m.frecuente) meses(m, ym=>gastoFrecActivoEnMes(m,ym)).forEach(ym=>sumar(tags,{...b, monto:getGastoFrecMontoEnMes(m,ym), fecha:ym===String(m.fecha||"").slice(0,7) ? String(m.fecha).slice(0,10) : ym+"-01"}));
    else if(m.fecha) sumar(tags,{...b, monto:(m.tipo==="Inversion" ? (usd ? m.importeUSD : m.importe) : usd ? m.importeOrig : m.importe)||0, fecha:String(m.fecha).slice(0,10), devuelven:!usd && b.signo<0 ? m.recuperable||0 : 0});
  });
  (tarjetas||[]).forEach(t=>{
    const tags=extraerTags(`${t.desc||""} ${t.nota||""}`); if(!tags.length) return;
    const b={id:t.id, tc:true, moneda:t.moneda==="USD"?"USD":"ARS", cat:t.cat||"Sin categoría", texto:t.desc||t.nota, signo:-1};
    if(t.frecuente) meses(t, ym=>getCuotaEnMes(t,ym)>0).forEach(ym=>sumar(tags,{...b, monto:getMontoEnMes(t,ym), fecha:ym+"-01"}));
    else sumar(tags,{...b, monto:(esBeneficioTc(t) ? -1 : 1)*(t.total||0), fecha:String(t.fecha||(t.mesInicio+"-01")).slice(0,10)});
  });
  const r2=x=>Math.round(x*100)/100;
  return [...mapa.values()].map(e=>({...e, ars:r2(e.ars), usd:r2(e.usd), entroArs:r2(e.entroArs), entroUsd:r2(e.entroUsd), devuelven:r2(e.devuelven),
    cats:[...e.cats].map(([cat,ars])=>({cat, ars:r2(ars)})).sort((a,b)=>b.ars-a.ars), items:e.items.sort((a,b)=>b.fecha.localeCompare(a.fecha))})).sort((a,b)=>b.hasta.localeCompare(a.hasta) || b.ars-a.ars);
}

let etiquetaAbierta=null;
function abrirEtiquetas(tag){
  document.querySelectorAll(".modal-overlay.open").forEach(o=>o.classList.remove("open"));
  etiquetaAbierta=tag ? claveEtiqueta(tag) : null; renderEtiquetas();
  document.getElementById("modal-etiquetas").classList.add("open");
}
function cerrarEtiquetas(){ document.getElementById("modal-etiquetas").classList.remove("open"); }
function verEtiqueta(k){ etiquetaAbierta=k||null; renderEtiquetas(); const m=document.querySelector("#modal-etiquetas .modal"); if(m) m.scrollTop=0; }
function verDeEtiqueta(id, tc){ cerrarEtiquetas(); if(tc) openEditTcModal(id); else openEditModal(id); }
const etqPlata=(ars,usd)=>[ars||!usd ? fmtS(ars) : "", usd ? `USD ${fmtNum2(usd)}` : ""].filter(Boolean).join(" + ");
const etqFecha=f=>f.split("-").reverse().join("/");
function renderEtiquetas(){
  const body=document.getElementById("etiquetas-body"), tit=document.getElementById("etiquetas-title"); if(!body) return;
  const todas=totalesPorEtiqueta(movs, tcs, currentYM()), e=etiquetaAbierta && todas.find(x=>x.clave===etiquetaAbierta);
  if(tit) tit.textContent=e ? "#"+e.nombre : "Etiquetas";
  const pie=volver=>`<div class="concil-pie">${volver?`<button type="button" class="btn-sm" onclick="verEtiqueta()">Todas las etiquetas</button>`:""}<button type="button" class="btn-sm" onclick="cerrarEtiquetas()">Cerrar</button></div>`;
  if(!todas.length){
    body.innerHTML=`<p class="txt-sm" style="line-height:1.5">Escribí <strong>#vacaciones</strong> o <strong>#auto</strong> en la nota de un movimiento y acá vas a ver cuánto sumó en total, aunque mezcle nafta, comida y peajes.</p>${pie()}`; return;
  }
  if(!e){
    body.innerHTML=`<p class="txt-xs txt-muted" style="margin:0 2px 8px">Lo que gastaste en cada una, desde siempre.</p>`+todas.map(x=>`<button type="button" class="etq-fila" onclick="verEtiqueta('${escapeHtml(x.clave)}')">
      <span class="etq-info"><span class="etq-n">#${escapeHtml(x.nombre)}</span><span class="etq-s">${x.items.length} ${x.items.length===1?"movimiento":"movimientos"} · ${x.desde===x.hasta ? etqFecha(x.desde) : `${etqFecha(x.desde)} al ${etqFecha(x.hasta)}`}</span></span><strong class="num">${etqPlata(x.ars,x.usd)}</strong></button>`).join("")+pie();
    return;
  }
  const max=Math.max(1,...e.cats.map(c=>c.ars)), TOPE=60;
  body.innerHTML=`<div class="etq-total"><span>Gastaste</span><strong class="num">${etqPlata(e.ars,e.usd)}</strong><span>${e.desde===e.hasta ? etqFecha(e.desde) : `${etqFecha(e.desde)} al ${etqFecha(e.hasta)}`}</span></div>
    ${e.entroArs||e.entroUsd?`<p class="txt-sm" style="margin:8px 2px 0">Además entraron <strong>${etqPlata(e.entroArs,e.entroUsd)}</strong> con esta etiqueta.</p>`:""}
    ${e.devuelven?`<p class="txt-sm" style="margin:8px 2px 0">De eso, <strong>${fmtS(e.devuelven)}</strong> lo marcaste como recuperable.</p>`:""}
    ${e.cats.length>1?`<div class="concil-sec">En qué</div>${e.cats.map(c=>`<div class="etq-cat"><span>${escapeHtml(getIcon(c.cat,""))} ${escapeHtml(c.cat)}</span><i><b style="width:${Math.max(2,Math.round(c.ars/max*100))}%"></b></i><strong class="num">${fmtS(c.ars)}</strong></div>`).join("")}`:""}
    <div class="concil-sec">Movimientos</div>${e.items.slice(0,TOPE).map(i=>`<button type="button" class="etq-fila" onclick="verDeEtiqueta(${Number(i.id)},${i.tc?"true":"false"})"><span class="etq-info"><span class="etq-n">${escapeHtml(i.texto||i.cat)}</span><span class="etq-s">${etqFecha(i.fecha)} · ${escapeHtml(i.cat)}${i.signo?"":" · no suma: es ahorro o inversión"}</span></span>
      <strong class="num${i.signo>0?" pos":""}">${i.signo>0?"+":""}${i.moneda==="USD"?`USD ${fmtNum2(i.monto)}`:fmtS(i.monto)}</strong></button>`).join("")}
    ${e.items.length>TOPE?`<p class="txt-xs txt-muted" style="margin:8px 2px">Se muestran los ${TOPE} más recientes; el total cuenta los ${e.items.length}.</p>`:""}${pie(true)}`;
}
