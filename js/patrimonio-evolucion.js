// ═══════════════════════════════════════════
// EVOLUCIÓN DEL PATRIMONIO
// ═══════════════════════════════════════════
// Cuánto tenías al final de cada mes, separado en cuentas, fondos de ahorro, inversiones y dólares, para ver si vas para arriba.
// Se reconstruye con tus movimientos, con la misma cuenta del patrimonio de hoy (ver calcularPatrimonio):
//   · Cuentas: el saldo de hoy menos todo lo que pasó en cada cuenta después de ese mes.
//   · Fondos e inversiones: lo aportado / lo que seguía invertido a esa fecha (no se conocen los precios de entonces, así que NO incluye subas ni bajas del mercado).
//   · Dólares: se pasan a pesos con el dólar que usa el patrimonio de hoy, igual para todos los meses (así una suba del dólar no parece ahorro).
// Todos los meses usan el mismo criterio, por eso se pueden comparar entre sí; el número de hoy de «Tu patrimonio» puede diferir porque usa precios actuales.

const PAT_EVOL_COLORES=[["cuentas","Lo que tenés a mano","var(--accent)"],["fondos","Fondos de ahorro","var(--save)"],["inversiones","Inversiones","var(--invest)"],["dolares","Dólares","var(--warning-solid)"]];

// Pura. `lista`: movimientos ya expandidos hasta hoy. `cuentasHoy`: [{cuenta, saldo}] (saldo de hoy). Devuelve [{ym, total, cuentas, fondos, inversiones, dolares}] en pesos.
function evolucionPatrimonio({lista, cuentasHoy, hoy, desdeYM, dolar, balances}){
  const r2=x=>Math.round((x||0)*100)/100, out=[];
  const hastaYM=String(hoy).slice(0,7);
  const fechaDe=m=>String(m && m.fecha || "").slice(0,10);
  for(let ym=desdeYM; ym<=hastaYM; ym=addMonths(ym,1)){
    const fin=ym===hastaYM ? hoy : `${ym}-31`;
    const hasta=lista.filter(m=>fechaDe(m) && fechaDe(m)<=fin);
    const despues=lista.filter(m=>fechaDe(m)>fin && fechaDe(m)<=hoy);
    const cuentas=(cuentasHoy||[]).map(c=>({cuenta:c.cuenta, saldo:c.saldo-despues.reduce((s,m)=>s+flujoDeCuenta(m,c.cuenta),0)}));
    const p=calcularPatrimonio({lista:hasta, cuentas, sinSaldo:[], vals:{}, precios:{}, splits:{}, hoy:fin>hoy?hoy:fin, dolar});
    const pesos=x=>x.ars+(dolar>0 ? Math.max(0,x.usd)*dolar : 0);
    const P=p.partes;
    const pt={ym, cuentas:r2(pesos(P.cuentas)), fondos:r2(pesos(P.fondos)), inversiones:r2(pesos(P.inversiones)), dolares:r2(pesos(P.dolares))};
    if(balances && typeof balances[ym]==="number") pt.cuentas=r2(balances[ym]);   // modo «Mi balance»: lo que tenés a mano es el balance de ese mes
    pt.total=r2(pt.cuentas+pt.fondos+pt.inversiones+pt.dolares);
    out.push(pt);
  }
  return out;
}

let patEvolMeses=12, patEvolSel=null;
function abrirPatrimonioEvolucion(){
  patEvolSel=null;
  renderPatrimonioEvolucion();
  document.getElementById("modal-pat-evol").classList.add("open");
}
function cerrarPatrimonioEvolucion(){ document.getElementById("modal-pat-evol").classList.remove("open"); }
function patEvolVer(n){ patEvolMeses=n; patEvolSel=null; renderPatrimonioEvolucion(); }
function patEvolElegir(ym){ patEvolSel=ym; renderPatrimonioEvolucion(); }

function puntosEvolucionPatrimonio(){
  const hoy=hoyLocal(), actual=currentYM();
  const primero=movs.map(m=>String(m.fecha||"").slice(0,7)).filter(x=>/^\d{4}-\d{2}$/.test(x)).sort()[0]||actual;
  const tope=addMonths(actual, -(patEvolMeses-1));
  const desde=primero>tope ? primero : tope;
  const modo=leerModoPatrimonio();
  const {cuentas}=modo==="balance" ? {cuentas:[]} : cuentasParaPatrimonio();
  const dolar=leerDolarPatrimonio();
  const balances={};
  if(modo==="balance") for(let ym=desde; ym<=actual; ym=addMonths(ym,1)) balances[ym]=balanceDelMesParaPatrimonio(ym);
  // La lista expandida arranca antes del primer mes mostrado: los movimientos anteriores cuentan para fondos e inversiones.
  return {puntos:evolucionPatrimonio({lista:movsDesdeMes(primero), cuentasHoy:cuentas, hoy, desdeYM:desde, dolar:dolar?dolar.valor:null, balances:modo==="balance"?balances:null}), dolar, modo};
}

