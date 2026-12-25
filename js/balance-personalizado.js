// ═══════════════════════════════════════════
// BALANCE A TU MEDIDA
// ═══════════════════════════════════════════
// El Balance del mes de Movimientos sigue una regla fija (ver resumenDePeriodo en estado-categorias.js). Acá se arma el tuyo: una lista con TODOS tus ingresos y
// gastos del período (uno por categoría, más lo que viene de ahorros e inversiones) y tildás lo que querés que cuente. El balance es la suma de los ingresos
// tildados menos la suma de los gastos tildados.
//
// Con todo tildado da exactamente el mismo número que el balance de siempre: cada renglón es una pieza de esa cuenta. Lo que no tenía lugar en ella (los consumos
// con tarjeta del mes, que se cuentan cuando pagás el resumen) arranca destildado.
// Lo que elegís se guarda en este dispositivo (`fbalpers`). Una categoría nueva entra tildada, para que ningún gasto quede afuera sin que lo decidas.

const BALANCE_PERS_KEY="fbalpers";
// Renglones que arrancan destildados.
const BALANCE_PERS_APAGADOS=["x:tarjetas"];

function leerBalancePers(){
  try{
    const o=JSON.parse(localStorage.getItem(BALANCE_PERS_KEY)||"{}");
    if(!o || typeof o!=="object" || Array.isArray(o)) return {on:false, v:{}};
    const v={}; Object.keys(o.v&&typeof o.v==="object"?o.v:{}).forEach(k=>{ if(k!=="__proto__" && typeof o.v[k]==="boolean") v[k]=o.v[k]; });
    return {on:o.on===true, v};
  }catch(e){ return {on:false, v:{}}; }
}
function guardarBalancePers(sel){ return guardarPreferencia(BALANCE_PERS_KEY, JSON.stringify({on:!!sel.on, v:sel.v||{}})); }
// ¿Está tildado este renglón? Lo que no elegiste todavía toma su valor de siempre.
function balancePersTildado(clave, sel){
  const v=(sel&&sel.v)||{};
  return typeof v[clave]==="boolean" ? v[clave] : !BALANCE_PERS_APAGADOS.includes(clave);
}

// Fondos comunes de inversión (FCI): el balance de siempre no los cuenta porque son plata que gira dentro del broker (ver esTituloDeMercado). Acá se suman por separado, en pesos:
// lo que SALE del fondo es un ingreso y las SUSCRIPCIONES un gasto. De lo que sale se descuenta la parte que el motor de inversiones ya reconoció como ganancia: esa figura en
// «Ganancia de inversiones» y se contaría dos veces. Un «Rendimiento» se trata igual que un rescate (el motor lo toma como capital que vuelve): antes quedaba afuera de los dos lados.
// Tampoco entra lo que ya cuenta por el fondo de ahorro (un depósito o un retiro ligado a la operación). `res` = resultadoInv(movs). Pura.
const esOperacionFci=m=>!!m && m.tipo==="Inversion" && m.mep!==true && !(typeof esTituloDeMercado==="function" && esTituloDeMercado(m))
  && /\bfci\b|fondo/.test(normalizarTexto((m.cat||"")+" "+(m.subcat||"")));
function fciDelPeriodo(lista, res){
  const r2=x=>Math.round(x*100)/100;
  const porOp=(res&&res.gananciaPorOp)||{}, enFondo=(res&&res.yaEnFondo)||new Set();
  let rescates=0, suscripciones=0;
  (lista||[]).filter(m=>esOperacionFci(m) && m.moneda!=="USD" && !esPagoDeInversion(m) && !enFondo.has(m.id)).forEach(m=>{
    const monto=m.soloPosicion ? 0 : (m.importe||0);
    if(isInvSalida(m)) rescates+=monto; else suscripciones+=monto;
    rescates-=(porOp[m.id]||{}).ars||0;
  });
  return {rescates:r2(rescates), suscripciones:r2(suscripciones)};
}

