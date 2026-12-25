// ═══════════════════════════════════════════
// CONCILIAR EL MES CON TU PLATA REAL
// ═══════════════════════════════════════════
// El Balance del mes es lo que la app CALCULA que te quedó a mano (ingresos − gastos − lo ahorrado, con el «resto del mes pasado» ya cargado como ingreso). Si no coincide con lo que de
// verdad tenés (cuentas + efectivo, sin los fondos de ahorro ni lo que está invertido), falta o sobra algún movimiento. Acá escribís lo que tenés, la app muestra la diferencia, te da
// PISTAS para ubicarla (un movimiento con ese mismo monto, un duplicado, un gasto fijo sin pagar, plata que está en el broker) y, si no la encontrás, la registra como un ajuste.
// El ajuste es un movimiento común (categoría «Ajustes»), se puede deshacer y se ve en el mes.
// Lo conciliado de cada mes se guarda en este dispositivo (`fconcilmes`) para que el cierre del mes sepa si ya lo hiciste.

const CONCIL_MES_KEY="fconcilmes";   // {"2026-11":{real:83560, dif:-17571, fecha:"2026-12-01", ajustado:true}}
const CONCIL_TOL=1;                  // una diferencia de menos de $1 es redondeo
const r2cn=x=>Math.round(x*100)/100;

function leerConciliados(){
  try{
    const o=JSON.parse(localStorage.getItem(CONCIL_MES_KEY)||"{}");
    const out={};
    if(o && typeof o==="object" && !Array.isArray(o)) Object.entries(o).forEach(([ym,v])=>{
      if(/^\d{4}-\d{2}$/.test(ym) && v && typeof v==="object" && isFinite(v.real)) out[ym]={real:Number(v.real), dif:isFinite(v.dif)?Number(v.dif):0, fecha:String(v.fecha||""), ajustado:v.ajustado===true};
    });
    return out;
  }catch(e){ return {}; }
}
function guardarConciliados(o){ return guardarPreferencia(CONCIL_MES_KEY, JSON.stringify(o||{})); }
const mesConciliado=(ym, mapa)=>!!(mapa||leerConciliados())[ym];

// Cuánto cree la app que te quedó a mano en ese período. Es el mismo número del Balance de Movimientos (resumenDePeriodo). Pura.
const saldoCalculadoDelMes=(lista, ganInv)=>resumenDePeriodo(lista||[], ganInv||{ars:0, usd:0});

