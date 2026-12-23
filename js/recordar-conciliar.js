// ═══════════════════════════════════════════
// RECORDATORIO SEMANAL DE CONCILIAR
// ═══════════════════════════════════════════
// Conciliar es opcional, pero cuanto más seguido, más fácil ubicar un gasto en efectivo sin cargar. Si pasó una semana desde la última vez, Movimientos te lo recuerda con un aviso
// chico: «Conciliar» abre la pantalla y «Ahora no» lo silencia otra semana. Nunca bloquea nada. Se apaga en Configuración › Funciones («Recordatorio de conciliar»).
// Es un aviso dentro de la app: aparece cuando la abrís (una web app no puede avisarte con la app cerrada sin permisos de notificaciones).

const CONCIL_RECORDAR_DIAS=7;
const CONCIL_RECORDAR_KEY="fconcilrecordado";   // ISO del último «Ahora no»
const CONCIL_RECORDAR_MIN_MOVS=10;              // con muy pocos movimientos no tiene sentido

// Pura. `ultima`: fecha ISO (o "YYYY-MM-DD") de la última conciliación, null si nunca. `descarte`: ISO del último «Ahora no».
function tocaRecordarConciliar({cantMovs, ultima, descarte, ahoraMs}){
  if((cantMovs||0)<CONCIL_RECORDAR_MIN_MOVS) return false;
  const dias=f=>{ if(!f) return Infinity; const ms=(ahoraMs||Date.now())-new Date(f.length===10?f+"T00:00:00":f).getTime(); return isFinite(ms)&&ms>=0?Math.floor(ms/86400000):Infinity; };
  if(dias(descarte)<CONCIL_RECORDAR_DIAS) return false;
  return dias(ultima)>=CONCIL_RECORDAR_DIAS;
}
const ultimaConciliacion=()=>Object.values(leerConciliados()).map(v=>v.fecha).filter(Boolean).sort().pop()||null;

function pintarAvisoConciliar(){
  const el=document.getElementById("mov-conciliar-aviso");
  if(!el) return;
  const ult=ultimaConciliacion();
  const aplica=typeof filtro!=="undefined" && filtro==="Todos" && !filtroFecha && mesActual===currentYM()
    && (typeof funcionActiva!=="function" || funcionActiva("conciliar"))
    && tocaRecordarConciliar({cantMovs:movs.length, ultima:ult, descarte:localStorage.getItem(CONCIL_RECORDAR_KEY)});
  if(!aplica){ el.style.display="none"; el.innerHTML=""; return; }
  const dias=diasDesde(ult);
  const cuando=dias===Infinity ? "Todavía no contaste tu plata real." : `Hace ${dias} días que no contás tu plata real.`;
  el.style.display="block";
  el.innerHTML=`<div class="cierre-aviso"><span>⚖️ ${cuando} <span class="txt-muted">Es opcional: un minuto para ver si la app y tu plata coinciden.</span></span>
    <button type="button" class="btn-sm" onclick="abrirConciliarMes(currentYM())">Conciliar</button>
    <button type="button" class="cierre-x" aria-label="Ahora no: recordármelo en una semana" onclick="posponerConciliar()">×</button></div>`;
}
function posponerConciliar(){
  guardarPreferencia(CONCIL_RECORDAR_KEY, new Date().toISOString());
  pintarAvisoConciliar();
  showToast("Listo, te lo recuerdo en una semana");
}
