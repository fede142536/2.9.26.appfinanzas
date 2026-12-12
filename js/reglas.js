// ═══════════════════════════════════════════
// REGLAS AUTOMÁTICAS DE CATEGORÍA
// ═══════════════════════════════════════════
// "Si la nota dice Netflix, es Suscripciones": una regla tuya manda sobre cualquier
// sugerencia (tu historial o la tabla de comercios conocidos), y se aplica sola al cargar,
// en la carga rápida y al importar un Excel. Opcionalmente también pone la cuenta.
// Valen para cuatro formularios: Gasto e Ingreso (miran la nota), Tarjeta (mira la descripción) e
// Inversión (mira el ticker y la nota). Una de Tarjeta puede además elegir la tarjeta.
// Cada regla: {id, texto, tipo:"Gasto"|"Ingreso"|"Tarjeta"|"Inversion", cat, subcat|null, cuenta|null, tarjeta|null}.
// Se guardan cifradas (freglas) y viajan en la copia de seguridad.

let reglasCat = [];
const REGLA_MIN_LARGO = 3;      // "ab" coincidiría con media lista de notas
const REGLA_MAX_LARGO = 60;
const REGLA_TIPOS = ["Gasto","Ingreso","Tarjeta","Inversion"];
const REGLA_IDEA_MIN = 3;       // una nota repetida 3 veces con la misma categoría ya es un patrón

// Pura. Limpia lo que venga de localStorage o de una copia: descarta lo que no tiene forma de
// regla y deja una sola por texto y tipo (la última gana, igual que al editar).
function normalizarReglas(arr){
  const out=[], vistos=new Map();
  (Array.isArray(arr) ? arr : []).forEach(r=>{
    if(!r || typeof r!=="object") return;
    const texto=typeof r.texto==="string" ? r.texto.trim().slice(0,REGLA_MAX_LARGO) : "";
    if(normalizarTexto(texto).length<REGLA_MIN_LARGO) return;
    if(!REGLA_TIPOS.includes(r.tipo)) return;
    if(typeof r.cat!=="string" || !r.cat.trim()) return;
    const id=typeof r.id==="number" && isFinite(r.id) ? r.id : Date.now()+out.length;
    const regla={id, texto:nombreSeguro(texto), tipo:r.tipo, cat:nombreSeguro(r.cat.trim()),
      subcat: typeof r.subcat==="string" && r.subcat.trim() ? nombreSeguro(r.subcat.trim()) : null,
      cuenta: typeof r.cuenta==="string" && r.cuenta.trim() ? nombreSeguro(r.cuenta.trim()) : null};
    // La subcategoría de una tarjeta no existe (solo tiene categoría) y la tarjeta solo se elige en una regla de Tarjeta.
    if(r.tipo==="Tarjeta") regla.subcat=null;
    regla.tarjeta = r.tipo==="Tarjeta" && typeof r.tarjeta==="string" && r.tarjeta.trim() ? nombreSeguro(r.tarjeta.trim()) : null;
    const k=r.tipo+"|"+normalizarTexto(texto);
    if(vistos.has(k)) out[vistos.get(k)]=regla; else { vistos.set(k, out.length); out.push(regla); }
  });
  return out;
}

// Pura. La regla que corresponde a una nota: la del texto MÁS LARGO que esté contenido en la
// nota ("mercado pago" gana sobre "mercado" si escribiste "Mercado Pago - recarga").
function reglaParaNota(texto, tipo, reglas){
  const n=normalizarTexto(texto);
  if(n.length<REGLA_MIN_LARGO) return null;
  let mejor=null, largo=0;
  (reglas||[]).forEach(r=>{
    if(r.tipo!==tipo) return;
    const t=normalizarTexto(r.texto);
    if(t.length>=REGLA_MIN_LARGO && n.includes(t) && t.length>largo){ mejor=r; largo=t.length; }
  });
  return mejor ? {cat:mejor.cat, subcat:mejor.subcat, cuenta:mejor.cuenta, tarjeta:mejor.tarjeta||null, fuente:"regla", regla:mejor.texto, reglaId:mejor.id, casos:0} : null;
}

