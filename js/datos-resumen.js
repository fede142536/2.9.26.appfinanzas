// ═══════════════════════════════════════════
// DATOS DEL RESUMEN DE LA TARJETA: fechas, total e impuestos
// ═══════════════════════════════════════════
// Además de las compras, el resumen trae el cierre, el vencimiento, el total y los impuestos y comisiones. Acá se leen de ese mismo texto y se comparan con la app.
// Los impuestos NO se cargan como compras: se suman una sola vez, al pagar el resumen (como «gastos administrativos»).
// Las fechas se guardan donde siempre (vencimientos). El total y los impuestos son plata: van cifrados, como los saldos de las cuentas. Nada se guarda sin que lo toques.

// ── ¿Es un impuesto o una comisión de la tarjeta? ──
// Pura. Lo que cobra la tarjeta, no un comercio. Pagar un impuesto CON la tarjeta (ARBA, la patente, el monotributo) sí es una compra.
const RES_ORGANISMO=/\b(arba|agip|afip|arca|rentas|municip\w*|patentes?|inmobiliario|abl|monotributo|automotor)\b/;
const RES_CARGO=new RegExp([
  "\\b(imp(uesto|to)?\\.?|sellado) (de |a |al |a los |s\\/ ?)?(sellos?|pais)\\b", "^sellos\\b", "\\bimpuesto ley\\b", "\\biva\\b", "\\biibb\\b|\\b(ing\\.?|ingresos) brutos\\b",
  "\\bintereses?\\b|\\bint\\.? (financ|compens|punit|resarc)|\\b(punitorios?|resarcitorios?|compensatorios?)\\b",
  "\\bcomision(es)?\\b|\\bcom\\.? (mant|cuenta|renov|adm|serv)",
  "\\b(cargos?|costo|gastos?) (de |por |del )?(mant\\w*|renov\\w*|emision|envio (de )?resumen|resumen|adm\\w*|gestion de cobranzas?|cobranzas?|mora|servicio de cuenta|cuenta)\\b",
  "\\bmant(enimiento|\\.)? (de |mensual |anual )*(cuenta|cta|tarjeta|servicio de cuenta)\\b", "^renov(acion|\\.)? anual( (de )?tarj\\w*)?$|\\brenov(acion|\\.)? (de (la )?)?tarj\\w*", "\\bseguro\\b.*\\bsaldo\\b"
].join("|"));
function esCargoDeTarjeta(desc){
  const t=sinAcentosMin(desc).replace(/\bi\.v\.a\b\.?/g,"iva");
  if(/\bperc(ep\w*)?\b|\br\.?g\.? ?\d{4}\b/.test(t)) return true;   // percepciones: «IIBB PERCEP-CABA», «DB.RG 5617», «IVA RG 4240»
  return RES_CARGO.test(t) && !RES_ORGANISMO.test(t);
}
// ¿Lo que ya está cargado en la app es ese impuesto? Más amplio: vos lo pudiste llamar «Impuestos Visa».
const esCargoYaCargado=texto=>esCargoDeTarjeta(texto) || /\b(impuestos?|sellos|gastos? (adm|banc)\w*|mantenimiento|cargos?)\b/.test(sinAcentosMin(texto));
// «IIBB PERCEP-CABA 2,00%( 16500,00) 330,00»: el porcentaje y la base no son el importe.
const RES_PORCENTAJE=/\d+(?:[.,]\d+)?\s*%\s*\([^)]*\)|\d+[.,]\d+\s*%/g;
// Pura. Varios bancos listan los impuestos SIN fecha: «Impuesto de sellos $ 1.234,00». Solo vale si el renglón es eso y nada más (no la letra chica).
function cargoSinFecha(linea){
  const l=String(linea||"").replace(RES_PORCENTAJE," "), ms=montosDeLinea(l); if(!ms.length) return null;
  const desc=l.slice(0,ms[0].i).trim(), t=sinAcentosMin(desc), cola=sinAcentosMin(l.slice(ms[0].i)).replace(/u\$s|us\$|usd|ars|[\d.,$()\s−–+-]/g,"");
  if(cola || desc.includes(":") || t.split(" ").length>8 || /^(el|la|los|las|en|de|por|si|se|con|sobre|mas|sub|subtotal|total)\b/.test(t) || !esCargoDeTarjeta(t)) return null;
  const m=ms.find(x=>x.usd)||ms[0]; return {desc, monto:m.valor, usd:m.usd};
}

