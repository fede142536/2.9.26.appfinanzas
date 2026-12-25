// ═══════════════════════════════════════════
// DASHBOARD CON CHARTS
// ═══════════════════════════════════════════
// Punto de entrada de la pestaña: pinta el resumen narrativo (siempre) y, si "Ver el año
// completo" está abierto, también ese tablero — por ejemplo cuando Chart.js termina de cargar
// tarde (ver el listener de window.load en main.js) y hay que repintar lo que esté a la vista.
function renderDash(){
  renderDashResumen();
  const yearFull=document.getElementById("dash-year-full");
  if(yearFull && yearFull.style.display!=="none") renderDashYearCompleto();
}

// Arma el tablero de siempre: pestañas de año, alertas, gráfico, categorías, cuentas, USD.
// Separado de openDashYearCompleto() para poder repintarlo sin reabrir la subpágina (ver
// renderDash arriba).
function renderDashYearCompleto(){
  renderAlertas();
  const histYears = [...new Set(HIST_MONTHLY.map(d=>parseInt(d.mes.slice(0,4))))];
  const liveYears = [...new Set(movs.map(m=>parseInt(String(m.fecha||"").slice(0,4))).filter(y=>y>2000))];
  const years = [...new Set([...histYears,...liveYears])].sort();
  // [AAA anio] Sin movimientos no hay años con datos: se muestra el actual (antes quedaba "undefined" en los títulos).
  if(!years.length) years.push(Number(currentYM().slice(0,4)));
  if(!years.includes(dashYear)) dashYear = years[years.length-1];
  const tabsEl=document.getElementById("year-tabs");
  if(tabsEl) tabsEl.innerHTML=years.map(y=>
    `<div role="button" tabindex="0" class="year-tab${y===dashYear?" active":""}" aria-pressed="${y===dashYear}" onclick="setDashYear(${y},this)">${y}</div>`
  ).join("");
  renderDashYear();
}
function setDashYear(y,el){
  dashYear=y;
  document.querySelectorAll(".year-tab").forEach(t=>{ t.classList.remove("active"); t.setAttribute("aria-pressed","false"); });
  el.classList.add("active"); el.setAttribute("aria-pressed","true");
  renderDashYear();
}
// "Ver el año completo" se arma recién al abrirse (no en cada renderDash): así el canvas de
// Chart.js no mide 0×0 por estar con display:none cuando se crea el gráfico.
function openDashYearCompleto(anio){
  if(anio) dashYear=Number(anio);
  document.getElementById("dash-resumen").style.display="none";
  document.getElementById("dash-year-full").style.display="block";
  renderDashYearCompleto();
}
// Lleva directo a la lista "Saldo por cuenta" (está en el año completo): la usan el manual y las novedades.
function irASaldoPorCuenta(){
  showPage("dash", document.querySelector('.nav-btn[onclick*="\'dash\'"]'));
  openDashYearCompleto(new Date().getFullYear());
  setTimeout(()=>{ const c=document.getElementById("dash-cuentas"); if(c && c.closest(".card")) c.closest(".card").scrollIntoView({behavior:"smooth", block:"start"}); }, 250);
}
function closeDashYearCompleto(){
  document.getElementById("dash-year-full").style.display="none";
  document.getElementById("dash-resumen").style.display="block";
}

// ═══════════════════════════════════════════
// DASHBOARD NARRATIVO (handoff: opción 2a, "el mes contado en frases")
// ═══════════════════════════════════════════
// Mes que se está mirando en el resumen narrativo. Separado de dashYear (el año de "Ver el año
// completo"): son dos navegaciones independientes, una por mes y otra por año.
let dashMes = currentYM();
// Índice de la tarjeta de hallazgo abierta (null = ninguna). Una sola a la vez; cambiar de mes
// las cierra todas.
let dashInsightAbierto = null;

// Primer mes con algún movimiento cargado: marca hasta dónde se puede retroceder con ‹.
// Sin esto, "‹" dejaría ir a un 1900 vacío para siempre.
function primerMesConDatos(){
  let min=null;
  movs.forEach(m=>{
    const ym=String(m.fecha||"").slice(0,7);
    if(ym.length===7 && (!min || ym<min)) min=ym;
  });
  return min;
}

function cambiarDashMes(delta){
  const hoyYM=currentYM();
  const nuevo=addMonths(dashMes, delta);
  if(nuevo>hoyYM) return; // no se puede ir al futuro
  const primero=primerMesConDatos();
  if(delta<0 && (!primero || nuevo<primero)) return; // nada que mostrar más atrás (sin datos cargados, tampoco hay a dónde ir)
  dashMes=nuevo;
  dashInsightAbierto=null;
  renderDashResumen();
  animarCambioDeMes(delta, document.getElementById("dash-insights-lista"));
}

// Promedio de un año, excluyendo el mes en curso si es el que se está mirando (está
// incompleto: contarlo distorsionaría el promedio contra el que se lo compara).
function mesesBaseDelAnio(monthlyArr, ymExcluir){
  const esActual = ymExcluir===currentYM();
  return (monthlyArr||[]).filter(d => (d.ingreso>0 || d.gasto>0) && !(esActual && d.mes===ymExcluir));
}

// Gasto de cada categoría, mes a mes, dentro de un año — misma expansión de frecuentes que usa
// getDashData (getMesMov), para que el promedio por categoría no subestime un gasto fijo que
// tiene un solo registro guardado pero cae en muchos meses.
function categoriasPorMesDelAnio(year){
  const meses12=["01","02","03","04","05","06","07","08","09","10","11","12"];
  const hastaYM=currentYM();
  const out={};
  meses12.forEach(mm=>{
    const ym=year+"-"+mm;
    if(ym>hastaYM) return;
    const porCat={};
    getMesMov(ym).forEach(m=>{
      if(m.moneda==="USD") return;
      if(esConsumo(m)) porCat[m.cat]=(porCat[m.cat]||0)+(m.importe||0);
    });
    out[ym]=porCat;
  });
  return out;
}

// Para cada categoría con gasto en `ym`, su monto del mes contra el promedio de esa misma
// categoría en el resto del año (excluyendo `ym` si es el mes en curso). Sin promedio previo
// (categoría nueva este año) no hay con qué comparar, así que queda afuera.
function desviacionCategoriasDelMes(ym){
  const year=ym.slice(0,4);
  const porMes=categoriasPorMesDelAnio(year);
  const esActual = ym===currentYM();
  const sumaCat={}, countCat={};
  Object.keys(porMes).forEach(m=>{
    if(m===ym && esActual) return;
    Object.entries(porMes[m]).forEach(([cat,val])=>{
      sumaCat[cat]=(sumaCat[cat]||0)+val;
      countCat[cat]=(countCat[cat]||0)+1;
    });
  });
  const delMes=porMes[ym]||{};
  return Object.entries(delMes).map(([cat,val])=>{
    if(!countCat[cat]) return null;
    const avg=sumaCat[cat]/countCat[cat];
    if(avg<=0) return null;
    return {cat, val, avg, ratio: val/avg};
  }).filter(Boolean);
}

// Arma una fila de barra "Mes vs Promedio" para una tarjeta de hallazgo.
function filaInsight(label, val, max, color){
  return {label, val: fmtAbbr(val).replace(/^-/,"−"), w:   /* el menos tipográfico, como en el resto de la app */ max>0 ? Math.round(Math.abs(val)/max*100) : 0, color};
}

// El motor de frases: arma las tarjetas de hallazgo del mes, en el orden del handoff. Cada
// regla decide sola si corresponde mostrarse; `null` la saca de la lista.
function construirInsights(ym, mesData, monthlyAnio){
  const Mes=mesLbl(ym).split(" ")[0];
  const base=mesesBaseDelAnio(monthlyAnio, ym);
  const hayProm=base.length>=2;
  const promBal=hayProm ? base.reduce((s,d)=>s+d.balance,0)/base.length : null;
  const promGas=hayProm ? base.reduce((s,d)=>s+d.gasto,0)/base.length : null;

  // Arma el cierre de la frase ("en línea con tu promedio" / "N% más|menos que X") para las
  // reglas 1 y 2. Sin promedio suficiente, no hay cierre: solo el monto.
  function cierre(val, prom, fraseNormal){
    if(!hayProm || !prom) return ".";
    const pct=Math.round((val-prom)/Math.abs(prom)*100);
    if(Math.abs(pct)<=3) return ": en línea con tu promedio.";
    return `: ${Math.abs(pct).toLocaleString("es-AR")}% ${pct>0?"más":"menos"} ${fraseNormal}`;
  }

  // Cierre de la frase cuando el mes y el promedio son déficit: compara cuánto faltó (en magnitud), así "más" significa que faltó más.
  function cierreFaltante(val, prom){
    const pct=Math.round((Math.abs(val)-Math.abs(prom))/Math.abs(prom)*100);
    if(Math.abs(pct)<=3) return ": en línea con lo que suele faltarte.";
    return `: ${Math.abs(pct).toLocaleString("es-AR")}% ${pct>0?"más":"menos"} de lo que suele faltarte.`;
  }

  const out=[];

  // 0. Vencimientos: lo más accionable va primero. Solo mirando el mes actual (avisar de lo que
  // vence en un mes que ya pasó no sirve) y solo si el usuario cargó algún día de vencimiento.
  if(ym===currentYM()){
    const venc=proximosVencimientos(hoyLocal(), movs, leerVencTc(), undefined, undefined, VENC_VENCIDOS_LARGO);
    if(venc.length){
      const v=venc[0];
      const vencidos=venc.filter(x=>x.dias<0).length;
      out.push({
        icon:vencidos?"⚠️":"🗓", bg:vencidos?"var(--danger-light,var(--warning-light))":"var(--warning-light)",
        a:"", b:v.nombre, bc:v.dias<0?"var(--danger)":"var(--warning)",
        c:` ${textoVencimiento(v.dias)} · ${montoVenc(v)}.${venc.length>1?` Y ${venc.length-1} más.`:""}${vencidos?` ${vencidos===1?"Hay 1 vencido":`Hay ${vencidos} vencidos`} sin marcar como pagado.`:""}`,
        detalle: venc.map(x=>`${x.nombre}: ${textoVencimiento(x.dias)} (${montoVenc(x)})`).join(" · "),
        rows:[], action:"Ir a Movimientos para marcar lo pagado", actionFn:irAMovimientos
      });
    }
  }

  // 1. Balance del mes
  {
    const val=mesData.balance;
    const bueno=val>=0;
    const max=Math.max(Math.abs(val), Math.abs(promBal||0));
    out.push({
      icon:"💰", bg: bueno?"var(--success-light)":"var(--danger-light)",
      a: bueno?"Te quedaron ":"Te faltaron ",
      b: fmtTotal(Math.abs(val)),
      bc: bueno?"var(--success)":"var(--danger)",
      // Si el mes y el promedio tienen signo opuesto, "1.004% menos" confunde: se dice cuánto deja o falta un mes normal.
      c: ` en ${Mes}`+((hayProm && promBal && (val<0)!==(promBal<0)) ? `: en un mes normal te ${promBal>0?"quedan":"faltan"} ${fmtTotal(Math.abs(promBal))}.`
        : (hayProm && promBal && val<0 && promBal<0) ? cierreFaltante(val, promBal)   // los dos negativos: "más" o "menos" tiene que hablar de lo que FALTÓ, no del número con signo
        : cierre(val, promBal, "que en un mes normal.")),
      rows: hayProm ? [
        filaInsight(Mes, val, max, bueno?"var(--success)":"var(--danger)"),
        filaInsight("Promedio", promBal, max, `color-mix(in srgb,${bueno?"var(--success)":"var(--danger)"} 40%,var(--surface))`)
      ] : []
    });
  }

  // 2. Gastos del mes
  {
    const val=mesData.gasto;
    const max=Math.max(val, promGas||0);
    out.push({
      icon:"📤", bg:"var(--danger-light)",
      a:"Gastaste ", b: fmtTotal(val), bc:"var(--text)",
      c: cierre(val, promGas, "que tu promedio."),
      rows: hayProm ? [
        filaInsight(Mes, val, max, "var(--danger)"),
        filaInsight("Promedio", promGas, max, "color-mix(in srgb,var(--danger) 40%,var(--surface))")
      ] : []
    });
  }

  // 3 y 4. La categoría que más se desvió para arriba / para abajo (solo con promedio propio)
  if(hayProm){
    const desv=desviacionCategoriasDelMes(ym).sort((a,b)=>b.ratio-a.ratio);
    if(desv.length){
      const arriba=desv[0], abajo=desv[desv.length-1];
      if(arriba.ratio>=1.1){
        const max=Math.max(arriba.val, arriba.avg);
        out.push({
          icon:getIcon(arriba.cat,"🏷"), bg:"var(--danger-light)",
          a:`En ${arriba.cat} `, b:`gastaste ${Math.round((arriba.ratio-1)*100).toLocaleString("es-AR")}% más`, bc:"var(--danger)",
          c:" que lo habitual.",
          rows:[filaInsight(Mes, arriba.val, max, "var(--danger)"), filaInsight("Promedio", arriba.avg, max, "color-mix(in srgb,var(--danger) 40%,var(--surface))")],
          action:"Ver gastos de "+arriba.cat, actionFn:()=>irAGastosDeCategoria(ym, arriba.cat)
        });
      }
      // No hace falta descartar que sea la misma categoría que "arriba": un ratio no puede ser
      // a la vez ≥1.1 y ≤0.9, así que las dos reglas nunca eligen la misma.
      if(abajo.ratio<=0.9){
        const max=Math.max(abajo.val, abajo.avg);
        out.push({
          icon:getIcon(abajo.cat,"🏷"), bg:"var(--success-light)",
          a:`En ${abajo.cat} `, b:`gastaste ${Math.round((1-abajo.ratio)*100).toLocaleString("es-AR")}% menos`, bc:"var(--success)",
          c:" que lo habitual.",
          rows:[filaInsight(Mes, abajo.val, max, "var(--success)"), filaInsight("Promedio", abajo.avg, max, "color-mix(in srgb,var(--success) 40%,var(--surface))")]
        });
      }
    }
  }

  // 5. Mejor mes del año (con al menos 3 meses con datos, el mes mirado incluido)
  {
    const year=ym.slice(0,4);
    const conDatos=(monthlyAnio||[]).filter(d=>d.ingreso>0 || d.gasto>0);
    if(conDatos.length>=3){
      const top3=conDatos.slice().sort((a,b)=>b.balance-a.balance).slice(0,3);
      const mejor=top3[0];
      out.push({
        icon:"🏆", bg:"var(--warning-light)",
        a:`Tu mejor mes de ${year} fue `, b: mesLbl(mejor.mes).split(" ")[0], bc:"var(--text)",
        c:`: te quedaron ${fmtTotal(mejor.balance)}.`,
        rows: top3.map(d=>filaInsight(mesLbl(d.mes).split(" ")[0], d.balance, top3[0].balance, "var(--success)"))
      });
    }
  }

  // 6+. Los avisos de siempre (renderAlertas), uno por tarjeta — solo tienen sentido parado en
  // el mes en curso: alertasDelMomento() siempre mira "hoy", no el mes que se esté navegando.
  if(ym===currentYM()){
    alertasDelMomento(movs, tcs, currentYMD()).forEach(al=>{
      out.push({
        icon:al.icono, bg:"var(--warning-light)",
        a:"", b:al.titulo, bc:"var(--warning)", c:"",
        rows:[], detalle:al.detalle,
        action: al.accion ? al.accion.texto : "Ir a Movimientos",
        actionFn: al.accion ? ()=>window[al.accion.fn]() : irAMovimientos
      });
    });
  }

  return out;
}

