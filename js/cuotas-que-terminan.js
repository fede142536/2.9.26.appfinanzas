// ═══════════════════════════════════════════
// CUOTAS QUE TERMINAN
// ═══════════════════════════════════════════
// Mirando hacia adelante: cuánto pagás por mes en cuotas de tarjeta, qué compra termina cuándo y cuánta plata se libera. Sirve para saber en qué mes te queda más aire para invertir.
// Cuenta las compras en cuotas y los gastos fijos de tarjeta que tienen fecha de baja (los fijos sin fecha de baja no terminan nunca y no entran). Pesos y dólares van por separado.

const CUOTAS_FIN_MESES=18;   // hasta cuántos meses hacia adelante se mira

// Pura. {meses:[{ym, ars, usd, terminan:[{desc, tarjeta, moneda, monto, cuotas, fijo}]}]} desde `desdeYM` (incluido). Solo hasta el último mes con alguna cuota.
function cuotasQueTerminan(lista, desdeYM, cantidad){
  const n=cantidad||CUOTAS_FIN_MESES, meses=[];
  const r2=x=>Math.round(x*100)/100;
  const validas=(lista||[]).filter(t=>t && (t.frecuente ? !!t.mesFin : (t.cuotasTotal||0)>1));
  for(let i=0;i<n;i++){
    const ym=addMonths(desdeYM, i);
    let ars=0, usd=0; const terminan=[];
    validas.forEach(t=>{
      const c=getCuotaEnMes(t, ym);
      if(!c) return;
      const monto=getMontoEnMes(t, ym);
      if(t.moneda==="USD") usd+=monto; else ars+=monto;
      const ultimo=t.frecuente ? t.mesFin===ym : c===t.cuotasTotal;
      if(ultimo && !esBeneficioTc(t)) terminan.push({desc:t.desc||t.cat||"Compra", tarjeta:getTarjetaEnMes(t, ym), moneda:t.moneda||"ARS", monto, cuotas:t.frecuente?null:t.cuotasTotal, fijo:!!t.frecuente});
    });
    meses.push({ym, ars:r2(ars), usd:r2(usd), terminan});
  }
  // se corta después del último mes con cuotas (no sirve mostrar meses vacíos al final)
  let ult=-1; meses.forEach((m,i)=>{ if(m.ars>0||m.usd>0||m.terminan.length) ult=i; });
  return {meses:meses.slice(0, ult+1)};
}

const montoCuotaTxt=(ars, usd)=>[ars>0?fmtS(ars):"", usd>0?`USD ${fmtNum2(usd)}`:""].filter(Boolean).join(" + ")||"—";

function abrirCuotasFin(){
  renderCuotasFin();
  document.getElementById("modal-cuotas-fin").classList.add("open");
}
function cerrarCuotasFin(){ document.getElementById("modal-cuotas-fin").classList.remove("open"); }
function renderCuotasFin(){
  const body=document.getElementById("cuotas-fin-body"); if(!body) return;
  const {meses}=cuotasQueTerminan(tcs, currentYM());
  if(!meses.length){ body.innerHTML=`<p class="txt-sm">No tenés cuotas pendientes: todo lo que cargaste con tarjeta ya está pago o es un gasto fijo sin fecha de baja.</p>`; return; }
  const max=Math.max(...meses.map(m=>m.ars), 1);
  const actual=meses[0];
  const ultimoMes=meses[meses.length-1].ym;
  const barras=meses.map((m,i)=>{
    const ant=i>0?meses[i-1]:null;
    const baja=ant && m.ars<ant.ars ? ant.ars-m.ars : 0;
    return `<div class="cf-fila"><span class="cf-mes">${escapeHtml(mesLbl(m.ym).replace(/ \d{4}$/,m=>" '"+m.slice(3)))}</span>
      <span class="cf-barra"><i style="width:${Math.max(2, Math.round(m.ars/max*100))}%"></i></span><span class="cf-monto num">${escapeHtml(montoCuotaTxt(m.ars, m.usd))}</span>
      ${baja>0?`<span class="cf-baja">−${escapeHtml(fmtS(baja))}</span>`:""}</div>`;
  }).join("");
  const fin=meses.filter(m=>m.terminan.length).map(m=>`<div class="cf-fin"><div class="cf-fin-t">${escapeHtml(mesLbl(m.ym))}</div>
    ${m.terminan.map(t=>`<div class="cf-fin-i"><span>${escapeHtml(t.desc)} <span class="txt-muted">· ${escapeHtml(t.tarjeta||"")}${t.fijo?" · fijo hasta este mes":` · ${t.cuotas}/${t.cuotas}`}</span></span><strong>${t.moneda==="USD"?`USD ${fmtNum2(t.monto)}`:fmtS(t.monto)}/mes</strong></div>`).join("")}
    <div class="cf-fin-l">A partir del mes siguiente se liberan ${escapeHtml(montoCuotaTxt(m.terminan.filter(t=>t.moneda!=="USD").reduce((s,t)=>s+t.monto,0), m.terminan.filter(t=>t.moneda==="USD").reduce((s,t)=>s+t.monto,0)))} por mes.</div></div>`).join("");
  body.innerHTML=`<p class="txt-xs txt-muted" style="margin:0 2px 10px;line-height:1.45">Este mes pagás <strong>${escapeHtml(montoCuotaTxt(actual.ars, actual.usd))}</strong> en cuotas. La última termina en <strong>${escapeHtml(mesLbl(ultimoMes))}</strong>.</p>
    <div class="cf-sec">Cuánto pagás por mes en cuotas</div>${barras}
    ${fin?`<div class="cf-sec">Qué termina y cuándo</div>${fin}`:""}
    <div class="concil-pie"><button type="button" class="btn-sm" onclick="cerrarCuotasFin()">Cerrar</button></div>`;
}