// Pura. Si tus reglas dicen que una nota es de Gasto o de Ingreso. Cuando coinciden una de cada una, gana la de texto más largo (la más
// específica) y, si empatan, la que creaste después. null si ninguna coincide.
function tipoPorReglas(texto, reglas){
  const g=reglaParaNota(texto, "Gasto", reglas), i=reglaParaNota(texto, "Ingreso", reglas);
  if(g && i){
    const lg=normalizarTexto(g.regla).length, li=normalizarTexto(i.regla).length;
    if(lg!==li) return lg>li ? "Gasto" : "Ingreso";
    return Number(g.reglaId)>Number(i.reglaId) ? "Gasto" : "Ingreso";
  }
  return g ? "Gasto" : i ? "Ingreso" : null;
}

// Un movimiento al que una regla NO debe tocar: los que son parte de otra cosa (ahorro, retiro,
// traspaso, pago de un resumen, ajuste de saldo, cambio de moneda…) tienen su categoría por algo.
function movimientoConLogicaPropia(m){
  return !m || !!(m.esAhorro || m.usaAhorro || m.traspaso || m.pagoTarjeta || m.origenInvId || m.devolucionDeId || m.cambioId || m.ajusteSaldo || m.recuperable>0);
}

// Pura. El texto de un registro contra el que se prueba una regla de ese tipo: la nota (Gasto, Ingreso), la descripción
// (Tarjeta) o el ticker junto con la nota (Inversión).
function textoParaRegla(item, tipo){
  if(!item) return "";
  if(tipo==="Tarjeta") return item.desc||"";
  if(tipo==="Inversion") return [item.ticker, item.nota].filter(Boolean).join(" ");
  return item.nota||"";
}
// Los registros sobre los que una regla de ese tipo puede corregir lo ya cargado.
function registrosDeRegla(tipo){
  return tipo==="Tarjeta" ? (tcs||[]) : (movs||[]);
}

// Pura. Los registros ya cargados que coinciden con la regla y tienen OTRA categoría (o subcategoría).
// `lista`: los movimientos (o las tarjetas, si la regla es de Tarjeta).
function movsQueCambiariaLaRegla(regla, lista){
  if(!regla) return [];
  // Solo los que ESTA regla ganaría: si otra con un texto más largo también coincide, esa manda.
  const todas=[regla].concat(reglasCat.filter(x=>x.id!==regla.id));
  const esTc=regla.tipo==="Tarjeta";
  return (lista||[]).filter(m=>m && (esTc ? true : m.tipo===regla.tipo) && !movimientoConLogicaPropia(m) && textoParaRegla(m, regla.tipo)
    && (reglaParaNota(textoParaRegla(m, regla.tipo), regla.tipo, todas)||{}).reglaId===regla.id
    && (m.cat!==regla.cat || (regla.subcat && m.subcat!==regla.subcat)));
}

// Pura. Ideas de reglas: notas que se repiten con SIEMPRE la misma categoría y que ninguna regla cubre todavía.
function ideasDeReglas(lista, reglas){
  const grupos={};
  (lista||[]).forEach(m=>{
    if(!m || (m.tipo!=="Gasto" && m.tipo!=="Ingreso") || movimientoConLogicaPropia(m) || !m.nota || !m.cat) return;
    const n=normalizarTexto(m.nota);
    if(n.length<REGLA_MIN_LARGO || n.length>REGLA_MAX_LARGO) return;
    const k=m.tipo+"|"+n;
    const g=grupos[k]||(grupos[k]={tipo:m.tipo, texto:m.nota.trim(), n:0, cats:{}});
    g.n++; const ck=m.cat+"||"+(m.subcat||""); g.cats[ck]=(g.cats[ck]||0)+1;
  });
  return Object.values(grupos)
    .filter(g=>g.n>=REGLA_IDEA_MIN && Object.keys(g.cats).length===1 && !reglaParaNota(g.texto, g.tipo, reglas))
    .map(g=>{ const [cat,subcat]=Object.keys(g.cats)[0].split("||"); return {tipo:g.tipo, texto:g.texto, cat, subcat:subcat||null, veces:g.n}; })
    .sort((a,b)=>b.veces-a.veces)
    .slice(0,3);
}