function irAGastosDeCategoria(ym, cat){
  mesActual=ym;
  filtroTarjeta="";
  filtro="Gasto";
  filtroCategoria=cat;
  showPage('mov', document.querySelector('.nav-btn[onclick*="\'mov\'"]'));
  renderMovs();
}
function irAMovimientos(){
  mesActual=currentYM();
  filtroTarjeta=""; filtroCategoria=""; filtro="Todos";
  showPage('mov', document.querySelector('.nav-btn[onclick*="\'mov\'"]'));
  renderMovs();
}

function construirInsightHTML(it, i){
  const bodyRows=(it.rows||[]).map(r=>`
    <div class="dash-insight-row">
      <span class="dash-insight-row-label">${escapeHtml(r.label)}</span>
      <div class="dash-insight-row-track"><div class="dash-insight-row-fill" data-w="${r.w}" style="width:0%;background:${r.color}"></div></div>
      <span class="dash-insight-row-val">${r.val}</span>
    </div>`).join("");
  const detalleHTML = it.detalle ? `<div class="dash-insight-detalle">${escapeHtml(it.detalle)}</div>` : "";
  // [AAA dashboard] La acción es un <button> de verdad (antes un <span> sin foco ni rol, dentro de otro role=button) y el que se
  // expande es la cabecera (role=button + aria-expanded + aria-controls), no la tarjeta entera con sus hijos.
  const accionHTML = it.action ? `<button type="button" class="dash-insight-action" onclick="event.stopPropagation();dashInsightAccion(${i})">${escapeHtml(it.action)} ›</button>` : "";
  return `<div class="dash-insight-card" onclick="toggleDashInsight(${i})">
    <div class="dash-insight-top" role="button" tabindex="0" aria-expanded="false" aria-controls="dash-insight-cuerpo-${i}">
      <span class="dash-insight-icon" style="background:${it.bg}" aria-hidden="true">${it.icon}</span>
      <span class="dash-insight-frase">${escapeHtml(it.a)}<strong style="color:${it.bc}">${escapeHtml(it.b)}</strong>${escapeHtml(it.c)}</span>
      <svg class="dash-insight-chev" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="dash-insight-body-wrap">
      <div class="dash-insight-body" id="dash-insight-cuerpo-${i}">${bodyRows}${detalleHTML}${accionHTML}</div>
    </div>
  </div>`;
}

// Las acciones de las tarjetas viven acá, indexadas por posición en la lista actual: el HTML
// generado no puede guardar una función directamente en un atributo onclick.
let dashInsightsActuales=[];
function dashInsightAccion(i){
  const it=dashInsightsActuales[i];
  if(it && it.actionFn) it.actionFn();
}

// Togglea UNA tarjeta sin re-renderizar la lista entera: así grid-template-rows anima de
// verdad (0fr→1fr) y las barras crecen desde 0, en vez de aparecer ya abiertas de un render
// nuevo que no tiene estado previo del que partir.
function toggleDashInsight(i){
  dashInsightAbierto = (dashInsightAbierto===i) ? null : i;
  document.querySelectorAll("#dash-insights-lista .dash-insight-card").forEach((card,idx)=>{
    const abierta=idx===dashInsightAbierto;
    const cab=card.querySelector(".dash-insight-top");
    if(cab) cab.setAttribute("aria-expanded", String(abierta));
    const wrap=card.querySelector(".dash-insight-body-wrap");
    if(wrap) wrap.style.gridTemplateRows = abierta ? "1fr" : "0fr";
    card.querySelectorAll(".dash-insight-row-fill").forEach(f=>{
      f.style.width = abierta ? (f.dataset.w||"0")+"%" : "0%";
    });
  });
}

function renderDashResumen(){
  if(typeof renderPatrimonioCard==="function") renderPatrimonioCard();
  const ym=dashMes;
  const hoyYM=currentYM();
  const year=ym.slice(0,4);

  const lblEl=document.getElementById("dash-mes-label");
  if(lblEl) lblEl.textContent=mesLbl(ym);
  const primero=primerMesConDatos();
  const btnPrev=document.getElementById("dash-mes-prev");
  const btnNext=document.getElementById("dash-mes-next");
  // [AAA dashboard] En el tope de cada lado la flecha se esconde (como en Movimientos) y queda deshabilitada de verdad: antes seguía
  // siendo un botón activo, gris casi invisible (1,24:1). Si tenía el foco, este pasa a la flecha que sigue sirviendo.
  const sinAtras = !primero || addMonths(ym,-1)<primero, sinAdelante = ym>=hoyYM;
  [[btnPrev,sinAtras,btnNext],[btnNext,sinAdelante,btnPrev]].forEach(([b,off,otro])=>{
    if(!b) return;
    const teniaFoco = document.activeElement===b;
    b.disabled = off; b.setAttribute("aria-disabled", String(off));
    if(off && teniaFoco && otro && !otro.disabled) otro.focus();
  });

  const {monthly}=getDashData(year);   // `balance` ya es el que ves en Movimientos («Mi balance» si lo usás)
  const mesData=monthly.find(d=>d.mes===ym);
  const headlineEl=document.getElementById("dash-headline");
  const subEl=document.getElementById("dash-headline-sub");
  const listaEl=document.getElementById("dash-insights-lista");
  if(!mesData){
    const esActualVacio = ym===hoyYM;
    if(headlineEl) headlineEl.textContent=`No hay movimientos cargados en ${mesLbl(ym)}.`;
    if(subEl) subEl.textContent="";
    if(listaEl) listaEl.innerHTML=dashVacioHTML(esActualVacio)+dashEnlacesAnio(year);
    dashInsightsActuales=[];
    return;
  }

  const esActual = ym===hoyYM;
  const bal=mesData.balance;
  const Mes=mesLbl(ym).split(" ")[0];
  if(headlineEl) headlineEl.textContent = bal>=0
    ? `${Mes} ${esActual?"viene":"cerró"} en positivo: te quedaron ${fmtAbbr(bal)}.`
    : `${Mes} ${esActual?"viene":"cerró"} en negativo: gastaste ${fmtAbbr(-bal)} más de lo que entró.`;
  if(subEl) subEl.textContent=`Entraron ${fmtAbbr(mesData.ingreso)} · salieron ${fmtAbbr(mesData.gasto)}${mesData.ahorrado>0?` · ahorraste ${fmtAbbr(mesData.ahorrado)}`:""}${mesData.retiradoAMano>0?` · sacaste ${fmtAbbr(mesData.retiradoAMano)} de tus ahorros`:""}${usaMiBalance()?" · el balance es el de «Mi balance»":""}`;

  dashInsightsActuales=construirInsights(ym, mesData, monthly);
  dashInsightAbierto=null;
  if(listaEl){
    listaEl.innerHTML=dashInsightsActuales.map((it,i)=>construirInsightHTML(it,i)).join("")
      + dashEnlacesAnio(year);
  }
}
// [AAA dashboard] Mes sin movimientos: guía y salida (antes quedaba solo el titular y un enlace al año).
function dashVacioHTML(esActual){
  const guia = esActual
    ? "Cuando cargues tu primer gasto o ingreso del mes, acá vas a ver cómo viene."
    : "No hay nada cargado en este mes. Podés mirar otro con las flechas o cargar un movimiento.";
  return `<div class="empty dash-vacio"><div class="empty-icon" aria-hidden="true">📭</div><div class="empty-guia">${guia}</div><button type="button" class="btn-primary empty-cta" onclick="abrirCarga()">Cargar un movimiento</button></div>`;
}
// El enlace al pie del resumen del mes: el año completo (resumen para compartir, gráficos y, desde ahí, el informe de cualquier período). `year` = el año del mes que se mira.
function dashEnlacesAnio(year){
  return `<div class="dash-year-links"><a href="#" class="dash-year-link" onclick="event.preventDefault();openDashYearCompleto(${Number(year)||new Date().getFullYear()})">Ver el año completo ›</a></div>`;
}

// ═══════════════════════════════════════════
// ANALÍTICA: ajuste por inflación (comparativa interanual)
// ═══════════════════════════════════════════

// Índices de inflación mensual (IPC nacional, INDEC) — variación % respecto al mes anterior.
// Esta tabla es solo el PISO: la serie de verdad se baja o se pega desde Configuración y se
// guarda aparte (ver js/inflacion.js). tablaInflacion() pone la descargada por encima de
// esta, así que borrar la descargada deja la app como estaba y nunca peor.
// ⚠️ DICCIONARIO INCOMPLETO A PROPÓSITO: solo se cargaron los puntos que se pudieron verificar
// con fuentes públicas al momento de escribir esto (sept. 2026). Para que el ajuste por
// inflación sea preciso, hay que completar el resto mes a mes con datos oficiales del INDEC
// (https://www.indec.gob.ar/) o un mirror confiable como https://ipc.com.ar/.
// Los meses sin dato se tratan como 0% (no se ajustan) — mejor subestimar la inflación real
// que inventar un número y mostrar una comparativa falsa en una app de plata real.
const INFLACION_MENSUAL_ARS = {
  "2025-06": 1.6,
  "2025-12": 2.8,
  "2026-03": 3.4,
  "2026-07": 2.11
  // completar con el resto de los meses (fuente: INDEC IPC nacional, variación mensual)
};

// Deflacta (ajusta a valor presente) un monto histórico en ARS de ymOrigen a ymDestino,
// encadenando —no sumando— la inflación mensual mes a mes entre ambas fechas.
function deflactarARS(monto, ymOrigen, ymDestino){
  if(!monto || !ymOrigen || !ymDestino || ymOrigen>=ymDestino) return monto;
  // Se resuelve UNA vez y no dentro del while: tablaInflacion() fusiona dos objetos.
  const tabla=tablaInflacion();
  let factor=1, ym=ymOrigen;
  let guard=0;
  while(ym<ymDestino && guard<600){
    guard++;
    ym=addMonths(ym,1);
    const infl=tabla[ym];
    if(infl) factor*=(1+infl/100);
  }
  return Math.round(monto*factor*100)/100;
}

