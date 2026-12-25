// ═══════════════════════════════════════════
// LO QUE QUEDÓ SIN GUARDAR
// ═══════════════════════════════════════════
// Un movimiento a medio cargar vivía solo en la pantalla: si la app se recargaba (versión nueva, bloqueo con PIN, el celular la cerró) se perdía, y si creías
// haber tocado Guardar, nada te avisaba. Ahora lo que hay escrito en Cargar se guarda solo como borrador: al volver a abrir la app el formulario está como lo
// dejaste, y en Movimientos aparece un aviso hasta que lo guardes o lo descartes. Es un dato sensible: con PIN va cifrado (fborrador está en ENC_KEYS).
// Un borrador NUNCA cuenta como movimiento: no toca el balance ni se guarda solo.

const BORRADOR_KEY="fborrador";
const BORRADOR_DIAS=7;                 // más viejo que esto ya no sirve: se descarta al abrir
const BORRADOR_CAMPOS={
  // El orden importa: primero lo que rearma otras listas (la categoría antes que la subcategoría).
  GI:["inp-importe","inp-moneda","inp-cat","inp-subcat","inp-cuenta","inp-fecha","inp-nota","inp-frec-ingreso","ing-sale-ahorro","ing-fondo","inp-ahorro","inp-usa-ahorro",
      "inp-fondo-ticker","inp-fondo-cantidad","inp-traspaso","inp-frecuente","inp-frec-dia","inp-recup-switch","inp-recup"],
  Inversion:["inv-importe","inv-moneda","inv-cat","inv-subcat","inv-ticker","inv-cantidad","inv-mep","inv-sin-plata","inv-sale-ahorro","inv-fondo","inv-fondo-compra","inv-fondo-compra-sel","inv-cuenta","inv-fecha","inv-nota"],
  Tarjeta:["tc-desc","tc-total","tc-moneda","tc-tarjeta","tc-beneficio","tc-cat","tc-cuenta","tc-frecuente","tc-fecha","tc-cuotas","tc-mes-inicio","tc-mes-inicio-frec","tc-mes-fin","tc-frec-dia","tc-nota"],
  Cambio:["cambio-ars","cambio-usd","cambio-ahorro","cambio-usaahorro","cambio-cuenta","cambio-fecha","cambio-nota"]
};
// Con que uno de estos tenga algo escrito, hay algo que perder.
const BORRADOR_CLAVE={GI:["inp-importe"], Inversion:["inv-importe"], Tarjeta:["tc-total","tc-desc"], Cambio:["cambio-usd","cambio-ars"]};

let borradorListo=false;               // hasta que se leyó el borrador guardado no se escribe nada (el formulario vacío del arranque lo borraría)
let borradorEscrito="";                // lo último que escribió esta ventana
let borradorRecuperado=false;          // el formulario se rellenó solo al abrir: se avisa en Cargar
let borradorTimer=null, borradorTipoGI="Gasto";

const grupoDeTipo=t=>(t==="Gasto"||t==="Ingreso") ? "GI" : t;
const valorDeCampo=id=>{ const e=document.getElementById(id); return !e ? "" : e.type==="checkbox" ? e.checked : e.value; };
const grupoConDatos=g=>BORRADOR_CLAVE[g].some(id=>String(valorDeCampo(id)||"").trim()!=="");

// Qué hay escrito ahora en Cargar, o null si no hay nada que perder. La pestaña elegida manda; si está vacía, se mira si quedó algo en otra.
function borradorDelFormulario(){
  if(tipo==="Gasto"||tipo==="Ingreso") borradorTipoGI=tipo;
  const rapida=String(valorDeCampo("carga-rapida")||"").trim();
  const g=[grupoDeTipo(tipo),"GI","Inversion","Tarjeta","Cambio"].find(x=>BORRADOR_CLAVE[x] && grupoConDatos(x));
  if(!g && !rapida) return null;
  const campos={}; if(g) BORRADOR_CAMPOS[g].forEach(id=>{ if(document.getElementById(id)) campos[id]=valorDeCampo(id); });
  return {tipo:!g ? "" : g==="GI" ? borradorTipoGI : g, ...(g==="Cambio" ? {sentido:sentidoCambio} : {}), campos, ...(rapida ? {rapida} : {})};
}
function hayCargaSinGuardar(){ return !!borradorDelFormulario(); }