// La diferencia y las pistas para ubicarla. Pura: recibe todo, no toca datos ni pantalla.
//   ym: "YYYY-MM" · real: lo que tenés · lista: movimientos del mes (con los frecuentes ya expandidos) · ganInv: resultado de inversiones del mes
//   extra: {mepSinLiquidar:n, frecuentesImpagos:{total, items:[desc]}} (opcional, datos que arma quien llama)
// dif = real − app. Negativa: tenés MENOS de lo que la app calcula (falta cargar un gasto, o hay un ingreso que no entró). Positiva: tenés MÁS (falta un ingreso, o hay un gasto de más).
function conciliarMes({ym, real, lista, ganInv, extra, personal}){
  const rp=saldoCalculadoDelMes(lista, ganInv);
  // Si usás «Mi balance» (balance a tu medida), se compara contra ESE número: es el que ves en Movimientos. Lo que destildaste ya lo decidiste vos, así que no se sugiere como pista.
  const app=r2cn(personal ? personal.total : rp.disponible);
  const dif=r2cn(real-app);
  const hay=Math.abs(dif)>=CONCIL_TOL;
  const pistas=[];
  const abs=Math.abs(dif);
  const cerca=(a,b)=>Math.abs(a-b)<=Math.max(1, b*0.005);   // 0,5% o $1
  if(hay){
    const movsDelMes=(lista||[]).filter(m=>(m.importe||0)>0 && !m.ajusteSaldo && !m._isTc);
    // 1. Un movimiento con ese mismo monto. Si tenés menos de lo que la app calcula, un INGRESO de ese monto puede no haber entrado; si tenés más, un GASTO de ese monto puede no haberse hecho.
    const buscado=dif<0 ? movsDelMes.filter(m=>m.tipo==="Ingreso") : movsDelMes.filter(m=>esConsumo(m));
    buscado.filter(m=>cerca(montoARS(m), abs) && montoARS(m)>0).slice(0,3).forEach(m=>pistas.push({id:"mismo-monto", mov:m.id,
      titulo:dif<0 ? `Un ingreso de ${fmtS(montoARS(m))}: ¿entró de verdad?` : `Un gasto de ${fmtS(montoARS(m))}: ¿lo hiciste?`,
      detalle:`${escapeHtml(m.nota||m.cat||"Movimiento")} · ${escapeHtml(String(m.fecha||"").slice(5,10).split("-").reverse().join("/"))}. Tiene el mismo monto que la diferencia.`, accion:"Ver"}));
    // 2. Duplicados: mismo tipo, categoría, monto y fecha. Si tenés más plata de la que calcula la app, un gasto de más (cargado dos veces) es la causa típica.
    const vistos=new Map();
    movsDelMes.filter(m=>!m.frecuente && !m._isFrecVirtual).forEach(m=>{
      const k=[m.tipo, m.cat||"", String(m.fecha||"").slice(0,10), r2cn(montoARS(m))].join("|");
      (vistos.get(k)||vistos.set(k,[]).get(k)).push(m);
    });
    [...vistos.values()].filter(g=>g.length>1).slice(0,3).forEach(g=>pistas.push({id:"duplicado", mov:g[1].id,
      titulo:`Parece cargado ${g.length} veces: ${fmtS(montoARS(g[0]))}`,
      detalle:`${escapeHtml(g[0].cat||"Movimiento")} el ${escapeHtml(String(g[0].fecha||"").slice(5,10).split("-").reverse().join("/"))}, mismo monto y misma categoría. Si es un error, borrá uno.`, accion:"Ver"}));
  }
  // 3. Lo que NO es plata a mano aunque lo hayas movido: inversiones en el broker, compras MEP sin liquidar.
  if(!personal && Math.abs(rp.inversionNeta||0)>=1) pistas.push({id:"inversiones", titulo:`El balance ${rp.inversionNeta<0?"descuenta":"suma"} ${fmtS(Math.abs(rp.inversionNeta))} por cedears, acciones y dólares MEP`,
    detalle:rp.inversionNeta<0 ? "Es plata que pasó a tu broker: si la contás como «a mano», la diferencia puede venir de acá." : "Es plata que volvió del broker a tu bolsillo: si todavía no la retiraste, la diferencia puede venir de acá."});
  // Un rescate o venta suma a tu balance. Si solo servía para cerrar una posición (la plata no entró a tu bolsillo), tendría que estar marcado así.
  if(dif<0){
    const rescates=(lista||[]).filter(m=>m && m.tipo==="Inversion" && isInvSalida(m) && !m.soloPosicion && m.moneda!=="USD" && (m.importe||0)>0 && !/rendimiento|cup[oó]n|dividendo/.test(normalizarTexto((m.cat||"")+" "+(m.subcat||""))));
    if(rescates.length) pistas.push({id:"rescates", titulo:`${rescates.length} ${rescates.length===1?"rescate o venta suma":"rescates o ventas suman"} ${fmtS(rescates.reduce((s,m)=>s+(m.importe||0),0))} a tu balance`,
      detalle:"Si alguno solo cerraba o ajustaba una posición y la plata no entró a tu bolsillo, editalo y tildá «Solo cierra la posición»."});
  }
  if(extra && extra.mepSinLiquidar>0) pistas.push({id:"mep", titulo:`${extra.mepSinLiquidar} ${extra.mepSinLiquidar===1?"compra":"compras"} de dólares MEP sin liquidar`, detalle:"Los pesos ya salieron del balance; los dólares no están cargados todavía."});
  if(hay && dif>0 && extra && extra.frecuentesImpagos && extra.frecuentesImpagos.total>0) pistas.push({id:"fijos", titulo:`Gastos fijos sin marcar como pagados: ${fmtS(extra.frecuentesImpagos.total)}`,
    detalle:"Cuentan en el balance aunque no los hayas pagado todavía. Si seguís sin pagarlos, ahí está parte de lo que te sobra."+(extra.frecuentesImpagos.items&&extra.frecuentesImpagos.items.length?` (${extra.frecuentesImpagos.items.slice(0,3).map(escapeHtml).join(", ")})`:"")});
  return {ym, app, real:r2cn(real), dif, coincide:!hay, ingresos:rp.ingresos, gastos:rp.gastos, pistas, personal:personal||null};
}