// deflactarARS() trata cada mes SIN dato como 0% de inflación, así que con la tabla
// incompleta (hoy solo hay 4 meses cargados) el resultado no subestima un poco: se queda
// muy corto. Ejemplo real, un año con inflación real del 100%: la app mostraba "▲ 84%" para
// un gasto que en términos reales fue IDÉNTICO al del año pasado.
// Esta función dice si el tramo ymOrigen→ymDestino tiene TODOS los meses cargados. Se usa
// para no mostrar ningún porcentaje cuando el ajuste no es confiable — es mejor no decir
// nada que mostrar un número que parece preciso y no lo es.
function inflacionCompleta(ymOrigen, ymDestino){
  if(!ymOrigen || !ymDestino || ymOrigen>=ymDestino) return true;
  const tabla=tablaInflacion();
  let ym=ymOrigen, guard=0;
  while(ym<ymDestino && guard<600){
    guard++;
    ym=addMonths(ym,1);
    if(tabla[ym]===undefined) return false;
  }
  return true;
}

function getDashData(year){
  // Merge: historical hardcoded data + live imported movs
  const yrStr = String(year);
  // Regla de balance — la misma que totalesDePlata() en estado-categorias.js:
  // - INGRESOS = ingresos puros + la ganancia de inversión reconocida en el mes
  // - GASTOS   = consumo. Los depósitos al fondo quedan afuera (guardar no es gastar); los
  //              retiros quedan adentro (gastar del fondo sí es consumo).
  // - Las inversiones NO son ingreso ni gasto: son la misma plata cambiando de lugar. Contarlas
  //   enteras hacía que un mes con un rescate grande figurara como el mejor del año.
  const meses12=["01","02","03","04","05","06","07","08","09","10","11","12"];
  const liveByMes = {};
  let hayDatosLive = false;
  // Los gastos frecuentes se proyectan a los meses que vienen, pero los ingresos de un mes que
  // todavía no pasó no están cargados. Contar esos meses es garantía de error: sumaban tres meses
  // de gastos contra cero ingresos y daban vuelta el signo del año (2026 pasaba de +$1,84M a
  // −$1,54M). Un mes que no ocurrió no entra en el balance del año.
  const hastaYM = currentYM();
  meses12.forEach(mm=>{
    const ym = yrStr+"-"+mm;
    if(ym > hastaYM) return;
    const movsDelMes = getMesMov(ym);
    if(movsDelMes.length) hayDatosLive = true;
    // La cuenta es la de resumenDePeriodo() (estado-categorias.js): exactamente la del "Balance del
    // mes" de Movimientos. Los dólares no entran (su importe en pesos es 0); las inversiones solo
    // aportan su resultado.
    const rp=resumenDePeriodo(movsDelMes, gananciaInvDelMes(ym));
    liveByMes[ym] = {mes:ym, ...rp, disponible:balanceVisibleDelMes(ym, rp.disponible), resto:movsDelMes.filter(esRestoMesPasado).reduce((s,m)=>s+montoARS(m),0)};
  });

  // Merge with hist: live takes priority si hay datos del año
  let merged;
  if(hayDatosLive){
    // `balance` es lo DISPONIBLE (ingresos − gastos − ahorrado); `ahorrado` va aparte para que se
    // siga viendo cuánto se guardó.
    merged = Object.values(liveByMes).map(d=>({
      mes:d.mes,
      ingreso:d.ingresos,
      gasto:d.gastos,
      ahorrado:d.ahorrado,
      retiradoAMano:d.retiradoAMano,
      balance:d.disponible,
      resto:d.resto   // lo arrastrado del mes anterior: no es un ingreso nuevo (ver restosRepetidos)
    })).sort((a,b)=>a.mes.localeCompare(b.mes));
  } else {
    // Fall back a hardcoded (vacío en versión actual)
    merged = HIST_MONTHLY.filter(d=>d.mes.startsWith(yrStr));
  }

  // Desglose por categoría usando los mismos movs expandidos
  // Gastos por categoría: gastos puros + compras/suscripciones de inversión (agrupadas)
  // Ingresos por categoría: ingresos puros + la ganancia de inversión, agrupada como "Resultado inversiones"
  let catData = {};
  let catIngreso = {};
  if(hayDatosLive){
    meses12.forEach(mm=>{
      const ym = yrStr+"-"+mm;
      getMesMov(ym).forEach(m=>{
        if(m.moneda==="USD") return;
        if(esConsumo(m)){
          // El consumo entra en su categoría, incluido lo pagado con ahorros. Lo que fue al
          // fondo no: guardar plata no es un gasto, y mezclarlo acá haría que "Ahorro" apareciera
          // como una de tus mayores categorías de gasto.
          catData[m.cat] = (catData[m.cat]||0) + (m.importe||0);
        } else if(m.tipo==="Ingreso"){
          catIngreso[m.cat] = (catIngreso[m.cat]||0) + (m.importe||0);
        }
        // Las inversiones ya no arman categorías propias de ingreso y gasto: lo que aparece es
        // su resultado, abajo, porque los flujos brutos eran la misma plata yendo y viniendo.
      });
      const g=gananciaInvDelMes(ym).ars;
      if(g>0) catIngreso["Resultado inversiones"] = (catIngreso["Resultado inversiones"]||0) + g;
      else if(g<0) catData["Pérdida en inversiones"] = (catData["Pérdida en inversiones"]||0) + (-g);
    });
    Object.keys(catData).forEach(k=>catData[k]=Math.round(catData[k]*100)/100);
    Object.keys(catIngreso).forEach(k=>catIngreso[k]=Math.round(catIngreso[k]*100)/100);
  } else {
    catData = HIST_CAT_YEAR[yrStr]||{};
  }

  return {monthly: merged, cats: catData, catsIngreso: catIngreso};
}

// [AAA anio] Una fila de "Gastos/Ingresos por categoría": ícono aparte (el nombre largo envuelve sin dejarlo solo en su renglón), nombre, barra
// y importe. Mide 44 de alto porque se toca (abre el detalle de la categoría). El color sale de un token (en oscuro es el pastel del tema).
function barraCategoriaHTML(cat, comp, val, max, color, onclick){
  return `<div role="button" tabindex="0" class="bar-row" onclick="${onclick}">
    <div class="bar-label"><span class="bar-ico">${getIcon(cat,"")}</span><span class="bar-nom">${escapeHtml(cat)}${comp}</span></div>
    <div class="bar-track"><div class="bar-fill" style="width:${Math.max(Math.round(val/max*100),2)}%;background:${color}"></div></div>
    <div class="bar-val">${fmtAbbr(val)}</div>
  </div>`;
}

function renderDashYear(){
  const catData2 = getDashData(dashYear);
  const {monthly: yearData, cats: catData} = catData2;
  // [AAA anio] Un año sin nada no muestra cuatro tarjetas que dicen "Sin datos": solo la invitación de arriba.
  const yf=document.getElementById("dash-year-full");
  if(yf) yf.classList.toggle("anio-sin-datos", !yearData.length && !Object.keys(catData).length && !Object.keys(catData2.catsIngreso||{}).length);
  // La cabecera (disponible, ingresos, gastos, ahorrado y su variación contra el año anterior) es la misma
  // que el resumen del año para compartir: una sola cuenta (resumenDelAnio) y un solo lugar.
  pintarResumenAnio(dashYear);

  // Reset detalles al cambiar de año
  document.getElementById("dash-detail").innerHTML="Tocá un mes para ver el detalle";
  const promEl=document.getElementById("dash-promedio");
  if(promEl) promEl.innerHTML=promedioMensualHTML(yearData);

  renderChartMensualBI(yearData);

  const sorted=Object.entries(catData).sort((a,b)=>b[1]-a[1]);
  const maxVal=sorted[0]?sorted[0][1]:1;
  // Datos del año anterior para comparativa
  const yearPrev=String(parseInt(dashYear)-1);
  const {cats: catDataPrev}=getDashData(yearPrev);
  const hayGastosAnioAnterior=Object.keys(catDataPrev).length>0;
  // Un solo cálculo para las 10 categorías: el tramo a deflactar es siempre el mismo
  // (mitad de un año a mitad del otro), así que alcanza o falta dato para todas por igual.
  const inflacionOk=inflacionCompleta(yearPrev+"-07", dashYear+"-07");
  document.getElementById("dash-bars-gasto").innerHTML=sorted.length
    ? sorted.slice(0,10).map(([cat,val])=>{
        // Deflactamos el año anterior a valor presente (ancla: mitad de cada año) antes de
        // comparar, así el % no confunde inflación con gasto real — ver INFLACION_MENSUAL_ARS.
        const valPrev=deflactarARS(catDataPrev[cat]||0, yearPrev+"-07", dashYear+"-07");
        const comp=compAnioAnterior(val, valPrev, hayGastosAnioAnterior, false, inflacionOk);
        return barraCategoriaHTML(cat, comp, val, maxVal, "var(--danger)", `showCatDetail(${attrJS(cat)})`);
      }).join("")
    : `<p class="txt-md txt-muted">Sin gastos en ${dashYear}.</p>`;
  // ── INGRESOS POR CATEGORÍA (mismo estilo que gastos) ──
  const sortedIng=Object.entries(catData2.catsIngreso||{}).sort((a,b)=>b[1]-a[1]);
  const maxValIng=sortedIng[0]?sortedIng[0][1]:1;
  const catIngresoPrev=getDashData(yearPrev).catsIngreso||{};
  const hayIngresosAnioAnterior=Object.keys(catIngresoPrev).length>0;
  // Mismo tramo que arriba: mismo resultado. Se recalcula (es barato) para no acoplar
  // esta sección a una variable de la de gastos.
  const inflacionOkIng=inflacionCompleta(yearPrev+"-07", dashYear+"-07");
  document.getElementById("dash-bars-ingreso").innerHTML=sortedIng.length
    ? sortedIng.slice(0,10).map(([cat,val])=>{
        const valPrev=deflactarARS(catIngresoPrev[cat]||0, yearPrev+"-07", dashYear+"-07");
        // En ingresos subir es bueno, al revés que en gastos.
        const comp=compAnioAnterior(val, valPrev, hayIngresosAnioAnterior, true, inflacionOkIng);
        return barraCategoriaHTML(cat, comp, val, maxValIng, "var(--success)", `showCatDetail(${attrJS(cat)},'Ingreso')`);
      }).join("")
    : `<p class="txt-md txt-muted">Sin ingresos en ${dashYear}.</p>`;
  renderDashCuentas();
}

// Arma la comparativa contra el año anterior que va al lado de la categoría.
// "nuevo" solo tiene sentido si HAY un año anterior con datos: durante el primer año de uso
// salía en todas las categorías a la vez, así que no informaba nada — solo hacía ruido.
// `bueno` dice de qué color pintar una suba: en gastos subir es malo, en ingresos es bueno.
// `datosInflacionCompletos` viene de inflacionCompleta(): si falta algún mes en la tabla de
// INFLACION_MENSUAL_ARS, el valor deflactado subestima la inflación real y el % que saldría
// de compararlo puede estar muy lejos de la realidad (visto: "▲ 84%" para un gasto que en
// términos reales fue igual al del año pasado). Mejor no mostrar nada que mostrar un número
// que parece preciso y no lo es.
function compAnioAnterior(val, valPrev, hayAnioAnterior, subirEsBueno, datosInflacionCompletos){
  if(valPrev>0){
    if(!datosInflacionCompletos) return "";
    const pct=Math.round((val-valPrev)/valPrev*100);
    if(Math.abs(pct)<5) return "";   // ruido: no vale la pena mostrarlo
    const sube=pct>0;
    const color=(sube===!!subirEsBueno)?"var(--success)":"var(--danger)";
    return `<span class="comp-anio" style="color:${color}">${sube?"▲":"▼"} ${Math.abs(pct)}%</span>`;
  }
  if(val>0 && hayAnioAnterior) return `<span class="comp-anio txt-muted">nuevo</span>`;
  return "";
}

