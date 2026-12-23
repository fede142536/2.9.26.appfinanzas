// ═══════════════════════════════════════════
// RESPALDO VISIBLE
// ═══════════════════════════════════════════
// Perder el celular sin una copia es perder todo, y el único aviso era un diálogo a los 30 días. Acá hay UN estado que mezcla las dos formas de respaldarse (el archivo que mandás
// vos y la copia automática en Drive) y se ve donde mirás todos los días:
//   · hasta 7 días de la última copia → todo en orden (no se muestra nada en Movimientos);
//   · de 8 a 30 → aviso suave en Movimientos con «Hacer backup»;
//   · más de 30, o nunca habiendo datos → aviso destacado.
// Se puede descartar por 3 días. Si la copia automática en Drive no está activada, el aviso lo dice y lleva a activarla (así no depende de que te acuerdes).
// El estado es de lectura: no hace ni cambia ninguna copia por su cuenta.

const RESP_OK_DIAS=7;
const RESP_ALERTA_DIAS=30;
const RESP_SILENCIO_DIAS=3;
const RESP_AVISO_KEY="frespaldoavisado";   // ISO del último descarte del aviso

// Función pura. diasManual/diasDrive: días desde la última copia de cada tipo (Infinity si nunca). driveOn: copia automática activada.
function estadoRespaldo({hayDatos, diasManual, diasDrive, driveOn}){
  if(!hayDatos) return {nivel:"nada", dias:Infinity, origen:null, titulo:"", detalle:"", driveOn:!!driveOn};
  const dm=(typeof diasManual==="number")?diasManual:Infinity, dd=(driveOn && typeof diasDrive==="number")?diasDrive:Infinity;
  const dias=Math.min(dm, dd);
  const origen=dias===Infinity ? null : (dd<=dm ? "drive" : "archivo");
  const nivel=dias<=RESP_OK_DIAS ? "ok" : dias<=RESP_ALERTA_DIAS ? "atencion" : "alerta";
  const hace=dias===0?"hoy":dias===1?"ayer":`hace ${dias} días`;
  const titulo = nivel==="ok" ? "Tus datos están respaldados"
    : dias===Infinity ? "Todavía no hiciste ningún respaldo de tus datos"
    : `Hace ${dias} días que no respaldás tus datos`;
  const donde = origen==="drive" ? "en tu Drive" : "en un archivo";
  const detalle = dias===Infinity ? "Si perdés o cambiás el celular, se pierden. Es un archivo chico y se hace en un toque."
    : nivel==="ok" ? `Última copia ${donde}: ${hace}.${driveOn?"":" Podés activar la copia automática en Drive para no depender de acordarte."}`
    : `Última copia ${donde}: ${hace}.${driveOn?" La copia automática en Drive necesita que abras la app con tu cuenta de Google conectada.":" Con la copia automática en Drive no tenés que acordarte."}`;
  return {nivel, dias, origen, titulo, detalle, driveOn:!!driveOn};
}

// ¿Se muestra el aviso en Movimientos? Solo si no está todo en orden y no se descartó hace menos de 3 días. Pura.
function tocaAvisoRespaldo(est, ultDescarte){
  if(!est || est.nivel==="ok" || est.nivel==="nada") return false;
  return diasDesde(ultDescarte)>=RESP_SILENCIO_DIAS;
}

function estadoRespaldoActual(){
  const ult=(typeof gcalLeer==="function" && typeof DRIVE_ULT_KEY!=="undefined") ? gcalLeer(DRIVE_ULT_KEY,null) : null;
  const driveOn=typeof driveBackupActivo==="function" && driveBackupActivo();
  return estadoRespaldo({hayDatos:(movs.length+tcs.length)>0, diasManual:diasDesde(localStorage.getItem("fultimobackup")),
    diasDrive: ult && ult.dia ? diasDesde(ult.dia+"T00:00:00") : Infinity, driveOn});
}

function pintarAvisoRespaldo(){
  const el=document.getElementById("mov-respaldo-aviso");
  if(!el) return;
  const est=estadoRespaldoActual();
  const aplica=typeof filtro!=="undefined" && filtro==="Todos" && !filtroFecha && tocaAvisoRespaldo(est, localStorage.getItem(RESP_AVISO_KEY));
  if(!aplica){ el.style.display="none"; el.innerHTML=""; return; }
  el.style.display="block";
  el.innerHTML=`<div class="cierre-aviso${est.nivel==="alerta"?" cierre-aviso-tarde":""}"><span>💾 <strong>${escapeHtml(est.titulo)}.</strong> ${escapeHtml(est.detalle)}</span>
    <button type="button" class="btn-sm" onclick="compartirBackup()">Hacer backup</button>
    ${est.driveOn?"":`<button type="button" class="btn-sm" onclick="irACopiaDrive()">Automatizar</button>`}
    <button type="button" class="cierre-x" aria-label="Descartar el aviso por unos días" onclick="descartarAvisoRespaldo()">×</button></div>`;
}
function descartarAvisoRespaldo(){
  guardarPreferencia(RESP_AVISO_KEY, new Date().toISOString());
  pintarAvisoRespaldo();
}

// Lleva a Configuración › Copias y Google, parado en la casilla de la copia automática en Drive.
function irACopiaDrive(){
  irAPagina("config");
  abrirSeccionConfig("cfg-sec-copias");
  setTimeout(()=>{ const c=document.getElementById("drive-bk-on"); if(c){ c.scrollIntoView({behavior:"smooth", block:"center"}); } }, 250);
}

// Línea de estado de Configuración: la misma lectura, con el color del nivel.
function textoEstadoRespaldo(){
  const e=estadoRespaldoActual();
  if(e.nivel==="nada") return {txt:textoUltimoBackup(), color:"var(--muted)"};
  return {txt:`${e.nivel==="ok"?"✓ ":"⚠️ "}${e.titulo}. ${e.detalle}`, color: e.nivel==="ok" ? "var(--success)" : e.nivel==="alerta" ? "var(--danger)" : "var(--warning)"};
}