function renderPatrimonioEvolucion(){
  const body=document.getElementById("pat-evol-body"); if(!body) return;
  let r; try{ r=puntosEvolucionPatrimonio(); }catch(e){ r=null; }
  if(!r || r.puntos.length<2 || r.puntos.every(p=>p.total===0)){
    body.innerHTML=`<p class="txt-sm txt-muted">Todavía no hay suficiente historia para mostrar la evolución. Cargá el saldo de tus cuentas (Dashboard › Saldo por cuenta) y seguí cargando movimientos: se va armando mes a mes.</p>
      <div class="concil-pie"><button type="button" class="btn-sm" onclick="cerrarPatrimonioEvolucion()">Cerrar</button></div>`;
    return;
  }
  const pts=r.puntos, sel=pts.find(p=>p.ym===patEvolSel)||pts[pts.length-1];
  const W=360, H=170, padB=22, padT=8, bw=Math.min(26, (W-16)/pts.length-4);
  const pos=p=>PAT_EVOL_COLORES.reduce((s,[k])=>s+Math.max(0,p[k]),0), neg=p=>PAT_EVOL_COLORES.reduce((s,[k])=>s+Math.min(0,p[k]),0);
  const max=Math.max(...pts.map(pos),1), min=Math.min(...pts.map(neg),0);
  const alto=H-padB-padT, esc=alto/(max-min), y0=padT+max*esc;
  const x=i=>8+(i+0.5)*((W-16)/pts.length);
  const barras=pts.map((p,i)=>{
    let yPos=y0, yNeg=y0, g="";
    PAT_EVOL_COLORES.forEach(([k,,col])=>{
      const v=p[k]; if(Math.abs(v)<0.5) return;
      const h=Math.abs(v)*esc;
      if(v>0){ yPos-=h; g+=`<rect x="${x(i)-bw/2}" y="${yPos}" width="${bw}" height="${Math.max(h-1,0.5)}" fill="${col}" rx="2"/>`; }
      else { g+=`<rect x="${x(i)-bw/2}" y="${yNeg}" width="${bw}" height="${Math.max(h-1,0.5)}" fill="${col}" rx="2"/>`; yNeg+=h; }
    });
    const lbl=(i%Math.ceil(pts.length/6)===0||i===pts.length-1) ? `<text x="${x(i)}" y="${H-6}" text-anchor="middle" font-size="9" fill="var(--muted)">${escapeHtml(mesLbl(p.ym).split(" ")[0].slice(0,3))} ${escapeHtml(p.ym.slice(2,4))}</text>` : "";
    const marca=p.ym===sel.ym ? `<rect x="${x(i)-bw/2-3}" y="${padT-4}" width="${bw+6}" height="${H-padB-padT+8}" fill="none" stroke="var(--text)" stroke-width="1.5" rx="4"/>` : "";
    return `<g role="button" tabindex="0" aria-label="${escapeHtml(mesLbl(p.ym))}: ${escapeHtml(fmtS(p.total))}" onclick="patEvolElegir('${p.ym}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();patEvolElegir('${p.ym}');}">
      <rect x="${x(i)-(W-16)/pts.length/2}" y="0" width="${(W-16)/pts.length}" height="${H-padB}" fill="transparent"/>${marca}${g}${lbl}</g>`;
  }).join("");
  const leyenda=PAT_EVOL_COLORES.map(([,t,c])=>`<span class="pe-ley"><i style="background:${c}"></i>${t}</span>`).join("");
  const det=PAT_EVOL_COLORES.map(([k,t,c])=>`<div class="pe-det"><span><i style="background:${c}"></i>${t}</span><strong class="num">${fmtS(sel[k])}</strong></div>`).join("");
  const filas=pts.slice().reverse().map((p,i,a)=>{
    const ant=a[i+1], d=ant ? p.total-ant.total : null;
    return `<div class="pe-fila"><span>${escapeHtml(mesLbl(p.ym))}</span><span class="num">${fmtS(p.total)}</span><span class="pe-delta ${d===null?"":d>=0?"sube":"baja"}">${d===null?"":(d>=0?"+":"−")+fmtS(Math.abs(d))}</span></div>`;
  }).join("");
  const primero=pts[0], ult=pts[pts.length-1], dif=ult.total-primero.total;
  body.innerHTML=`<p class="txt-xs txt-muted" style="margin:0 2px 8px;line-height:1.45">Desde ${escapeHtml(mesLbl(primero.ym))} tu patrimonio ${dif>=0?"subió":"bajó"} <strong style="color:${dif>=0?"var(--success)":"var(--danger)"}">${fmtS(Math.abs(dif))}</strong>. Tocá un mes para ver de qué está hecho.</p>
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="Patrimonio mes a mes, en barras apiladas">${barras}<line x1="8" x2="${W-8}" y1="${y0}" y2="${y0}" stroke="var(--border)"/></svg>
    <div class="pe-leyenda">${leyenda}</div>
    <div class="pe-sel"><div class="pe-sel-t">${escapeHtml(mesLbl(sel.ym))} · <strong class="num">${fmtS(sel.total)}</strong></div>${det}</div>
    <div class="pe-ver"><button type="button" class="btn-sm" ${patEvolMeses===12?"disabled":""} onclick="patEvolVer(12)">Últimos 12 meses</button> <button type="button" class="btn-sm" ${patEvolMeses===36?"disabled":""} onclick="patEvolVer(36)">Hasta 3 años</button></div>
    <div class="cf-sec">Mes a mes</div>${filas}
    <p class="txt-xs txt-muted" style="margin:10px 2px 0;line-height:1.45">Fondos e inversiones van a lo aportado o invertido en cada fecha (no se conocen los precios de entonces), y los dólares al ${r.dolar?`dólar de hoy (${escapeHtml(fmtS(r.dolar.valor))})`:"dólar que elijas en «Tu patrimonio» (sin dólar cargado no se suman)"}. ${r.modo==="balance"?"Lo que tenés a mano es el balance de cada mes, como lo ves en Movimientos (suma lo que te quedó del mes anterior si lo cargás como «Resto mes pasado»).":"Solo cuentan las cuentas con saldo cargado."}</p>
    <div class="concil-pie"><button type="button" class="btn-sm" onclick="cerrarPatrimonioEvolucion()">Cerrar</button></div>`;
}