// Renderiza el flujo por cuenta del año actual del dashboard
function renderDashCuentas(){
  const el=document.getElementById("dash-cuentas");
  if(!el) return;
  // Construir la lista de movimientos del año usando getMesMov mes a mes.
  // Eso respeta mesInicio/mesFin de los frecuentes (un frecuente dado de baja NO cuenta).
  const meses12=["01","02","03","04","05","06","07","08","09","10","11","12"];
  const movsAnio=[];
  meses12.forEach(mm=>{
    const ym=String(dashYear)+"-"+mm;
    movsAnio.push(...getMesMov(ym));
  });
  if(!movsAnio.length && !Object.keys(saldosCuentas).length){
    el.innerHTML=`<p class="txt-md txt-muted">Sin movimientos en ${dashYear}.</p>`;
    return;
  }
  // Agrupar por cuenta (excluir USD del cálculo ARS para no mezclar monedas)
  const listaPorCuenta={};
  movsAnio.forEach(m=>{
    if(m.moneda==="USD") return; // los USD se ven en otra card
    const c=m.cuenta||"Sin cuenta";
    (listaPorCuenta[c]=listaPorCuenta[c]||[]).push(m);
  });
  // Una cuenta con saldo real cargado se sigue viendo aunque este año no tenga movimientos.
  Object.keys(saldosCuentas).forEach(c=>{ if(!listaPorCuenta[c]) listaPorCuenta[c]=[]; });
  // La cuenta de cada una es la de resumenDePeriodo(), la misma del Balance de Movimientos. El
  // resultado de inversión no se asigna a una cuenta (es del conjunto), por eso va en cero.
  const cuentas=Object.entries(listaPorCuenta)
    .map(([c,lista])=>{
      const rp=resumenDePeriodo(lista, {ars:0});
      return {cuenta:c, ing:rp.ingresos, gas:rp.gastos, aho:rp.ahorrado, balance:rp.disponible, count:lista.length, saldoHoy:saldoActualDeCuenta(c)};
    })
    .filter(c=>c.count>0 || c.saldoHoy)
    .sort((a,b)=>Math.abs(b.balance)-Math.abs(a.balance));
  if(!cuentas.length){
    el.innerHTML=`<p class="txt-md txt-muted">Sin movimientos con cuenta asignada.</p>`;
    return;
  }
  el.innerHTML=cuentas.map(c=>{
    const balColor=c.balance>=0?"var(--success)":"var(--danger)";
    const sign=c.balance>=0?"+":"";
    const cuentaEsc=attrJS(c.cuenta);
    return `<div role="button" tabindex="0" class="cuenta-fila" onclick="showCuentaDetail(${cuentaEsc})">
      <div class="cuenta-top">
        <div class="cuenta-nom">💳 ${escapeHtml(c.cuenta)}</div>
        ${c.saldoHoy
          ? `<div class="cuenta-saldo" style="color:${c.saldoHoy.saldo>=0?"var(--text)":"var(--danger)"}">${fmtSaldo(c.saldoHoy.saldo)}</div>`
          : `<div class="cuenta-saldo" style="color:${balColor}">${sign}${fmtS(c.balance)}</div>`}
      </div>
      <div class="cuenta-hoy">${c.saldoHoy ? `Saldo de hoy · movido en ${dashYear}: <span style="color:${balColor}">${sign}${fmtS(c.balance)}</span>` : `Movido en ${dashYear} · <span class="txt-muted">tocá para cargar el saldo real</span>`}</div>
      <div class="cuenta-det">
        Ingresos: <span style="color:var(--success)">${fmtAbbr(c.ing)}</span>
        · Gastos: <span style="color:var(--danger)">${fmtAbbr(c.gas)}</span>${c.aho>0?` · Ahorrado: <span style="color:var(--save)">${fmtAbbr(c.aho)}</span>`:""}
        · ${c.count} movs
      </div>
    </div>`;
  }).join("");
  renderDashUSD();
}

// ═══════════════════════════════════════════
// FLUJO USD DEL AÑO
// ═══════════════════════════════════════════
// Junta TODO lo que movés en dólares en un año: billete (Ingreso/Gasto), inversiones y
// gastos de tarjeta en USD. Función pura (no toca el DOM) para poder probarla: la cuenta
// de acá es la que antes daba mal.
//
// La regla de la plata es la misma que en el resto de la app (totalesDePlata):
//   neto = ingresos + retiros del fondo − gastos − compras de inversión + rescates − tarjeta
// `gastos` ya incluye los depósitos al fondo Y las compras pagadas con plata del fondo,
// porque los dos son esGasto(). Por eso los retiros se SUMAN de vuelta: si no, una compra
// pagada con dólares del fondo se descontaba dos veces (era el bug: una compra de USD 500
// hacía figurar un saldo de USD −1000).
function resumenUSDdelAnio(lista, anio){
  const yrStr=String(anio);
  const delAnio=(lista||[]).filter(m=>String(m.fecha||"").startsWith(yrStr));

  // ── Billete: Ingreso/Gasto cargados en USD ──
  const movsUSD=delAnio.filter(m=>m.tipo!=="Inversion" && m.moneda==="USD" && (m.importeOrig||0)>0);
  const ing=movsUSD.filter(m=>m.tipo==="Ingreso").reduce((s,m)=>s+m.importeOrig,0);
  const aho=movsUSD.filter(esDepositoAhorro).reduce((s,m)=>s+m.importeOrig,0);
  const ret=movsUSD.filter(esRetiroAhorro).reduce((s,m)=>s+m.importeOrig,0);
  const gasTotal=movsUSD.filter(esGasto).reduce((s,m)=>s+m.importeOrig,0);
  // Gasto "común": ni depósito al fondo ni compra pagada con plata del fondo. Se separa para
  // que las líneas del desglose no se pisen entre ellas y sumen exactamente el neto.
  const gasComun=gasTotal-aho-ret;

  // ── Inversiones en USD ──
  const invUSD=delAnio.filter(m=>m.tipo==="Inversion" && (m.importeUSD||0)>0 && !m.soloPosicion);   // «Solo cierra la posición» no mueve dólares
  const invEntrada=invUSD.filter(m=>isInvSalida(m)).reduce((s,m)=>s+m.importeUSD,0);
  const invSalida=invUSD.filter(m=>!isInvSalida(m)).reduce((s,m)=>s+m.importeUSD,0);

  // ── Tarjeta en USD (cuotas y gastos fijos, expandidos mes a mes) ──
  // Un resumen con pagos ligados (cargados con una versión anterior) cuenta por lo que se PAGÓ, que ya está en
  // `gasTotal`; de la tarjeta solo se suma lo que resta pagar. Sin esto, pagar el resumen en
  // dólares descontaba lo mismo dos veces.
  const tcMovs=[];
  for(let i=1;i<=12;i++){
    const ym=yrStr+"-"+String(i).padStart(2,"0");
    const porTarjeta={};
    getTcMovsEnMes(ym).forEach(t=>{
      if(t.moneda!=="USD") return;
      (porTarjeta[t.tarjeta||""]=porTarjeta[t.tarjeta||""]||[]).push(t);
    });
    Object.entries(porTarjeta).forEach(([tarjeta, items])=>{
      const r=resumenTarjetaMes(ym, tarjeta, "USD", lista);
      if(r.pagado<=0){ items.forEach(t=>tcMovs.push(t)); return; }
      if(r.resta>0) tcMovs.push({...items[0], _resto:true, frecuente:false,
        desc:`Resto del resumen ${tarjeta||"de la tarjeta"}`, importe:r.resta});
    });
  }
  const tcUSD=tcMovs.reduce((s,t)=>s+(t.importe||0),0);

  // ── La lista de movimientos, que es lo que permite auditar el número ──
  // `efecto`: +1 entra a tu mano, -1 sale, 0 no cambia nada (una compra pagada con dólares
  // del fondo: salen del fondo y se gastan en el mismo acto).
  const movimientos=[];
  movsUSD.forEach(m=>{
    let etiqueta, efecto;
    if(m.tipo==="Ingreso"){ etiqueta="Ingreso"; efecto=1; }
    else if(esDepositoAhorro(m)){ etiqueta="Al fondo de ahorro"; efecto=-1; }
    else if(esRetiroAhorro(m)){ etiqueta="Pagado con el fondo"; efecto=0; }
    else { etiqueta="Gasto"; efecto=-1; }
    movimientos.push({fecha:m.fecha, desc:m.nota||m.cat||"(sin descripción)", cat:m.cat,
                      etiqueta, efecto, monto:m.importeOrig});
  });
  invUSD.forEach(m=>{
    const entra=isInvSalida(m);
    movimientos.push({fecha:m.fecha, desc:m.nota||m.subcat||m.cat||"Inversión", cat:m.cat,
                      etiqueta: entra?"Rescate":"Compra de inversión", efecto: entra?1:-1,
                      monto:m.importeUSD});
  });
  tcMovs.forEach(t=>{
    const tag=t._resto?"Tarjeta · resta del resumen":(t.frecuente?"Tarjeta · mensual fijo":`Tarjeta · cuota ${t.nCuota}/${t.cuotasTotal}`);
    movimientos.push({fecha:t.fecha, desc:t.desc||"(sin descripción)", cat:t.cat,
                      etiqueta:t.beneficio?"Tarjeta · beneficio":tag, efecto:t.beneficio?1:-1, monto:Math.abs(t.importe||0)});
  });
  movimientos.sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));

  return {
    ing, gasComun, aho, ret, gasTotal, invEntrada, invSalida, tcUSD,
    neto: Math.round((ing + ret + invEntrada - gasTotal - invSalida - tcUSD)*100)/100,
    movimientos
  };
}

// Si la lista de movimientos USD está abierta. Vive afuera del render porque cada toque
// vuelve a dibujar la card entera.
let usdListaAbierta=false;
function toggleUsdLista(){ usdListaAbierta=!usdListaAbierta; renderDashUSD(); }

// Renderiza el flujo USD del año seleccionado en el dashboard
function renderDashUSD(){
  const card=document.getElementById("dash-usd-card");
  const el=document.getElementById("dash-usd");
  if(!card||!el) return;
  const r=resumenUSDdelAnio(movs, dashYear);
  if(!r.movimientos.length){card.style.display="none";return;}
  card.style.display="block";

  const netoColor=r.neto>=0?"var(--success)":"var(--danger)";
  let html=`<div class="inset">
    <div class="seccion-label">Saldo neto USD ${dashYear}</div>
    <div style="font-size:var(--fs-xl);font-weight:700;color:${netoColor};margin-top:3px">${r.neto>=0?"+":""}USD ${fmtNum2(r.neto)}</div>
    <div style="font-size:12px;color:var(--muted);margin-top:3px">Lo que te entró menos lo que se te fue de la mano</div>
  </div>`;

  // Cada línea es una porción DISTINTA de la plata: las seis suman exactamente el neto de
  // arriba. Antes "Gastos" incluía lo ahorrado y lo pagado con el fondo, así que los mismos
  // dólares aparecían en dos renglones.
  const items=[
    {label:"📥 Ingresos",                val:r.ing,        color:"var(--success)", sign:"+"},
    {label:"📈 Rescates de inversión",   val:r.invEntrada, color:"var(--success)", sign:"+"},
    {label:"📤 Gastos",                  val:r.gasComun,   color:"var(--danger)",  sign:"-"},
    {label:"🏦 Pasado al fondo de ahorro",val:r.aho,       color:"var(--save)",    sign:"-"},
    {label:"📉 Compras de inversión",    val:r.invSalida,  color:"var(--danger)",  sign:"-"},
    {label:"💳 Gastos con tarjeta",      val:r.tcUSD,      color:"var(--danger)",  sign:"-"}
  ].filter(x=>x.val>0);
  items.forEach(it=>{
    html+=`<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px">
      <span>${it.label}</span>
      <strong style="color:${it.color}">${it.sign}USD ${fmtNum2(it.val)}</strong>
    </div>`;
  });

  // Las compras pagadas con dólares del fondo no mueven el saldo a mano (salen del fondo y
  // se gastan en el mismo acto), así que no van arriba — pero sí son plata que se fue, y
  // callarlas sería peor que mostrarlas.
  if(r.ret>0){
    html+=`<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px">
      <span>💸 Pagado con dólares del fondo</span>
      <strong style="color:var(--save)">USD ${fmtNum2(r.ret)}</strong>
    </div>
    <div class="txt-micro txt-muted" style="margin-top:4px">No suma ni resta al saldo de arriba: esos dólares salieron del fondo y se gastaron en el mismo movimiento.</div>`;
  }

  // ── La lista, que es lo que permite ver de dónde sale cada número ──
  const n=r.movimientos.length;
  html+=`<div role="button" tabindex="0" class="mt-14 usd-lista-btn" style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;padding:8px 0"
       aria-expanded="${usdListaAbierta}" onclick="toggleUsdLista()">
    <span class="seccion-label">Ver los ${n} ${n===1?"movimiento":"movimientos"} en USD</span>
    <span class="txt-sm txt-muted">${usdListaAbierta?"▲":"▼"}</span>
  </div>`;
  if(usdListaAbierta){
    html+=r.movimientos.map(m=>{
      const signo=m.efecto>0?"+":(m.efecto<0?"-":"");
      const color=m.efecto>0?"var(--success)":(m.efecto<0?"var(--danger)":"var(--muted)");
      const fecha=String(m.fecha||"").split("-").reverse().join("/");
      return `<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)">
        <div class="u-min0">
          <div class="txt-md">${escapeHtml(m.desc)}</div>
          <div class="txt-micro txt-muted">${escapeHtml(fecha)} · ${escapeHtml(m.etiqueta)}</div>
        </div>
        <strong class="txt-md" style="color:${color};white-space:nowrap">${signo}USD ${fmtNum2(m.monto)}</strong>
      </div>`;
    }).join("");
  }

  el.innerHTML=html;
}

