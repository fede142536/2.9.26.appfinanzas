// ═══════════════════════════════════════════
// EFECTIVO: SACÁS PLATA DEL BANCO Y LA GASTÁS EN PAPEL
// ═══════════════════════════════════════════
// El sueldo entra como plata digital en tu cuenta y una parte la sacás en efectivo. Sacarla NO es un gasto (la plata sigue siendo tuya, cambió de bolsillo): es un traspaso de la cuenta
// del banco a «Efectivo». Después, cada gasto que cargás con la cuenta «Efectivo» baja ese saldo. Así sabés cuánto papel te queda, y si gastás más de lo que sacaste, la app avisa que falta
// cargar un retiro.
// Usa el traspaso entre cuentas que la app ya entiende (traspaso:true + cuentaDestino, ver flujoDeCuenta): el balance del mes no cambia.
// El saldo de «Efectivo» arranca en cero desde el primer retiro que cargás, salvo que cargues el saldo real de la cuenta (Dashboard › Saldo por cuenta): ahí manda ese.

const CUENTA_EFECTIVO="Efectivo";
const SUBCAT_RETIRO_EFECTIVO="Retiro de efectivo";

// Pura. El movimiento que registra sacar `monto` de la cuenta `origen` y pasarlo a `destino`.
function crearRetiroEfectivo({id, fecha, monto, origen, destino}){
  return {id, tipo:"Gasto", cat:"Traspasos", subcat:SUBCAT_RETIRO_EFECTIVO, importe:Math.round(monto*100)/100, moneda:"ARS", importeOrig:null,
    cuenta:origen, cuentaDestino:destino||CUENTA_EFECTIVO, fecha, nota:"Retiro de efectivo", tags:[], esAhorro:false, usaAhorro:false, traspaso:true, recuperable:0};
}
const esRetiroEfectivo=m=>!!m && m.tipo==="Gasto" && !!m.traspaso && m.subcat===SUBCAT_RETIRO_EFECTIVO && !!m.cuentaDestino;

// Pura. El ancla de una cuenta sin saldo real cargado: cero desde el DÍA del primer traspaso que le llegó (los gastos de ese mismo día cuentan aunque los hayas cargado antes que el retiro). null si nunca le llegó plata.
function anclaImplicitaEfectivo(lista, cuenta){
  const primero=(lista||[]).filter(m=>m && m.tipo==="Gasto" && m.traspaso && !esRetiroAhorro(m) && m.cuentaDestino===cuenta && m.fecha)
    .sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha)) || (a.id||0)-(b.id||0))[0];
  return primero ? {saldo:0, fecha:String(primero.fecha).slice(0,10), ts:-1, implicita:true} : null;
}
// Pura. {saldo, movimientos, implicita} de la cuenta con el saldo real si lo cargaste, o con el ancla implícita. null si no hay forma de calcularlo.
function saldoEfectivoSegun(lista, cuenta, anclaReal, hoy){
  const ancla=anclaReal || anclaImplicitaEfectivo(lista, cuenta);
  if(!ancla) return null;
  const r=saldoCuentaSegunApp(lista, cuenta, ancla, hoy);
  return r ? {...r, implicita:!!ancla.implicita} : null;
}
// El saldo de hoy de una cuenta que se sigue sola (Efectivo): con el saldo real cargado o con el ancla implícita.
function saldoEfectivoHoy(cuenta){
  const c=cuenta||CUENTA_EFECTIVO;
  const real=(saldosCuentas||{})[c];
  const desde=real ? real.fecha.slice(0,7) : (anclaImplicitaEfectivo(movs, c)||{fecha:""}).fecha.slice(0,7);
  if(!desde) return null;
  return saldoEfectivoSegun(movsDesdeMes(desde), c, real||null, hoyLocal());
}

// ── Aviso en Movimientos: efectivo en negativo ──
function pintarAvisoEfectivo(){
  const el=document.getElementById("mov-efectivo-aviso");
  if(!el) return;
  let s=null; try{ s=saldoEfectivoHoy(); }catch(e){ s=null; }
  const aplica=s && s.saldo<-0.5 && typeof filtro!=="undefined" && filtro==="Todos" && !filtroFecha && localStorage.getItem("fefectivoavisado")!==hoyLocal();
  if(!aplica){ el.style.display="none"; el.innerHTML=""; return; }
  el.style.display="block";
  el.innerHTML=`<div class="cierre-aviso cierre-aviso-tarde"><span>💵 Tu efectivo da <strong>−${escapeHtml(fmtS(-s.saldo))}</strong>: cargaste más gastos en efectivo que lo que sacaste. ¿Falta cargar un retiro?</span>
    <button type="button" class="btn-sm" onclick="abrirSacarEfectivo()">Sacar efectivo</button>
    <button type="button" class="cierre-x" aria-label="Ocultar por hoy" onclick="guardarPreferencia('fefectivoavisado', hoyLocal()); pintarAvisoEfectivo()">×</button></div>`;
}

