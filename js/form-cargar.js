// ═══════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════
function init(){
  // Limpieza de claves de IA (feature removida)
  localStorage.removeItem("fanthropickey");
  localStorage.removeItem("fiacache");
  const hoy=new Date();
  document.getElementById("fecha-hoy").textContent=hoy.toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"long"});
  const iso=currentYMD();
  const ym=currentYM();
  ["inp-fecha","inv-fecha","tc-fecha","cambio-fecha"].forEach(id=>{const el=document.getElementById(id);if(el)el.value=iso;});
  const mesInicioEl=document.getElementById("tc-mes-inicio");
  if(mesInicioEl) mesInicioEl.value=addMonths(ym,1);
  const mesInicioFrecEl=document.getElementById("tc-mes-inicio-frec");
  if(mesInicioFrecEl) mesInicioFrecEl.value=addMonths(ym,1);
  document.getElementById("exp-desde").value=ym;
  document.getElementById("exp-hasta").value=ym;
  const tcCuotasEl=document.getElementById("tc-cuotas");
  if(tcCuotasEl) tcCuotasEl.value="1";
  buildCuotasChips();
  ["inp-fecha","inv-fecha","tc-fecha","cambio-fecha"].forEach(refrescarFechaUI);
  syncCurrencyPill("inp-moneda");
  syncCurrencyPill("tc-moneda");
  migrarCategoriasHuerfanas();
  // Sin esto, los toggles de "Es ahorro"/"Sale de mis ahorros"/"Gasto frecuente" quedaban
  // ocultos (display:none del HTML) hasta que el usuario tocaba manualmente una pestaña de
  // tipo — setTipo() es lo único que los muestra, y antes solo se disparaba por click/swipe.
  setTipo('Gasto');
  buildCats();
  buildTcCats();
  buildInvCats();
  buildCuentaSelect("inp-cuenta");
  buildCuentaSelect("inv-cuenta");
  buildCuentaSelect("tc-cuenta");
  buildCuentaSelect("cambio-cuenta");
  buildTarjetaSelect("tc-tarjeta");
  aplicarBancoDeTarjeta();
  document.getElementById("mes-label").textContent=mesLbl(mesActual);
  renderAlertasFrecuentes();
}

// Alerta sobre gastos frecuentes que caen este mes (mostrada en Cargar)
function renderAlertasFrecuentes(){
  const el=document.getElementById("alertas-frecuentes");
  if(!el) return;
  const hoyYM=currentYM();
  const movsMes=getTcMovsEnMes(hoyYM).filter(m=>m.frecuente);
  if(!movsMes.length){el.innerHTML="";return;}
  const total=movsMes.reduce((s,m)=>s+m.importe,0);
  // [AAA cargar] Una línea con el total y el detalle plegado: la lista de servicios (3 líneas) empujaba el formulario hacia abajo.
  el.innerHTML=`<details class="aviso-frec">
    <summary><span><strong>🔁 Gastos frecuentes este mes:</strong> ${movsMes.length} ${movsMes.length===1?"servicio":"servicios"} · <strong>${fmtS(total)}</strong></span></summary>
    <div class="aviso-frec-lista">${movsMes.map(m=>`${escapeHtml(m.desc)} (${fmtAbbr(m.importe)})`).join(" · ")}</div>
  </details>`;
}

// ═══════════════════════════════════════════
// CARGAR
// ═══════════════════════════════════════════
function buildCats(){
  if(tipo==="Tarjeta"||tipo==="Inversion")return;
  const cats=getCats(tipo);
  let sorted;
  if(catOrder[tipo] && catOrder[tipo].length){
    // El usuario definió un orden manual: respetarlo
    sorted=ordenarCats(tipo, cats);
  } else {
    // Sin orden manual: ordenar por uso (las más usadas arriba), comportamiento original
    const useCount={};
    movs.forEach(m=>{
      if(m.tipo===tipo && m.cat) useCount[m.cat]=(useCount[m.cat]||0)+1;
    });
    sorted=Object.keys(cats).sort((a,b)=>(useCount[b]||0)-(useCount[a]||0));
  }
  // useCount para las estrellitas (siempre calculado, aunque el orden sea manual)
  const useCount={};
  movs.forEach(m=>{
    if(m.tipo===tipo && m.cat) useCount[m.cat]=(useCount[m.cat]||0)+1;
  });
  document.getElementById("inp-cat").innerHTML=sorted.map(c=>{
    const star=(useCount[c]||0)>=5?" ⭐":"";
    return `<option value="${escapeHtml(c)}">${getIcon(c)} ${escapeHtml(c)}${star}</option>`;
  }).join("");
  updateSubcats();
}
// Llena el select de categorías de la pestaña Tarjeta combinando defaults + personalizadas
function buildTcCats(){
  const cats=getCats("Tarjeta");
  const sel=document.getElementById("tc-cat");
  if(!sel) return;
  const valActual=sel.value;
  sel.innerHTML=ordenarCats("Tarjeta", cats).map(c=>`<option>${escapeHtml(c)}</option>`).join("");
  if(valActual && cats[valActual]) sel.value=valActual;
  autoSeleccionarCuenta();
}
// Llena los selects de categoría y subcategoría del formulario de Inversión
function buildInvCats(){
  const cats=getCats("Inversion");
  const sel=document.getElementById("inv-cat");
  if(!sel) return;
  const valActual=sel.value;
  sel.innerHTML=ordenarCats("Inversion", cats).map(c=>`<option>${escapeHtml(c)}</option>`).join("");
  if(valActual && cats[valActual]) sel.value=valActual;
  buildInvCatChips();
  updateInvSubcats();
}
// Chips de categoría de Inversión (reemplazan visualmente el <select id="inv-cat">, que queda
// oculto pero sigue siendo lo que lee guardarSinFreno()). Tocar un chip corre lo mismo que
// elegir una opción del select: setea su .value y dispara updateInvSubcats().
function buildInvCatChips(){
  const cont=document.getElementById("inv-cat-chips");
  const sel=document.getElementById("inv-cat");
  // sel.options (no solo !sel): en tests.html, getElementById devuelve un <div> descartable
  // para cualquier id que no exista en su DOM reducido, así que sel siempre es "truthy".
  if(!cont || !sel || !sel.options) return;
  const actual=sel.value;
  cont.innerHTML=[...sel.options].map(o=>{
    const on=o.value===actual;
    return `<button type="button" class="inv-cat-chip${on?" active":""}" data-cat="${escapeHtml(o.value)}" aria-pressed="${on}" onclick="pickInvCat(this)">${getIcon(o.value,"📦")} ${escapeHtml(o.value)}</button>`;
  }).join("");
}
function pickInvCat(btn){
  const sel=document.getElementById("inv-cat");
  sel.value=btn.dataset.cat;
  document.querySelectorAll("#inv-cat-chips .inv-cat-chip").forEach(b=>b.classList.toggle("active", b===btn));
  if(typeof sincronizarAriaPressed==="function") sincronizarAriaPressed();
  updateInvSubcats();
}
// "Recientes": últimos 5 tickers distintos usados en movimientos de Inversión, más nuevo primero
// (movs está ordenado así porque se guardan con unshift). Tocar uno completa el campo.
function buildTickerRecientes(){
  const cont=document.getElementById("inv-ticker-recientes");
  if(!cont) return;
  const vistos=new Set();
  const recientes=[];
  for(const m of movs){
    if(m.tipo==="Inversion" && m.ticker){
      const t=String(m.ticker).toUpperCase();
      if(!vistos.has(t)){ vistos.add(t); recientes.push(t); }
      if(recientes.length>=5) break;
    }
  }
  if(!recientes.length){ cont.innerHTML=""; return; }
  const actual=(document.getElementById("inv-ticker").value||"").toUpperCase();
  cont.innerHTML=`<span class="ticker-hint">Recientes</span>`+recientes.map(t=>
    `<button type="button" class="ticker-chip${t===actual?" active":""}" data-ticker="${escapeHtml(t)}" onclick="pickTicker(this.dataset.ticker)">${escapeHtml(t)}</button>`
  ).join("");
}
function pickTicker(t){
  document.getElementById("inv-ticker").value=t;
  buildTickerRecientes();
}
// ═══════════════════════════════════════════
// PREDICCIÓN DE CUENTA (frecuencia/moda estadística sobre el historial)
// ═══════════════════════════════════════════
// Busca, entre los movimientos ya cargados con el mismo tipo+categoría (y subcategoría si
// hay datos suficientes), cuál es la cuenta que más se repitió — y la devuelve. null si no
// hay datos o si hay empate (para no "adivinar" cuando en realidad no hay un patrón claro).
function predecirCuenta(tipoAct, catAct, subcatAct){
  if(!catAct) return null;
  // Tarjeta no tiene campo "tipo" en sus objetos (tcs), así que ese filtro no aplica ahí
  const fuente = tipoAct==="Tarjeta" ? tcs : movs;
  let candidatos = fuente.filter(m=>{
    if(tipoAct!=="Tarjeta" && m.tipo!==tipoAct) return false;
    return m.cat===catAct;
  });
  if(!candidatos.length) return null;
  // Si además coincide la subcategoría y hay al menos 2 casos, usamos ese subconjunto más
  // específico en vez de todo el universo de la categoría (mejor predicción cuando se puede)
  if(subcatAct){
    const conSubcatExacta = candidatos.filter(m=>m.subcat===subcatAct);
    if(conSubcatExacta.length>=2) candidatos = conSubcatExacta;
  }
  const conteo={};
  candidatos.forEach(m=>{
    if(!m.cuenta) return;
    conteo[m.cuenta]=(conteo[m.cuenta]||0)+1;
  });
  const entradas=Object.entries(conteo).sort((a,b)=>b[1]-a[1]);
  if(!entradas.length) return null;
  // Empate entre la más frecuente y la segunda: no hay un patrón claro, mejor no sugerir nada
  if(entradas.length>1 && entradas[0][1]===entradas[1][1]) return null;
  return entradas[0][0];
}