// ── Leer cierre, vencimiento y total ──
// Los rótulos y los valores pueden venir en el mismo renglón («Vencimiento: 05/01/27») o los rótulos arriba y los valores abajo («CIERRE ACTUAL  VENCIMIENTO ACTUAL  SALDO ACTUAL $»).
const RES_ROTULOS=new RegExp([
  "(?<otro>(?:proximos?|prox\\.?|anterior|siguiente) (?:cierre|vencimiento|vto\\.?)|(?:cierre|vencimiento|vto\\.?) (?:proximo|prox\\.?|anterior|siguiente)|limites? (?:de |para |en )?[a-z]+)",
  "(?<anterior>saldo (?:del (?:mes|periodo|resumen) )?anterior)",
  "(?<minimo>(?:pago|importe) minimo(?: a pagar)?|minimo a pagar)",
  "(?<usd>(?:total|saldo)(?: actual| a pagar| al cierre| total)?(?: en)? ?(?:u\\$s|us\\$|usd|dolares))",
  "(?<total>total a pagar|saldo (?:actual|al cierre|a pagar|total)|total (?:del |de )?(?:este )?resumen|nuevo saldo|importe a pagar|(?:total|saldo)(?: en)? pesos)",
  "(?<vto>\\b(?:fecha de )?(?:vencimiento|vto\\b\\.?)(?: actual| del? (?:resumen|pago))?|\\bvence(?: el)?\\b)",
  "(?<cierre>\\b(?:fecha de )?cierre(?: actual| del? (?:resumen|cuenta|periodo))?|estado de cuenta al\\b|resumen al\\b)"
].join("|"),"g");
// Pura. Las fechas y los montos de un pedazo de texto, en orden. `letras`: lo que queda, para saber si el renglón es solo de valores.
function valoresDeLinea(s, hoyISO){
  const blanco=x=>" ".repeat(x.length), out=[]; let r=String(s||"").replace(RES_PORCENTAJE,blanco).replace(/(\$|u\$s|usd):/gi,"$1 "), fin=0;
  for(const m of r.matchAll(/(?<![\d.,\/$-])\d{1,4}(?=[\s\/.-])/g)){
    if(m.index<fin) continue;
    const t=r.slice(m.index), f=fechaAlPrincipio(t, hoyISO); if(!f) continue;
    const largo=t.length-f.resto.length, x=t.slice(0,largo).replace(/\bde\b/gi,""), sinAnio=(x.match(/\d+/g)||[]).length<(/[a-z]/i.test(x) ? 2 : 3);
    // Sin año («vence 05/01»), la más cercana a hoy: en diciembre, enero es el que viene.
    const iso=!sinAnio ? f.iso : [-1,0,1].map(n=>`${+hoyISO.slice(0,4)+n}${f.iso.slice(4)}`).sort((a,b)=>diasEntreISO(a,hoyISO)-diasEntreISO(b,hoyISO))[0];
    if(diasEntreISO(iso,hoyISO)>1100) continue;
    fin=m.index+largo; out.push({fecha:iso, i:m.index, fin});
  }
  out.forEach(d=>{ r=r.slice(0,d.i)+blanco(r.slice(d.i,d.fin))+r.slice(d.fin); });
  montosDeLinea(r).forEach(x=>out.push({monto:x.valor, usd:x.usd, i:x.i}));
  return {v:out.sort((a,b)=>a.i-b.i), letras:sinAcentosMin(r).replace(/u\$s|us\$|usd|pesos|dolares|ars/g,"").replace(/[^a-z]/g,"")};
}
// Pura. {cierre, vto, total:{ARS,USD}, anterior:{ARS,USD}, pagos:{ARS,USD}, esTarjeta}. Lo que no encuentra queda vacío: mejor nada que un dato equivocado.
function datosDeResumen(texto, hoyISO){
  const ls=String(texto||"").split(/\r?\n/).map(sinAcentosMin).filter(Boolean), c={}, pagos={ARS:0,USD:0};
  const poner=(k,v,peso)=>{ if(v!==undefined && (!c[k] || peso>c[k].peso)) c[k]={v,peso}; };
  const esF=r=>r.k==="cierre" || r.k==="vto" || (r.k==="otro" && !/limite/.test(r.txt));
  ls.forEach((l,n)=>{
    const rot=[...l.matchAll(RES_ROTULOS)].map(m=>({k:Object.keys(m.groups).find(g=>m.groups[g]!==undefined), txt:m[0], i:m.index, fin:m.index+m[0].length, v:[]}));
    if(!rot.length){
      if(/\bsu pago\b/.test(l)) valoresDeLinea(l,hoyISO).v.filter(x=>x.monto).forEach(x=>{ pagos[x.usd || /dolares|u\$s|usd/.test(l) ? "USD" : "ARS"]+=Math.abs(x.monto); });
      return;
    }
    rot.forEach((r,j)=>{ r.v=valoresDeLinea(l.slice(r.fin, rot[j+1] ? rot[j+1].i : undefined), hoyISO).v.filter(x=>esF(r) ? x.fecha : !x.fecha); });
    if(rot.every(r=>!r.v.length)){   // los valores están en los renglones de abajo
      const vals=[];
      for(let j=n+1; j<ls.length && j<=n+4; j++){
        if(ls[j].search(RES_ROTULOS)>=0) break;
        const x=valoresDeLinea(ls[j],hoyISO); if(!x.v.length) continue;
        if(vals.length>=rot.length){ if(rot.length===1 && rot[0].k==="total" && x.v.length===1 && x.v[0].usd && !x.letras) vals.push(x.v[0]); break; }   // el total en dólares, un renglón más abajo
        if(x.letras.length>(fechaAlPrincipio(ls[j],hoyISO) ? 3 : 40)) break;   // ya es un movimiento
        vals.push(...x.v);
      }
      const rF=rot.filter(esF), rM=rot.filter(r=>!esF(r)), vF=vals.filter(x=>x.fecha), vM=vals.filter(x=>!x.fecha);
      if(vF.length>=rF.length) rF.forEach((r,j)=>{ r.v=[vF[j]]; });
      const rU=rM.find(r=>r.k==="usd"), vU=vM.find(x=>x.usd), rP=rU && vU ? rM.filter(r=>r!==rU) : rM, vP=rU && vU ? vM.filter(x=>x!==vU) : vM;
      if(rU && vU) rU.v=[vU];
      if(rP.length===1) rP[0].v=vP; else if(vP.length>=rP.length) rP.forEach((r,j)=>{ r.v=[vP[j]]; }); else if(vP.length && rP[0].k==="total") rP[0].v=[vP[0]];
    }
    rot.forEach(r=>{
      if(!r.v.length) return;
      const peso=/actual|fecha de|a pagar/.test(r.txt) ? 2 : 1, ars=r.v.find(x=>!x.usd), usd=r.v.find(x=>x.usd);
      if(r.k==="cierre" || r.k==="vto") poner(r.k, r.v[0].fecha, peso);
      else if(r.k==="usd") poner("totalUSD", r.v[0].monto, peso);
      else if(r.k==="total" || r.k==="anterior"){ poner(r.k+"ARS", ars && ars.monto, peso); poner(r.k+"USD", usd && usd.monto, peso); }
      else if(r.k==="minimo") poner("minimo", r.v[0].monto, peso);
    });
  });
  const v=k=>c[k] ? c[k].v : undefined, vto=v("vto")||""; let cierre=v("cierre")||"";
  if(vto && cierre && (cierre>vto || diasEntreISO(cierre,vto)>45)) cierre="";   // no puede ser ese cierre
  return {cierre, vto, total:{ARS:v("totalARS"),USD:v("totalUSD")}, anterior:{ARS:v("anteriorARS"),USD:v("anteriorUSD")}, pagos, esTarjeta:c.minimo!==undefined};
}
// Pura. Las hojas de un Excel como texto, para buscar ahí los mismos rótulos. Una fecha de Excel es un número: se convierte si cerca dice cierre o vencimiento.
function textoDeHojas(hojas){
  const out=[]; let antes="";
  (hojas||[]).forEach(h=>h.forEach(f=>{
    const fila=(f||[]).map(c=>String(c)).join(" "), cerca=/cierre|vencim|vto/i.test(fila+" "+antes); antes=fila;
    out.push((f||[]).map(c=>typeof c!=="number" ? String(c==null ? "" : c) : cerca && Number.isInteger(c) && c>40000 && c<60000 ? fechaDeCelda(c,"") : c.toFixed(2).replace(".",",")).filter(x=>x.trim()).join("  "));
  }));
  return out.join("\n");
}