// El movimiento de ajuste que deja el balance igual a lo que tenés. Se fecha al último día del mes si ya terminó, o hoy si el mes está en curso. Pura.
function crearAjusteConciliacion(c, hoyISO, idLibre){
  if(!c || c.coincide) return null;
  const finMes=`${c.ym}-${String(new Date(Number(c.ym.slice(0,4)), Number(c.ym.slice(5,7)), 0).getDate()).padStart(2,"0")}`;
  const fecha=c.ym===String(hoyISO).slice(0,7) ? hoyISO : (finMes<hoyISO ? finMes : hoyISO);
  return {id:idLibre, tipo:c.dif<0?"Gasto":"Ingreso", cat:"Ajustes", subcat:"Ajuste de conciliación", importe:Math.abs(c.dif), moneda:"ARS", importeOrig:null, cuenta:"", fecha,
    nota:"Ajuste para igualar lo que tenés realmente", tags:[], esAhorro:false, usaAhorro:false, traspaso:false, recuperable:0, ajusteSaldo:true};
}

// ── Pantalla ──
let conciliarYM=null;
function datosExtraConciliar(ym){
  const lista=getMesMov(ym)||[];
  const fp=frecuentesPorPagar(lista.filter(m=>m.tipo==="Gasto"));
  const items=lista.filter(m=>m.tipo==="Gasto" && (m._isFrecVirtual||m.frecuente) && !m.pagado).map(m=>m.nota||m.cat||"Gasto fijo");
  return {mepSinLiquidar:(typeof mepPendientes==="function" ? mepPendientes(movs).length : 0), frecuentesImpagos:{total:fp&&fp.ars?fp.ars:0, items}};
}
function calcularConciliarActual(){
  const ym=conciliarYM;
  const campo=document.getElementById("concil-real");
  const real=typeof leerSaldoEscrito==="function" ? leerSaldoEscrito(campo && campo.value) : parseFloat(String(campo&&campo.value||"").replace(/\./g,"").replace(",","."));
  if(real===null || real===undefined || !isFinite(real)) return null;
  return conciliarMes({ym, real, lista:getMesMov(ym)||[], ganInv:gananciaInvDelMes(ym, movs), extra:datosExtraConciliar(ym), personal:(typeof balancePersDelMes==="function"?balancePersDelMes(ym):null)});
}
function abrirConciliarMes(ym){
  conciliarYM=/^\d{4}-\d{2}$/.test(String(ym||"")) ? ym : (typeof mesActual==="string" && mesActual ? mesActual : currentYM());
  document.querySelectorAll(".modal-overlay.open").forEach(o=>{ if(o.id!=="modal-conciliar") o.classList.remove("open"); });
  renderConciliarMes();
  document.getElementById("modal-conciliar").classList.add("open");
}
function cerrarConciliarMes(){ document.getElementById("modal-conciliar").classList.remove("open"); if(typeof renderMovs==="function") renderMovs(); }
function renderConciliarMes(){
  const body=document.getElementById("concil-body"); if(!body) return;
  const ym=conciliarYM;
  const rp=saldoCalculadoDelMes(getMesMov(ym)||[], gananciaInvDelMes(ym, movs));
  const hecho=leerConciliados()[ym];
  const pers=(typeof balancePersDelMes==="function") ? balancePersDelMes(ym) : null;
  body.innerHTML=`<p class="txt-xs txt-muted" style="margin:0 2px 10px;line-height:1.45">Contá lo que tenés <strong>a mano</strong> (cuentas y efectivo, sin los fondos de ahorro ni lo invertido) y la app lo compara con lo que calcula para <strong>${escapeHtml(mesLbl(ym))}</strong>.</p>
    <div class="concil-fila"><span>${pers?"Mi balance (a tu medida)":"La app calcula"}</span><strong class="num">${fmtS(pers?pers.total:rp.disponible)}</strong></div>
    ${pers?`<p class="txt-xs txt-muted" style="margin:6px 2px 0;line-height:1.45">Estás usando tu balance a tu medida (${pers.tildados} de ${pers.cantidad} conceptos tildados): se compara contra ese número. Si querés ver otra cuenta, cambiá los conceptos en «⚙️ Personalizar balance».</p>`:""}
    ${hecho?`<p class="txt-xs txt-muted" style="margin:6px 2px">Última vez: tenías ${fmtS(hecho.real)} (${escapeHtml(String(hecho.fecha).slice(0,10).split("-").reverse().join("/"))})${hecho.ajustado?" · diferencia registrada como ajuste":""}.</p>`:""}
    <div class="form-group" style="margin-top:12px"><label class="form-label" for="concil-real">Lo que tenés realmente</label>
      <div class="amount-wrap"><span class="amount-prefix">$</span><input type="text" id="concil-real" class="form-input amount-input" inputmode="decimal" placeholder="0" autocomplete="off" oninput="previsualizarConciliar()"></div></div>
    <div id="concil-res" role="status" aria-live="polite"></div>
    <button type="button" class="btn-sm" style="width:100%;margin-top:14px" onclick="abrirComparar()">🧾 Buscar qué falta con el resumen del banco</button>
    <div class="concil-pie"><button type="button" class="btn-sm" onclick="cerrarConciliarMes()">Cerrar</button></div>`;
}
function previsualizarConciliar(){
  const el=document.getElementById("concil-res"); if(!el) return;
  const c=calcularConciliarActual();
  if(!c){ el.innerHTML=""; return; }
  if(c.coincide){ el.innerHTML=`<div class="concil-ok">✓ Coincide: la app y tu plata real dicen lo mismo.</div><button type="button" class="btn-primary" style="background:var(--accent);color:var(--on-solid,#fff);margin-top:10px" onclick="guardarConciliacion(false)">Guardar como conciliado</button>`; return; }
  const menos=c.dif<0;
  const pistas=c.pistas.map((p,i)=>`<div class="concil-pista"><div><div class="concil-pista-t">${p.titulo}</div><div class="concil-pista-d">${p.detalle}</div></div>${p.accion&&p.mov?`<button type="button" class="btn-sm" onclick="verMovConciliar(${p.mov})">${p.accion}</button>`:""}</div>`).join("");
  el.innerHTML=`<div class="concil-dif ${menos?"neg":"pos"}"><span>Diferencia</span><strong>${menos?"−":"+"}${fmtS(Math.abs(c.dif))}</strong></div>
    <p class="txt-xs txt-muted" style="margin:6px 2px 10px;line-height:1.45">${menos?"Tenés <strong>menos</strong> de lo que la app calcula: probablemente falta cargar un gasto (por ejemplo algo que pagaste en efectivo) o hay un ingreso que no entró.":"Tenés <strong>más</strong> de lo que la app calcula: probablemente falta cargar un ingreso o hay un gasto cargado de más."}</p>
    ${pistas?`<div class="concil-sec">Para revisar</div>${pistas}`:`<p class="txt-xs txt-muted" style="margin:0 2px">No encontré ninguna pista: puede ser un movimiento que no cargaste.</p>`}
    <div class="concil-sec">Si no lo encontrás</div>
    <button type="button" class="btn-primary" style="background:var(--accent);color:var(--on-solid,#fff)" onclick="guardarConciliacion(true)">Registrar la diferencia como ajuste</button>
    <p class="txt-xs txt-muted" style="margin:6px 2px 0;line-height:1.45">Se carga como ${menos?"un gasto":"un ingreso"} de ${fmtS(Math.abs(c.dif))} en «Ajustes» y el balance pasa a coincidir. Se puede deshacer.</p>
    <button type="button" class="btn-sm" style="width:100%;margin-top:8px" onclick="guardarConciliacion(false)">Solo anotar lo que conté</button>`;
}
function verMovConciliar(id){ document.getElementById("modal-conciliar").classList.remove("open"); openEditModal(id); }

