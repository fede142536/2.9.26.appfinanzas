// ═══════════════════════════════════════════
// COMPRAS VIEJAS → BANCO DE SU TARJETA
// ═══════════════════════════════════════════
// Desde que cada tarjeta tiene su banco (Configuración › Nombres de tarjetas), las compras nuevas toman ese banco como cuenta. Las viejas quedaron con la cuenta que tenían (la que
// predijo la categoría, o ninguna). Esta pantalla las pasa al banco de su tarjeta, pero PRIMERO muestra ejemplos de lo que va a cambiar y no toca nada hasta que tocás «Aplicar».
// Por defecto solo completa las que no tienen cuenta; las que ya tienen otra se cambian solo si lo pedís. Se puede deshacer.

// Pura. Qué cambiaría: [{tarjeta, banco, items:[{id, desc, fecha, de, a}], sinCuenta, conOtra}] — solo tarjetas con banco configurado y con algo que cambiar.
function propuestaBancoTarjetas(lista, mapa){
  const por={};
  (lista||[]).forEach(t=>{
    const banco=(mapa||{})[t && t.tarjeta];
    if(!t || !banco) return;
    const actual=String(t.cuenta||"");
    if(actual===banco) return;
    const g=por[t.tarjeta]||(por[t.tarjeta]={tarjeta:t.tarjeta, banco, items:[], sinCuenta:0, conOtra:0});
    g.items.push({id:t.id, desc:t.desc||t.cat||"Compra", fecha:String(t.fecha||"").slice(0,10), de:actual, a:banco});
    if(actual) g.conOtra++; else g.sinCuenta++;
  });
  return Object.values(por).sort((a,b)=>b.items.length-a.items.length);
}
// Pura. Los ids que se cambian según la elección: las tarjetas tildadas y, si `pisar`, también las que ya tienen otra cuenta.
function idsAMigrarBanco(propuesta, tarjetasOn, pisar){
  const ids=[];
  (propuesta||[]).filter(g=>!tarjetasOn || tarjetasOn.includes(g.tarjeta)).forEach(g=>g.items.forEach(i=>{ if(pisar || !i.de) ids.push(i.id); }));
  return ids;
}

let migrarBancoSel={off:[], pisar:false};
function abrirMigrarBanco(){
  migrarBancoSel={off:[], pisar:false};
  renderMigrarBanco();
  document.getElementById("modal-migrar-banco").classList.add("open");
}
function cerrarMigrarBanco(){ document.getElementById("modal-migrar-banco").classList.remove("open"); }
function migrarBancoTarjetasOn(prop){ return prop.map(g=>g.tarjeta).filter(t=>!migrarBancoSel.off.includes(t)); }
function renderMigrarBanco(){
  const body=document.getElementById("migrar-banco-body"); if(!body) return;
  const mapa=leerBancosTc(), prop=propuestaBancoTarjetas(tcs, mapa);
  if(!Object.keys(mapa).length){ body.innerHTML=`<p class="txt-sm txt-muted">Todavía no le asignaste un banco a ninguna tarjeta. Hacelo arriba, en «Nombres de tarjetas», y volvé acá.</p>`; return; }
  if(!prop.length){ body.innerHTML=`<p class="txt-sm">✓ Todas tus compras ya están en el banco de su tarjeta. No hay nada para pasar.</p>`; return; }
  const on=migrarBancoTarjetasOn(prop), n=idsAMigrarBanco(prop, on, migrarBancoSel.pisar).length;
  const fila=i=>`<div class="migr-ej"><span>${escapeHtml(i.desc)} <span class="txt-muted">· ${escapeHtml(i.fecha.split("-").reverse().join("/"))}</span></span><span class="txt-muted">${i.de?escapeHtml(i.de):"sin cuenta"} → <strong>${escapeHtml(i.a)}</strong></span></div>`;
  body.innerHTML=`<p class="txt-xs txt-muted" style="margin:0 2px 10px;line-height:1.45">Esto es una vista previa: <strong>no se cambia nada</strong> hasta que toques «Aplicar». Ejemplos de lo que pasaría con cada tarjeta:</p>
    ${prop.map(g=>{
      const ej=[...g.items.filter(i=>!migrarBancoSel.pisar ? !i.de : true)].sort((a,b)=>b.fecha.localeCompare(a.fecha)).slice(0,4);
      const afecta=migrarBancoSel.pisar ? g.items.length : g.sinCuenta;
      return `<div class="migr-tc"><label class="migr-tc-cab"><input type="checkbox" ${on.includes(g.tarjeta)?"checked":""} onchange="migrarBancoTilde(${attrJS(g.tarjeta)}, this.checked)">
        <span><strong>${escapeHtml(g.tarjeta)}</strong> → ${escapeHtml(g.banco)}<br><span class="txt-xs txt-muted">${g.sinCuenta} sin cuenta · ${g.conOtra} con otra cuenta</span></span><span class="num">${afecta}</span></label>
        ${ej.length?ej.map(fila).join(""):`<p class="txt-xs txt-muted" style="margin:4px 2px">Ninguna sin cuenta: todas tienen otra. Tildá la opción de abajo para cambiarlas.</p>`}</div>`;
    }).join("")}
    <label class="migr-pisar"><input type="checkbox" ${migrarBancoSel.pisar?"checked":""} onchange="migrarBancoPisar(this.checked)"><span>También cambiar las que <strong>ya tienen otra cuenta</strong><br><span class="txt-xs txt-muted">Sin esto, solo se completan las que no tienen ninguna.</span></span></label>
    <button type="button" class="btn-primary" style="background:var(--accent);color:var(--on-solid,#fff);margin-top:12px" ${n?"":"disabled"} onclick="aplicarMigrarBanco()">Aplicar a ${n} ${n===1?"compra":"compras"}</button>
    <button type="button" class="btn-sm" style="width:100%;margin-top:8px" onclick="cerrarMigrarBanco()">Cancelar</button>`;
}
function migrarBancoTilde(t, on){ migrarBancoSel.off=migrarBancoSel.off.filter(x=>x!==t); if(!on) migrarBancoSel.off.push(t); renderMigrarBanco(); }
function migrarBancoPisar(on){ migrarBancoSel.pisar=!!on; renderMigrarBanco(); }

async function aplicarMigrarBanco(){
  const prop=propuestaBancoTarjetas(tcs, leerBancosTc());
  const ids=new Set(idsAMigrarBanco(prop, migrarBancoTarjetasOn(prop), migrarBancoSel.pisar));
  if(!ids.size) return;
  if(!await mostrarConfirm(`Se va a poner el banco de su tarjeta como cuenta en ${ids.size} ${ids.size===1?"compra":"compras"}. Podés deshacerlo apenas termine.`, {titulo:"Confirmar", textoOk:"Aplicar"})) return;
  const banco=Object.fromEntries(prop.flatMap(g=>g.items.map(i=>[i.id, i.a])));
  const antes=new Map();
  tcs.forEach(t=>{ if(ids.has(t.id)){ antes.set(t.id, t.cuenta); t.cuenta=banco[t.id]; } });
  save();
  const revertir=()=>{ tcs.forEach(t=>{ if(antes.has(t.id)) t.cuenta=antes.get(t.id); }); save(); if(typeof refrescarVistas==="function") refrescarVistas(); };
  ofrecerDeshacerCambio(`${antes.size} ${antes.size===1?"compra pasada":"compras pasadas"} al banco de su tarjeta ✓`, revertir);
  cerrarMigrarBanco();
  if(typeof refrescarVistas==="function") refrescarVistas();
}
