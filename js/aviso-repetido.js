// ═══════════════════════════════════════════
// ¿YA LO CARGASTE?
// ═══════════════════════════════════════════
// Al guardar, si hay algo casi igual (mismo tipo, mismo monto y a no más de tres días), se pregunta antes. No bloquea nunca: dos peajes iguales pueden ser la ida y la
// vuelta. Lo que pagás seguido con el mismo monto (el colectivo, el café) no pregunta, salvo que lo hayas cargado hace un instante: eso sí parece una carga doble.
const REPE_DIAS=3, REPE_HABITO=4, REPE_HABITO_DIAS=60, REPE_INSTANTE_MS=2*60000;

const repeDatos=m=>m.cuotasTotal!==undefined && !m.tipo ? {tipo:m.beneficio ? "Beneficio" : "Tarjeta", monto:m.total||0, moneda:m.moneda==="USD"?"USD":"ARS", quien:m.tarjeta||"", texto:m.desc||""}
  : m.tipo==="Inversion" ? {tipo:"Inversion", monto:m.importeUSD>0 && !(m.importe>0) ? m.importeUSD : m.importe||0, moneda:m.importeUSD>0 && !(m.importe>0) ? "USD" : "ARS", quien:`${m.ticker||""}|${m.subcat||""}`.toLowerCase(), texto:m.ticker||""}
  : {tipo:m.tipo, monto:m.moneda==="USD" ? m.importeOrig||0 : m.importe||0, moneda:m.moneda==="USD"?"USD":"ARS", quien:m.cat||"", texto:m.nota||""};
// Pura. Los que se parecen a `n` (que todavía no está en la lista), del más cercano al más lejano. `ahora` en ms: el id de un movimiento es el momento en que se cargó.
function posiblesRepetidos(n, lista, ahora){
  if(!n || n.frecuente) return [];
  const a=repeDatos(n), dias=m=>Math.abs(Date.parse(String(m.fecha||"").slice(0,10))-Date.parse(String(n.fecha||"").slice(0,10)))/86400000, pal=new Set(palabrasClave(a.texto));
  const iguales=(lista||[]).filter(m=>{
    if(!m || m.id===n.id || m.frecuente || m.ajusteSaldo || m.origenInvId || m.cambioId) return false;
    const b=repeDatos(m); if(b.tipo!==a.tipo || b.moneda!==a.moneda || Math.abs(b.monto-a.monto)>Math.max(a.moneda==="USD"?.01:1, a.monto*.001)) return false;
    return b.quien===a.quien || (a.tipo!=="Inversion" && palabrasClave(b.texto).some(p=>pal.has(p)));
  });
  const cerca=iguales.filter(m=>dias(m)<=REPE_DIAS).sort((x,y)=>dias(x)-dias(y));
  if(iguales.filter(m=>dias(m)<=REPE_HABITO_DIAS).length>=REPE_HABITO) return cerca.filter(m=>dias(m)===0 && ahora-m.id>=0 && ahora-m.id<REPE_INSTANTE_MS);
  return cerca;
}
let repitiendoId=null;   // «🔁 Repetir» copia un movimiento a propósito: contra ese no se pregunta
// Devuelve true si hay que guardar.
async function confirmarSiEsRepetido(n){
  if(typeof funcionActiva==="function" && !funcionActiva("avisorepetido")) return true;
  if(typeof compVolver!=="undefined" && compVolver) return true;   // viene del resumen: el banco ya dice que es otro
  const esTc=!n.tipo, l=posiblesRepetidos(n, esTc ? tcs : movs, Date.now()).filter(m=>m.id!==repitiendoId).slice(0,3);
  if(!l.length) return true;
  const linea=m=>{ const d=repeDatos(m), que=esTc ? `${m.desc||"Compra"} · ${m.tarjeta||""}` : m.tipo==="Inversion" ? `${m.ticker||""} · ${m.subcat||m.cat||""}` : `${m.cat||""}${m.nota?` · ${m.nota}`:""}`;
    return `• ${String(m.fecha||"").slice(5,10).split("-").reverse().join("/")} · ${d.moneda==="USD"?`USD ${fmtNum2(d.monto)}`:fmtS(d.monto)} · ${que}`; };
  const si=await mostrarConfirm(`Ya tenés cargado algo casi igual:\n\n${l.map(linea).join("\n")}\n\n¿Es otro movimiento?`, {titulo:"¿Ya lo cargaste?", textoOk:"Es otro: guardar", textoCancelar:"Es el mismo"});
  if(!si) showToastAccion("No se guardó", "Vaciar el formulario", ()=>descartarBorrador(), 7000);   // lo escrito queda, por si tocaste sin querer
  return si;
}