// Lee el formulario visible según el tipo activo, predice la cuenta, y si hay resultado
// la aplica al <select> correspondiente con un feedback visual breve.
function autoSeleccionarCuenta(){
  let catAct, subcatAct, selectCuentaId;
  if(tipo==="Inversion"){
    catAct=document.getElementById("inv-cat").value;
    subcatAct=document.getElementById("inv-subcat").value;
    selectCuentaId="inv-cuenta";
  } else if(tipo==="Tarjeta"){
    catAct=document.getElementById("tc-cat").value;
    subcatAct=null; // Tarjeta no tiene subcategoría en el form de carga
    selectCuentaId="tc-cuenta";
  } else {
    catAct=document.getElementById("inp-cat").value;
    subcatAct=document.getElementById("inp-subcat").value;
    selectCuentaId="inp-cuenta";
  }
  // En una compra con tarjeta la cuenta es el banco de la tarjeta (si lo tiene); la predicción por categoría solo sirve cuando no hay banco.
  if(tipo==="Tarjeta" && aplicarBancoDeTarjeta("tc-tarjeta","tc-cuenta",true)) return;
  const sugerida=predecirCuenta(tipo, catAct, subcatAct);
  if(!sugerida) return;
  const sel=document.getElementById(selectCuentaId);
  if(!sel) return;
  const opciones=[...sel.options].map(o=>o.value);
  if(!opciones.includes(sugerida)) return; // por las dudas de que ya no exista esa cuenta
  if(sel.value===sugerida) return; // ya estaba seleccionada, no hace falta ni flash ni toast
  sel.value=sugerida;
  sel.classList.add("cuenta-sugerida-flash");
  setTimeout(()=>sel.classList.remove("cuenta-sugerida-flash"), 700);
  showToast(`💡 Cuenta sugerida aplicada: ${sugerida}`);
}

function updateInvSubcats(){
  const cat=document.getElementById("inv-cat").value;
  const subList=getCats("Inversion")[cat]||["Otros"];
  document.getElementById("inv-subcat").innerHTML=subList.map(s=>`<option>${escapeHtml(s)}</option>`).join("");
  // Elegir la categoría "MEP" tilda "Operación MEP" por comodidad; después se puede cambiar a mano
  // (el tipo lo decide la casilla, no el nombre de la categoría).
  const mepChk=document.getElementById("inv-mep");
  if(mepChk) mepChk.checked=/^\s*mep\s*$/i.test(cat);
  autoSeleccionarCuenta();
  if(typeof actualizarSaleDeAhorro==="function") actualizarSaleDeAhorro();
}
function updateSubcats(){
  const cat=document.getElementById("inp-cat").value;
  document.getElementById("inp-subcat").innerHTML=(getCats(tipo)[cat]||["Otros"]).map(s=>`<option>${escapeHtml(s)}</option>`).join("");
  autoSeleccionarCuenta();
  sugerirAhorroDeMeta();
}

// Una meta atada a una categoría solo cuenta lo que se marca como ahorro. Al elegir esa categoría en un gasto se tilda
// "Es un ahorro" sola (y se avisa a qué meta suma), salvo que ya hayas decidido a mano (ahorroTocado) o sea otra cosa
// (retiro, traspaso, frecuente).
let ahorroTocado=false;
function sugerirAhorroDeMeta(){
  const val=id=>{ const e=document.getElementById(id); return e ? e.value : ""; };
  const chk=id=>{ const e=document.getElementById(id); return !!(e && e.checked); };
  const meta=tipo==="Gasto" && typeof metas!=="undefined" ? metaDeCategoria(metas, val("inp-cat"), val("inp-subcat")) : null;
  const ahorro=document.getElementById("inp-ahorro");
  if(meta && ahorro && !ahorroTocado && !ahorro.checked && !chk("inp-usa-ahorro") && !chk("inp-traspaso") && !chk("inp-frecuente")) ahorro.checked=true;
  const hint=document.getElementById("ahorro-meta-hint");
  if(!hint) return;
  hint.style.display=meta?"":"none";
  hint.textContent=meta ? `🔗 "${val("inp-cat")}" está atada a la meta "${meta.nombre}". ${chk("inp-ahorro") ? "Este ahorro suma a la meta." : "Solo suma a la meta si lo marcás como ahorro."}` : "";
}

// ═══════════════════════════════════════════
// CATEGORIZACIÓN AUTOMÁTICA
// ═══════════════════════════════════════════
// Mapa de palabras clave de comercios/servicios comunes en Argentina.
// Formato: {keyword regex, tipo, cat, subcat?}
// Se evalúa de más específico a menos específico (primer match gana).
const AUTO_CAT_RULES = [
  // Supermercados / Almacén
  {re:/\b(disco|carrefour|coto|jumbo|dia|diarco|vea|toledo|chango\s*m[aá]s|la\s*anonima|wal\s*mart|super)\b/i, tipo:"Gasto", cat:"Supermercado", subcat:"Almacen"},
  {re:/\b(verdulería|verduler[ií]a|frutas?\s*y\s*verduras|fruver)\b/i, tipo:"Gasto", cat:"Supermercado", subcat:"Verduleria"},
  {re:/\b(carnicer[ií]a|carniceria|pollería|pollos?)\b/i, tipo:"Gasto", cat:"Supermercado", subcat:"Carnicería"},
  {re:/\b(pan|panader[ií]a|panaderia|facturas|medialunas)\b/i, tipo:"Gasto", cat:"Supermercado", subcat:"Panadería"},

  // Transporte / Auto
  {re:/\b(ypf|shell|axion|puma|esso|nafta|gas\s*oil|gasoil|combustible)\b/i, tipo:"Gasto", cat:"Auto", subcat:"Nafta"},
  {re:/\b(peaje|autopista|telepase)\b/i, tipo:"Gasto", cat:"Auto", subcat:"Peajes"},
  {re:/\b(uber|cabify|didi|taxi|remis)\b/i, tipo:"Gasto", cat:"Transporte"},
  {re:/\b(sube|colectivo|subte|tren|bondi)\b/i, tipo:"Gasto", cat:"Transporte"},
  {re:/\b(patente|vtv|seguro\s*auto|cocheras?)\b/i, tipo:"Gasto", cat:"Auto"},

  // Delivery / Comida
  {re:/\b(rappi|pedidos\s*ya|pedidosya|mcdonalds|burger\s*king|kfc|mostaza|delivery)\b/i, tipo:"Gasto", cat:"Delivery"},

  // Suscripciones / Salidas
  {re:/\b(spotify|netflix|disney|hbo|amazon\s*prime|youtube\s*premium|apple\s*music|paramount)\b/i, tipo:"Gasto", cat:"Salidas", subcat:"Suscripción"},
  {re:/\b(cine|cinemark|hoyts|showcase|teatro)\b/i, tipo:"Gasto", cat:"Salidas"},
  {re:/\b(bar|cerveza|restaurant|cervecer[ií]a|pizzer[ií]a)\b/i, tipo:"Gasto", cat:"Salidas"},

  // Casa / Servicios
  {re:/\b(edenor|edesur|metrogas|aguas\s*argentinas|aysa|aysa|gas\s*natural|luz)\b/i, tipo:"Gasto", cat:"Casa"},
  {re:/\b(telecentro|fibertel|movistar|claro|personal|tuenti|internet|wifi|cablevisi[oó]n)\b/i, tipo:"Gasto", cat:"Casa"},
  {re:/\b(expensas|alquiler|abl|rentas|inmobiliaria)\b/i, tipo:"Gasto", cat:"Casa"},

  // Salud
  {re:/\b(farmacity|farmac[ií]a|farmacia|dr\.?|m[eé]dico|cl[ií]nica|hospital|kinesi|odont|dentista)\b/i, tipo:"Gasto", cat:"Salud"},
  {re:/\b(osde|swiss\s*medical|galeno|medicus|omint|prepaga|obra\s*social)\b/i, tipo:"Gasto", cat:"Salud"},

  // Mascota (Enola)
  {re:/\b(enola|veterinari[ao]|petshop|pet\s*shop|alimento\s*balanceado|royal\s*canin)\b/i, tipo:"Gasto", cat:"Enola"},

  // Ingresos típicos
  {re:/\b(sueldo|salario|haberes|liquidaci[oó]n|bono|aguinaldo|sac)\b/i, tipo:"Ingreso", cat:"Salario", subcat:"Salario"},
  {re:/\b(alquiler\s*cobrado|inquilin[oa])\b/i, tipo:"Ingreso", cat:"Alquiler Luján"},
];