// Pura. Aplica las reglas a una lista de movimientos importados que vienen SIN categoría ("Otros").
// Devuelve cuántos tocó. La cuenta solo se completa si el archivo no traía ninguna.
function aplicarReglasAImportados(items, reglas){
  let n=0;
  (items||[]).forEach(m=>{
    if(!m || (m.cat && m.cat!=="Otros")) return;
    const r=reglaParaNota(m.nota, m.tipo, reglas);
    if(!r) return;
    m.cat=r.cat; m.subcat=r.subcat||m.subcat||"Otros";
    if(r.cuenta && !m.cuenta) m.cuenta=r.cuenta;
    n++;
  });
  return n;
}

// Lleva a Configuración, abre la sección de categorías y muestra las reglas (manual y novedades).
function irAReglas(){
  showPage("config", document.querySelector('.nav-btn[onclick*="\'config\'"]'));
  if(typeof abrirSubConfig==="function") abrirSubConfig("cfg-sub-reglas");
  setTimeout(()=>{ const c=document.getElementById("reglas-card"); if(c) c.scrollIntoView({behavior:"smooth", block:"start"}); }, 250);
}

// ── Aplicación en los formularios de Tarjeta e Inversión ──
// Igual que en un gasto: la regla se aplica sola UNA vez (si después cambiás la categoría a mano, seguir escribiendo no la pisa) y un aviso verde
// lo cuenta. Una regla de Tarjeta mira la descripción; una de Inversión, el ticker junto con la nota.
const opcionDe=(sel, valor)=>!!sel && !!valor && Array.from(sel.options||[]).some(o=>o.value===valor);
function avisoDeRegla(r){
  return `⚡ <strong>${getIcon(r.cat,"")} ${escapeHtml(r.cat)}${r.subcat?" / "+escapeHtml(r.subcat):""}</strong>${r.tarjeta?` · ${escapeHtml(r.tarjeta)}`:""}${r.cuenta?` · ${escapeHtml(r.cuenta)}`:""} <span class="sugerencia-cat-fuente">· por tu regla «${escapeHtml(r.regla)}»</span>`;
}
function aplicarReglaTarjeta(){
  const desc=document.getElementById("tc-desc"), av=document.getElementById("tc-regla-aviso");
  if(!desc || !av) return;
  const r=reglaParaNota(desc.value, "Tarjeta", reglasVigentes());
  const cat=document.getElementById("tc-cat");
  if(!r || !opcionDe(cat, r.cat)){ av.style.display="none"; av._reglaAplicada=null; return; }
  if(av._reglaAplicada!==r.reglaId){
    av._reglaAplicada=r.reglaId;
    cat.value=r.cat;
    const tj=document.getElementById("tc-tarjeta"); if(opcionDe(tj, r.tarjeta)) tj.value=r.tarjeta;
    if(typeof autoSeleccionarCuenta==="function") autoSeleccionarCuenta();
    const cu=document.getElementById("tc-cuenta"); if(opcionDe(cu, r.cuenta)) cu.value=r.cuenta;
  }
  av.innerHTML=avisoDeRegla(r);
  av.style.display="block";
}
function aplicarReglaInversion(){
  const tk=document.getElementById("inv-ticker"), nt=document.getElementById("inv-nota"), av=document.getElementById("inv-regla-aviso");
  if(!tk || !av) return;
  const r=reglaParaNota(textoParaRegla({ticker:tk.value, nota:nt ? nt.value : ""}, "Inversion"), "Inversion", reglasVigentes());
  const cat=document.getElementById("inv-cat");
  if(!r || !opcionDe(cat, r.cat)){ av.style.display="none"; av._reglaAplicada=null; return; }
  if(av._reglaAplicada!==r.reglaId){
    av._reglaAplicada=r.reglaId;
    const sub=document.getElementById("inv-subcat"), opActual=sub ? sub.value : "";
    if(cat.value!==r.cat){
      cat.value=r.cat;
      if(typeof buildInvCatChips==="function") buildInvCatChips();
      if(typeof updateInvSubcats==="function") updateInvSubcats();
      if(sub && opcionDe(sub, opActual)) sub.value=opActual;   // la operación que ya elegiste (venta, rescate…) no vuelve a la primera
    }
    if(sub && opcionDe(sub, r.subcat)) sub.value=r.subcat;
    const cu=document.getElementById("inv-cuenta"); if(opcionDe(cu, r.cuenta)) cu.value=r.cuenta;
    if(typeof actualizarSaleDeAhorro==="function") actualizarSaleDeAhorro();
  }
  av.innerHTML=avisoDeRegla(r);
  av.style.display="block";
}
// Al vaciar un formulario, el aviso se va y la próxima regla vuelve a aplicarse.
function limpiarAvisoRegla(id){ const a=document.getElementById(id); if(a){ a.style.display="none"; a._reglaAplicada=null; } }