// Pura. "un gasto de $4.500 · Super", para el aviso.
function describirBorrador(b){
  if(!b) return "";
  const c=b.campos||{}, t=x=>String(x||"").trim();
  if(!b.tipo) return `una carga rápida: «${t(b.rapida)}»`;
  const [que,monto,moneda,detalle]={
    Gasto:["un gasto",c["inp-importe"],c["inp-moneda"],c["inp-nota"]],
    Ingreso:["un ingreso",c["inp-importe"],c["inp-moneda"],c["inp-nota"]],
    Inversion:["una inversión",c["inv-importe"],c["inv-moneda"],c["inv-ticker"]],
    Tarjeta:[c["tc-beneficio"] ? "un beneficio de la tarjeta" : "una compra con tarjeta",c["tc-total"],c["tc-moneda"],c["tc-desc"]],
    Cambio:["un cambio de moneda",c["cambio-usd"]||c["cambio-ars"],c["cambio-usd"]?"USD":"ARS",c["cambio-nota"]]
  }[b.tipo]||["una carga","","",""];
  return que+(t(monto) ? ` de ${moneda==="USD"?"US$ ":"$"}${t(monto)}` : "")+(t(detalle) ? ` · ${t(detalle)}` : "");
}

// Pura. El texto guardado → el borrador, o null si no hay, no se entiende o ya es viejo.
function leerBorrador(crudo, ahora){
  try{
    const b=JSON.parse(crudo||"null");
    if(!b || typeof b!=="object" || typeof b.campos!=="object" || !b.campos || !(b.en>0)) return null;
    if(b.tipo && !BORRADOR_CAMPOS[grupoDeTipo(b.tipo)]) return null;
    return ahora-b.en > BORRADOR_DIAS*86400000 ? null : b;
  }catch(e){ return null; }
}

function programarBorrador(){ clearTimeout(borradorTimer); borradorTimer=setTimeout(guardarBorradorYa, 800); }
// Escribe el borrador si cambió. Nunca avisa ni corta nada: si no hay espacio, la carga sigue en pantalla.
function guardarBorradorYa(){
  clearTimeout(borradorTimer); borradorTimer=null;
  if(!borradorListo) return;
  const b=borradorDelFormulario(), txt=b ? JSON.stringify(b) : "";
  if(!b) borradorRecuperado=false;
  if(txt!==borradorEscrito){
    try{ setSensitiveRaw(BORRADOR_KEY, b ? JSON.stringify({...b, en:Date.now()}) : ""); borradorEscrito=txt; }
    catch(e){ console.warn("No se pudo guardar el borrador:", e); }
  }
  pintarAvisoBorrador();
}

// Deja el formulario como estaba. Primera pasada: cada campo avisa su cambio, para que se rearmen las listas y se muestre lo que corresponde. Segunda: se
// vuelven a poner los valores, porque una sugerencia automática (el banco de la tarjeta, el fondo) puede haber pisado lo que habías elegido.
function ponerBorradorEnFormulario(b){
  if(b.rapida){ const r=document.getElementById("carga-rapida"); if(r) r.value=b.rapida; }
  if(!b.tipo) return;
  setTipo(b.tipo);
  if(b.tipo==="Cambio" && b.sentido) setSentidoCambio(b.sentido);
  const ids=BORRADOR_CAMPOS[grupoDeTipo(b.tipo)].filter(id=>id in b.campos && document.getElementById(id));
  const poner=id=>{
    const e=document.getElementById(id), v=b.campos[id];
    if(e.type==="checkbox") e.checked=!!v;
    else if(e.tagName!=="SELECT" || [...e.options].some(o=>o.value===v)) e.value=v;   // una categoría que ya no existe no se inventa
    return e;
  };
  ids.forEach(id=>{ const e=poner(id); if(/-moneda$/.test(id)) pillMoneda(id, e.value); else if(e.tagName==="SELECT" || e.type==="checkbox") e.dispatchEvent(new Event("change")); });
  ids.forEach(poner);
  // La 1ª cuota sigue a la fecha salvo que la hayas elegido a mano: hay que volver a marcarla, o se corre sola al mes siguiente.
  if(b.tipo==="Tarjeta") ["tc-mes-inicio","tc-mes-inicio-frec"].forEach(id=>{ const e=document.getElementById(id); if(e && e.value && e.value!==mesPrimeraCuota(b.campos["tc-fecha"])) e.dataset.manual="1"; });
  ids.filter(id=>/-fecha$/.test(id)).forEach(id=>refrescarFechaUI(id));
  if(b.tipo==="Gasto"){ ahorroTocado=true; toggleRecuperable(); poner("inp-recup"); }
  if(b.tipo==="Tarjeta"){ if(typeof buildCuotasChips==="function") buildCuotasChips(); poner("tc-cuotas"); calcCuota(); }
  if(b.tipo==="Cambio" && typeof calcTipoCambio==="function") calcTipoCambio();
  if(typeof ajustarTodosLosMontos==="function") ajustarTodosLosMontos();
}