// ── La cuenta ──
const RES_MONEDAS=["ARS","USD"], resTol=mon=>mon==="USD" ? .5 : 5;   // cada cuota se redondea: unos pesos de diferencia no son un faltante
const resR2=n=>Math.round(n*100)/100;
// Pura. Lo que dice el papel en una moneda. `filas` con signo (consumo -1, a favor +1). `completa`: los renglones leídos suman el total del banco, o sea que no quedó nada sin leer.
function cuentaDelBanco(filas, meta, mon){
  const de=filas.filter(f=>f.moneda===mon && !f.nula), esPago=f=>pistaDeTarjeta(f)==="pagotc", ant=(meta.anterior||{})[mon], total=(meta.total||{})[mon];
  const pagos=((meta.pagos||{})[mon]||0)+de.filter(esPago).reduce((s,f)=>s+f.monto,0), previo=ant===undefined ? 0 : resR2(ant-pagos);
  const suma=resR2(de.filter(f=>!esPago(f)).reduce((s,f)=>s-f.signo*f.monto,0));
  return {total, previo, suma, completa:total!==undefined && (Math.abs(total-suma-previo)<1 || Math.abs(total-suma)<1)};
}
// Pura. Los impuestos sin fecha se aceptan con cuidado: fuera el que repite uno ya listado, y todos si el total cierra justo sin ellos (eran del cuadro de arriba o de la letra chica).
function sinCargosDeMas(filas, meta){
  const conFecha=filas.filter(f=>!f.sinFecha), out=filas.filter(f=>!f.sinFecha || !conFecha.some(g=>g.moneda===f.moneda && Math.abs(Math.abs(g.monto)-Math.abs(f.monto))<.01 && esCargoDeTarjeta(g.desc)));
  if(out.length===conFecha.length) return conFecha;
  return RES_MONEDAS.some(mon=>out.some(f=>f.sinFecha && f.moneda===mon) && cuentaDelBanco(conSentido(conFecha,true), meta, mon).completa) ? conFecha : out;
}
// Pura. La app contra el banco: compras cargadas + impuestos = total. `previo`: lo que venía sin pagar del resumen anterior, que el banco suma a este.
function cuadreConBanco(compras, b, mon){
  if(!b || b.total===undefined || b.total===null) return null;
  const dif=resR2(b.total-compras-(b.cargos||0)), conPrevio=Math.abs(b.previo||0)>=1 && Math.abs(dif)>resTol(mon) && Math.abs(dif-b.previo)<=resTol(mon);
  return {dif, conPrevio, ok:conPrevio || Math.abs(dif)<=resTol(mon)};
}
// Pura. De qué mes es el resumen: el de su vencimiento (así los lleva la app). Sin fechas, el siguiente al de la mayoría de las compras.
function mesDelResumen(meta, filas){
  if(meta && meta.vto) return meta.vto.slice(0,7);
  if(meta && meta.cierre) return sumarDiasISO(meta.cierre,10).slice(0,7);
  const f=filas.filter(x=>!x.sinFecha && !(x.cuota && x.cuota.n>1)).map(x=>x.fecha).sort();
  return f.length ? mesPrimeraCuota(f[Math.floor(f.length/2)]) : currentYM();
}