// Busca una sugerencia para el texto. Prioriza:
// 1. Historial del usuario (movs anteriores con la misma palabra)
// 2. Reglas hardcoded de comercios conocidos
// La lógica vive en js/analisis.js (sugerirCategoriaPara): normaliza el texto (saca acentos
// y palabras vacías), prioriza una nota IDÉNTICA ya cargada sobre una coincidencia parcial,
// se abstiene cuando hay empate, y recién al final cae a AUTO_CAT_RULES. Esta función queda
// como el punto de entrada de siempre para no tocar a quien la llama.
function buscarSugerencia(texto, tipoActual){
  return sugerirCategoriaPara(texto, tipoActual, movs);
}

// Llamado cuando el usuario escribe en la nota
function sugerirCategoria(){
  if(tipo!=="Gasto" && tipo!=="Ingreso"){
    document.getElementById("sugerencia-cat").style.display="none";
    return;
  }
  const nota=document.getElementById("inp-nota").value;
  const sug=buscarSugerencia(nota, tipo);
  const el=document.getElementById("sugerencia-cat");
  if(!sug){
    el.style.display="none";
    el._reglaAplicada=null; el.classList.remove("regla");
    return;
  }
  // Verificar que la categoría existe en el sistema (puede ser default o custom del usuario)
  const cats=getCats(tipo);
  if(!cats[sug.cat]){
    el.style.display="none";
    return;
  }
  // Una regla tuya no se sugiere: se aplica sola, una vez. Si después cambiás la categoría a
  // mano, seguir escribiendo la nota no la pisa (solo se vuelve a aplicar si cambia la regla).
  if(sug.fuente==="regla"){
    el._sugerencia=sug;
    el.classList.add("regla");
    if(el._reglaAplicada!==sug.reglaId){
      el._reglaAplicada=sug.reglaId;
      aplicarSugerenciaCat(true);
      if(sug.cuenta){ const sc=document.getElementById("inp-cuenta"); if(sc && Array.from(sc.options).some(o=>o.value===sug.cuenta)) sc.value=sug.cuenta; }
    }
    el.innerHTML=`⚡ <strong>${getIcon(sug.cat,"")} ${escapeHtml(sug.cat)}${sug.subcat?" / "+escapeHtml(sug.subcat):""}</strong>${sug.cuenta?` · ${escapeHtml(sug.cuenta)}`:""} <span class="sugerencia-cat-fuente">· por tu regla «${escapeHtml(sug.regla)}»</span>`;
    el.style.display="block";
    return;
  }
  el.classList.remove("regla"); el._reglaAplicada=null;
  // Guardar la sugerencia para aplicarla cuando se toca
  el._sugerencia=sug;
  const icon=getIcon(sug.cat,"💡");
  const fuenteLabel=sug.fuente==="historial"?"según tu historial":"sugerido";
  el.innerHTML=`💡 <strong>${icon} ${escapeHtml(sug.cat)}${sug.subcat?" / "+escapeHtml(sug.subcat):""}</strong> <span class="sugerencia-cat-fuente">· ${fuenteLabel} · tocá para aplicar</span>`;
  el.style.display="block";
}

// Aplica la sugerencia al selector de categoría
function aplicarSugerenciaCat(porRegla){
  const el=document.getElementById("sugerencia-cat");
  const sug=el._sugerencia;
  if(!sug) return;
  // Setear cat
  const catSel=document.getElementById("inp-cat");
  const opcion=Array.from(catSel.options).find(o=>o.value===sug.cat);
  if(opcion){
    catSel.value=sug.cat;
    updateSubcats();
    // Setear subcat si fue sugerida y existe
    if(sug.subcat){
      const subSel=document.getElementById("inp-subcat");
      const subOpt=Array.from(subSel.options).find(o=>o.value===sug.subcat);
      if(subOpt) subSel.value=sug.subcat;
    }
  }
  if(porRegla===true) return;   // la regla se aplicó sola: el aviso queda a la vista y sin toast
  el.style.display="none";
  showToast("✓ Categoría aplicada");
}
function toggleUSD(){
  const isUSD=document.getElementById("inp-moneda").value==="USD";
  document.getElementById("inp-importe-prefix").textContent=isUSD?"USD":"$";
  const lbl=document.getElementById("inp-importe-label");
  if(lbl) lbl.textContent=isUSD?"Importe (USD)":"Importe (ARS)";
}
// Mismo patrón que toggleUSD(), para el importe único de Inversión (antes dos campos
// ARS/USD por separado; ahora uno solo con pills, igual que Gasto/Ingreso).
function toggleInvMoneda(){
  const isUSD=document.getElementById("inv-moneda").value==="USD";
  const prefix=document.getElementById("inv-importe-prefix");
  if(prefix) prefix.textContent=isUSD?"USD":"$";
  const lbl=document.getElementById("inv-importe-label");
  if(lbl) lbl.textContent=isUSD?"Importe (USD)":"Importe (ARS)";
  if(typeof actualizarSaleDeAhorro==="function") actualizarSaleDeAhorro();
}
// ═══════════════════════════════════════════
// SWIPE para cambiar de tipo en Cargar (Gasto ↔ Ingreso ↔ Inversión ↔ Tarjeta)
// ═══════════════════════════════════════════
// El área de detección es TODA la pantalla de Cargar (#page-cargar), no solo la card —
// así el swipe funciona sin importar en qué parte de la pantalla estés tocando.
(function(){
  const TIPOS=["Gasto","Ingreso","Inversion","Tarjeta"];
  const pageCargar=document.getElementById("page-cargar");
  if(!pageCargar) return;
  // Elementos que ya tienen su propio gesto horizontal (carruseles, inputs numéricos con
  // spinner nativo, el futuro <tx-item> con swipe para borrar): si el toque arranca ahí,
  // abortamos. Ojo: NO excluimos inputs de texto/selects/botones en general — el campo del
  // monto (#inp-importe) es lo primero que toca cualquiera al abrir Cargar, y excluir todo
  // el formulario dejaba casi sin superficie donde arrancar el swipe. El umbral de 50px ya
  // protege de sobra contra que un simple tap (que casi no se mueve) dispare un cambio de tipo.
  const SELECTOR_EXCLUIR=".hscroll,.filter-row,.year-tabs,input[type='number'],input[type='range'],tx-item";
  let startX=0, startY=0, tracking=false;
  pageCargar.addEventListener("touchstart", e=>{
    if(!pageCargar.classList.contains("active")){ tracking=false; return; }
    if(e.target.closest(SELECTOR_EXCLUIR)){ tracking=false; return; }
    startX=e.touches[0].clientX;
    startY=e.touches[0].clientY;
    tracking=true;
  }, {passive:true});
  pageCargar.addEventListener("touchmove", ()=>{ /* el umbral se evalúa recién al soltar, en touchend */ }, {passive:true});
  const onEnd=e=>{
    if(!tracking) return;
    tracking=false;
    if(!pageCargar.classList.contains("active")) return;
    const t=e.changedTouches[0];
    const deltaX=t.clientX-startX;
    const deltaY=t.clientY-startY;
    // Umbral (slop) estricto: swipe horizontal deliberado, nunca interfiere con el scroll vertical
    if(Math.abs(deltaX)<=50 || Math.abs(deltaY)>=30) return;
    const idx=TIPOS.indexOf(tipo);
    const siguiente = deltaX<0 ? TIPOS[(idx+1)%TIPOS.length] : TIPOS[(idx-1+TIPOS.length)%TIPOS.length];
    setTipo(siguiente);
  };
  pageCargar.addEventListener("touchend", onEnd);
  pageCargar.addEventListener("touchcancel", ()=>{ tracking=false; });
})();