// Detalle de categoría desde el dashboard (al tocar una barra)
// tipo: "Gasto" (default) o "Ingreso"
// ═══════════════════════════════════════════
// DETALLE DE "RESULTADO INVERSIONES"
// ═══════════════════════════════════════════
// Esta categoría no es un m.cat real: la arma el Dashboard con la ganancia reconocida del año.
// Necesita su propia pantalla porque sumar sus movimientos como si fueran ingresos da cualquier
// cosa: con los datos reales, la barra decía $179K y el detalle $15.424.748 — se sumaban las
// suscripciones Y los rescates, todos en positivo, como si poner plata y sacarla fueran las dos
// un ingreso. "FCI Suscripción $5,2M" junto a "FCI Rescate capital $5,2M" no dice nada.
//
// Acá: arriba la ganancia (el mismo número que la barra), el mes a mes de esa ganancia, y el
// movimiento de capital CON SIGNO — lo que pusiste en negativo, lo que sacaste en positivo.
function detalleResultadoInversiones(cat){
  const anio=String(dashYear);
  const delAnio=movs.filter(m=>m.tipo==="Inversion" && String(m.fecha||"").slice(0,4)===anio);
  const gan=gananciaInvEntre(anio+"-01", anio+"-12");
  const tabla=resultadoInv().gananciaPorMes;

  const puesto=delAnio.filter(m=>!isInvSalida(m)).reduce((s,m)=>s+(m.importe||0),0);
  const sacado=delAnio.filter(m=>isInvSalida(m)).reduce((s,m)=>s+(m.importe||0),0);
  const colorGan=gan.ars>=0?"var(--success)":"var(--danger)";

  document.getElementById("cat-detail-title").textContent=`◈ ${cat} · ${anio}`;
  let html=`<div class="inset">
    <div class="seccion-label">Ganancia reconocida ${anio}</div>
    <div style="font-size:22px;font-weight:600;color:${colorGan};margin-top:3px">${gan.ars>=0?"+":""}${fmtS(gan.ars)}</div>
    <div style="font-size:12px;color:var(--muted);margin-top:3px">sobre ${fmtAbbr(puesto)} puestos en ${delAnio.length} ${delAnio.length===1?"operación":"operaciones"}</div>
  </div>`;
  if(Math.abs(gan.usd)>=0.01){
    html+=`<div class="txt-xs txt-muted" style="margin-top:6px">Y ${gan.usd>=0?"+":""}USD ${fmtNum2(gan.usd)} en dólares, que se cuenta aparte.</div>`;
  }

  // Mes a mes de la GANANCIA, no del flujo: un mes en que solo pusiste plata no ganó nada, y
  // mostrarlo con una barra larga haría pensar lo contrario.
  const meses=Object.keys(tabla).filter(ym=>ym.slice(0,4)===anio && Math.round(tabla[ym].ars)!==0).sort();
  if(meses.length){
    const maxM=Math.max(...meses.map(ym=>Math.abs(tabla[ym].ars)));
    html+=`<div class="seccion-label mt-14 mb-6">Ganancia por mes</div>`;
    meses.forEach(ym=>{
      const v=tabla[ym].ars;
      const c=v>=0?"var(--success)":"var(--danger)";
      html+=`<div class="bar-row" style="margin-bottom:5px">
        <div class="bar-label" style="font-size:12px">${mesLbl(ym)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round(Math.abs(v)/maxM*100)}%;background:${c}"></div></div>
        <div class="bar-val" style="color:${c}">${v>=0?"+":""}${fmtAbbr(v)}</div>
      </div>`;
    });
  } else {
    html+=`<p class="txt-xs txt-muted" style="margin-top:10px">Todavía no se reconoció ninguna ganancia en ${anio}: la plata que pusiste sigue invertida.</p>`;
  }

  // Movimiento de capital, con signo. Poner plata sale, sacarla entra: mostrarlos con el mismo
  // signo era lo que hacía que el desglose no dijera nada.
  const porSub={};
  delAnio.forEach(m=>{
    const key=m.subcat||"(sin subcategoría)";
    porSub[key]=(porSub[key]||0)+(m.importe||0)*(isInvSalida(m)?1:-1);
  });
  const subs=Object.entries(porSub).filter(([,v])=>Math.round(v)!==0)
                                   .sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
  if(subs.length){
    html+=`<div class="seccion-label mt-14 mb-6">Movimiento de capital</div>`;
    const maxS=Math.abs(subs[0][1])||1;
    subs.forEach(([sub,v])=>{
      const c=v>=0?"var(--success)":"var(--invest)";
      html+=`<div class="bar-row" style="margin-bottom:5px">
        <div class="bar-label" style="font-size:12px">${escapeHtml(sub)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round(Math.abs(v)/maxS*100)}%;background:${c}"></div></div>
        <div class="bar-val" style="color:${c}">${v>=0?"+":""}${fmtAbbr(v)}</div>
      </div>`;
    });
    html+=`<div class="txt-xs txt-muted" style="margin-top:8px;line-height:1.45">
      En negativo lo que pusiste (${fmtAbbr(puesto)}), en positivo lo que sacaste (${fmtAbbr(sacado)}).
      Casi todo se compensa: es la misma plata yendo y volviendo. Lo que queda es la ganancia de arriba.</div>`;
  }
  document.getElementById("cat-detail-content").innerHTML=html;
  document.getElementById("modal-cat-detail").classList.add("open");
}

// Total, agrupado por mes y promedio mensual de una lista YA FILTRADA de movimientos de una
// categoría. Mismo criterio que promedioMensualHTML() del gráfico principal: el promedio solo
// cuenta los meses en los que la categoría tuvo AL MENOS un movimiento — un mes en el que no
// gastaste nada en "Auto" no es un mes de $0 en Auto, es un mes en el que no tocaste esa
// categoría, y contarlo diluiría el promedio sin decir nada real.
function promedioDeCategoria(movsCat){
  const porMes={};
  (movsCat||[]).forEach(m=>{
    const ym=String(m.fecha||"").slice(0,7);
    porMes[ym]=(porMes[ym]||0)+(m.importe||0);
  });
  const meses=Object.keys(porMes).sort();
  const total=Object.values(porMes).reduce((s,v)=>s+v,0);
  return {porMes, meses, total, promedio: meses.length ? total/meses.length : 0};
}

function showCatDetail(cat, tipo){
  tipo=tipo||"Gasto";
  if(cat==="Resultado inversiones" || cat==="Pérdida en inversiones"){
    detalleResultadoInversiones(cat);
    return;
  }
  const esIngreso=tipo==="Ingreso";
  const color=esIngreso?"var(--success)":"var(--danger)";
  let movsCat;
  {
    movsCat=movs.filter(m=>{
      if(esIngreso){
        if(m.tipo!=="Ingreso") return false;
      } else {
        if(!esGasto(m)) return false;
      }
      if(m.cat!==cat) return false;
      return String(m.fecha||"").slice(0,4)===String(dashYear);
    });
  }
  movsCat=movsCat.sort((a,b)=>(b.fecha||"").localeCompare(a.fecha||""));
  const iconCat=getIcon(cat);
  const {porMes, meses, total, promedio}=promedioDeCategoria(movsCat);
  document.getElementById("cat-detail-title").textContent=`${iconCat} ${cat} · ${dashYear}`;
  let html=`<div class="inset">
    <div class="seccion-label">Total ${dashYear} · ${esIngreso?"Ingresos":"Gastos"}</div>
    <div style="font-size:22px;font-weight:600;color:${color};margin-top:3px">${fmtS(total||(esIngreso?0:(HIST_CAT_YEAR[String(dashYear)]||{})[cat]||0))}</div>
    <div style="font-size:12px;color:var(--muted);margin-top:3px">${movsCat.length} ${movsCat.length===1?"movimiento":"movimientos"}${total===0&&!esIngreso?" (datos del histórico)":""}</div>
    ${meses.length?`<div style="font-size:12px;color:var(--muted);margin-top:6px">Promedio mensual (${meses.length} ${meses.length===1?"mes":"meses"}): <strong style="color:${color}">${fmtS(promedio)}</strong></div>`:""}
  </div>`;
  if(meses.length){
    const maxM=Math.max(...Object.values(porMes));
    html+=`<div class="seccion-label mb-6">Por mes</div>`;
    meses.forEach(ym=>{
      const v=porMes[ym];
      html+=`<div class="bar-row" style="margin-bottom:5px">
        <div class="bar-label" style="font-size:12px">${mesLbl(ym)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round(v/maxM*100)}%;background:${color}"></div></div>
        <div class="bar-val">${fmtAbbr(v)}</div>
      </div>`;
    });
  }
  // Subcategorías top (para Inversion, m.subcat suele ser algo como "FCI Suscripción")
  const porSub={};
  movsCat.forEach(m=>{
    const s=m.subcat||"(sin subcategoría)";
    porSub[s]=(porSub[s]||0)+(m.importe||0);
  });
  const subs=Object.entries(porSub).sort((a,b)=>b[1]-a[1]);
  if(subs.length){
    html+=`<div class="seccion-label mt-14 mb-6">Subcategorías</div>`;
    const maxS=subs[0][1];
    subs.forEach(([s,v])=>{
      html+=`<div class="bar-row" style="margin-bottom:5px">
        <div class="bar-label" style="font-size:12px">${escapeHtml(s)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round(v/maxS*100)}%;background:var(--accent)"></div></div>
        <div class="bar-val">${fmtAbbr(v)}</div>
      </div>`;
    });
  }
  if(!movsCat.length){
    html+=`<p style="font-size:12px;color:var(--muted);margin-top:10px">No hay movimientos cargados con esta categoría en ${dashYear}.</p>`;
  }
  document.getElementById("cat-detail-content").innerHTML=html;
  document.getElementById("modal-cat-detail").classList.add("open");
}
function closeCatDetail(){
  document.getElementById("modal-cat-detail").classList.remove("open");
}