// ── Lo guardado de cada resumen: {"Visa|2027-01|ARS": {total, cargos, previo}} ──
const resClave=(tarjeta, ym, mon)=>`${tarjeta||""}|${ym}|${mon}`;
function normalizarResumenesBanco(o){
  const out={}; if(!o || typeof o!=="object" || Array.isArray(o)) return out;
  Object.keys(o).forEach(k=>{
    const x=o[k], n=v=>typeof v==="number" && isFinite(v) ? resR2(v) : undefined; if(!/\|\d{4}-\d{2}\|(ARS|USD)$/.test(k) || !x || typeof x!=="object") return;
    const r={cargos:Math.max(n(x.cargos)||0,0), previo:n(x.previo)||0}; if(n(x.total)!==undefined) r.total=n(x.total);
    if(r.total!==undefined || r.cargos) out[k]=r;
  });
  return out;
}
function guardarResumenesBanco(){ setSensitiveRaw("fresbanco", JSON.stringify(resumenesBanco)); if(typeof marcarDatosSucios==="function") marcarDatosSucios(); }
const bancoDelResumen=(tarjeta, ym, mon)=>(resumenesBanco||{})[resClave(tarjeta,ym,monedaTc(mon))]||null;
function renombrarResumenesBanco(antes, despues){
  const n={}; Object.keys(resumenesBanco||{}).forEach(k=>{ n[k.startsWith(antes+"|") ? despues+k.slice(antes.length) : k]=resumenesBanco[k]; });
  if(JSON.stringify(n)!==JSON.stringify(resumenesBanco)){ resumenesBanco=n; guardarResumenesBanco(); }
}
// Lo que hay para guardar de la comparación abierta, y si ya está guardado tal cual.
function datosParaGuardar(r){
  const nuevos={}; r.banco.forEach(b=>{ if(b.total!==undefined || b.cargos) nuevos[resClave(r.nombre,r.ym,b.mon)]={cargos:b.cargos, previo:b.previo, ...(b.total!==undefined ? {total:b.total} : {})}; });
  const d=datosResumenTc(leerVencTc(), r.nombre, r.ym), m=comp.meta||{};
  const igual=(!m.cierre || d.cierre===m.cierre) && (!m.vto || d.vto===m.vto) && RES_MONEDAS.every(mon=>{ const k=resClave(r.nombre,r.ym,mon); return !nuevos[k] || JSON.stringify(normalizarResumenesBanco(nuevos)[k])===JSON.stringify((resumenesBanco||{})[k]); });
  return {nuevos, guardado:igual, hay:!!(m.cierre || m.vto || Object.keys(nuevos).length)};
}
function refrescarTarjetas(){ renderTarjetas(); if(typeof pintarFranjaVencimientos==="function") pintarFranjaVencimientos(); if(typeof renderMovs==="function") renderMovs(); }
// Guarda las fechas, el total y los impuestos de ese resumen. No carga ningún movimiento.
function compGuardarDatos(){
  const r=resultadoComparar(), {nuevos}=datosParaGuardar(r), m=comp.meta||{}, antesV=leerVencTc(), antesB=resumenesBanco, d=datosResumenTc(antesV, r.nombre, r.ym);
  if(m.cierre || m.vto) guardarVencTc(conFechasResumen(antesV, r.nombre, r.ym, {cierre:m.cierre||d.cierre, vto:m.vto||d.vto}));
  const quedan={...resumenesBanco}; if(comp.guardadoEn && comp.guardadoEn!==r.ym) RES_MONEDAS.forEach(mon=>{ delete quedan[resClave(r.nombre,comp.guardadoEn,mon)]; });   // te habías equivocado de mes
  resumenesBanco=normalizarResumenesBanco({...quedan, ...nuevos}); guardarResumenesBanco(); comp.guardadoEn=r.ym;
  renderComparar(); refrescarTarjetas();
  showToastAccion(`Guardado en el resumen de ${mesLbl(r.ym)} ✓`, "Deshacer", ()=>{ guardarVencTc(antesV); resumenesBanco=antesB; guardarResumenesBanco(); if(comp && comp.filas) renderComparar(); refrescarTarjetas(); }, DESHACER_MS);
}
// Compras que el banco cobra en ESTE resumen y la app tiene en otro mes (compraste después del cierre): se corre la 1ª cuota.
function compPasarDeMes(){
  const r=resultadoComparar(), antes=r.otroMes.map(x=>({t:x.t, mes:x.t.mesInicio})); if(!antes.length) return;
  r.otroMes.forEach(x=>{ x.t.mesInicio=x.mes; }); save(); renderComparar(); refrescarTarjetas();
  showToastAccion(`${antes.length===1 ? "Pasada" : `${antes.length} pasadas`} a ${mesLbl(r.ym)} ✓`, "Deshacer", ()=>{ antes.forEach(x=>{ const t=tcs.find(y=>y.id===x.t.id); if(t) t.mesInicio=x.mes; }); save(); if(comp && comp.filas) renderComparar(); refrescarTarjetas(); }, DESHACER_MS);
}
function compElegirMes(ym){ comp.ym=ym; comp.mesSeguro=true; renderComparar(); }
function compEsCompra(i){ comp.compras.add(i); renderComparar(); }