// ═══════════════════════════════════════════
// RIPPLE EFFECT (.btn-primary, .pin-key, .type-btn)
// ═══════════════════════════════════════════
// Un solo listener delegado en document (no uno por botón — estos elementos se re-crean
// constantemente vía innerHTML en toda la app, así que delegar es lo único que no requiere
// re-adjuntar listeners cada vez que algo se re-renderiza).
document.addEventListener("click", e=>{
  const btn=e.target.closest(".btn-primary,.pin-key,.type-btn");
  if(!btn) return;
  const rect=btn.getBoundingClientRect();
  const size=Math.max(rect.width, rect.height)*2; // cubre de sobra hasta la esquina más lejana
  const span=document.createElement("span");
  span.className="ripple-effect";
  span.style.width=span.style.height=size+"px";
  span.style.left=(e.clientX-rect.left-size/2)+"px";
  span.style.top=(e.clientY-rect.top-size/2)+"px";
  btn.appendChild(span);
  span.addEventListener("animationend", ()=>span.remove());
});

function setTipo(t){
  tipo=t;
  if(typeof mostrarBarraDeAbajo==="function") mostrarBarraDeAbajo();
  const pageCargar=document.getElementById("page-cargar");
  if(pageCargar){
    pageCargar.classList.remove("theme-gasto","theme-ingreso","theme-inversion","theme-tarjeta","theme-cambio");
    pageCargar.classList.add("theme-"+t.toLowerCase());
  }
  ["gasto","ingreso","inversion","tarjeta","cambio"].forEach(x=>document.getElementById("btn-"+x).className="type-btn");
  document.getElementById("btn-"+t.toLowerCase()).className="type-btn active-"+t.toLowerCase();
  document.getElementById("campos-gi").style.display=(t==="Gasto"||t==="Ingreso")?"block":"none";
  document.getElementById("campos-inv").style.display=t==="Inversion"?"block":"none";
  document.getElementById("campos-tc").style.display=t==="Tarjeta"?"block":"none";
  if(t==="Tarjeta") aplicarBancoDeTarjeta();
  document.getElementById("campos-cambio").style.display=t==="Cambio"?"block":"none";
  // La card de opciones (ahorro/traspaso/frecuente/recuperable) solo aparece en Gasto
  document.getElementById("opciones-gasto").style.display=(t==="Gasto")?"":"none";
  document.getElementById("opciones-ingreso").style.display=(t==="Ingreso")?"":"none";
  if(t!=="Ingreso"){ const fi=document.getElementById("inp-frec-ingreso"); if(fi) fi.checked=false; const sa=document.getElementById("ing-sale-ahorro"); if(sa) sa.checked=false; }
  if(t==="Ingreso" && typeof actualizarSaleDeAhorroIngreso==="function") actualizarSaleDeAhorroIngreso();
  if(t!=="Gasto"){
    document.getElementById("inp-ahorro").checked=false;
    document.getElementById("inp-usa-ahorro").checked=false;
    actualizarFondoPos("inp");
    document.getElementById("inp-traspaso").checked=false;
    const frecEl=document.getElementById("inp-frecuente");
    if(frecEl) frecEl.checked=false;
    document.getElementById("inp-recup").value="";
    const recupSw=document.getElementById("inp-recup-switch");
    if(recupSw) recupSw.checked=false;
    const recupWrap=document.getElementById("recup-monto-wrap");
    if(recupWrap) recupWrap.style.display="none";
  }
  const labels={Gasto:"Guardar gasto",Ingreso:"Guardar ingreso",Inversion:"Guardar inversión",Tarjeta:"Guardar tarjeta",Cambio:"Guardar cambio"};
  const cls={Gasto:"btn-gasto",Ingreso:"btn-ingreso",Inversion:"btn-inversion",Tarjeta:"btn-tarjeta",Cambio:"btn-cambio"};
  const btn=document.getElementById("btn-guardar");
  btn.className="btn-primary "+cls[t];btn.textContent=labels[t];
  if(t==="Gasto"||t==="Ingreso")buildCats();
  if(t==="Tarjeta"){ buildTcCats(); buildTarjetaSelect("tc-tarjeta"); buildCuotasChips(); }
  if(t==="Inversion"){ buildInvCats(); buildTickerRecientes(); }
  if(t==="Cambio"){ buildCuentaSelect("cambio-cuenta"); setSentidoCambio(sentidoCambio); }
  if(typeof sincronizarAriaPressed==="function") sincronizarAriaPressed();
  if(typeof ajustarTodosLosMontos==="function") ajustarTodosLosMontos();   // [AAA cargar] los campos recién mostrados ya tienen ancho: se ajusta la fuente del monto
}

// ═══════════════════════════════════════════
// CAMBIO DE MONEDA (formulario)
// ═══════════════════════════════════════════
// "compra" = pagás pesos y recibís dólares · "venta" = al revés.
let sentidoCambio="compra";

function setSentidoCambio(s){
  sentidoCambio = s==="venta" ? "venta" : "compra";
  const compra = sentidoCambio==="compra";
  document.getElementById("btn-cambio-compra").className = "sentido-btn"+(compra?" active":"");
  document.getElementById("btn-cambio-venta").className  = "sentido-btn"+(compra?"":" active");
  // Las etiquetas se dan vuelta: en una compra los pesos salen y en una venta entran.
  document.getElementById("cambio-ars-label").textContent = compra ? "Pesos que pagué" : "Pesos que recibí";
  document.getElementById("cambio-usd-label").textContent = compra ? "Dólares que recibí" : "Dólares que entregué";
  // "Guardarlos en el fondo" solo tiene sentido comprando: vendiendo, lo que entra es pesos,
  // no hay dólares que guardar. "Sale de mis ahorros" es lo espejado: solo vendiendo hay
  // dólares que puedan venir del fondo en vez de tu cash.
  const ahorroGroup=document.getElementById("cambio-ahorro-group");
  if(ahorroGroup){
    ahorroGroup.style.display = compra ? "" : "none";
    if(!compra){ const chk=document.getElementById("cambio-ahorro"); if(chk) chk.checked=false; }
  }
  const usaAhorroGroup=document.getElementById("cambio-usaahorro-group");
  if(usaAhorroGroup){
    usaAhorroGroup.style.display = compra ? "none" : "";
    if(compra){ const chk=document.getElementById("cambio-usaahorro"); if(chk) chk.checked=false; }
  }
  if(typeof sincronizarAriaPressed==="function") sincronizarAriaPressed();
  calcTipoCambio();
}

// Muestra a cuánto te salió el dólar, en vivo. Es el dato que después no te acordás.
// La franja (#cambio-tc) queda siempre visible en la card de monto; lo único que cambia es
// el valor, entre el resultado y un placeholder pidiendo los dos montos.
function calcTipoCambio(){
  const val=document.getElementById("cambio-tc-val");
  if(!val) return;
  const ars=parseFloat(limpiarImporte(document.getElementById("cambio-ars").value))||0;
  const usd=parseFloat(document.getElementById("cambio-usd").value)||0;
  const tc=tipoDeCambio(ars,usd);
  if(!tc){
    val.textContent="Poné los dos montos";
    val.classList.add("muted");
  } else {
    val.textContent=fmtS(tc)+" por dólar";
    val.classList.remove("muted");
  }
  if(typeof ajustarLineaResumen==="function") ajustarLineaResumen(val);
}

