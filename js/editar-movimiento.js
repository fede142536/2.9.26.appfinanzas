// ═══════════════════════════════════════════
// EDITAR MOVIMIENTO
// ═══════════════════════════════════════════
let editingId=null;

function openEditModal(id){
  const m=movs.find(x=>x.id===id);
  if(!m) return;
  // Editar una sola pata de un cambio dejaría el tipo de cambio inconsistente (cambiás los
  // pesos y los dólares quedan como estaban). Se edita la operación entera.
  if(esPataDeCambio(m)) return openEditCambioModal(m.cambioId);
  editingId=id;
  { const tituloEd=document.getElementById("edit-modal-titulo"); if(tituloEd) tituloEd.textContent="Editar movimiento"; }   // el editor de compras con tarjeta lo cambia: se repone
  editVista="datos";
  document.getElementById("edit-form-content").innerHTML=renderEditForm(m);
  document.getElementById("modal-edit").classList.add("open");
  const rep=document.getElementById("edit-repetir"); if(rep) rep.style.display = (m.frecuente || m.pagoTarjeta || m.origenInvId || m.devolucionDeId) ? "none" : "";   // lo que no se puede repetir no ofrece el botón
  // Restaurar handler de guardar para movimientos (puede haber sido cambiado por openEditTcModal)
  const btnGuardar=document.querySelector("#modal-edit .btn-primary");
  if(btnGuardar) btnGuardar.setAttribute("onclick","guardarEdit()");
  // Llenar selectores de categoría si es Gasto/Ingreso
  if(m.tipo==="Gasto"||m.tipo==="Ingreso"){
    populateEditCatSelect(m.tipo,m.cat,m.subcat);
  }
  if(m.tipo==="Inversion") previsualizarMepUsd();
}
// ═══════════════════════════════════════════
// EDITAR UN CAMBIO DE MONEDA
// ═══════════════════════════════════════════
// Mismo patrón que openEditTcModal: se reusa el modal de edición y se le cambia el handler
// del botón de guardar.
let editingCambioId=null;

function openEditCambioModal(cambioId){
  const info=leerCambio(patasDelCambio(cambioId, movs));
  if(!info){ showToast("No encontré las dos mitades de este cambio"); return; }
  editingCambioId=cambioId;
  const rep=document.getElementById("edit-repetir"); if(rep) rep.style.display="none";
  const compra=info.sentido==="compra";
  // Si esta compra ya se guardó al fondo (ver crearDepositoAhorroUSD), la casilla arranca
  // tildada: así se puede corregir el monto al día siguiente (cuando liquida el MEP) sin
  // perder la marca de "esto es ahorro, no cash".
  const yaGuardado = compra && !!depositoDeCambio(cambioId, movs);
  document.getElementById("edit-form-content").innerHTML=`
    <div style="display:inline-block;font-size:10px;font-weight:600;padding:3px 9px;border-radius:10px;background:var(--accent-light);color:var(--accent);margin-bottom:10px">💱 ${compra?"COMPRA DE DÓLARES":"VENTA DE DÓLARES"}</div>
    <p class="txt-sm txt-muted mb-10">Se guardan las dos mitades juntas, así el tipo de cambio siempre cierra.</p>
    <div class="form-group"><label class="form-label" for="edit-cambio-ars">${compra?"Pesos que pagaste":"Pesos que recibiste"}</label>
      <input type="number" id="edit-cambio-ars" class="form-input" value="${info.montoARS}" inputmode="decimal" step="any" oninput="previsualizarEditCambio()"></div>
    <div class="form-group"><label class="form-label" for="edit-cambio-usd">${compra?"Dólares que recibiste":"Dólares que entregaste"}</label>
      <input type="number" id="edit-cambio-usd" class="form-input" value="${info.montoUSD}" inputmode="decimal" step="any" oninput="previsualizarEditCambio()"></div>
    ${compra?`<div class="form-group">
      <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer;padding:10px 12px;background:var(--save-light);border-radius:var(--radius-sm)">
        <input type="checkbox" id="edit-cambio-ahorro" class="chk-custom" style="--chk:var(--save)" ${yaGuardado?"checked":""}>
        <span style="color:var(--save);font-weight:500">🏦 Guardarlos en el fondo de ahorro (no dejarlos como cash)</span>
      </label>
    </div>`:`<div class="form-group">
      <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer;padding:10px 12px;background:var(--save-light);border-radius:var(--radius-sm)">
        <input type="checkbox" id="edit-cambio-usaahorro" class="chk-custom" style="--chk:var(--save)" ${info.usaAhorro?"checked":""}>
        <span style="color:var(--save);font-weight:500">💸 Sale de mis ahorros (resta del fondo)</span>
      </label>
    </div>`}
    <div id="edit-cambio-tc" class="inset mb-10"></div>
    <div class="form-group"><label class="form-label" for="edit-cambio-fecha">Fecha</label>
      <input type="date" id="edit-cambio-fecha" class="form-input" value="${escapeHtml(info.fecha||"")}"></div>
    <div class="form-group"><label class="form-label" for="edit-cambio-nota">Nota</label>
      <textarea id="edit-cambio-nota" class="form-textarea">${escapeHtml(info.nota||"")}</textarea></div>`;
  document.getElementById("modal-edit").classList.add("open");
  const btnGuardar=document.querySelector("#modal-edit .btn-primary");
  if(btnGuardar) btnGuardar.setAttribute("onclick","guardarEditCambio()");
  previsualizarEditCambio();
}

// Al tildar o destildar "Operación MEP" el formulario cambia de forma (una compra MEP en pesos pide
// "Dólares que recibiste" en vez del "Importe USD" de siempre): se vuelve a dibujar con lo que ya
// se había tipeado, para no perderlo.
function onEditMepToggle(){
  const m=movs.find(x=>x.id===editingId);
  if(!m || m.tipo!=="Inversion") return;
  // querySelector, no getElementById — ver el comentario de onEditMonedaChange().
  const v=id=>{ const e=document.querySelector("#"+id); return e ? e.value : ""; };
  const chk=document.querySelector("#edit-mep");
  const usd=parseFloat(v("edit-mep-usd")||v("edit-usd"))||0;
  const copia={...m, mep:!!(chk&&chk.checked), ticker:v("edit-ticker"), importe:parseFloat(v("edit-ars"))||0,
               importeUSD:usd, fecha:v("edit-fecha"), cuenta:v("edit-cuenta")||m.cuenta, nota:v("edit-nota")};
  document.getElementById("edit-form-content").innerHTML=renderEditForm(copia);
  previsualizarMepUsd();
}