// ── Pantallas ──
const nombreDeCargo=d=>String(d||"").replace(/\b(iibb|iva|rg|db|caba|afip|arca|agip)\b/gi, x=>x.toUpperCase());
const resPlata=(n,mon)=>mon==="USD" ? `USD ${fmtNum2(n)}` : fmtS(n);
// El recuadro de arriba de la comparación: qué dice el banco, qué tiene la app y si cierra.
function datosResumenHTML(r){
  const m=comp.meta||{}, g=datosParaGuardar(r); if(!g.hay) return "";
  const meses=[-2,-1,0,1,2].map(n=>addMonths(r.ym,n)), fechas=[m.cierre ? `Cierre ${fmtDiaMes(m.cierre)}` : "", m.vto ? `Vence ${fmtDiaMes(m.vto)}` : ""].filter(Boolean).join(" · ");
  const linea=(t,v,cl="")=>`<div class="comp-banco-l${cl}"><span>${t}</span><span class="num">${v}</span></div>`;
  const cuentas=r.banco.filter(b=>b.total!==undefined || b.cargos).map(b=>{
    const q=cuadreConBanco(b.compras, b, b.mon), P=n=>resPlata(n,b.mon);
    const faltan=r.faltan.some(x=>x.f.moneda===b.mon), otro=r.otroMes.some(x=>x.f.moneda===b.mon);
    const pista=!q || q.ok ? "" : faltan && otro ? "Cargá lo que falta y pasá a este mes las que están en otro, acá abajo." : faltan ? "Cargá lo que falta, acá abajo." : otro ? "Hay compras anotadas en otro mes: pasalas acá abajo."
      : r.distintos.some(x=>x.f.moneda===b.mon) ? "Revisá los que están con otro monto." : r.sobran.some(c=>c.moneda===b.mon) ? "Revisá lo que está en la app y no en el resumen." : !b.completa ? "Puede haber algún renglón del resumen que no pude leer." : "";
    return `<div class="comp-banco-c">${b.total!==undefined ? linea("El banco dice", P(b.total), " fuerte") : ""}${linea("Compras en la app", P(b.compras))}${b.cargos ? linea("Impuestos y comisiones", P(b.cargos)) : ""}${q && q.conPrevio ? linea("Quedó del resumen anterior", P(b.previo)) : ""}
      ${!q ? "" : q.ok ? `<div class="comp-banco-r ok">✓ Coincide con el banco</div>` : `<div class="comp-banco-r">${q.dif>0 ? "En la app faltan" : "La app tiene de más"} ${P(Math.abs(q.dif))}${pista ? `<small>${pista}</small>` : ""}</div>`}</div>`; }).join("");
  return `<div class="comp-banco"><div class="comp-banco-t"><label for="comp-mes">Resumen de</label><select id="comp-mes" class="form-input" onchange="compElegirMes(this.value)">${meses.map(x=>`<option value="${x}"${x===r.ym ? " selected" : ""}>${mesLbl(x)}</option>`).join("")}</select></div>
    ${fechas ? `<div class="comp-banco-f">📅 ${fechas}</div>` : ""}${cuentas}
    ${g.guardado ? `<div class="comp-banco-g">✓ Guardado en Tarjetas</div>` : `<button type="button" class="btn-primary comp-btn comp-guardar" onclick="compGuardarDatos()">Guardar en Tarjetas</button>`}</div>`;
}
// En Tarjetas, debajo de cada resumen sin pagar: lo que dijo el banco, contra lo cargado hoy.
function bancoEnTarjetasHTML(r){
  const b=bancoDelResumen(r.tarjeta, r.ym, r.moneda), P=n=>escapeHtml(resPlata(n,r.moneda)); if(!b) return "";
  const q=cuadreConBanco(r.total, b, r.moneda), con=b.cargos ? `, con ${P(b.cargos)} de impuestos y comisiones` : "";
  if(!q) return `<div class="tc-res-sub">+ ${P(b.cargos)} de impuestos y comisiones, según el banco</div>`;
  return q.ok ? `<div class="tc-res-sub ok">✓ El banco dice ${P(b.total)}${con}${q.conPrevio ? ` y ${P(b.previo)} del resumen anterior` : ""}</div>`
    : `<div class="tc-res-sub">El banco dice ${P(b.total)}${con}: en la app ${q.dif>0 ? "faltan" : "hay de más"} <strong>${P(Math.abs(q.dif))}</strong></div>`;
}