async function guardarCambio(){
  const ars=parseFloat(limpiarImporte(document.getElementById("cambio-ars").value))||0;
  const usd=parseFloat(document.getElementById("cambio-usd").value)||0;
  const fecha=document.getElementById("cambio-fecha").value;
  if(ars<=0 || usd<=0){ showToast("Completá los dos montos: pesos y dólares"); return; }
  if(!fecha){ showToast("Poné la fecha del cambio"); return; }
  const cuenta=document.getElementById("cambio-cuenta").value;
  const nota=document.getElementById("cambio-nota").value.trim();
  // "Sale de mis ahorros" (vendiendo) va directo en la pata que sale: a diferencia de
  // "guardarlos en el fondo" (comprando), acá esa pata YA es un Gasto, así que no hace falta
  // ningún movimiento aparte (ver el comentario de crearCambio).
  const usaAhorroChk=document.getElementById("cambio-usaahorro");
  const patas=crearCambio({fecha, montoARS:ars, montoUSD:usd, sentido:sentidoCambio, cuenta, nota,
                            usaAhorro: sentidoCambio==="venta" && !!(usaAhorroChk && usaAhorroChk.checked)});
  if(!patas){ showToast("No pude armar el cambio, revisá los datos"); return; }
  movs.push(...patas);
  // "Guardarlos en el fondo": un movimiento más (ver crearDepositoAhorroUSD), no una
  // propiedad de la pata "entra" — así el resto de la contabilidad de Fondo/Cash USD en
  // ahorros.js sigue exactamente igual que para cualquier otro depósito.
  const ahorroChk=document.getElementById("cambio-ahorro");
  if(sentidoCambio==="compra" && ahorroChk && ahorroChk.checked){
    const deposito=crearDepositoAhorroUSD({fecha, montoUSD:usd, cuenta, nota, origenCambioId:patas[0].id, idBase:patas[1].id+1});
    if(deposito) movs.push(deposito);
  }
  save();
  const tc=tipoDeCambio(ars,usd);
  showToast(`${sentidoCambio==="compra"?"Compra":"Venta"} guardada · ${fmtS(tc)} por dólar ✓`);
  document.getElementById("cambio-ars").value="";
  document.getElementById("cambio-usd").value="";
  document.getElementById("cambio-nota").value="";
  if(ahorroChk) ahorroChk.checked=false;
  if(usaAhorroChk) usaAhorroChk.checked=false;
  calcTipoCambio();
  renderMovs();
}
function toggleFrecuente(){
  const isFrec=document.getElementById("tc-frecuente").checked;
  document.getElementById("tc-cuotas-row").style.display=isFrec?"none":"flex";
  document.getElementById("tc-frec-row").style.display=isFrec?"grid":"none";
  document.getElementById("tc-total-label").textContent=isFrec?"Monto mensual":"Monto total";
  // Sincronizar el mes de inicio si se vuelve a cuotas
  if(!isFrec){
    const v=document.getElementById("tc-mes-inicio-frec").value;
    if(v) document.getElementById("tc-mes-inicio").value=v;
  } else {
    const v=document.getElementById("tc-mes-inicio").value;
    if(v) document.getElementById("tc-mes-inicio-frec").value=v;
  }
  calcCuota();
}
// Un beneficio no es un gasto fijo ni una cuota para simular: esas opciones se esconden, y la categoría pasa a «Beneficios» (se puede cambiar).
let catAntesDeBeneficio=null;
function toggleBeneficioTc(){
  const on=document.getElementById("tc-beneficio").checked, fr=document.getElementById("tc-frecuente"), cat=document.getElementById("tc-cat"), hay=[...cat.options].some(o=>o.value==="Beneficios");
  document.getElementById("campos-tc").classList.toggle("es-beneficio", on);
  if(on && fr.checked){ fr.checked=false; toggleFrecuente(); }
  if(on && hay && cat.value!=="Beneficios"){ catAntesDeBeneficio=cat.value; cat.value="Beneficios"; }
  else if(!on && cat.value==="Beneficios" && catAntesDeBeneficio) cat.value=catAntesDeBeneficio;
  if(!on) catAntesDeBeneficio=null;
  document.getElementById("tc-total-label").textContent=on ? "Cuánto te descuentan" : fr.checked ? "Monto mensual" : "Monto total";
  document.getElementById("tc-desc-label").textContent=on ? "Descripción del beneficio" : "Descripción del gasto";
  document.getElementById("tc-desc").placeholder=on ? "Ej: Bonificación, reintegro" : "Ej: Cuotas celular, Netflix";
  document.getElementById("tc-fecha-label").textContent=on ? "Fecha del beneficio" : "Fecha de compra";
  calcCuota();
}
// Cambia entre ARS y USD en el form de tarjeta
function toggleTcMoneda(){
  const isUSD=document.getElementById("tc-moneda").value==="USD";
  document.getElementById("tc-amount-prefix").textContent=isUSD?"USD":"$";
  calcCuota();
}
// La franja de cuota/monto mensual (#tc-preview) queda siempre visible dentro de la card de
// monto; antes se ocultaba hasta tener un importe cargado, ahora simplemente muestra $0.
function calcCuota(){
  const total=parseFloat(limpiarImporte(document.getElementById("tc-total").value))||0;
  const isFrec=document.getElementById("tc-frecuente").checked;
  const isUSD=document.getElementById("tc-moneda").value==="USD";
  const lbl=document.getElementById("tc-cuota-label");
  const fmtCur=(v)=>isUSD?`USD ${fmtNum2(v)}`:fmt(v);
  const cero=isUSD?"USD 0":"$0";
  if(isFrec){
    if(lbl) lbl.textContent="Monto mensual";
    document.getElementById("tc-cuota-val").textContent=total>0?fmtCur(total):cero;
  } else {
    const c=parseInt(document.getElementById("tc-cuotas").value)||1;
    const benef=document.getElementById("tc-beneficio").checked;
    if(lbl) lbl.textContent=benef ? (c>1 ? "Resta por mes del resumen" : "Resta del resumen") : "Valor por cuota";
    document.getElementById("tc-cuota-val").textContent=(total>0&&c>0)?fmtCur(total/c):cero;
  }
  if(typeof ajustarLineaResumen==="function") ajustarLineaResumen(document.getElementById("tc-cuota-val"));
  refreshSimIfOpen();
}
// Chips de cuotas totales (reemplazan el <input type="number"> de siempre, que sigue oculto
// y es lo que lee guardarSinFreno()).
function buildCuotasChips(){
  const cont=document.getElementById("tc-cuotas-chips");
  const input=document.getElementById("tc-cuotas");
  if(!cont || !input) return;
  const actual=parseInt(input.value,10)||1;
  cont.innerHTML=[1,3,6,9,12,18].map(q=>
    `<button type="button" class="cuota-chip${q===actual?" active":""}" data-q="${q}" aria-pressed="${q===actual}" onclick="pickCuotas(${q})">${q}</button>`
  ).join("");
}
function pickCuotas(q){
  document.getElementById("tc-cuotas").value=q;
  document.querySelectorAll("#tc-cuotas-chips .cuota-chip").forEach(b=>b.classList.toggle("active", Number(b.dataset.q)===q));
  if(typeof sincronizarAriaPressed==="function") sincronizarAriaPressed();
  calcCuota();
}
// ── SIMULADOR INLINE ("¿Me lo banco?") ──
// Reemplaza al modal: un panel que se abre/cierra dentro de la misma card, tomando monto,
// cuotas y mes directo del formulario (antes había que volver a tipearlos en el modal).
function toggleSimuladorInline(){
  const body=document.getElementById("tc-sim-body");
  const chev=document.getElementById("tc-sim-chevron");
  if(!body) return;
  const abrir = body.style.display==="none" || !body.style.display;
  body.style.display = abrir ? "flex" : "none";
  if(chev) chev.textContent = abrir ? "▴" : "▾";
  if(abrir) correrSimulacionInline();
}
function refreshSimIfOpen(){
  const body=document.getElementById("tc-sim-body");
  if(body && body.style.display==="flex") correrSimulacionInline();
}
function correrSimulacionInline(){
  const el=document.getElementById("tc-sim-rows");
  if(!el) return;
  const monto=parseFloat(limpiarImporte(document.getElementById("tc-total").value))||0;
  const cuotas=parseInt(document.getElementById("tc-cuotas").value,10)||0;
  const mes=document.getElementById("tc-mes-inicio").value;
  const r=(monto>0&&cuotas>0&&mes) ? simularCuotas(monto, cuotas, mes, movs, currentYM()) : null;
  if(!r){
    el.innerHTML=`<p class="txt-xs txt-muted" style="text-align:center;padding:6px 0">Poné un monto y las cuotas para simular.</p>`;
    return;
  }
  const maxTotal=Math.max(...r.filas.map(f=>f.total),1);
  // [AAA cargar] Clases en vez de estilos en línea: el importe ya no se parte en dos líneas ("$1.822.575,8" / "0").
  el.innerHTML=r.filas.map(f=>`
    <div class="sim-row">
      <span class="sim-mes">${escapeHtml(mesLbl(f.ym).slice(0,3))}</span>
      <div class="sim-bar">
        <span class="sim-bar-ya" style="width:${Math.round(f.yaComprometido/maxTotal*100)}%"></span>
        <span class="sim-bar-nueva" style="width:${Math.round(f.nueva/maxTotal*100)}%"></span>
      </div>
      <span class="sim-val">${fmtS(f.total)}</span>
    </div>`).join("");
}
// "Monto recuperable" es un switch: al prenderse muestra el campo de importe debajo.
function toggleRecuperable(){
  const on=document.getElementById("inp-recup-switch").checked;
  const wrap=document.getElementById("recup-monto-wrap");
  if(wrap) wrap.style.display=on?"flex":"none";
  if(!on) document.getElementById("inp-recup").value="";
}
// Compara un monto nuevo contra el historial del usuario (mismo tipo, misma moneda) para detectar
// posibles errores de tipeo (ej: un cero de más). Solo actúa si hay suficiente historial para comparar
// y el monto es desproporcionado tanto en términos relativos como en términos absolutos.
function importeParaceAbsurdo(importe, tipoMov, moneda){
  if(moneda==="USD") return false; // sin base de comparación confiable para USD acá
  const historicos=movs.filter(m=>m.tipo===tipoMov && m.moneda!=="USD" && (m.importe||0)>0).map(m=>m.importe);
  if(historicos.length<5) return false; // muy poco historial para juzgar
  const sorted=[...historicos].sort((a,b)=>a-b);
  const mediana=sorted[Math.floor(sorted.length/2)];
  return importe > mediana*30 && importe > mediana+1000;
}