// ── HOJA DE DETALLE DE POSICIÓN (Cartera → tocar un ticker) ──
// Perspectiva CARTERA (invSigno): "Invertido" es lo que neto tenés puesto, no un balance de
// cash flow. Reemplaza el viejo modal de detalle (handoff opción 1c, punto 5).
// Bloque "Posición" de la hoja de un instrumento: nominales comprados, vendidos y en cartera, precio promedio y valor inicial; con el precio de hoy cargado,
// valor actual, rendimiento, días de tenencia y TNA. Es la misma cuenta que muestra el broker (ver calcularPosiciones).
// En cada fila de la hoja de un instrumento: la cantidad cargada ("28 nom.") o, si falta, un aviso para completarla (se edita tocando la fila).
// Un cupón, dividendo o rendimiento no lleva cantidad.
function marcaCantidadFila(m, efectivas){
  if(isInvSalida(m) && (esPagoDeInversion(m) || /rendimiento/.test(normalizarTexto(m.subcat||"")))) return "";
  const c=m.cantidad>0 ? m.cantidad : (efectivas && efectivas.get(m.id));   // la del movimiento del fondo que la acompaña también vale
  return c>0 ? ` · ${fmtCantidad(c)} nom.${m.cantidad>0?"":" (del fondo)"}` : ` · <span style="color:var(--warning)">falta la cantidad: tocá para completarla</span>`;
}
function posicionDetalleHTML(ticker, movsTicker){
  const pos=calcularPosiciones(movs, preciosActuales, hoyLocal(), splitsInv)[tickerClave(ticker)];
  const hayCantidad=!!pos && (pos.comprado>0 || pos.vendido>0);
  if(!pos || !hayCantidad){
    return `<p class="txt-xs txt-muted inv-det-pos-hint">Cargá la <strong>cantidad</strong> en tus compras y ventas para ver cuántos tenés, el precio promedio y el rendimiento.</p>
      <button type="button" class="btn-sm" style="width:100%;margin:0 0 var(--sp-3)" onclick="closeInstrumentoDetail();abrirCantidades(${attrJS(ticker)})">Completar cantidades de ${escapeHtml(ticker)}</button>`;
  }
  const usd=pos.usd, m=n=>fmtPosMonto(n,usd), c=(l,v,color)=>`<div class="inv-det-pos-celda"><span class="inv-det-lbl">${l}</span><strong${color?` style="color:${color}"`:""}>${v}</strong></div>`;
  const col=pos.rend===null?"":(pos.rend>=0?"var(--success)":"var(--danger)");
  const p=preciosActuales[tickerClave(ticker)];
  return `<div class="inv-det-pos">
    <div class="inv-det-pos-grid">
      ${c("Comprados",fmtCantidad(pos.comprado))}${c("Vendidos",fmtCantidad(pos.vendido))}${c("En cartera",fmtCantidad(pos.cartera))}
      ${pos.cartera>0?c("Precio prom.",m(pos.costoUnit))+c("Valor inicial",m(pos.valorInicial)):""}
      ${pos.valorActual!==null?c("Valor actual",m(pos.valorActual))+c("Rendimiento",`${pos.rend>=0?"+":"-"}${m(Math.abs(pos.rend))}${pos.rendPct!==null?" ("+fmtPctPos(pos.rendPct)+")":""}`,col):""}
      ${pos.cartera>0&&pos.dias?c("Días de tenencia",String(pos.dias)):""}${pos.tna!==null?c("TNA",fmtPctPos(pos.tna),col):""}
    </div>
    ${pos.sinCantidad>0?`<p class="txt-xs" style="color:var(--warning);margin:6px 0 0">⚠ ${pos.sinCantidad} ${pos.sinCantidad===1?"operación sin cantidad":"operaciones sin cantidad"}: los nominales pueden no cerrar. <button type="button" style="background:none;border:none;padding:0;font:inherit;color:var(--accent);text-decoration:underline;cursor:pointer" onclick="closeInstrumentoDetail();abrirCantidades(${attrJS(ticker)})">Completar</button></p>`:""}
    ${pos.cartera>0?`<div class="inv-det-precio">
      <label class="form-label" for="precio-ticker-input">Precio de hoy (por unidad)</label>
      <div class="u-row-6"><input type="text" id="precio-ticker-input" class="form-input u-flex1" inputmode="decimal" placeholder="Lo que ves en tu broker" value="${p?String(p.precio).replace(".",","):""}">
        <button type="button" class="btn-sm" onclick="guardarPrecioDeTicker(${attrJS(ticker)})">Guardar</button>${p?`<button type="button" class="btn-sm" style="color:var(--danger)" onclick="quitarPrecioDeTicker(${attrJS(ticker)})">Quitar</button>`:""}</div>
      ${p&&p.fecha?`<p class="txt-xs txt-muted" style="margin:4px 0 0">Cargado el ${p.fecha.split("-").reverse().join("/")}</p>`:""}
    </div>`:""}
    ${splitsDetalleHTML(ticker)}
  </div>`;
}
// Desdoblamientos (splits) de un ticker: los nominales cargados antes de la fecha se multiplican por el factor (un split 3 a 1 triplica los que tenías).
function splitsDetalleHTML(ticker){
  const lista=(splitsInv||{})[tickerClave(ticker)]||[];
  return `<details class="inv-det-split"${lista.length?" open":""}>
    <summary>Desdoblamiento (split)${lista.length?` · ${lista.length}`:""}</summary>
    <p class="txt-xs txt-muted" style="margin:6px 0">Si el ticker se desdobló (por ejemplo 3 a 1) y tus compras viejas están en nominales de antes, registrá el factor y la fecha: la cantidad de las anteriores se multiplica.</p>
    ${lista.map((x,i)=>`<div class="inv-det-split-fila"><span>×${String(x.factor).replace(".",",")} desde el ${x.fecha.split("-").reverse().join("/")}</span><button type="button" class="tx-del" style="color:var(--danger)" aria-label="Quitar este desdoblamiento" onclick="quitarSplit(${attrJS(ticker)},${i})">×</button></div>`).join("")}
    <div class="u-row-6" style="margin-top:6px">
      <input type="text" id="split-factor" class="form-input" style="max-width:90px" inputmode="decimal" placeholder="Factor" aria-label="Factor del desdoblamiento, por ejemplo 3">
      <input type="date" id="split-fecha" class="form-input u-flex1" aria-label="Fecha del desdoblamiento" value="${hoyLocal()}">
      <button type="button" class="btn-sm" onclick="guardarSplit(${attrJS(ticker)})">Registrar</button>
    </div>
  </details>`;
}
function guardarSplitsInv(){
  setSensitiveRaw("fsplits", JSON.stringify(splitsInv));
  if(typeof invalidarResultadoInv==="function") invalidarResultadoInv();   // un split cambia los nominales, y con ellos qué posiciones están cerradas
  if(typeof marcarDatosSucios==="function") marcarDatosSucios();
}
function guardarSplit(ticker){
  const f=parseFloat(limpiarImporte(document.getElementById("split-factor")?.value||"")), fecha=document.getElementById("split-fecha")?.value||"";
  if(!(f>0 && f<=1000) || f===1){ showToast("Ingresá un factor válido (por ejemplo 3)"); return; }
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)){ showToast("Elegí la fecha del desdoblamiento"); return; }
  splitsInv=normalizarSplits({...splitsInv, [tickerClave(ticker)]:[...((splitsInv||{})[tickerClave(ticker)]||[]), {fecha, factor:f}]});
  guardarSplitsInv(); showToast("Desdoblamiento registrado ✓");
  renderInvCartera(); showInstrumentoDetail(ticker);
}
function quitarSplit(ticker,i){
  const k=tickerClave(ticker), lista=((splitsInv||{})[k]||[]).filter((_,j)=>j!==i);
  const nuevo={...splitsInv}; if(lista.length) nuevo[k]=lista; else delete nuevo[k];
  splitsInv=normalizarSplits(nuevo); guardarSplitsInv(); showToast("Desdoblamiento quitado");
  renderInvCartera(); showInstrumentoDetail(ticker);
}
function showInstrumentoDetail(ticker){
  const movsTicker=movs.filter(m=>m.tipo==="Inversion" && tickerClave(m.ticker)===tickerClave(ticker))
    .sort((a,b)=>(b.fecha||"").localeCompare(a.fecha||""));
  const contentEl=document.getElementById("instrumento-detail-content");
  if(!movsTicker.length){
    contentEl.innerHTML=`<h2 class="inv-det-ticker">${escapeHtml(ticker)}</h2><p class="txt-md txt-muted">Sin movimientos para este instrumento.</p>`;
    document.getElementById("modal-instrumento-detail").classList.add("open");
    return;
  }
  const efectivasDetalle=new Map(operacionesParaPosiciones(movs).filter(o=>o.cantidad>0).map(o=>[o.id,o.cantidad]));
  const cat=movsTicker[0].cat, cuenta=movsTicker[0].cuenta;
  let ars=0, usd=0;
  movsTicker.forEach(m=>{ ars+=(m.importe||0)*invSigno(m); usd+=(m.importeUSD||0)*invSigno(m); });
  const valorTxt = usd!==0 ? fmtUsdInv(usd) : fmtS(ars);
  const sumaTxt=arr=>{
    const a=arr.reduce((s,m)=>s+(m.importe||0),0), u=arr.reduce((s,m)=>s+(m.importeUSD||0),0);
    return [a?fmtS(a):"", u?fmtUsdInv(u):""].filter(Boolean).join(" y ")||"—";
  };
  const puso=movsTicker.filter(m=>!isInvSalida(m)), cobro=movsTicker.filter(isInvSalida);

  // [AAA inversiones] Hoja con clases (.inv-det*): el ticker es el título (nombre accesible de la hoja), las cifras largas se achican
  // o bajan de línea en vez de empujar, las filas son botones reales y las dos acciones quedan fijas abajo aunque la lista sea larga.
  let html=`<div class="inv-det-cab">
    <span class="inv-det-icono" aria-hidden="true">${getIcon(cat,"📦")}</span>
    <div class="inv-det-quien">
      <h2 class="inv-det-ticker">${escapeHtml(ticker)}</h2>
      <span class="inv-det-sub">${escapeHtml(cat)}${cuenta?" · "+escapeHtml(cuenta):""}</span>
    </div>
    <div class="inv-det-total">
      <span class="inv-det-total-lbl">Invertido</span>
      <span class="inv-det-total-val">${valorTxt}</span>
    </div>
  </div>
  <div class="inv-det-resumen">
    <span><span class="inv-det-lbl">Pusiste </span><strong>${sumaTxt(puso)}</strong></span>
    <span><span class="inv-det-lbl">Cobraste </span><strong class="sale">${sumaTxt(cobro)}</strong></span>
  </div>
  ${posicionDetalleHTML(ticker, movsTicker)}
  <div class="inv-det-lista">`+
  movsTicker.map(m=>{
    const sale=isInvSalida(m);
    const nombre=escapeHtml(`Editar ${m.subcat||m.cat}, ${fdyInv(m.fecha)}, ${invMontoTxt(m)}`);
    return `<button type="button" class="inv-det-fila" aria-label="${nombre}" onclick="closeInstrumentoDetail();openEditModal(${m.id})">
      <span class="inv-det-flecha${sale?" sale":""}" aria-hidden="true">${sale?"↓":"↑"}</span>
      <span class="inv-det-fila-mid">
        <span class="inv-det-fila-tit">${escapeHtml(m.subcat||m.cat)}</span>
        <span class="inv-det-fila-fecha">${fdyInv(m.fecha)}${marcaCantidadFila(m, efectivasDetalle)}</span>
      </span>
      <span class="inv-det-fila-monto${sale?" sale":""}">${invMontoTxt(m)}</span>
    </button>`;
  }).join("")+
  `</div>
  <div class="inv-det-acciones">
    <button type="button" class="inv-det-btn" onclick="irACargarInversion(${attrJS(ticker)},'cobro')">Cargar cobro</button>
    <button type="button" class="inv-det-btn inv-det-btn-main" onclick="irACargarInversion(${attrJS(ticker)},'compra')">Sumar compra</button>
  </div>`;
  contentEl.innerHTML=html;
  contentEl.scrollTop=0;
  document.getElementById("modal-instrumento-detail").classList.add("open");
}
function closeInstrumentoDetail(){
  document.getElementById("modal-instrumento-detail").classList.remove("open");
}
// "Cargar cobro"/"Sumar compra" de la hoja de detalle: abre Cargar en tipo Inversión con
// categoría, ticker y cuenta precargados, y la primera operación de salida (cobro) o de
// entrada (compra) de esa categoría ya seleccionada en "Operación".
function irACargarInversion(ticker, modo){
  const pos=movs.filter(m=>m.tipo==="Inversion" && tickerClave(m.ticker)===tickerClave(ticker));
  if(!pos.length) return;
  const cat=pos[0].cat, cuenta=pos[0].cuenta;
  const esCobro=modo==="cobro";
  const subs=getCats("Inversion")[cat]||[];
  const subcat = subs.find(s=>isInvSalida({subcat:s,cat})===esCobro)
    || (pos.find(m=>isInvSalida(m)===esCobro)||{}).subcat
    || subs[0];
  closeInstrumentoDetail();
  showPage("cargar");
  setTipo("Inversion");
  const catSel=document.getElementById("inv-cat");
  if(catSel) catSel.value=cat;
  buildInvCatChips();
  updateInvSubcats();
  const subSel=document.getElementById("inv-subcat");
  if(subSel && subcat) subSel.value=subcat;
  const tickerEl=document.getElementById("inv-ticker");
  if(tickerEl) tickerEl.value=ticker;
  buildTickerRecientes();
  const cuentaSel=document.getElementById("inv-cuenta");
  if(cuentaSel && cuenta) cuentaSel.value=cuenta;
}

// ── DETALLE DE CUENTA (Dashboard → Saldo por cuenta → tocar una cuenta) ──
// Devuelve todos los movimientos (Ingreso/Gasto/Inversion, sin USD) de esa cuenta en el año del dashboard,
// expandiendo gastos frecuentes mes a mes igual que renderDashCuentas.
function getMovsCuentaEnAnio(cuentaNombre, year){
  const meses12=["01","02","03","04","05","06","07","08","09","10","11","12"];
  const res=[];
  meses12.forEach(mm=>{
    const ym=String(year)+"-"+mm;
    getMesMov(ym).forEach(m=>{
      if(m.moneda==="USD") return;
      const c=m.cuenta||"Sin cuenta";
      if(c===cuentaNombre) res.push(m);
    });
  });
  return res;
}