// Tipo de cambio en vivo debajo del campo de dólares de una compra MEP.
function previsualizarMepUsd(){
  const el=document.querySelector("#edit-mep-tc");
  const arsEl=document.querySelector("#edit-ars"), usdEl=document.querySelector("#edit-mep-usd");
  if(!el||!arsEl||!usdEl) return;
  const tc=tipoDeCambio(parseFloat(arsEl.value)||0, parseFloat(usdEl.value)||0);
  el.textContent = tc ? `Tipo de cambio: ${fmtS(tc)} por dólar` : "";
}

function previsualizarEditCambio(){
  const el=document.getElementById("edit-cambio-tc");
  if(!el) return;
  const tc=tipoDeCambio(parseFloat(document.getElementById("edit-cambio-ars").value)||0,
                        parseFloat(document.getElementById("edit-cambio-usd").value)||0);
  el.innerHTML=tc
    ? `<div class="seccion-label">Tipo de cambio</div><div style="font-size:18px;font-weight:600;color:var(--accent);margin-top:2px">${fmtS(tc)} por dólar</div>`
    : `<div class="txt-sm txt-muted">Poné los dos montos para ver el tipo de cambio.</div>`;
}

function guardarEditCambio(){
  const patas=patasDelCambio(editingCambioId, movs);
  const info=leerCambio(patas);
  if(!info){ showToast("No encontré las dos mitades de este cambio"); return; }
  const ars=parseFloat(document.getElementById("edit-cambio-ars").value)||0;
  const usd=parseFloat(document.getElementById("edit-cambio-usd").value)||0;
  const fecha=document.getElementById("edit-cambio-fecha").value;
  if(ars<=0||usd<=0){ showToast("Los dos montos tienen que ser mayores a cero"); return; }
  if(!fecha){ showToast("Poné la fecha"); return; }
  const nota=document.getElementById("edit-cambio-nota").value.trim();
  const compra=info.sentido==="compra";
  patas.forEach(m=>{
    m.fecha=fecha; m.nota=nota;
    const esPataARS = compra ? (m.cambioPata==="sale") : (m.cambioPata==="entra");
    if(esPataARS){ m.importe=Math.round(ars*100)/100; m.importeOrig=null; }
    else { m.importe=0; m.importeOrig=Math.round(usd*100)/100; }
  });
  // El depósito al fondo USD (si lo hay) sigue la edición: se actualiza si ya existía, se crea
  // si se tildó la casilla recién ahora, y se borra si se destildó.
  if(compra){
    const ahorroChk=document.getElementById("edit-cambio-ahorro");
    const existente=depositoDeCambio(editingCambioId, movs);
    if(ahorroChk && ahorroChk.checked){
      if(existente){ existente.fecha=fecha; existente.nota=nota; existente.importeOrig=Math.round(usd*100)/100; }
      else {
        const cuentaDestino=(patas.find(m=>m.cambioPata==="entra")||{}).cuenta;
        const nuevo=crearDepositoAhorroUSD({fecha, montoUSD:usd, cuenta:cuentaDestino, nota, origenCambioId:editingCambioId, idBase:Date.now()});
        if(nuevo) movs.push(nuevo);
      }
    } else if(existente){
      movs=movs.filter(m=>m!==existente);
    }
  } else {
    // "Sale de mis ahorros" vive en la pata que sale (ver crearCambio): no hay nada que crear
    // ni borrar aparte, solo actualizar la bandera con lo que diga la casilla.
    const usaAhorroChk=document.getElementById("edit-cambio-usaahorro");
    const paraSale=patas.find(m=>m.cambioPata==="sale");
    if(paraSale) paraSale.usaAhorro = !!(usaAhorroChk && usaAhorroChk.checked);
  }
  save();
  closeEditModal();
  showToast(`Cambio actualizado · ${fmtS(tipoDeCambio(ars,usd))} por dólar ✓`);
  renderMovs();
}

// Un solo handler para los dos selectores de moneda del modal de edición (el de un movimiento
// normal y el de uno frecuente): actualizan el mismo prefijo y, si corresponde, el label.
// El label de un frecuente siempre dice "Monto base" — no depende de la moneda, así que no se
// toca; el de un movimiento normal sí, igual que en el alta (toggleUSD).
// querySelector y no getElementById: los dos selectores son mutuamente excluyentes (un
// movimiento es frecuente o no lo es, nunca los dos a la vez), así que el que falta tiene que
// leerse como "no está" — y getElementById() no sirve para eso: en tests.html está parcheado
// para devolver un <div> descartable ante cualquier id ausente, así que a||b nunca cae al
// segundo. querySelector no está parcheado y sí devuelve null cuando el id no existe.
function onEditMonedaChange(){
  const monedaEl=document.querySelector("#edit-moneda")||document.querySelector("#edit-moneda-frec");
  if(!monedaEl) return;
  const isUSD=monedaEl.value==="USD";
  document.querySelectorAll(".edit-prefix-frec").forEach(p=>p.textContent=isUSD?"USD":"$");
  if(monedaEl.id==="edit-moneda"){
    const lbl=document.getElementById("edit-importe-label");
    if(lbl) lbl.textContent=isUSD?"Importe (USD)":"Importe (ARS)";
  }
}

// El alta deja crear una categoría nueva sin salir del formulario ("+ Cat."); el modal de
// edición no tenía ese botón. openCatModal() es el mismo de siempre — lo único que hace falta
// es que, al volver, el select de categoría DE ESTE modal se actualice (buildCats() solo toca
// el del alta). La bandera se consume una sola vez, en guardarNuevaCat().
let catModalDesdeEdit=false;
function openCatModalEdit(){
  catModalDesdeEdit=true;
  openCatModal();
}