// Sin este freno, dos toques rápidos sobre "Guardar" —común en un botón que tarda un
// instante en responder, o simplemente por costumbre— crean dos movimientos IDÉNTICOS. Es
// probablemente el origen real de los duplicados que aparecen en Inversiones: no hace falta
// ni un PDF, alcanza con un doble toque. `guardando` es la guarda de fondo (funciona aunque
// algo dispare guardar() sin pasar por el botón); deshabilitar #btn-guardar es además la
// señal visual de que ya se está procesando.
let guardando=false, guardadoTs=0;
// El segundo toque de un doble toque llega con el formulario ya vacío: decía «Ingresá un importe válido» justo encima de «guardado ✓» y parecía que no se había guardado.
const GUARDAR_GRACIA_MS=900;
function formularioVacio(){
  const id={Tarjeta:"tc-total", Inversion:"inv-importe", Gasto:"inp-importe", Ingreso:"inp-importe"}[tipo], el=id && document.getElementById(id);
  return !!el && !String(el.value||"").trim();
}
async function guardar(){
  if(guardando) return;
  if(Date.now()-guardadoTs<GUARDAR_GRACIA_MS && formularioVacio()) return;
  guardando=true;
  const antes=movs.length+tcs.length;
  const btn=document.getElementById("btn-guardar");
  if(btn) btn.disabled=true;
  try{
    await guardarSinFreno();
  } finally {
    if(movs.length+tcs.length>antes){ guardadoTs=Date.now(); repitiendoId=null;
      // Este beneficio estaba cargado como ingreso y lo pasaste a la tarjeta: el ingreso se va (con «Deshacer»), o contaría dos veces.
      if(compReemplaza && tcs[0] && tcs[0].beneficio){ const viejo=compReemplaza; eliminarConDeshacer("mov", m=>m.id===viejo, "Pasado a la tarjeta: el ingreso se borró"); }
      compReemplaza=0; volverAComparar(); }
    guardando=false;
    if(btn) btn.disabled=false;
    if(typeof guardarBorradorYa==="function") guardarBorradorYa();   // guardado: ya no queda nada pendiente
  }
}