// ── Hoja «Sacar efectivo» ──
function cuentaOrigenSugerida(){
  const cuentas=getCuentas().filter(c=>c!==CUENTA_EFECTIVO && c!=="Cuentas" && c!=="Tarjetas de crédito");
  const ultimo=movs.filter(esRetiroEfectivo).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)) || (b.id||0)-(a.id||0))[0];
  if(ultimo && cuentas.includes(ultimo.cuenta)) return ultimo.cuenta;
  const cuentaSueldo=movs.filter(m=>m.tipo==="Ingreso" && cuentas.includes(m.cuenta)).reduce((o,m)=>{ o[m.cuenta]=(o[m.cuenta]||0)+(m.importe||0); return o; },{});
  const mejor=Object.entries(cuentaSueldo).sort((a,b)=>b[1]-a[1])[0];
  return mejor ? mejor[0] : (cuentas[0]||"");
}
function abrirSacarEfectivo(){
  const origenes=getCuentas().filter(c=>c!==CUENTA_EFECTIVO && c!=="Cuentas" && c!=="Tarjetas de crédito");
  const destinos=getCuentas().filter(c=>c===CUENTA_EFECTIVO || /efectivo/i.test(c));
  if(!destinos.length){ showToast("No tenés una cuenta «Efectivo»: activala en Configuración › Cuentas"); return; }
  const sug=cuentaOrigenSugerida();
  let s=null; try{ s=saldoEfectivoHoy(destinos[0]); }catch(e){ s=null; }
  document.getElementById("efectivo-body").innerHTML=`<p class="txt-xs txt-muted" style="margin:0 2px 10px;line-height:1.45">Sacar plata del banco no es un gasto: pasa de tu cuenta a <strong>Efectivo</strong> y el balance no cambia. Después, los gastos que cargues con la cuenta «Efectivo» van bajando ese saldo.</p>
    ${s?`<div class="concil-fila"><span>Efectivo hoy según la app</span><strong class="num" style="${s.saldo<0?"color:var(--danger)":""}">${s.saldo<0?"−":""}${escapeHtml(fmtS(Math.abs(s.saldo)))}</strong></div>`:""}
    <div class="form-group" style="margin-top:12px"><label class="form-label" for="efectivo-monto">¿Cuánto sacaste?</label>
      <div class="amount-wrap"><span class="amount-prefix">$</span><input type="text" id="efectivo-monto" class="form-input amount-input" inputmode="decimal" autocomplete="off" placeholder="0"></div></div>
    <div class="two-col"><div class="form-group"><label class="form-label" for="efectivo-origen">De la cuenta</label><select id="efectivo-origen" class="form-select">${origenes.map(c=>`<option${c===sug?" selected":""}>${escapeHtml(c)}</option>`).join("")}</select></div>
      <div class="form-group"><label class="form-label" for="efectivo-destino">A</label><select id="efectivo-destino" class="form-select">${destinos.map(c=>`<option>${escapeHtml(c)}</option>`).join("")}</select></div></div>
    <div class="form-group"><label class="form-label" for="efectivo-fecha">Fecha</label><input type="date" id="efectivo-fecha" class="form-input" value="${hoyLocal()}"></div>
    <button type="button" class="btn-primary" style="background:var(--accent);color:var(--on-solid,#fff)" onclick="guardarSacarEfectivo()">Guardar retiro</button>
    <button type="button" class="btn-sm" style="width:100%;margin-top:8px" onclick="cerrarSacarEfectivo()">Cancelar</button>`;
  document.getElementById("modal-efectivo").classList.add("open");
}
function cerrarSacarEfectivo(){ document.getElementById("modal-efectivo").classList.remove("open"); if(typeof volverAComparar==="function") volverAComparar(); }
function guardarSacarEfectivo(){
  const monto=parseFloat(limpiarImporte(document.getElementById("efectivo-monto").value));
  const origen=document.getElementById("efectivo-origen").value, destino=document.getElementById("efectivo-destino").value;
  const fecha=document.getElementById("efectivo-fecha").value||hoyLocal();
  if(!(monto>0)){ showToast("Escribí cuánto sacaste"); return; }
  if(!origen){ showToast("Elegí de qué cuenta lo sacaste"); return; }
  let id=Date.now(); while(movs.some(x=>x.id===id)) id++;
  const mov=crearRetiroEfectivo({id, fecha, monto, origen, destino});
  movs.unshift(mov); save();
  ofrecerDeshacerCambio(`Retiro de ${fmtS(mov.importe)} guardado: ya figura en ${destino} ✓`, ()=>{ movs=movs.filter(x=>x!==mov); });
  cerrarSacarEfectivo();
  if(typeof refrescarVistas==="function") refrescarVistas();
}