// Las reglas que se aplican: ninguna si las ocultaste en Funciones de la app.
function reglasVigentes(){ return (typeof funcionActiva!=="function" || funcionActiva("reglas")) ? reglasCat : []; }

function guardarReglas(){
  reglasCat=normalizarReglas(reglasCat);
  setSensitiveRaw("freglas", JSON.stringify(reglasCat));
  if(typeof marcarDatosSucios==="function") marcarDatosSucios();
}

// ── Pantalla: Configuración › Cuentas, tarjetas y categorías › Reglas automáticas ──
// Cómo se llama lo que mira cada tipo de regla, y su ícono, para la lista y el formulario.
const REGLA_TIPO_INFO={
  Gasto:{ico:"⬆️", si:"la nota", cuando:"Gasto"},
  Ingreso:{ico:"⬇️", si:"la nota", cuando:"Ingreso"},
  Tarjeta:{ico:"💳", si:"la descripción", cuando:"Tarjeta"},
  Inversion:{ico:"📈", si:"el ticker o la nota", cuando:"Inversión"}
};
function textoRegla(r){
  return `${getIcon(r.cat,"🏷")} ${escapeHtml(r.cat)}${r.subcat?" / "+escapeHtml(r.subcat):""}${r.tarjeta?` · <span class="txt-muted">tarjeta ${escapeHtml(r.tarjeta)}</span>`:""}${r.cuenta?` · <span class="txt-muted">cuenta ${escapeHtml(r.cuenta)}</span>`:""}`;
}
function renderReglasManager(){
  const el=document.getElementById("reglas-manager");
  if(!el) return;
  const filas=reglasCat.length ? reglasCat.map(r=>`<div class="regla-fila">
      <div class="regla-txt"><div class="regla-si">${(REGLA_TIPO_INFO[r.tipo]||REGLA_TIPO_INFO.Gasto).ico} Si ${(REGLA_TIPO_INFO[r.tipo]||REGLA_TIPO_INFO.Gasto).si} dice <strong>«${escapeHtml(r.texto)}»</strong></div><div class="regla-entonces">→ ${textoRegla(r)}</div></div>
      <div class="u-row-6"><button type="button" class="btn-sm" aria-label="Editar la regla ${escapeHtml(r.texto)}" onclick="abrirModalRegla(${Number(r.id)})">Editar</button>
      <button type="button" class="btn-sm" aria-label="Borrar la regla ${escapeHtml(r.texto)}" onclick="borrarRegla(${Number(r.id)})">✕</button></div>
    </div>`).join("") : `<p class="txt-sm txt-muted" style="padding:4px 0 8px">Todavía no tenés reglas.</p>`;
  const ideas=ideasDeReglas(movs, reglasCat);
  const ideasHTML=ideas.length ? `<div class="regla-ideas"><div class="regla-ideas-tit">💡 Ideas según lo que ya cargaste</div>${ideas.map((x,i)=>`<div class="regla-idea">
      <span>«${escapeHtml(x.texto)}» → ${escapeHtml(x.cat)}${x.subcat?" / "+escapeHtml(x.subcat):""} <span class="txt-muted">· ${x.veces} veces</span></span>
      <button type="button" class="btn-sm" onclick="crearReglaDeIdea(${i})">Crear</button></div>`).join("")}</div>` : "";
  el._ideas=ideas;
  el.innerHTML=filas+ideasHTML;
  if(typeof actualizarResumenesOrganizar==="function") actualizarResumenesOrganizar();
}
function crearReglaDeIdea(i){
  const el=document.getElementById("reglas-manager");
  const x=el && el._ideas ? el._ideas[i] : null;
  if(x) abrirModalRegla(null, x);
}