async function guardarSinFreno(){
  if(tipo==="Cambio"){ await guardarCambio(); return; }
  if(tipo==="Tarjeta"){
    const desc=document.getElementById("tc-desc").value.trim();
    const total=parseFloat(limpiarImporte(document.getElementById("tc-total").value))||0;
    const isFrec=document.getElementById("tc-frecuente").checked;
    if(!desc||total<=0){showToast("Completá descripción e importe");return;}
    let mesInicio,mesFin=null,cuotasT=1;
    if(isFrec){
      mesInicio=document.getElementById("tc-mes-inicio-frec").value;
      mesFin=document.getElementById("tc-mes-fin").value||null;
      if(!mesInicio){showToast("Indicá el mes de inicio del gasto frecuente");return;}
      if(mesFin&&mesFin<mesInicio){showToast("El mes de fin no puede ser antes del inicio");return;}
    } else {
      cuotasT=parseInt(document.getElementById("tc-cuotas").value)||1;
      mesInicio=document.getElementById("tc-mes-inicio").value;
      if(!mesInicio){showToast("Indicá en qué mes cae la 1ª cuota");return;}
    }
    const compra={
      id:Date.now(),
      desc,
      tarjeta:document.getElementById("tc-tarjeta").value,
      cat:document.getElementById("tc-cat").value,
      cuenta:document.getElementById("tc-cuenta")?document.getElementById("tc-cuenta").value:"",
      moneda:document.getElementById("tc-moneda").value,  // "ARS" o "USD"
      total,                      // si frecuente: monto mensual; si cuotas: monto total
      cuotasTotal:cuotasT,        // 1 si frecuente
      mesInicio,                  // "YYYY-MM"
      mesFin,                     // null o "YYYY-MM" (solo frecuentes)
      frecuente:isFrec,
      cambios:[],                 // historial de aumentos: [{desde:"YYYY-MM", monto:N}]
      ...(!isFrec && document.getElementById("tc-beneficio").checked ? {beneficio:true} : {}),   // resta del resumen (ver getMontoEnMes)
      ...(isFrec && diaValido(document.getElementById("tc-frec-dia")?.value)!==null
          ? {diaVto:diaValido(document.getElementById("tc-frec-dia").value)} : {}),   // opcional: para el aviso de vencimientos
      fecha:document.getElementById("tc-fecha").value,
      nota:document.getElementById("tc-nota").value.trim()
    };
    if(!await confirmarSiEsRepetido(compra)) return;
    tcs.unshift(compra);
    save();vibrar([15,50,15]);showToast(compra.beneficio ? "Beneficio guardado: resta del resumen ✓" : "Tarjeta guardada ✓");
    resetForm("Tarjeta");
    return;
  }
  if(tipo==="Inversion"){
    const importeInv=parseFloat(limpiarImporte(document.getElementById("inv-importe").value))||0;
    const isUSDInv=document.getElementById("inv-moneda").value==="USD";
    const ticker=tickerParaGuardar(nombreSeguro(document.getElementById("inv-ticker").value.trim()), movs);
    if(importeInv<=0){showToast("Ingresá un importe válido");return;}
    if(!ticker){showToast("Ingresá el ticker o fondo");return;}
    const cat=document.getElementById("inv-cat").value;
    const subcat=document.getElementById("inv-subcat").value;
    const cuentaInvEl=document.getElementById("inv-cuenta");
    const fondoRetiro=fondoElegidoEnFormulario();   // "Sale de mis ahorros": la venta también baja ese fondo
    if(document.getElementById("inv-sale-ahorro")?.checked && !fondoRetiro){showToast("Elegí de qué fondo salió");return;}
    const invId=Date.now();
    const cantidadInv=parseFloat(limpiarImporte(document.getElementById("inv-cantidad")?.value||""))||0;
    const invMov={id:invId,tipo:"Inversion",
      importe: isUSDInv ? 0 : importeInv,
      importeUSD: isUSDInv ? importeInv : 0,
      cat,subcat:cat+" "+subcat,ticker,fecha:document.getElementById("inv-fecha").value,
      cuenta:cuentaInvEl?cuentaInvEl.value:"",
      nota:document.getElementById("inv-nota").value.trim(),
      // Siempre explícito (true o false): así un false no se vuelve a marcar por el texto.
      mep: document.getElementById("inv-mep").checked===true};
    if(document.getElementById("inv-sin-plata")?.checked===true) invMov.soloPosicion=true;   // no mueve plata de tu bolsillo (ver soloPosicion en resultado-inversiones.js)
    if(cantidadInv>0 && cantidadInv<1e13) invMov.cantidad=Math.round(cantidadInv*1e6)/1e6;   // opcional: alimenta Cartera (nominales, precio promedio)
    if(!await confirmarSiEsRepetido(invMov)) return;
    movs.unshift(invMov);
    let retiroVenta=null;
    if(fondoRetiro){ retiroVenta=crearRetiroPorVenta(invMov, fondoRetiro, invId+1, montoRetiroDeVenta(invMov, movs)); movs.unshift(retiroVenta); }
    // Una compra que es de un fondo de ahorro crea su depósito ligado: un solo registro en vez de dos (ver retiro-por-venta.js).
    const fondoCompra=!isInvSalida(invMov) ? fondoDeCompraEnFormulario() : null;
    if(fondoCompra) movs.unshift(crearDepositoPorCompra(invMov, fondoCompra, invId+2));
    save();vibrar([15,50,15]);
    // Si la venta tuvo ganancia, del fondo salió solo el capital: el aviso lo dice para que no parezca que faltan pesos.
    const gananciaVenta=retiroVenta ? Math.round((importeInv-(isUSDInv?retiroVenta.importeOrig:retiroVenta.importe))*100)/100 : 0;
    const fmtV=n=>isUSDInv ? fmtMoneda(n,"USD") : fmtS(n);
    if(fondoCompra && !fondoRetiro) showToast(`Compra guardada y sumada a ${fondoCompra.cat}${fondoCompra.sub?" › "+fondoCompra.sub:""} ✓`); else
    showToast(fondoRetiro ? `Venta guardada y descontada de ${fondoRetiro.cat}${fondoRetiro.sub?" › "+fondoRetiro.sub:""}${gananciaVenta>0 ? ` (${fmtV(importeInv-gananciaVenta)} de capital; ${fmtV(gananciaVenta)} son ganancia)` : ""} ✓` : "Inversión guardada ✓");
    resetForm("Inversion");
    return;
  }
  let importe=evalImporte(document.getElementById("inp-importe").value)||0;
  if(importe<=0){showToast("Ingresá un importe válido");return;}
  const moneda=document.getElementById("inp-moneda").value;
  if(importeParaceAbsurdo(importe, tipo, moneda)){
    if(!await mostrarConfirm(`El monto ${fmtS(importe)} es mucho más alto que tus ${tipo==="Gasto"?"gastos":"ingresos"} habituales.\n\n¿Es correcto? (revisá que no sobre algún cero)`, {textoOk:"Sí, es correcto"})){ showToast("No se guardó: revisá el importe y tocá Guardar"); return; }
  }
  // En ARS: importe va a `importe` y `importeOrig` queda null
  // En USD: importe queda como `importeOrig` (nativo USD); `importe` se setea a 0
  // así no se mezcla con el flujo ARS y los cálculos de saldo final ARS no lo cuentan
  const isUSD=moneda==="USD";
  const esFrec=(tipo==="Gasto" && document.getElementById("inp-frecuente")?.checked) || (tipo==="Ingreso" && document.getElementById("inp-frec-ingreso")?.checked);
  const fechaCarga=document.getElementById("inp-fecha").value;
  const mov={id:Date.now(),tipo,
    importe: isUSD ? 0 : importe,
    importeOrig: isUSD ? importe : null,
    moneda,cat:document.getElementById("inp-cat").value,subcat:document.getElementById("inp-subcat").value,
    cuenta:document.getElementById("inp-cuenta").value,fecha:fechaCarga,
    nota:document.getElementById("inp-nota").value.trim(),
    tags: extraerTags(document.getElementById("inp-nota").value),
    esAhorro: tipo==="Gasto" && document.getElementById("inp-ahorro").checked,
    usaAhorro: tipo==="Gasto" && document.getElementById("inp-usa-ahorro").checked,
    traspaso: tipo==="Gasto" && document.getElementById("inp-traspaso").checked,
    recuperable: tipo==="Gasto" ? (parseFloat(document.getElementById("inp-recup").value)||0) : 0};
  if(tipo==="Gasto" && (mov.esAhorro || mov.usaAhorro)){
    // Compra o venta que acompaña a este movimiento del fondo (opcional): alimenta Cartera y la conciliación.
    const tk=nombreSeguro((document.getElementById("inp-fondo-ticker")?.value||"").trim()).toUpperCase();
    const cant=parseFloat(limpiarImporte(document.getElementById("inp-fondo-cantidad")?.value||""))||0;
    if(tk) mov.ticker=tk;
    if(cant>0 && cant<1e13) mov.cantidad=Math.round(cant*1e6)/1e6;
  }
  // Si es gasto frecuente, agregamos los flags. El "mesInicio" es el mes de la fecha cargada.
  if(esFrec){
    mov.frecuente=true;
    mov.mesInicio=String(fechaCarga||"").slice(0,7) || currentYM();
    mov.cambios=[]; // historial de aumentos vacío
    mov.mesFin=null;
    if(tipo==="Gasto"){
      const diaVto=diaValido(document.getElementById("inp-frec-dia")?.value);
      if(diaVto!==null) mov.diaVto=diaVto;   // opcional: solo si se cargó, para el aviso de vencimientos
    }
  }
  // "Sale de mis ahorros" en un ingreso: el cobro de algo que estaba en un fondo también baja ese fondo (ver retiro-por-venta.js).
  let fondoDeIngreso=null;
  if(tipo==="Ingreso" && document.getElementById("ing-sale-ahorro")?.checked){
    if(esFrec){ showToast("Un ingreso frecuente no puede salir de tus ahorros: sacá la marca o el frecuente"); return; }
    fondoDeIngreso=fondoElegidoEnIngreso();
    if(!fondoDeIngreso){ showToast("Elegí de qué fondo salió"); return; }
  }
  if(!await confirmarSiEsRepetido(mov)) return;
  movs.unshift(mov);
  if(fondoDeIngreso){ let idR=mov.id+1; while(movs.some(x=>x.id===idR)) idR++; movs.unshift(crearRetiroPorIngreso(mov, fondoDeIngreso, idR)); }
  save();
  let msg=esFrec ? "🔁 Ingreso frecuente guardado ✓" : (fondoDeIngreso ? `Ingreso guardado y descontado de ${fondoDeIngreso.cat}${fondoDeIngreso.sub?" › "+fondoDeIngreso.sub:""} ✓` : "Ingreso guardado ✓");
  if(tipo==="Gasto"){
    if(esFrec) msg="🔁 Gasto frecuente guardado ✓";
    else if(document.getElementById("inp-ahorro").checked) msg="Ahorro guardado ✓";
    else if(document.getElementById("inp-traspaso").checked) msg="Traspaso guardado ✓";
    else if(document.getElementById("inp-usa-ahorro").checked) msg="Retiro de ahorros guardado ✓";
    else msg="Gasto guardado ✓";
  }
  // Un gasto suelto que ya cargaste varios meses seguidos: se ofrece volverlo frecuente en el momento.
  const rep=(tipo==="Gasto" && !esFrec && typeof candidatoDeMovimiento==="function") ? candidatoDeMovimiento(mov) : null;
  vibrar([15,50,15]);
  // El aviso va DESPUÉS de limpiar el formulario: al resetearlo se puede sugerir una cuenta, y ese aviso pisaba el de "guardado".
  resetForm(tipo);
  if(rep) showToastAccion(`${msg} · «${rep.desc}» lo cargás hace ${rep.n} meses`, "Hacerlo frecuente", ()=>pasarAFrecuente(rep.clave), 9000);
  else showToast(msg);
}