// Pura. Los renglones del período: {ingresos:[{clave,etq,monto,nota?}], gastos:[...]}, cada lista de mayor a menor monto (las categorías sin movimientos de este período
// van al final, en cero, para que la lista no cambie de un mes a otro). `ganInv` es la ganancia del período (gananciaInvDelMes / gananciaInvEntre), `tcsPeriodo` los
// consumos de tarjeta, y `catsIng` / `catsGas` las categorías que existen en tu historia.
function balancePersItems(lista, ganInv, tcsPeriodo, catsIng, catsGas, resInv){
  const r2=x=>Math.round(x*100)/100;
  const ing={}, gas={};
  (catsIng||[]).forEach(c=>{ ing[c]=0; }); (catsGas||[]).forEach(c=>{ gas[c]=0; });
  (lista||[]).forEach(m=>{
    const cat=m.cat||"Sin categoría";
    if(m.tipo==="Ingreso") ing[cat]=(ing[cat]||0)+montoARS(m);
    else if(esConsumo(m)) gas[cat]=(gas[cat]||0)+montoARS(m);
  });
  const ordenar=a=>a.sort((x,y)=>(y.monto-x.monto) || x.etq.localeCompare(y.etq));
  const ingresos=ordenar(Object.keys(ing).map(c=>({clave:"i:"+c, etq:c, monto:r2(ing[c])})));
  const gastos=ordenar(Object.keys(gas).map(c=>({clave:"g:"+c, etq:c, monto:r2(gas[c])})));
  // Lo que no es una categoría: sale de ahorros e inversiones. Siempre al final, con una nota que dice qué es.
  const L=lista||[];
  const sum=f=>r2(L.filter(f).reduce((s,m)=>s+montoARS(m),0));
  const pagadoConAhorros=sum(m=>esRetiroAhorro(m)&&esConsumo(m));
  const aMano=sum(esRetiroAMano);
  const ahorrado=sum(esDepositoAhorro);
  const gan=r2((ganInv&&ganInv.ars)||0), caja=r2((ganInv&&ganInv.cajaARS)||0);
  const tarjetas=r2((tcsPeriodo||[]).filter(m=>m && m.moneda!=="USD").reduce((s,m)=>s+(m.importe||0),0));
  const extraIng=[], extraGas=[];
  if(pagadoConAhorros>0) extraIng.push({clave:"x:pagadoAhorros", etq:"Pagado con tus ahorros", monto:pagadoConAhorros, nota:"Compensa los gastos de arriba que pagaste con plata del fondo"});
  if(aMano>0) extraIng.push({clave:"x:aMano", etq:"Sacado de tus ahorros a mano", monto:aMano, nota:"Ventas de inversiones que dejaste en tu bolsillo"});
  if(gan>0) extraIng.push({clave:"x:ganancia", etq:"Ganancia de inversiones", monto:gan});
  if(caja>0) extraIng.push({clave:"x:titulos", etq:"Venta de cedears, acciones y dólares MEP", monto:caja, nota:"Lo que vendiste menos lo que compraste"});
  const fci=fciDelPeriodo(L, resInv);
  if(fci.rescates>0) extraIng.push({clave:"x:fciRescate", etq:"Rescates de capital de fondos (FCI)", monto:fci.rescates, nota:"Lo que ganaste no está acá: ya figura en la ganancia de inversiones"});
  if(fci.suscripciones>0) extraGas.push({clave:"x:fciSuscripcion", etq:"Suscripciones a fondos (FCI)", monto:fci.suscripciones, nota:"Plata que mandaste a tus fondos"});
  if(ahorrado>0) extraGas.push({clave:"x:ahorrado", etq:"Mandado a ahorros", monto:ahorrado, nota:"Sigue siendo tuyo, pero ya no está a mano"});
  if(gan<0) extraGas.push({clave:"x:perdida", etq:"Pérdida de inversiones", monto:r2(-gan)});
  if(caja<0) extraGas.push({clave:"x:titulos", etq:"Compra de cedears, acciones y dólares MEP", monto:r2(-caja), nota:"Lo que compraste menos lo que vendiste"});
  if(tarjetas>0) extraGas.push({clave:"x:tarjetas", etq:"Consumos con tarjeta del mes", monto:tarjetas, nota:"No suman al balance normal: se cuentan cuando pagás el resumen"});
  return {ingresos:[...ingresos, ...extraIng], gastos:[...gastos, ...extraGas]};
}