let editandoReglaId=null;
// `id`: la regla a editar. `pre`: datos para precargar una nueva ({texto, tipo, cat, subcat, cuenta}).
function abrirModalRegla(id, pre){
  const r=id ? reglasCat.find(x=>x.id===id) : null;
  editandoReglaId=r ? r.id : null;
  const d=r || pre || {};
  document.getElementById("regla-modal-title").textContent=r ? "Editar regla" : "Nueva regla";
  document.getElementById("regla-texto").value=d.texto||"";
  setTipoRegla(REGLA_TIPOS.includes(d.tipo) ? d.tipo : "Gasto", d.cat, d.subcat);
  const selT=document.getElementById("regla-tarjeta");
  if(selT){
    selT.innerHTML=`<option value="">No cambiar la tarjeta</option>`+getTarjetas().map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    selT.value=d.tarjeta && getTarjetas().includes(d.tarjeta) ? d.tarjeta : "";
  }
  const selC=document.getElementById("regla-cuenta");
  selC.innerHTML=`<option value="">No cambiar la cuenta</option>`+getCuentas().map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  selC.value=d.cuenta && getCuentas().includes(d.cuenta) ? d.cuenta : "";
  document.getElementById("regla-aplicar-viejos").checked=false;
  document.getElementById("modal-regla").classList.add("open");
  previsualizarRegla();
}
function cerrarModalRegla(){ document.getElementById("modal-regla").classList.remove("open"); editandoReglaId=null; }
function setTipoRegla(tp, cat, subcat){
  document.querySelectorAll("#regla-tipo button").forEach(b=>{ const on=b.dataset.tipo===tp; b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); });
  document.getElementById("regla-tipo").dataset.tipo=tp;
  // Lo que cambia según el tipo: qué texto se mira, y si hay subcategoría o tarjeta para elegir.
  const info=REGLA_TIPO_INFO[tp]||REGLA_TIPO_INFO.Gasto;
  const lbl=document.getElementById("regla-texto-lbl"); if(lbl) lbl.textContent=`Si ${info.si} dice…`;
  const sg=document.getElementById("regla-subcat-grupo"); if(sg) sg.style.display=tp==="Tarjeta" ? "none" : "";
  const tg=document.getElementById("regla-tarjeta-grupo"); if(tg) tg.style.display=tp==="Tarjeta" ? "" : "none";
  const cats=getCats(tp);
  const sel=document.getElementById("regla-cat");
  sel.innerHTML=Object.keys(cats).map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(getIcon(c,""))} ${escapeHtml(c)}</option>`).join("");
  if(cat && cats[cat]) sel.value=cat;
  actualizarSubcatsRegla(subcat);
  previsualizarRegla();
}
function actualizarSubcatsRegla(subcat){
  const tp=document.getElementById("regla-tipo").dataset.tipo||"Gasto";
  const subs=getCats(tp)[document.getElementById("regla-cat").value]||[];
  const sel=document.getElementById("regla-subcat");
  // En una inversión la subcategoría es la OPERACIÓN (compra, venta, rescate…): cambia en cada carga, así que por defecto la regla no la toca.
  const esInv=tp==="Inversion";
  sel.innerHTML=`<option value="">${esInv ? "(no cambiar la operación)" : "(la que tenga)"}</option>`+subs.map(s=>`<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
  sel.value=subcat && subs.includes(subcat) ? subcat : (esInv ? "" : (subs[0]||""));
  const lbl=document.getElementById("regla-subcat-lbl"); if(lbl) lbl.textContent=esInv ? "Operación (opcional)" : "Subcategoría";
}
function reglaDelFormulario(){
  return {id:editandoReglaId||Date.now(), texto:document.getElementById("regla-texto").value.trim(),
    tipo:document.getElementById("regla-tipo").dataset.tipo||"Gasto", cat:document.getElementById("regla-cat").value,
    subcat:document.getElementById("regla-tipo").dataset.tipo==="Tarjeta" ? null : (document.getElementById("regla-subcat").value||null),
    cuenta:document.getElementById("regla-cuenta").value||null,
    tarjeta:document.getElementById("regla-tipo").dataset.tipo==="Tarjeta" ? (document.getElementById("regla-tarjeta").value||null) : null};
}
function previsualizarRegla(){
  const box=document.getElementById("regla-viejos"), info=document.getElementById("regla-viejos-txt");
  if(!box || !info) return;
  const r=reglaDelFormulario();
  const n=normalizarTexto(r.texto).length>=REGLA_MIN_LARGO && r.cat ? movsQueCambiariaLaRegla(r, registrosDeRegla(r.tipo)).length : 0;
  const que=r.tipo==="Tarjeta" ? ["gasto de tarjeta","gastos de tarjeta"] : r.tipo==="Inversion" ? ["inversión","inversiones"] : ["movimiento","movimientos"];
  box.style.display=n ? "" : "none";
  info.textContent=`Corregir también ${n} ${n===1?que[0]+" que ya cargaste":que[1]+" que ya cargaste"} con otra categoría`;
}
function guardarRegla(){
  const r=reglaDelFormulario();
  if(normalizarTexto(r.texto).length<REGLA_MIN_LARGO){ showToast("Escribí al menos 3 letras de la nota"); return; }
  if(!r.cat){ showToast("Elegí una categoría"); return; }
  const antes=reglasCat.map(x=>({...x}));
  // Si ya había una regla con el mismo texto y tipo, esta la reemplaza.
  const k=r.tipo+"|"+normalizarTexto(r.texto);
  reglasCat=reglasCat.filter(x=>x.id!==r.id && x.tipo+"|"+normalizarTexto(x.texto)!==k).concat([r]);
  const cambios=[];
  if(document.getElementById("regla-aplicar-viejos").checked){
    movsQueCambiariaLaRegla(r, registrosDeRegla(r.tipo)).forEach(m=>{
      cambios.push({m, cat:m.cat, subcat:m.subcat});
      m.cat=r.cat; if(r.subcat) m.subcat=r.subcat;
    });
  }
  guardarReglas();
  if(cambios.length) save();
  cerrarModalRegla();
  renderReglasManager();
  if(cambios.length && typeof refrescarVistas==="function") refrescarVistas();
  ofrecerDeshacerCambio(cambios.length ? `Regla guardada · ${cambios.length} ${cambios.length===1?"movimiento cambiado":"movimientos cambiados"} ✓` : "Regla guardada ✓", ()=>{
    reglasCat=antes; guardarReglas();
    cambios.forEach(c=>{ c.m.cat=c.cat; c.m.subcat=c.subcat; });
    renderReglasManager();
  });
}
function borrarRegla(id){
  const r=reglasCat.find(x=>x.id===id);
  if(!r) return;
  const antes=reglasCat.map(x=>({...x}));
  reglasCat=reglasCat.filter(x=>x.id!==id);
  guardarReglas();
  renderReglasManager();
  ofrecerDeshacerCambio(`Regla «${r.texto}» borrada`, ()=>{ reglasCat=antes; guardarReglas(); renderReglasManager(); });
}