// Anota lo conciliado y, con `ajustar`, registra la diferencia como un movimiento de ajuste (con «Deshacer»).
function guardarConciliacion(ajustar){
  const c=calcularConciliarActual(); if(!c) return;
  const antes=leerConciliados();
  let ajuste=null;
  if(ajustar && !c.coincide){
    let id=Date.now(); while(movs.some(x=>x.id===id)) id++;
    ajuste=crearAjusteConciliacion(c, hoyLocal(), id);
    movs.unshift(ajuste);
    save();
  }
  guardarConciliados({...antes, [c.ym]:{real:c.real, dif:c.dif, fecha:hoyLocal(), ajustado:!!ajuste}});
  const revertir=()=>{ if(ajuste) movs=movs.filter(x=>x!==ajuste); guardarConciliados(antes); };
  ofrecerDeshacerCambio(ajuste ? `Ajuste de ${fmtS(ajuste.importe)} registrado: el balance de ${mesLbl(c.ym)} coincide ✓` : "Conciliación anotada ✓", ()=>{ revertir(); save(); if(typeof refrescarVistas==="function") refrescarVistas(); });
  document.getElementById("modal-conciliar").classList.remove("open");
  if(typeof refrescarVistas==="function") refrescarVistas(); else if(typeof renderMovs==="function") renderMovs();
}