// Tras guardar, el formulario se resetea pero la página sigue scrolleada abajo, donde está el
// botón "Guardar". Dar foco al campo no alcanza para traerlo a la vista: en el celular se abre
// el teclado sobre un campo que quedó arriba del borde de la pantalla y escribís a ciegas.
// Por eso se sube explícitamente al principio del formulario DESPUÉS de enfocar (focus() puede
// mover el scroll por su cuenta, así que el scrollTo tiene que ir último para ganar).
function enfocarCampoDeArriba(id){
  const el=document.getElementById(id);
  if(!el) return;
  el.focus();
  window.scrollTo(0,0);
}

// ── Tarjeta: 1ª cuota y banco ──
// La 1ª cuota de una compra con tarjeta cae el mes SIGUIENTE a la fecha de carga (se paga en el resumen del mes que viene). Sigue a la fecha mientras no la hayas
// cambiado a mano: si elegís otro mes, ese manda hasta que se resetea el formulario.
function mesPrimeraCuota(fechaISO){
  const ym=String(fechaISO||"").slice(0,7);
  return /^\d{4}-\d{2}$/.test(ym) ? addMonths(ym,1) : "";
}
function sincronizarMesInicioTc(forzar){
  const f=document.getElementById("tc-fecha"), v=mesPrimeraCuota(f && f.value);
  if(!v) return;
  ["tc-mes-inicio","tc-mes-inicio-frec"].forEach(id=>{
    const el=document.getElementById(id); if(!el) return;
    if(forzar){ delete el.dataset.manual; el.value=v; }
    else if(!el.dataset.manual) el.value=v;
  });
  if(typeof refreshSimIfOpen==="function") refreshSimIfOpen();
}
// Pone en "Cuenta" el banco de la tarjeta elegida (Configuración › Tarjetas). Devuelve true si la tarjeta tiene banco y esa cuenta existe en la lista.
function aplicarBancoDeTarjeta(idTarjeta="tc-tarjeta", idCuenta="tc-cuenta", avisar){
  const t=document.getElementById(idTarjeta), c=document.getElementById(idCuenta);
  if(!t || !c || typeof bancoDeTarjeta!=="function") return false;
  const banco=bancoDeTarjeta(t.value);
  if(!banco || ![...c.options].some(o=>o.value===banco)) return false;
  if(c.value!==banco){
    c.value=banco;
    if(avisar){ c.classList.add("cuenta-sugerida-flash"); setTimeout(()=>c.classList.remove("cuenta-sugerida-flash"), 700); }
  }
  return true;
}

// Resetea el formulario al estado inicial para cargar otro movimiento
function resetForm(t){
  if(typeof mostrarBarraDeAbajo==="function") mostrarBarraDeAbajo();   // recién guardaste: la barra vuelve aunque el campo siga enfocado
  const iso=currentYMD();
  const ym=currentYM();
  if(t==="Gasto"||t==="Ingreso"){
    document.getElementById("inp-importe").value="";
    document.getElementById("inp-nota").value="";
    document.getElementById("inp-moneda").value="ARS";
    syncCurrencyPill("inp-moneda");
    document.getElementById("inp-ahorro").checked=false;
    document.getElementById("inp-usa-ahorro").checked=false;
    document.getElementById("inp-traspaso").checked=false;
    ["inp-fondo-ticker","inp-fondo-cantidad"].forEach(id=>{ const e=document.getElementById(id); if(e) e.value=""; }); actualizarFondoPos("inp");
    const fi=document.getElementById("inp-frec-ingreso"); if(fi) fi.checked=false;   // un ingreso no se repite salvo que lo pidas de nuevo
    const sa=document.getElementById("ing-sale-ahorro"); if(sa) sa.checked=false;   // ni sale de un fondo
    if(typeof actualizarSaleDeAhorroIngreso==="function") actualizarSaleDeAhorroIngreso();
    ahorroTocado=false;
    document.getElementById("inp-recup").value="";
    const recupSw=document.getElementById("inp-recup-switch");
    if(recupSw) recupSw.checked=false;
    const recupWrap=document.getElementById("recup-monto-wrap");
    if(recupWrap) recupWrap.style.display="none";
    // Solo se limpia el día: el interruptor de frecuente conserva su estado como siempre, y el
    // campo del día sigue visible o no según ese interruptor.
    const frecDia=document.getElementById("inp-frec-dia");
    if(frecDia) frecDia.value="";
    const sugEl=document.getElementById("sugerencia-cat");
    if(sugEl){sugEl.style.display="none";sugEl._sugerencia=null;sugEl._reglaAplicada=null;sugEl.classList.remove("regla");}
    document.getElementById("inp-importe-prefix").textContent="$";
    const lblReset=document.getElementById("inp-importe-label");
    if(lblReset) lblReset.textContent="Importe (ARS)";
    document.getElementById("inp-fecha").value=iso;
    refrescarFechaUI("inp-fecha");
    // Volver categoría/subcategoría al primer valor
    const catSel=document.getElementById("inp-cat");
    if(catSel.options.length) catSel.selectedIndex=0;
    updateSubcats();
    // Foco en el importe para cargar el siguiente
    enfocarCampoDeArriba("inp-importe");
  } else if(t==="Inversion"){
    ["inv-importe","inv-ticker","inv-nota","inv-cantidad"].forEach(id=>{ const e=document.getElementById(id); if(e) e.value=""; });
    document.getElementById("inv-moneda").value="ARS";
    syncCurrencyPill("inv-moneda");
    const saleChk=document.getElementById("inv-sale-ahorro"); if(saleChk) saleChk.checked=false;   // cada venta decide de nuevo
    if(typeof fondoCompraTocado!=="undefined") fondoCompraTocado=false;   // y cada compra vuelve a sugerir su fondo
    toggleInvMoneda();
    document.getElementById("inv-fecha").value=iso;
    refrescarFechaUI("inv-fecha");
    // La casilla vuelve a lo que corresponde a la categoría que quedó elegida (sin tocar la
    // operación: updateInvSubcats() la reiniciaría a la primera).
    const mepChk=document.getElementById("inv-mep"), catInv=document.getElementById("inv-cat");
    if(mepChk && catInv) mepChk.checked=/^\s*mep\s*$/i.test(catInv.value);
    const sinPlata=document.getElementById("inv-sin-plata"); if(sinPlata) sinPlata.checked=false;
    buildTickerRecientes();
    if(typeof limpiarAvisoRegla==="function") limpiarAvisoRegla("inv-regla-aviso");
    enfocarCampoDeArriba("inv-ticker");
  } else if(t==="Tarjeta"){
    ["tc-desc","tc-total","tc-nota","tc-mes-fin","tc-frec-dia"].forEach(id=>{const e=document.getElementById(id); if(e) e.value="";});
    document.getElementById("tc-cuotas").value="1";
    buildCuotasChips();
    document.getElementById("tc-frecuente").checked=false;
    document.getElementById("tc-beneficio").checked=false; toggleBeneficioTc();
    document.getElementById("tc-moneda").value="ARS";
    syncCurrencyPill("tc-moneda");
    document.getElementById("tc-amount-prefix").textContent="$";
    document.getElementById("tc-fecha").value=iso;
    refrescarFechaUI("tc-fecha");
    sincronizarMesInicioTc(true);
    aplicarBancoDeTarjeta();
    // Volver a vista de cuotas (no frecuente)
    document.getElementById("tc-cuotas-row").style.display="flex";
    document.getElementById("tc-frec-row").style.display="none";
    document.getElementById("tc-total-label").textContent="Monto total";
    document.getElementById("tc-sim-body").style.display="none";
    document.getElementById("tc-sim-chevron").textContent="▾";
    calcCuota();
    if(typeof limpiarAvisoRegla==="function") limpiarAvisoRegla("tc-regla-aviso");
    enfocarCampoDeArriba("tc-desc");
  }
  if(typeof ajustarTodosLosMontos==="function") ajustarTodosLosMontos();   // [AAA cargar] el monto vacío vuelve a su tamaño normal
}