function closeEditModal(){
  document.getElementById("modal-edit").classList.remove("open");
  editingId=null;
  editingCambioId=null;
}
// ¿Se puede volver frecuente un gasto o ingreso común desde el editor? Un ahorro, un retiro, un traspaso o un gasto con monto a recuperar tienen
// su propia lógica y no se repiten solos; tampoco los que son parte de algo (pago de un resumen, retiro de una venta, cobro de un gasto).
function puedeVolverseFrecuente(m){
  if(!m || m.frecuente || (m.tipo!=="Gasto" && m.tipo!=="Ingreso")) return false;
  if(m.pagoTarjeta || m.origenInvId || m.devolucionDeId || m.cambioId) return false;
  if(m.tipo==="Gasto" && (m.esAhorro || m.usaAhorro || m.traspaso || m.recuperable>0)) return false;
  return true;
}
// Ticker y cantidad de un movimiento del fondo de ahorro (la compra o venta que lo acompaña). Se muestran solo mientras el movimiento suma o resta del fondo.
// Un retiro que nació de una venta toma el ticker y la cantidad de esa venta si todavía no los tenía.
function fondoPosEditorHTML(m){
  const inv=m.origenInvId ? movs.find(x=>x.id===m.origenInvId) : null;
  const avisoLigado=inv ? `<p class="txt-xs" id="edit-fondo-ligado" style="margin:0 0 10px;padding:8px 10px;background:var(--invest-light);border-radius:var(--radius-sm)">🔗 Va junto con la ${isInvSalida(inv)?"venta":"compra"} de ${escapeHtml(inv.ticker||"")} del ${String(inv.fecha||"").split("-").reverse().join("/")}: el monto, la fecha y la cantidad se toman de ahí. Para cambiarlos, editá la inversión.</p>` : "";
  const tk=m.ticker || (inv && inv.ticker) || "", cant=m.cantidad>0 ? m.cantidad : (inv && inv.cantidad>0 ? inv.cantidad : 0);
  return `${avisoLigado}<div id="edit-fondo-pos" style="display:${(m.esAhorro||m.usaAhorro)?"":"none"}">
    <div class="two-col">
      <div class="form-group"><label class="form-label" for="edit-fondo-ticker">Ticker (opcional)</label>
        <input type="text" id="edit-fondo-ticker" class="form-input" placeholder="SPY" autocomplete="off" style="text-transform:uppercase;font-weight:600" value="${escapeHtml(tk)}"></div>
      <div class="form-group"><label class="form-label" for="edit-fondo-cantidad">Cantidad (opcional)</label>
        <input type="text" id="edit-fondo-cantidad" class="form-input" inputmode="decimal" placeholder="Ej: 28" autocomplete="off" value="${cant>0?String(cant).replace(".",","):""}"></div>
    </div>
    <p class="txt-xs txt-muted" style="margin:0 0 12px">Cuántos nominales compraste o vendiste con este movimiento del fondo.</p>
  </div>`;
}
function renderEditFormBase(m){
  if(m.tipo==="Gasto"||m.tipo==="Ingreso"){
    const esFrec=(m.tipo==="Gasto" || m.tipo==="Ingreso") && m.frecuente;
    const esIngFrec=esFrec && m.tipo==="Ingreso";
    const hoyYM=currentYM();
    const cambios=esFrec && Array.isArray(m.cambios) ? m.cambios.slice() : [];
    const montoVigente = esFrec ? getGastoFrecMontoEnMes(m, hoyYM) : 0;
    return `
      <div style="display:inline-block;font-size:10px;font-weight:600;padding:3px 9px;border-radius:10px;background:${m.tipo==="Gasto"?"var(--danger-light)":"var(--success-light)"};color:${m.tipo==="Gasto"?"var(--danger)":"var(--success)"};margin-bottom:10px">${esFrec?(esIngFrec?"🔁 INGRESO FRECUENTE":"🔁 GASTO FRECUENTE"):m.tipo.toUpperCase()}</div>
      ${esFrec?`
        <div class="inset" id="edit-frec-vigente">
          <div class="seccion-label mb-6">Monto vigente este mes</div>
          <div style="font-size:18px;font-weight:600;color:${esIngFrec?"var(--success)":"var(--danger)"}">${fmtMoneda(montoVigente, m.moneda)}</div>
        </div>
      `:""}
      <div class="form-group"><label class="form-label" id="edit-importe-label" for="edit-importe">${esFrec?"Monto base":(m.moneda==="USD"?"Importe (USD)":"Importe (ARS)")}</label>
        <div class="amount-wrap"><span class="amount-prefix edit-prefix-frec" id="edit-importe-prefix">${m.moneda==="USD"?"USD":"$"}</span>
          <input type="number" id="edit-importe" class="form-input amount-input" value="${m.moneda==="USD"?(m.importeOrig||0):(m.importe||0)}" inputmode="decimal" step="any">
        </div>
        ${esFrec?'<p style="font-size:10px;color:var(--muted);margin-top:4px">Monto inicial. Si querés actualizarlo desde un mes en adelante, usá "Registrar aumento" más abajo.</p>':""}
      </div>
      <!-- El alta siempre deja elegir Moneda; acá faltaba. Sin este selector, guardar un
           movimiento en USD sin tocar nada le escribía el valor en ARS TAMBIÉN (quedaban
           importe e importeOrig con el mismo número, y moneda="USD"): abrir y cerrar el modal
           corrompía el registro. Un select por rama porque cada una dispara algo distinto al
           cambiar — la frecuente además actualiza el prefijo de "Registrar aumento". -->
      ${esFrec?`
        <div class="form-group"><label class="form-label" for="edit-moneda-frec">Moneda</label>
          <select id="edit-moneda-frec" class="form-select" onchange="onEditMonedaChange()">
            <option value="ARS" ${(m.moneda||'ARS')==='ARS'?'selected':''}>🇦🇷 Pesos (ARS)</option>
            <option value="USD" ${m.moneda==='USD'?'selected':''}>🇺🇸 Dólares (USD)</option>
          </select>
        </div>
      `:`
        <div class="form-group"><label class="form-label" for="edit-moneda">Moneda</label>
          <select id="edit-moneda" class="form-select" onchange="onEditMonedaChange()">
            <option value="ARS" ${(m.moneda||'ARS')==='ARS'?'selected':''}>🇦🇷 Pesos (ARS)</option>
            <option value="USD" ${m.moneda==='USD'?'selected':''}>🇺🇸 Dólares (USD)</option>
          </select>
        </div>
      `}
      <div class="form-group"><label class="form-label" for="edit-cat">Categoría</label>
        <div class="u-row">
          <select id="edit-cat" class="form-select u-flex1" onchange="updateEditSubcats()"></select>
          <button type="button" class="btn-sm" onclick="openCatModalEdit()">+ Cat.</button>
        </div>
      </div>
      <div class="form-group"><label class="form-label" for="edit-subcat">Subcategoría</label>
        <select id="edit-subcat" class="form-select"></select>
      </div>
      <div class="form-group"><label class="form-label" for="edit-cuenta">Cuenta</label>
        <div class="u-row">
          <select id="edit-cuenta" class="form-select u-flex1">
            ${getCuentas().map(c=>`<option ${m.cuenta===c?'selected':''}>${escapeHtml(c)}</option>`).join("")}
            ${m.cuenta && !getCuentas().includes(m.cuenta)?`<option selected>${escapeHtml(m.cuenta)}</option>`:""}
          </select>
          <button type="button" class="btn-sm" onclick="agregarCuentaRapida('edit-cuenta')" title="Agregar cuenta nueva">+ Cta</button>
        </div>
      </div>
      ${esFrec?`
        <div class="two-col">
          <div class="form-group"><label class="form-label" for="edit-frec-inicio">Mes de inicio</label>
            <input type="month" id="edit-frec-inicio" class="form-input" value="${m.mesInicio||currentYM()}">
          </div>
          <div class="form-group"><label class="form-label" for="edit-frec-fin">Mes de fin (opcional)</label>
            <input type="month" id="edit-frec-fin" class="form-input" value="${m.mesFin||''}">
          </div>
        </div>
        ${esIngFrec?`<div class="form-group"><label class="form-label" for="edit-frec-dia">Cobra el día</label>
          <input type="number" id="edit-frec-dia" class="form-input" value="${diaCobroDe(m)}" placeholder="Ej: 5" inputmode="numeric" min="1" max="31" step="1">
          <p style="font-size:10px;color:var(--muted);margin-top:4px">Entra a tu balance cuando llega ese día de cada mes (en los meses cortos, el último día).</p>
        </div>`:`<div class="form-group"><label class="form-label" for="edit-frec-dia">Vence el día (opcional)</label>
          <input type="number" id="edit-frec-dia" class="form-input" value="${diaValido(m.diaVto)||""}" placeholder="Ej: 10" inputmode="numeric" min="1" max="31" step="1">
          <p style="font-size:10px;color:var(--muted);margin-top:4px">Con el día cargado, la app te avisa unos días antes si todavía no lo marcaste como pagado.</p>
        </div>`}
        <div style="background:var(--warning-light);border-radius:var(--radius-sm);padding:12px;margin-bottom:12px">
          <div style="font-size:13px;font-weight:600;margin-bottom:8px">📈 Registrar aumento de precio</div>
          <p style="font-size:11px;color:var(--muted);margin-bottom:8px">El nuevo monto se aplicará desde el mes elegido en adelante.</p>
          <div class="form-group"><label class="form-label" for="edit-frec-aum-mes">Desde el mes</label>
            <input type="month" id="edit-frec-aum-mes" class="form-input" value="${hoyYM}">
          </div>
          <div class="form-group aum-edit-monto"><label class="form-label" for="edit-frec-aum-monto">Nuevo monto</label>
            <div class="amount-wrap"><span class="amount-prefix edit-prefix-frec">${m.moneda==='USD'?'USD':'$'}</span>
              <input type="number" id="edit-frec-aum-monto" class="form-input amount-input" placeholder="${montoVigente}" inputmode="decimal" step="any">
            </div>
          </div>
        </div>
        ${cambios.length?`
          <div id="edit-frec-hist">
          <div class="seccion-label mb-6">Historial de aumentos</div>
          <div style="background:var(--bg);border-radius:var(--radius-sm);padding:8px 12px;margin-bottom:12px">
            ${cambios.sort((a,b)=>a.desde.localeCompare(b.desde)).map((c,i)=>`
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;padding:4px 0;${i<cambios.length-1?'border-bottom:1px solid var(--border)':''}">
                <span>${mesLbl(c.desde)}: <strong>${fmtMoneda(c.monto, m.moneda)}</strong></span>
                <button class="tx-del" style="color:var(--danger)" onclick="borrarCambioFrec(${i})" title="Eliminar este aumento">×</button>
              </div>
            `).join("")}
          </div></div>`:""}
        <div id="edit-frec-baja" style="background:var(--danger-light);border-radius:var(--radius-sm);padding:12px;margin-bottom:12px">
          <div style="font-size:13px;font-weight:600;margin-bottom:6px;color:var(--danger)">🛑 Dar de baja</div>
          <p style="font-size:11px;color:var(--muted);margin-bottom:8px">Deja de aparecer desde el próximo mes. Los meses anteriores quedan en el historial.</p>
          <button type="button" class="btn-sm" style="color:var(--danger);width:100%" onclick="darDeBajaFrecGasto(${m.id})">Dar de baja desde ${mesLbl(mesActual)}</button>
        </div>
      `:`
      <div class="form-group"><label class="form-label" for="edit-fecha">Fecha</label>
        <input type="date" id="edit-fecha" class="form-input" value="${(m.fecha||'').slice(0,10)}">
        <div style="display:flex;gap:6px;margin-top:8px">
          <button type="button" class="btn-sm date-quick-chip" style="flex:1;font-size:11px" onclick="setFechaQuick('edit-fecha',0)">Hoy</button>
          <button type="button" class="btn-sm date-quick-chip" style="flex:1;font-size:11px" onclick="setFechaQuick('edit-fecha',-1)">Ayer</button>
          <button type="button" class="btn-sm date-quick-chip" style="flex:1;font-size:11px" onclick="setFechaQuick('edit-fecha',-2)">-2d</button>
          <button type="button" class="btn-sm date-quick-chip" style="flex:1;font-size:11px" onclick="setFechaQuick('edit-fecha',-7)">-7d</button>
        </div>
      </div>`}
      <div class="form-group"><label class="form-label" for="edit-nota">Nota</label>
        <textarea id="edit-nota" class="form-textarea">${escapeHtml(m.nota)}</textarea>
      </div>
      ${m.tipo==="Gasto" ? fondoPosEditorHTML(m) : ""}
      ${m.tipo==="Ingreso" ? bloqueSaleDeAhorroEditorIngreso(m) : ""}
      ${!esFrec && puedeVolverseFrecuente(m)?`
      <div class="form-group">
        <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer;padding:10px 12px;background:var(--accent-light);border-radius:var(--radius-sm)">
          <input type="checkbox" id="edit-hacer-frec" class="chk-custom" style="--chk:var(--accent)">
          <span style="color:var(--accent);font-weight:500">🔁 ${m.tipo==="Ingreso"?"Es un ingreso frecuente (se repite todos los meses)":"Es un gasto frecuente (se repite todos los meses)"}</span>
        </label>
        <div class="txt-xs txt-muted" style="margin:6px 4px 0">${m.tipo==="Ingreso"?"Desde el mes de la fecha, cada mes figura como «por cobrar» el mismo día y lo marcás cobrado. Este mes queda como está.":"Desde el mes de la fecha, cada mes aparece solo y lo marcás pagado. Este mes queda como está."}</div>
      </div>`:""}
      ${m.tipo==="Gasto" && !esFrec?`
      <div class="form-group">
        <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer;padding:10px 12px;background:var(--save-light);border-radius:var(--radius-sm);margin-bottom:6px">
          <input type="checkbox" id="edit-ahorro" class="chk-custom" style="--chk:var(--save)" ${m.esAhorro?"checked":""} onchange="onEditAhorroToggle()">
          <span style="color:var(--save);font-weight:500">🏦 Es un ahorro (suma al fondo)</span>
        </label>
        <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer;padding:10px 12px;background:var(--save-light);border-radius:var(--radius-sm)">
          <input type="checkbox" id="edit-usa-ahorro" class="chk-custom" style="--chk:var(--save)" ${m.usaAhorro?"checked":""} onchange="onEditUsaAhorroToggle()">
          <span style="color:var(--save);font-weight:500">💸 Sale de mis ahorros (resta del fondo)</span>
        </label>
        <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer;padding:10px 12px;background:var(--accent-light);border-radius:var(--radius-sm);margin-top:6px">
          <input type="checkbox" id="edit-traspaso" class="chk-custom" style="--chk:var(--accent)" ${m.traspaso?"checked":""}>
          <span style="color:var(--accent);font-weight:500">↔️ Es un traspaso (cambia de bolsillo, no lo gastaste)</span>
        </label>
      </div>
      <div class="form-group" data-funcion="recuperable">
        <label class="form-label" for="edit-recup">Monto recuperable (opcional)</label>
        <div class="amount-wrap"><span class="amount-prefix">$</span>
          <input type="number" id="edit-recup" class="form-input amount-input" value="${m.recuperable||0}" inputmode="decimal" step="any">
        </div>
      </div>`:""}
    `;
  }
  if(m.tipo==="Inversion"){
    // Una compra MEP en pesos no tiene "Importe USD" de inversión: los dólares son lo que recibió,
    // y al cargarlos pasa a ser una compra de dólares (ver convertirMepEnCambio).
    const mep=esCompraMepEditable(m);
    return `
      <div style="display:inline-block;font-size:10px;font-weight:600;padding:3px 9px;border-radius:10px;background:var(--invest-light);color:var(--invest);margin-bottom:10px">INVERSIÓN · ${escapeHtml(m.subcat)}</div>
      <div class="form-group"><label class="form-label" for="edit-ticker">Ticker / Fondo</label>
        <input type="text" id="edit-ticker" class="form-input" value="${escapeHtml(m.ticker)}">
      </div>
      <div class="form-group"><label class="form-label" for="edit-cantidad">Cantidad (opcional)</label>
        <input type="text" id="edit-cantidad" class="form-input" inputmode="decimal" placeholder="Nominales o cuotapartes" value="${m.cantidad>0?String(m.cantidad).replace(".",","):""}">
      </div>
      <div class="form-group">
        <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer;padding:10px 12px;background:var(--accent-light);border-radius:var(--radius-sm)">
          <input type="checkbox" id="edit-sin-plata" class="chk-custom" style="--chk:var(--accent)" ${m.soloPosicion===true?"checked":""}>
          <span style="color:var(--accent);font-weight:500">📋 Solo cierra la posición: no entró ni salió plata de mi bolsillo</span>
        </label>
      </div>
      <div class="form-group">
        <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer;padding:10px 12px;background:var(--accent-light);border-radius:var(--radius-sm)">
          <input type="checkbox" id="edit-mep" class="chk-custom" style="--chk:var(--accent)" ${m.mep===true?"checked":""} onchange="onEditMepToggle()">
          <span style="color:var(--accent);font-weight:500">💵 Operación MEP (compra o venta de dólares)</span>
        </label>
      </div>
      ${mep?`
      <div class="form-group"><label class="form-label" for="edit-ars">Pesos que pagaste</label>
        <div class="amount-wrap"><span class="amount-prefix">$</span>
          <input type="number" id="edit-ars" class="form-input" style="padding-left:26px" value="${m.importe||0}" inputmode="decimal" step="any" oninput="previsualizarMepUsd()">
        </div>
      </div>
      <div class="form-group" style="background:var(--accent-light);border-radius:var(--radius-sm);padding:12px">
        <label class="form-label" for="edit-mep-usd" style="color:var(--accent);font-weight:600">💵 Dólares que recibiste</label>
        <div class="amount-wrap"><span class="amount-prefix" style="font-size:11px;left:8px">USD</span>
          <input type="number" id="edit-mep-usd" class="form-input" style="padding-left:40px" value="${m.importeUSD||""}" placeholder="0" inputmode="decimal" step="any" oninput="previsualizarMepUsd()">
        </div>
        <div id="edit-mep-tc" class="txt-xs txt-muted" style="margin-top:6px"></div>
        <p class="txt-xs txt-muted" style="margin:8px 0 10px;line-height:1.45">Al cargarlos, esta compra pasa a ser una compra de dólares: deja de figurar como inversión, y los dólares suman a tu saldo en USD y al Dashboard.</p>
        <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer;padding:10px 12px;background:var(--save-light);border-radius:var(--radius-sm)">
          <input type="checkbox" id="edit-mep-ahorro" class="chk-custom" style="--chk:var(--save)">
          <span style="color:var(--save);font-weight:500">🏦 Guardarlos en el fondo de ahorro</span>
        </label>
      </div>`:`
      <div class="two-col">
        <div class="form-group"><label class="form-label" for="edit-ars">Importe ARS</label>
          <div class="amount-wrap"><span class="amount-prefix">$</span>
            <input type="number" id="edit-ars" class="form-input" style="padding-left:26px" value="${m.importe||0}" inputmode="decimal" step="any">
          </div>
        </div>
        <div class="form-group"><label class="form-label" for="edit-usd">Importe USD</label>
          <div class="amount-wrap"><span class="amount-prefix" style="font-size:11px;left:8px">USD</span>
            <input type="number" id="edit-usd" class="form-input" style="padding-left:40px" value="${m.importeUSD||0}" inputmode="decimal" step="any">
          </div>
        </div>
      </div>`}
      <div class="form-group"><label class="form-label" for="edit-fecha">Fecha</label>
        <input type="date" id="edit-fecha" class="form-input" value="${(m.fecha||'').slice(0,10)}">
      </div>
      <div class="form-group"><label class="form-label" for="edit-cuenta">Cuenta</label>
        <div class="u-row">
          <select id="edit-cuenta" class="form-select u-flex1">
            ${getCuentas().map(c=>`<option ${m.cuenta===c?'selected':''}>${escapeHtml(c)}</option>`).join("")}
            ${m.cuenta && !getCuentas().includes(m.cuenta)?`<option selected>${escapeHtml(m.cuenta)}</option>`:""}
          </select>
          <button type="button" class="btn-sm" onclick="agregarCuentaRapida('edit-cuenta')" title="Agregar cuenta nueva">+ Cta</button>
        </div>
      </div>
      ${bloqueSaleDeAhorroEditor(m)}
      ${bloqueFondoCompraEditor(m)}
      <div class="form-group"><label class="form-label" for="edit-nota">Nota</label>
        <textarea id="edit-nota" class="form-textarea">${escapeHtml(m.nota)}</textarea>
      </div>
    `;
  }
  return `<p style="color:var(--muted)">Tipo de movimiento no editable.</p>`;
}