// Pura. Lo que da la selección: {total, ingresos, gastos, tildados, cantidad}.
function balancePersCalcular(items, sel){
  const r2=x=>Math.round(x*100)/100;
  const suma=l=>l.filter(i=>balancePersTildado(i.clave, sel)).reduce((s,i)=>s+i.monto,0);
  const ingresos=r2(suma(items.ingresos)), gastos=r2(suma(items.gastos));
  const todos=[...items.ingresos, ...items.gastos];
  return {total:r2(ingresos-gastos), ingresos, gastos, tildados:todos.filter(i=>balancePersTildado(i.clave, sel)).length, cantidad:todos.length};
}

// Las categorías que existen en toda tu historia (para que la lista no dependa del mes).
function balancePersCategorias(lista){
  const ing=new Set(), gas=new Set();
  (lista||[]).forEach(m=>{
    if(!m) return;
    const cat=m.cat||"Sin categoría";
    if(m.tipo==="Ingreso") ing.add(cat); else if(esConsumo(m)) gas.add(cat);
  });
  return {ing:[...ing], gas:[...gas]};
}

// Lo que ve la pantalla de Movimientos. Guarda una foto del período para que la hoja de configuración muestre los mismos números.
let balancePersFoto=null;
function balancePersParaVista(lista, ganInv, tcsPeriodo){
  const cats=balancePersCategorias(typeof movs!=="undefined" ? movs : lista);
  const items=balancePersItems(lista, ganInv, tcsPeriodo, cats.ing, cats.gas, resultadoInv(movs));
  balancePersFoto={items};
  const sel=leerBalancePers(), r=balancePersCalcular(items, sel);
  return {activo:sel.on, ...r};
}

// El balance a tu medida de un mes puntual, el mismo número que ves en Movimientos. null si no lo estás usando.
function balancePersDelMes(ym){
  const sel=leerBalancePers();
  if(!sel.on) return null;
  const lista=getMesMov(ym)||[];
  const cats=balancePersCategorias(movs);
  const tcsMes=typeof getTcMovsEnMes==="function" ? getTcMovsEnMes(ym) : [];
  const r=balancePersCalcular(balancePersItems(lista, gananciaInvDelMes(ym, movs), tcsMes, cats.ing, cats.gas, resultadoInv(movs)), sel);
  return {total:r.total, tildados:r.tildados, cantidad:r.cantidad};
}
// ── Un solo balance en toda la app ──
// Si usás «Mi balance», ESE es el número del mes en todos lados: Movimientos, Dashboard, cierre, año, informe, PDF, «¿Llego a fin de mes?» y patrimonio.
const usaMiBalance=()=>leerBalancePers().on;
const balanceVisibleDelMes=(ym, deSiempre)=>{ const p=balancePersDelMes(ym); return p ? p.total : deSiempre; };
// Lo que un «Resto mes pasado» suma al balance: nada si lo destildaste en «Mi balance».
const restoEnBalance=m=>{ const sel=leerBalancePers(); return !sel.on || balancePersTildado("i:"+(m.cat||"Sin categoría"), sel) ? montoARS(m) : 0; };