// Al abrir la app, con las listas ya armadas: si quedó algo sin guardar, vuelve al formulario.
function recuperarBorradorAlArrancar(){
  const b=leerBorrador(getSensitiveRaw(BORRADOR_KEY,""), Date.now());
  try{
    if(b){ ponerBorradorEnFormulario(b); borradorRecuperado=true; }
  }catch(e){ console.warn("No se pudo recuperar el borrador:", e); }
  borradorListo=true;
  guardarBorradorYa();
  return !!b;
}

function vaciarFormularioDeCarga(t){
  const r=document.getElementById("carga-rapida"), res=document.getElementById("carga-rapida-res");
  if(r) r.value=""; if(res){ res.style.display="none"; res.innerHTML=""; }
  if(t==="Cambio"){ ["cambio-ars","cambio-usd","cambio-nota"].forEach(id=>{ const e=document.getElementById(id); if(e) e.value=""; }); if(typeof calcTipoCambio==="function") calcTipoCambio(); }
  else if(t) resetForm(t);
}
function descartarBorrador(){
  const b=borradorDelFormulario(); if(!b) return;
  vaciarFormularioDeCarga(b.tipo); guardarBorradorYa();
  showToastAccion("Carga descartada", "Deshacer", ()=>{ ponerBorradorEnFormulario(b); guardarBorradorYa(); showToast("Recuperada ✓"); }, DESHACER_MS);
}
function seguirBorrador(){
  const b=borradorDelFormulario();
  if(b && b.tipo && b.tipo!==tipo) ponerBorradorEnFormulario(b);
  abrirCarga();
}

function pintarAvisoBorrador(){
  const mov=document.getElementById("mov-borrador-aviso"), car=document.getElementById("cargar-borrador-aviso");
  const b=mov||car ? borradorDelFormulario() : null;
  const poner=(el,html)=>{ if(!el) return; if(el.dataset.h!==html){ el.innerHTML=html; el.dataset.h=html; } el.style.display=html ? "block" : "none"; };
  poner(mov, b ? `<div class="cierre-aviso cierre-aviso-tarde"><span>✏️ Dejaste <strong>sin guardar</strong> ${escapeHtml(describirBorrador(b))}</span>
    <button type="button" class="btn-sm" onclick="seguirBorrador()">Seguir</button>
    <button type="button" class="cierre-x" aria-label="Descartar lo que quedó sin guardar" onclick="descartarBorrador()">×</button></div>` : "");
  poner(car, b && borradorRecuperado ? `<div class="cierre-aviso cierre-aviso-tarde"><span>✏️ Recuperé lo que habías dejado <strong>sin guardar</strong>: revisalo y tocá Guardar.</span>
    <button type="button" class="btn-sm" onclick="descartarBorrador()">Descartar</button></div>` : "");
}

["input","change","click"].forEach(ev=>document.addEventListener(ev, e=>{ if(e.target && e.target.closest && e.target.closest("#page-cargar")) programarBorrador(); }, true));
function borradorAlSalir(){ guardarBorradorYa(); flushGuardadoPendiente(); }   // el volcado cifrado de seguridad-pin.js ya corrió: se repite con el borrador adentro
window.addEventListener("pagehide", borradorAlSalir);
document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="hidden") borradorAlSalir(); });