// ── Saldo real de una cuenta y ajuste al del banco ──
// Movimientos desde el mes `desdeYM` hasta hoy, con los frecuentes expandidos igual que en el resto de la app.
function movsDesdeMes(desdeYM){
  const out=[], hasta=currentYM();
  let [y,m]=String(desdeYM).split("-").map(Number);
  for(let i=0;i<240;i++){
    const ym=`${y}-${String(m).padStart(2,"0")}`;
    if(ym>hasta) break;
    out.push(...getMesMov(ym));
    m++; if(m>12){ m=1; y++; }
  }
  return out;
}
// {saldo, movimientos, ancla} con el saldo que la app calcula hoy para la cuenta, o null si nunca cargaste su saldo real.
function saldoActualDeCuenta(cuenta){
  const ancla=(saldosCuentas||{})[cuenta];
  if(!ancla) return null;
  const r=saldoCuentaSegunApp(movsDesdeMes(ancla.fecha.slice(0,7)), cuenta, ancla, hoyLocal());
  return r ? {...r, ancla} : null;
}
const leerSaldoEscrito=v=>{ const t=String(v||"").trim(); if(!t) return null; const neg=/^[-−]/.test(t); const n=parseFloat(limpiarImporte(t.replace(/^[-−]\s*/,""))); return isFinite(n) ? (neg?-n:n) : null; };
const fmtSaldo=n=>(n<0?"−":"")+fmtS(Math.abs(n));
function saldoRealCuentaHTML(cuenta){
  const act=saldoActualDeCuenta(cuenta);
  const fecha=f=>String(f||"").split("-").reverse().join("/");
  return `<div class="inset saldo-real" id="saldo-real-bloque">
    <div class="seccion-label">Saldo de hoy</div>
    ${act ? `<div class="saldo-real-val">${fmtSaldo(act.saldo)}</div>
      <p class="txt-xs txt-muted" style="margin:2px 0 10px">Según la app: tu saldo real del ${fecha(act.ancla.fecha)} (${fmtSaldo(act.ancla.saldo)}) más ${act.movimientos} ${act.movimientos===1?"movimiento":"movimientos"} de esta cuenta.</p>`
      : `<p class="txt-sm" style="margin:2px 0 10px">Cargá cuánto tenés hoy en <strong>${escapeHtml(cuenta)}</strong> (lo que dice el banco). Desde ahí la app sigue el saldo con tus movimientos y, cuando no coincida, lo ajustás.</p>`}
    <label class="form-label" for="saldo-real-input">${act?"¿Cuánto dice el banco hoy?":"Saldo de hoy"}</label>
    <div class="amount-wrap"><span class="amount-prefix">$</span><input type="text" id="saldo-real-input" class="form-input amount-input" inputmode="decimal" autocomplete="off" placeholder="${act?String(act.saldo).replace(".",","):"0"}" oninput="previsualizarSaldoReal(${attrJS(cuenta)})"></div>
    <div id="saldo-real-dif" class="txt-xs" style="margin-top:6px"></div>
    <div class="saldo-real-acc">
      ${act ? `<button type="button" class="btn-sm" id="saldo-real-registrar" onclick="guardarSaldoReal(${attrJS(cuenta)},true)" disabled>Registrar la diferencia</button>
        <button type="button" class="btn-sm" onclick="guardarSaldoReal(${attrJS(cuenta)},false)">Solo corregir el saldo</button>`
      : `<button type="button" class="btn-sm" onclick="guardarSaldoReal(${attrJS(cuenta)},false)">Guardar saldo de hoy</button>`}
    </div>
    ${act ? `<p class="txt-xs txt-muted" style="margin:8px 0 0;line-height:1.45"><strong>Registrar la diferencia</strong> la carga como un gasto o ingreso de ajuste (por ejemplo, una comisión o un gasto que olvidaste), así el balance del mes también cierra. <strong>Solo corregir</strong> cambia el saldo sin tocar el balance, para cuando la diferencia es porque la app no lleva algo de esta cuenta.</p>
      <button type="button" class="nov-todas" onclick="quitarSaldoReal(${attrJS(cuenta)})">Dejar de seguir el saldo de esta cuenta</button>` : ""}
  </div>`;
}
function previsualizarSaldoReal(cuenta){
  const el=document.getElementById("saldo-real-dif"), btn=document.getElementById("saldo-real-registrar");
  const real=leerSaldoEscrito(document.getElementById("saldo-real-input")?.value);
  const act=saldoActualDeCuenta(cuenta);
  if(!el) return;
  if(real===null || !act){ el.textContent=""; if(btn) btn.disabled=true; return; }
  const dif=Math.round((real-act.saldo)*100)/100;
  if(btn) btn.disabled=Math.abs(dif)<0.01;
  el.innerHTML=Math.abs(dif)<0.01 ? `<span style="color:var(--success)">✓ Coincide con la app.</span>`
    : `Diferencia: <strong style="color:${dif<0?"var(--danger)":"var(--success)"}">${dif<0?"−":"+"}${fmtS(Math.abs(dif))}</strong> · ${dif<0?"hay menos plata de la que la app cree (falta cargar un gasto o una comisión)":"hay más plata de la que la app cree (falta cargar un ingreso o un reintegro)"}`;
}
// Guarda el saldo real de hoy. Con `registrar`, la diferencia contra lo que calcula la app se carga como un movimiento de ajuste. Se puede deshacer.
function guardarSaldoReal(cuenta, registrar){
  const real=leerSaldoEscrito(document.getElementById("saldo-real-input")?.value);
  if(real===null){ showToast("Escribí el saldo que dice el banco"); return; }
  const anterior=(saldosCuentas||{})[cuenta] ? {...saldosCuentas[cuenta]} : null;
  const act=saldoActualDeCuenta(cuenta);
  const hoy=hoyLocal();
  let ajuste=null;
  if(registrar && act){
    const dif=Math.round((real-act.saldo)*100)/100;
    if(Math.abs(dif)>=0.01){
      let id=Date.now(); while(movs.some(x=>x.id===id)) id++;
      ajuste={id, tipo:dif<0?"Gasto":"Ingreso", cat:"Ajustes", subcat:"Ajuste de saldo", importe:Math.abs(dif), moneda:"ARS", importeOrig:null,
        cuenta, fecha:hoy, nota:"Ajuste al saldo del banco", tags:[], esAhorro:false, usaAhorro:false, traspaso:false, recuperable:0, ajusteSaldo:true};
      movs.unshift(ajuste);
    }
  }
  saldosCuentas={...saldosCuentas, [cuenta]:{saldo:Math.round(real*100)/100, fecha:hoy, ts:Math.max(Date.now(), ajuste?ajuste.id:0)+1}};
  setSensitiveRaw("fsaldoscta", JSON.stringify(saldosCuentas));
  save();
  const revertir=()=>{ if(ajuste) movs=movs.filter(x=>x!==ajuste); const n={...saldosCuentas}; if(anterior) n[cuenta]=anterior; else delete n[cuenta]; saldosCuentas=n; setSensitiveRaw("fsaldoscta", JSON.stringify(saldosCuentas)); };
  ofrecerDeshacerCambio(ajuste ? `Saldo ajustado: ${ajuste.tipo==="Gasto"?"gasto":"ingreso"} de ${fmtS(ajuste.importe)} registrado ✓` : "Saldo de hoy guardado ✓", ()=>{ revertir(); if(ajuste) repintarAnioSiVisible(); showCuentaDetail(cuenta); });
  // Un ajuste es un movimiento más: cambia categorías, gráfico y balance, no solo la lista de cuentas.
  if(ajuste){ if(typeof refrescarVistas==="function") refrescarVistas(); repintarAnioSiVisible(); }
  else if(typeof renderDashCuentas==="function") renderDashCuentas();
  showCuentaDetail(cuenta);
}
function repintarAnioSiVisible(){
  const v=document.getElementById("dash-year-full");
  if(v && v.style.display==="block" && typeof renderDashYear==="function"){ try{ renderDashYear(); }catch(e){ /* sin gráfico no se corta el guardado */ } }
}
function quitarSaldoReal(cuenta){
  if(!(saldosCuentas||{})[cuenta]) return;
  const anterior={...saldosCuentas[cuenta]};
  const n={...saldosCuentas}; delete n[cuenta]; saldosCuentas=n;
  setSensitiveRaw("fsaldoscta", JSON.stringify(saldosCuentas)); if(typeof marcarDatosSucios==="function") marcarDatosSucios();
  ofrecerDeshacerCambio("Ya no se sigue el saldo de "+cuenta, ()=>{ saldosCuentas={...saldosCuentas, [cuenta]:anterior}; setSensitiveRaw("fsaldoscta", JSON.stringify(saldosCuentas)); showCuentaDetail(cuenta); });
  if(typeof renderDashCuentas==="function") renderDashCuentas();
  showCuentaDetail(cuenta);
}
function showCuentaDetail(cuentaNombre){
  const movsCuenta=getMovsCuentaEnAnio(cuentaNombre, dashYear)
    .sort((a,b)=>(b.fecha||"").localeCompare(a.fecha||""));
  document.getElementById("cuenta-detail-title").textContent=`💳 ${cuentaNombre} · ${dashYear}`;
  if(!movsCuenta.length){
    document.getElementById("cuenta-detail-content").innerHTML=saldoRealCuentaHTML(cuentaNombre)+`<p class="txt-md txt-muted">Sin movimientos para esta cuenta en ${dashYear}.</p>`;
    document.getElementById("modal-cuenta-detail").classList.add("open");
    return;
  }
  // Totales: los mismos de la tarjeta de esta cuenta en renderDashCuentas() y del Balance de
  // Movimientos (resumenDePeriodo). Antes este detalle contaba además las inversiones como
  // ingreso/gasto y no coincidía con la tarjeta de la misma cuenta.
  const rp=resumenDePeriodo(movsCuenta, {ars:0});
  const ing=rp.ingresos, gas=rp.gastos, aho=rp.ahorrado, balance=rp.disponible;
  const balColor=balance>=0?"var(--success)":"var(--danger)";
  let html=saldoRealCuentaHTML(cuentaNombre)+`<div class="inset">
    <div class="seccion-label">Movido en ${dashYear}</div>
    <div style="font-size:20px;font-weight:600;color:${balColor};margin-top:3px">${fmtSignoGrande(balance)}</div>
    <div style="font-size:12px;color:var(--muted);margin-top:3px">Ingresos: <span style="color:var(--success)">${fmtS(ing)}</span> · Gastos: <span style="color:var(--danger)">${fmtS(gas)}</span>${aho>0?` · Ahorrado: <span style="color:var(--save)">${fmtS(aho)}</span>`:""} · ${movsCuenta.length} ${movsCuenta.length===1?"movimiento":"movimientos"}</div>
  </div>`;
  html+=movsCuenta.map(m=>{
    let signo, color, badge="";
    if(m.tipo==="Ingreso"){
      signo="+"; color="var(--success)";
    } else if(m.tipo==="Gasto"){
      if(esRetiroAhorro(m)){
        // Es una compra: se muestra con "-", igual que en la lista de Movimientos. El badge
        // aclara de dónde salió la plata. Antes decía "+" y contradecía a la otra pantalla.
        signo="-"; color="var(--save)";
        badge=`<span class="badge badge-save">DE AHORROS</span>`;
      } else if(m.esAhorro){
        signo="-"; color="var(--save)";
        badge=`<span class="badge badge-save">AHORRO</span>`;
      } else {
        signo="-"; color="var(--danger)";
        if(m.frecuente) badge=`<span class="badge badge-warning">🔁 FRECUENTE</span>`;
      }
    } else if(m.tipo==="Inversion"){
      const esIngreso=isInvSalida(m);
      signo=esIngreso?"+":"-";
      color=esIngreso?"var(--success)":"var(--danger)";
      badge=esIngreso
        ?`<span class="badge badge-success">📥 INGRESO</span>`
        :`<span class="badge badge-danger">📤 GASTO</span>`;
    }
    const fecha=(m.fecha||"").split("-").reverse().join("/");
    const titulo=m.tipo==="Inversion"?(m.ticker||m.cat):m.cat;
    const subInfo=m.tipo==="Inversion"?(m.subcat||""):(m.subcat||"");
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border)">
      <div class="u-flex1 u-min0">
        <div class="txt-md txt-strong">${escapeHtml(titulo)} ${badge}</div>
        <div class="txt-xs txt-muted">${subInfo?escapeHtml(subInfo)+" · ":""}${fecha}${m.nota?" · "+escapeHtml(m.nota):""}</div>
      </div>
      <div style="text-align:right;display:flex;align-items:center;gap:8px;flex-shrink:0">
        <div style="font-size:14px;font-weight:600;color:${color}">${signo}${fmtS(m.importe||0)}</div>
        <button class="tx-edit" onclick="closeCuentaDetail();openEditModal(${m.id})" title="Editar">✎</button>
        <button class="tx-del" onclick="borrarMovDesdeCuenta(${m.id},${attrJS(cuentaNombre)},this)" title="Eliminar">×</button>
      </div>
    </div>`;
  }).join("");
  document.getElementById("cuenta-detail-content").innerHTML=html;
  document.getElementById("modal-cuenta-detail").classList.add("open");
}
function closeCuentaDetail(){
  document.getElementById("modal-cuenta-detail").classList.remove("open");
}
// Elimina (o da de baja, si es frecuente) un movimiento desde el detalle de cuenta.
// Reusa la misma mecánica de confirmación que ya existe para frecuentes en Movimientos.
async function borrarMovDesdeCuenta(id, cuentaNombre, btn){
  const m=movs.find(x=>x.id===id);
  if(!m) return;
  if((m.tipo==="Gasto" || m.tipo==="Ingreso") && m.frecuente){
    const mesDeBaja=mesActual;
    if(await mostrarConfirm(`Este es un ${nombreFrecuente(m)} mensual.\n\n¿Querés darlo de baja desde ${mesLbl(mesDeBaja)}? (los meses anteriores se mantienen)\n\nCancelar = eliminarlo por completo, incluyendo todos los meses anteriores.`, {textoOk:"Dar de baja", textoCancelar:"Eliminar todo"})){
      const revertirBaja=capturarCampos([m], ["mesFin"]);
      m.mesFin=addMonths(mesDeBaja,-1);
      save();
      ofrecerDeshacerCambio(`${nombreFrecuente(m)[0].toUpperCase()+nombreFrecuente(m).slice(1)} dado de baja desde ${mesLbl(mesDeBaja)} ✓`, revertirBaja);
    } else {
      if(!await mostrarConfirm(`⚠️ Vas a eliminar el ${nombreFrecuente(m)} y todos sus meses (incluyendo el historial). ¿Confirmás?`, {textoOk:"Eliminar todo", peligroso:true})) return;
      eliminarConDeshacer("mov", x=>x.id===id, m.tipo==="Ingreso" ? "Ingreso frecuente eliminado" : "Gasto frecuente eliminado");
    }
  } else {
    // Doble-toque de confirmación, igual que en el resto de la app
    if(btn && btn.dataset.confirm!=="1"){
      btn.dataset.confirm="1";
      btn.style.color="var(--danger)";
      btn.style.fontWeight="bold";
      btn.textContent="?";
      setTimeout(()=>{
        if(btn){btn.dataset.confirm="0";btn.style.color="";btn.style.fontWeight="";btn.textContent="×";}
      },2500);
      return;
    }
    eliminarConDeshacer("mov", x=>x.id===id, "Movimiento eliminado");
  }
  renderMovs();
  renderDashCuentas();
  const quedan=getMovsCuentaEnAnio(cuentaNombre, dashYear).length>0;
  if(quedan) showCuentaDetail(cuentaNombre);
  else closeCuentaDetail();
}

// Dibuja una barra con las esquinas redondeadas del lado "exterior" (arriba si sale del cero hacia
// arriba, abajo si es una barra negativa que baja desde el cero). corners: "top" (default) o "bottom".
// Lee el valor actual de una variable CSS (respeta claro/oscuro). Los gráficos en <canvas> no
// pueden usar var(--x) directamente como los elementos HTML, así que lo resuelven acá en tiempo
// de dibujo — por eso cada draw*Chart llama a esto en vez de hardcodear colores de un solo tema.
function themeColor(varName){
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}
// Igual que themeColor pero devuelve rgba() con alpha, para rellenos semitransparentes (áreas de gráficos)
function themeColorAlpha(varName, alpha){
  const hex=themeColor(varName).replace('#','');
  const r=parseInt(hex.substring(0,2),16), g=parseInt(hex.substring(2,4),16), b=parseInt(hex.substring(4,6),16);
  return `rgba(${r},${g},${b},${alpha})`;
}
// Mezcla dos variables de tema en el porcentaje dado (equivalente a color-mix(), pero resuelto a
// mano: ctx.fillStyle de un canvas no siempre interpreta color-mix()/var(), así que se calcula
// el rgb() final acá, igual que ya hace themeColorAlpha con el alpha).
function themeColorMix(varName, pct, baseVarName){
  const a=themeColor(varName).replace('#',''), b=themeColor(baseVarName).replace('#','');
  const canal=(i)=>{
    const va=parseInt(a.substring(i,i+2),16), vb=parseInt(b.substring(i,i+2),16);
    return Math.round(va*pct/100 + vb*(1-pct/100));
  };
  return `rgb(${canal(0)},${canal(2)},${canal(4)})`;
}
function drawBarRounded(ctx, x, y, w, h, r, corners){
  if(h<=0) return;
  corners=corners||"top";
  r=Math.min(r, w/2, h);
  const radii = corners==="top" ? [r,r,0,0] : [0,0,r,r];
  ctx.beginPath();
  if(ctx.roundRect){
    ctx.roundRect(x, y, w, h, radii);
  } else if(corners==="top"){
    ctx.moveTo(x, y+h);
    ctx.lineTo(x, y+r);
    ctx.quadraticCurveTo(x, y, x+r, y);
    ctx.lineTo(x+w-r, y);
    ctx.quadraticCurveTo(x+w, y, x+w, y+r);
    ctx.lineTo(x+w, y+h);
    ctx.closePath();
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x+w, y);
    ctx.lineTo(x+w, y+h-r);
    ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
    ctx.lineTo(x+r, y+h);
    ctx.quadraticCurveTo(x, y+h, x, y+h-r);
    ctx.closePath();
  }
  ctx.fill();
}
// Igual que drawBarRounded pero para barras HORIZONTALES (crecen hacia la derecha).
// corners: "right" (redondea solo el extremo, default) o "full" (pill completo, para el track de fondo)
function drawBarRoundedH(ctx, x, y, w, h, r, corners){
  if(w<=0) return;
  corners=corners||"right";
  r=Math.min(r, h/2, Math.abs(w)/2);
  const radii = corners==="full" ? [r,r,r,r] : [0,r,r,0];
  ctx.beginPath();
  if(ctx.roundRect){
    ctx.roundRect(x, y, w, h, radii);
  } else if(corners==="full"){
    ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);
    ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);
    ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);
    ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);
    ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
  } else {
    ctx.moveTo(x,y);ctx.lineTo(x+w-r,y);
    ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);
    ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x,y+h);ctx.closePath();
  }
  ctx.fill();
}
// ═══════════════════════════════════════════
// CHART.JS — Dashboard (Ingresos, gastos y balance)
// ═══════════════════════════════════════════
// Animación de los gráficos. Chart.js ya anima por defecto, pero el @media de movimiento
// reducido es CSS y no llega al canvas: sin esto, quien pidió menos movimiento igual veía las
// barras dibujarse. Se declara explícita para poder apagarla, y de paso para fijar la curva en
// vez de depender del default de la librería.
function animacionDeGrafico(){
  if(typeof prefiereMenosMovimiento==="function" && prefiereMenosMovimiento()) return false;
  return {duration:700, easing:"easeOutQuart"};
}

// Instancias guardadas para poder destruirlas antes de re-crear (Chart.js tira error
// "Canvas is already in use" si no se destruye la instancia anterior sobre el mismo canvas).
let chartMensualInstance=null;

// Ingresos, gastos y balance en un solo gráfico.
//
// Antes esto eran dos tarjetas separadas: las barras de ingresos/gastos y, abajo, una línea
// con el balance. Como el balance es exactamente ingreso − gasto, está en la misma unidad
// (pesos) y sobre los mismos meses, ponerlo encima de las barras deja leer de un vistazo
// "cuánto entró, cuánto salió y qué quedó" sin saltar entre dos gráficos ni comparar dos
// escalas distintas. Es un solo eje Y para las tres series — nunca dos escalas superpuestas,
// porque eso inventa relaciones que los datos no tienen.
//
// La leyenda ahora se muestra siempre: con tres series, distinguirlas sólo por color deja
// afuera a quien no distingue verde de rojo.
// El recuadro de arriba del gráfico (mes · ingresos · gastos · balance): la misma función la
// llena al tocar una barra y también apenas se dibuja el gráfico, con el último mes del año
// elegido — así siempre hay un número real ahí en vez de una instrucción ("Tocá un mes...")
// que se queda para siempre si nadie toca nada.
// Promedio mensual de ingresos y gastos del año elegido: pone en contexto los totales de
// arriba (los chips de Ingresos/Gastos/Balance) — "$1,7M de gasto en el año" dice poco si no
// sabés a cuántos meses corresponde. Solo promedia meses CON datos, mismo criterio que
// comparativaMes() en analisis.js: "un mes sin movimientos no es un mes de $0, es un mes que
// no cargaste, y meterlo en el promedio lo hunde".
function promedioMensualHTML(yearData){
  const conDatos=(yearData||[]).filter(d=>d.ingreso>0 || d.gasto>0);
  if(!conDatos.length) return "";
  const n=conDatos.length;
  const promIng=conDatos.reduce((s,d)=>s+d.ingreso-(d.resto||0),0)/n;   // sin lo arrastrado de un mes al otro
  const promGas=conDatos.reduce((s,d)=>s+d.gasto,0)/n;
  return `Promedio mensual (${n} ${n===1?"mes":"meses"}): <span style="color:var(--success);font-weight:600">${fmtTotal(promIng)}</span> ingresos · <span style="color:var(--danger);font-weight:600">${fmtTotal(promGas)}</span> gastos`;
}

function detalleMesHTML(d){
  const balColor=d.balance>=0?"var(--success)":"var(--danger)";
  // [AAA anio] El mes arriba y las cifras en una grilla pareja (antes se acomodaban a ojo y "Balance" caía solo a un segundo renglón).
  const n=Math.max(...[d.ingreso,d.gasto,d.balance].map(v=>fmtS(v).length));
  return `<div class="det-mes"><div class="det-mes-nom">${mesLbl(d.mes)}</div>
    <div class="det-mes-grid" style="--n:${n}">
      <div><span class="det-etq">Ingresos</span><strong style="color:var(--success)">${fmtS(d.ingreso)}</strong></div>
      <div><span class="det-etq">Gastos</span><strong style="color:var(--danger)">${fmtS(d.gasto)}</strong></div>
      ${d.ahorrado>0?`<div><span class="det-etq">Ahorrado</span><strong style="color:var(--save)">${fmtS(d.ahorrado)}</strong></div>`:""}
      <div><span class="det-etq">${usaMiBalance()?"Mi balance":"Balance"}</span><strong style="color:${balColor}">${fmtS(d.balance)}</strong></div>
    </div></div>`;
}

function renderChartMensualBI(yearData){
  const canvas=document.getElementById("chart-mensual");
  if(!canvas || typeof Chart==="undefined") return;
  // El mes más reciente del año elegido: el último de la lista, porque getDashData() ya corta
  // en el mes actual y no agrega meses futuros vacíos. Sin esto, el recuadro se quedaba en
  // "Tocá un mes para ver el detalle" hasta que alguien tocaba una barra, que en la práctica
  // casi nadie hacía: era la única pieza en blanco de toda la pantalla.
  const detEl=document.getElementById("dash-detail");
  if(detEl && yearData.length) detEl.innerHTML=detalleMesHTML(yearData[yearData.length-1]);
  if(chartMensualInstance){ chartMensualInstance.destroy(); chartMensualInstance=null; }
  // [AAA anio] "Ene", "Feb"… en vez de "01", "02": se lee sin tener que contar.
  const labels=yearData.map(d=>MESES[parseInt(d.mes.slice(5),10)-1].slice(0,3));
  const muted=themeColor('--muted'), border=themeColor('--border');
  const accent=themeColor('--accent'), surface=themeColor('--surface');
  chartMensualInstance=new Chart(canvas.getContext("2d"), {
    type:"bar",
    data:{
      labels,
      datasets:[
        {label:"Ingresos", data:yearData.map(d=>d.ingreso), backgroundColor:themeColor('--success'), borderRadius:4, maxBarThickness:22, order:2},
        {label:"Gastos", data:yearData.map(d=>d.gasto), backgroundColor:themeColor('--danger'), borderRadius:4, maxBarThickness:22, order:2},
        // order menor = se dibuja encima de las barras.
        {label:usaMiBalance()?"Mi balance":"Balance", data:yearData.map(d=>d.balance), type:"line", order:1,
         borderColor:accent, backgroundColor:accent, borderWidth:2, tension:0.35,
         pointRadius:3, pointHoverRadius:5,
         // Anillo del color de la tarjeta para que el punto se despegue de la barra que tenga detrás.
         pointBackgroundColor:accent, pointBorderColor:surface, pointBorderWidth:2}
      ]
    },
    options:{
      responsive:true, maintainAspectRatio:false,
      animation:animacionDeGrafico(),
      // Con "index" el tooltip y el clic toman el mes entero: no hay que acertarle justo a una
      // barra de 22px en el celular, y el tooltip muestra las tres cifras juntas.
      interaction:{mode:"index", intersect:false},
      plugins:{
        legend:{display:true, position:"bottom",
          labels:{color:muted, boxWidth:8, boxHeight:8, usePointStyle:true, pointStyle:"circle", padding:12, font:{size:11}}},
        tooltip:{callbacks:{label:ctx=>`${ctx.dataset.label}: ${fmtS(ctx.parsed.y)}`}}
      },
      scales:{
        x:{grid:{display:false}, ticks:{color:muted, font:{size:10}, maxRotation:0, minRotation:0, autoSkip:false}},
        y:{grid:{color:border}, ticks:{color:muted, font:{size:10}, callback:v=>fmtAbbr(v)}}
      },
      onClick:(evt, elements)=>{
        if(!elements.length) return;
        const d=yearData[elements[0].index];
        if(!d) return;
        document.getElementById("dash-detail").innerHTML=detalleMesHTML(d);
      }
    }
  });
}