// ── La hoja ──
function abrirBalancePers(){
  if(!balancePersFoto) return;
  renderBalancePers();
  const m=document.getElementById("modal-balpers"); if(m) m.classList.add("open");
}
function cerrarBalancePers(){
  const m=document.getElementById("modal-balpers"); if(m) m.classList.remove("open");
  if(typeof renderMovs==="function") renderMovs();
}
function balancePersFilas(lista, sel){
  if(!lista.length) return `<p class="txt-xs txt-muted" style="margin:4px 2px">Nada para mostrar en este período.</p>`;
  return lista.map(i=>{
    const on=balancePersTildado(i.clave, sel);
    return `<label class="balpers-fila${i.monto===0?" cero":""}"><input type="checkbox" data-k="${escapeHtml(i.clave)}"${on?" checked":""} onchange="balancePersCambio(this)">
      <span class="balpers-etq">${escapeHtml(i.etq)}${i.nota?`<span class="balpers-nota">${escapeHtml(i.nota)}</span>`:""}</span>
      <span class="balpers-monto num">${fmtTotal(i.monto)}</span></label>`;
  }).join("");
}
function renderBalancePers(){
  const body=document.getElementById("balpers-body"); if(!body || !balancePersFoto) return;
  const sel=leerBalancePers(), items=balancePersFoto.items, r=balancePersCalcular(items, sel);
  body.innerHTML=`<p class="txt-xs txt-muted" style="margin:0 2px 10px">Tildá lo que querés que cuente. El balance es los ingresos tildados menos los gastos tildados, de lo que estás mirando en Movimientos.</p>
    <label class="balpers-fila balpers-usar"><input type="checkbox" id="balpers-on"${sel.on?" checked":""} onchange="balancePersUsar(this.checked)"><span class="balpers-etq"><strong>Usar mi balance en Movimientos</strong><span class="balpers-nota">Si lo apagás, se ve el balance de siempre</span></span></label>
    <div class="balpers-total"><span>Mi balance</span><span class="num ${r.total>=0?"pos":"neg"}" id="balpers-total">${fmtTotal(r.total)}</span></div>
    <div class="balpers-grupo"><span>Ingresos</span><span><button type="button" class="btn-sm" onclick="balancePersTodos('ing',true)">Todos</button> <button type="button" class="btn-sm" onclick="balancePersTodos('ing',false)">Ninguno</button></span></div>
    <div id="balpers-ing">${balancePersFilas(items.ingresos, sel)}</div>
    <div class="balpers-grupo"><span>Gastos</span><span><button type="button" class="btn-sm" onclick="balancePersTodos('gas',true)">Todos</button> <button type="button" class="btn-sm" onclick="balancePersTodos('gas',false)">Ninguno</button></span></div>
    <div id="balpers-gas">${balancePersFilas(items.gastos, sel)}</div>
    <div class="balpers-pie"><button type="button" class="btn-sm" onclick="balancePersRestablecer()">Restablecer</button><button type="button" class="btn-primary" style="background:var(--accent);color:var(--on-solid,#fff)" onclick="cerrarBalancePers()">Listo</button></div>`;
}
function balancePersActualizarTotal(){
  const el=document.getElementById("balpers-total"); if(!el || !balancePersFoto) return;
  const r=balancePersCalcular(balancePersFoto.items, leerBalancePers());
  el.textContent=fmtTotal(r.total); el.className="num "+(r.total>=0?"pos":"neg");
}
function balancePersCambio(chk){
  const sel=leerBalancePers(); sel.v[chk.dataset.k]=!!chk.checked;
  sel.on=true;   // si tocás un renglón es porque querés verlo: el balance de Movimientos pasa a ser el tuyo
  const usar=document.getElementById("balpers-on"); if(usar) usar.checked=true;
  guardarBalancePers(sel); balancePersActualizarTotal();
}
function balancePersUsar(on){
  const sel=leerBalancePers(); sel.on=!!on; guardarBalancePers(sel);
}
function balancePersTodos(grupo, on){
  if(!balancePersFoto) return;
  const sel=leerBalancePers();
  (grupo==="ing" ? balancePersFoto.items.ingresos : balancePersFoto.items.gastos).forEach(i=>{ sel.v[i.clave]=!!on; });
  sel.on=true;
  guardarBalancePers(sel); renderBalancePers();
}
function balancePersRestablecer(){
  guardarBalancePers({on:leerBalancePers().on, v:{}}); renderBalancePers();
}