// ═══════════════════════════════════════════
// VISTAS DEL EDITOR (Datos · Fecha · Opciones · Todo…)
// ═══════════════════════════════════════════
// Todos los editores (gasto o ingreso común, frecuente, inversión, compra en cuotas) se ven por partes, igual que el del gasto frecuente de tarjeta: arriba una
// barra con los grupos y abajo solo los campos del grupo elegido; "Todo" muestra el formulario entero. Cada tipo tiene sus propios grupos (EDIT_LAYOUTS), y los campos
// ocultos siguen en la página: Guardar lee todo, esté o no a la vista. Se arma sobre el HTML ya generado: cada bloque se asigna a un grupo por los id que contiene.
const EDIT_LAYOUTS={
  normal:{tabs:[["datos","Datos"],["cuando","Fecha y cuenta"],["opciones","Opciones"],["todo","Todo"]],
    reglas:{datos:["edit-fondo-ligado","edit-importe","edit-moneda","edit-cat","edit-subcat","edit-nota"], cuando:["edit-fecha","edit-cuenta"], opciones:["edit-ahorro","edit-hacer-frec","edit-fondo-pos","edit-ing-sale","edit-recup"]}},
  frec:{tabs:[["datos","Datos"],["monto","Monto"],["fechas","Fechas"],["todo","Todo"]],
    reglas:{datos:["edit-cat","edit-subcat","edit-cuenta","edit-nota"], monto:["edit-importe","edit-moneda-frec","edit-frec-vigente","edit-frec-aum-mes","edit-frec-hist"], fechas:["edit-frec-inicio","edit-frec-fin","edit-frec-dia","edit-frec-baja"]}},
  inv:{tabs:[["datos","Datos"],["cuando","Fecha y cuenta"],["opciones","Opciones"],["todo","Todo"]],
    reglas:{datos:["edit-ticker","edit-cantidad","edit-mep","edit-sin-plata","edit-ars","edit-usd","edit-mep-usd","edit-nota"], cuando:["edit-fecha","edit-cuenta"], opciones:["edit-inv-sale","edit-inv-fondo-compra"]}},
  cuotas:{tabs:[["datos","Datos"],["monto","Monto y cuotas"],["todo","Todo"]],
    reglas:{datos:["edit-tc-desc","edit-tc-tarj","edit-tc-cat","edit-tc-cuenta","edit-tc-nota"], monto:["edit-tc-moneda","edit-tc-total","edit-tc-beneficio","edit-tc-cuotas","edit-tc-inicio"]}}
};
let editVista="datos";
let editLayoutActual=null;
// HTML del formulario con la barra de vistas y los bloques marcados (data-evista). Los grupos sin ningún campo (por ejemplo "Opciones" de un ingreso sin fondos) no
// aparecen en la barra. Sin layout (o si el HTML ya trae su propia barra), no toca nada.
function conVistasEdicion(html, clave){
  const L=EDIT_LAYOUTS[clave];
  if(!L || html.includes("edit-vistas")) return html;
  const t=document.createElement("template");
  t.innerHTML=html;
  const hijos=[...t.content.children], usados={};
  hijos.forEach(h=>{
    for(const v of Object.keys(L.reglas)){
      if(L.reglas[v].some(id=>h.id===id || h.querySelector("#"+id))){ h.dataset.evista=v; usados[v]=(usados[v]||0)+1; break; }
    }
  });
  const tabs=L.tabs.filter(([k])=>k==="todo" || usados[k]);
  const actual=tabs.some(([k])=>k===editVista) ? editVista : "datos";
  hijos.forEach(h=>{ if(h.dataset.evista) h.classList.toggle("vista-oculta", !(actual==="todo" || h.dataset.evista===actual)); });
  const barra=document.createElement("div");
  barra.className="seg-filter edit-vistas"; barra.setAttribute("role","tablist"); barra.setAttribute("aria-label","Qué parte editar");
  barra.innerHTML=tabs.map(([k,n])=>`<button type="button" class="seg-btn${actual===k?" active":""}" role="tab" aria-selected="${actual===k}" data-evista-btn="${k}" onclick="setVistaEdit('${k}')">${n}</button>`).join("");
  if(hijos.length>1) hijos[0].after(barra); else t.content.prepend(barra);   // después de la etiqueta del tipo
  editLayoutActual=clave;
  return t.innerHTML;
}
function setVistaEdit(v){
  editVista=v;
  const cont=document.getElementById("edit-form-content"); if(!cont) return;
  cont.querySelectorAll("[data-evista]").forEach(el=>el.classList.toggle("vista-oculta", !(v==="todo" || el.dataset.evista===v)));
  cont.querySelectorAll("[data-evista-btn]").forEach(b=>{ const on=b.dataset.evistaBtn===v; b.classList.toggle("active",on); b.setAttribute("aria-selected",on?"true":"false"); });
}
// Si Guardar se frena por un campo inválido que está en otro grupo, se pasa a ese grupo para que se vea qué corregir.
function irAlCampoEdit(id){
  const cont=document.getElementById("edit-form-content"); if(!cont) return;
  const el=cont.querySelector("#"+id); if(!el) return;
  const bloque=el.closest("[data-evista]");
  if(bloque && bloque.classList.contains("vista-oculta")) setVistaEdit(bloque.dataset.evista);
  if(el.focus) el.focus();
}
function renderEditForm(m){
  const clave=(m.tipo==="Gasto"||m.tipo==="Ingreso") ? (m.frecuente?"frec":"normal") : (m.tipo==="Inversion" ? "inv" : null);
  return conVistasEdicion(renderEditFormBase(m), clave);
}
function populateEditCatSelect(tipoMov,currentCat,currentSubcat){
  const cats=getCats(tipoMov);
  const keys=ordenarCats(tipoMov, cats);
  let opts=keys.map(c=>`<option value="${escapeHtml(c)}" ${c===currentCat?"selected":""}>${getIcon(c)} ${escapeHtml(c)}</option>`);
  // Si la categoría actual no está en las opciones (ej: vino del Excel con otro nombre), agregarla
  if(currentCat && !cats[currentCat]){
    opts.unshift(`<option value="${escapeHtml(currentCat)}" selected>${escapeHtml(currentCat)}</option>`);
  }
  document.getElementById("edit-cat").innerHTML=opts.join("");
  // Subcategorías
  const subList=cats[currentCat]||[];
  let subOpts=subList.map(s=>`<option ${s===currentSubcat?"selected":""}>${escapeHtml(s)}</option>`);
  if(currentSubcat && !subList.includes(currentSubcat)){
    subOpts.unshift(`<option selected>${escapeHtml(currentSubcat)}</option>`);
  }
  if(!subOpts.length) subOpts.push("<option>Otros</option>");
  document.getElementById("edit-subcat").innerHTML=subOpts.join("");
}
function updateEditSubcats(){
  const m=movs.find(x=>x.id===editingId);
  if(!m) return;
  const cat=document.getElementById("edit-cat").value;
  const cats=getCats(m.tipo);
  const subList=cats[cat]||["Otros"];
  document.getElementById("edit-subcat").innerHTML=subList.map(s=>`<option>${escapeHtml(s)}</option>`).join("");
}
function guardarEdit(){
  const m=movs.find(x=>x.id===editingId);
  if(!m){closeEditModal();return;}
  if(m.tipo==="Gasto"||m.tipo==="Ingreso"){
    const imp=parseFloat(document.getElementById("edit-importe").value)||0;
    if(imp<=0){ irAlCampoEdit("edit-importe"); showToast("Ingresá un importe válido");return;}
    // Se guarda en importe (ARS) o importeOrig (USD) según la moneda elegida — para un
    // movimiento frecuente y para uno normal por igual. Antes esto SOLO pasaba si era
    // frecuente: un Gasto o Ingreso en USD normal no tenía selector de moneda, así que
    // guardarEdit() le escribía el número en `importe` sin tocar `importeOrig` ni `moneda`.
    // Resultado: abrir el modal y guardar sin cambiar nada dejaba el registro con el mismo
    // monto en las dos monedas a la vez.
    // querySelector, no getElementById — ver el comentario de onEditMonedaChange() más arriba.
    const monedaEl=document.querySelector("#edit-moneda-frec")||document.querySelector("#edit-moneda");
    if(monedaEl){
      const nuevaMoneda=monedaEl.value;
      m.moneda=nuevaMoneda;
      const isUSD=nuevaMoneda==="USD";
      m.importe = isUSD ? 0 : Math.round(imp*100)/100;
      m.importeOrig = isUSD ? Math.round(imp*100)/100 : null;
    } else {
      m.importe=Math.round(imp*100)/100;
    }
    m.cat=document.getElementById("edit-cat").value;
    m.subcat=document.getElementById("edit-subcat").value;
    const cuentaEl=document.getElementById("edit-cuenta");
    if(cuentaEl) m.cuenta=cuentaEl.value;
    // Si es frecuente: guardar mesInicio/mesFin y procesar aumento si está cargado
    if(m.frecuente){
      const ini=document.getElementById("edit-frec-inicio").value;
      const fin=document.getElementById("edit-frec-fin").value||null;
      if(!ini){showToast("Indicá el mes de inicio");return;}
      if(fin&&fin<ini){showToast("El mes de fin no puede ser antes del inicio");return;}
      m.mesInicio=ini;
      m.mesFin=fin;
      // querySelector, no getElementById — ver el comentario de onEditMonedaChange() más arriba.
      const diaEl=document.querySelector("#edit-frec-dia");
      if(diaEl){
        const dv=diaValido(diaEl.value);
        if(m.tipo==="Ingreso"){ if(dv!==null) m.diaCobro=dv; else delete m.diaCobro; }   // el ingreso cobra, no vence
        else if(dv!==null) m.diaVto=dv; else delete m.diaVto;
      }
      const aumMes=document.getElementById("edit-frec-aum-mes").value;
      const aumMonto=parseFloat(document.getElementById("edit-frec-aum-monto").value)||0;
      if(aumMes && aumMonto>0){
        if(!Array.isArray(m.cambios)) m.cambios=[];
        const existIdx=m.cambios.findIndex(c=>c.desde===aumMes);
        if(existIdx>=0) m.cambios[existIdx].monto=Math.round(aumMonto*100)/100;
        else m.cambios.push({desde:aumMes, monto:Math.round(aumMonto*100)/100});
      }
    } else {
      m.fecha=document.getElementById("edit-fecha").value;
      // Volverlo frecuente: empieza en el mes de su fecha (ese mes queda como estaba) y desde ahí se repite cada mes.
      const hacerFrec=document.getElementById("edit-hacer-frec");
      if(hacerFrec && hacerFrec.checked && puedeVolverseFrecuente(m)){
        m.frecuente=true;
        m.mesInicio=String(m.fecha||"").slice(0,7) || currentYM();
        m.mesFin=null; m.cambios=[];
        m.pagos=m.pagos||{};
        if(m.tipo==="Ingreso") m.pagos[m.mesInicio]=true;   // el de este mes ya lo cobraste (es el que cargaste): no queda como «por cobrar»
        if(typeof showToast==="function") showToast(m.tipo==="Ingreso" ? "🔁 Ingreso frecuente: se repite todos los meses" : "🔁 Gasto frecuente: se repite todos los meses");
      }
    }
    m.nota=document.getElementById("edit-nota").value.trim();
    if(m.tipo==="Gasto" && !m.frecuente){
      m.esAhorro=document.getElementById("edit-ahorro").checked;
      m.usaAhorro=document.getElementById("edit-usa-ahorro").checked;
      m.traspaso=document.getElementById("edit-traspaso").checked;
      // No pueden ser ambos
      if(m.esAhorro && m.usaAhorro) m.usaAhorro=false;
      m.recuperable=parseFloat(document.getElementById("edit-recup").value)||0;
      // Ticker y cantidad de la compra o venta del fondo. Si el retiro viene de una venta, esa venta también se entera de la cantidad.
      const tkEl=document.querySelector("#edit-fondo-ticker"), cEl=document.querySelector("#edit-fondo-cantidad");
      if(tkEl && cEl){
        if(m.esAhorro || m.usaAhorro){
          const tk=nombreSeguro(tkEl.value.trim()).toUpperCase(), c=parseFloat(limpiarImporte(cEl.value))||0;
          if(tk) m.ticker=tk; else delete m.ticker;
          if(c>0 && c<1e13) m.cantidad=Math.round(c*1e6)/1e6; else delete m.cantidad;
          const venta=m.origenInvId ? movs.find(x=>x.id===m.origenInvId) : null;
          if(venta && m.cantidad>0) venta.cantidad=m.cantidad;
        } else { delete m.ticker; delete m.cantidad; }   // ya no es un movimiento del fondo
      }
    }
    // Un pago de resumen sigue ligado a su moneda: si se cambia acá, el resumen lo tiene que saber.
    if(m.pagoTarjeta) m.pagoTarjeta.moneda=m.moneda==="USD"?"USD":"ARS";
  } else if(m.tipo==="Inversion"){
    // querySelector, no getElementById — ver el comentario de onEditMonedaChange() más arriba.
    // Si está el campo de dólares de una compra MEP, es ese; si no, el "Importe USD" de siempre.
    const mepUsdEl=document.querySelector("#edit-mep-usd");
    const ars=parseFloat(document.getElementById("edit-ars").value)||0;
    const usd=parseFloat((mepUsdEl||document.getElementById("edit-usd")).value)||0;
    if(ars<=0&&usd<=0){ irAlCampoEdit(mepUsdEl?"edit-mep-usd":"edit-ars"); showToast("Ingresá al menos un importe");return;}
    m.ticker=tickerParaGuardar(document.getElementById("edit-ticker").value.trim(), movs.filter(x=>x!==m));
    const cantEl=document.querySelector("#edit-cantidad");
    if(cantEl){ const c=parseFloat(limpiarImporte(cantEl.value))||0; if(c>0 && c<1e13) m.cantidad=Math.round(c*1e6)/1e6; else delete m.cantidad; }
    m.importe=Math.round(ars*100)/100;
    const mepChk=document.querySelector("#edit-mep");
    if(mepChk) m.mep=mepChk.checked;
    const sinPlataChk=document.querySelector("#edit-sin-plata");
    if(sinPlataChk){ if(sinPlataChk.checked) m.soloPosicion=true; else delete m.soloPosicion; }
    m.fecha=document.getElementById("edit-fecha").value;
    const cuentaInvEl=document.getElementById("edit-cuenta");
    if(cuentaInvEl) m.cuenta=cuentaInvEl.value;
    m.nota=document.getElementById("edit-nota").value.trim();
    if(mepUsdEl && usd>0){
      if(ars<=0){showToast("Poné los pesos que pagaste");return;}
      m.importeUSD=0;
      const ahorroEl=document.querySelector("#edit-mep-ahorro");
      const conv=convertirMepEnCambio(m, usd, {guardarEnFondo:!!(ahorroEl&&ahorroEl.checked), lista:movs, idDeposito:Date.now()});
      if(!conv){showToast("No pude cargar los dólares");return;}
      movs.splice(movs.findIndex(x=>x.id===m.id), 1, conv.sale, conv.entra);
      if(conv.deposito) movs.push(conv.deposito);
      save();
      vibrar([15,50,15]);
      closeEditModal();
      const tc=tipoDeCambio(conv.montoARS, conv.montoUSD);
      showToast(`Compra de dólares cargada${tc?` · ${fmtS(tc)} por dólar`:""}${conv.deposito?" · al fondo de ahorro":""} ✓`);
      renderMovs();
      renderInv();
      renderAhorro();
      if(document.getElementById("dash-cuentas")) renderDashCuentas();
      return;
    }
    m.importeUSD = mepUsdEl ? 0 : Math.round(usd*100)/100;
  }
  if(m.tipo==="Ingreso"){ aplicarSaleDeAhorroEditorIngreso(m); sincronizarRetiroDeIngreso(m, movs); }   // lo mismo para un ingreso que sale de un fondo
  if(m.tipo==="Inversion"){ aplicarSaleDeAhorroEditor(m); aplicarFondoCompraEditor(m); sincronizarRetiroLigado(m, movs); }   // el retiro del fondo que acompaña a una venta se pone igual
  save();
  vibrar([15,50,15]);
  closeEditModal();
  showToast("Movimiento actualizado ✓");
  renderMovs();
  if(m.tipo==="Inversion") renderInv();
  if(m.tipo==="Gasto" && (m.esAhorro||m.usaAhorro)) renderAhorro();
  if(document.getElementById("dash-cuentas")) renderDashCuentas();
}

