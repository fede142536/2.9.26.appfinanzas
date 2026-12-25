// ═══════════════════════════════════════════
// HELPERS DE CUOTAS / TARJETAS
// ═══════════════════════════════════════════
// Suma `n` meses a un "YYYY-MM" y devuelve el "YYYY-MM" resultante
// (currentYM/currentYMD se movieron a js/estado-categorias.js: el estado global
// necesita llamarlas antes de que este archivo llegue a cargar)

// Suma n meses a "YYYY-MM" usando aritmética pura (sin Date, evita bug de zona horaria).
// new Date().toISOString() puede saltarse un mes en Argentina (UTC-3) porque al
// crear Date(y, m, 1) a las 00:00 local y convertir a UTC retrocede a 21:00 del mes anterior.
function addMonths(ym, n){
  if(!ym || ym.length<7) return "";
  let [y,m] = ym.split("-").map(Number);
  m += n;
  // Normalizar a rango 1-12
  while(m > 12){ m -= 12; y++; }
  while(m < 1){ m += 12; y--; }
  return y + "-" + String(m).padStart(2, "0");
}
// Devuelve el número de cuota (1..N) que cae en el mes ym, o 0 si está fuera de rango.
// Para gastos frecuentes: devuelve el número de mes desde el inicio (1, 2, 3...).
function getCuotaEnMes(tc, ym){
  if(!tc.mesInicio || !ym) return 0;
  const [iY,iM] = tc.mesInicio.split("-").map(Number);
  const [tY,tM] = ym.split("-").map(Number);
  const diff = (tY-iY)*12 + (tM-iM);
  if(diff<0) return 0;
  if(tc.frecuente){
    // Frecuente: respetar mesFin si está definido
    if(tc.mesFin && ym>tc.mesFin) return 0;
    return diff+1;
  }
  if(diff>=tc.cuotasTotal) return 0;
  return diff+1;
}

// Devuelve el monto vigente para un gasto en un mes dado.
// Para cuotas: total/cuotasTotal (siempre la misma).
// Para frecuentes: aplica el último cambio cuya fecha "desde" sea <= ym, o usa total si no hay cambios.
// Un BENEFICIO de la tarjeta (bonificación, reintegro, devolución que viene en el resumen) no es un ingreso: baja lo que vas a pagar. Se guarda como una compra
// más, con su importe en positivo y la marca `beneficio`; el signo se pone ACÁ y en ningún otro lado, así restan solos el resumen, la tarjeta y la categoría.
const esBeneficioTc=t=>!!t && t.beneficio===true;
function getMontoEnMes(tc, ym){ const n=montoTcSinSigno(tc, ym); return esBeneficioTc(tc) && n ? -n : n; }
function montoTcSinSigno(tc, ym){
  if(tc.frecuente){
    let monto=tc.total; // monto base
    if(Array.isArray(tc.cambios)){
      // Buscar el cambio aplicable más reciente
      const aplicables=tc.cambios.filter(c=>c.desde<=ym).sort((a,b)=>a.desde.localeCompare(b.desde));
      if(aplicables.length) monto=aplicables[aplicables.length-1].monto;
    }
    return Math.round(monto*100)/100;
  }
  return Math.round((tc.total/tc.cuotasTotal)*100)/100;
}

// La tarjeta con la que se paga un gasto en un mes dado. Un gasto frecuente puede cambiar de tarjeta
// (Visa un mes, Mastercard el siguiente): los cambios viven en `t.tarjetas` como [{desde:"YYYY-MM",
// tarjeta}], igual que los aumentos de precio en `t.cambios`. Cada mes usa el último cambio cuyo
// `desde` ya llegó; antes del primero vale la tarjeta original (`t.tarjeta`). Así un cambio nuevo
// nunca reescribe los meses anteriores.
function getTarjetaEnMes(t, ym){
  let nombre=t.tarjeta;
  if(t.frecuente && Array.isArray(t.tarjetas) && ym){
    const aplicables=t.tarjetas.filter(c=>c.desde<=ym).sort((a,b)=>a.desde.localeCompare(b.desde));
    if(aplicables.length) nombre=aplicables[aplicables.length-1].tarjeta;
  }
  return nombre;
}

// Registra que el gasto frecuente `t` pasa a pagarse con `tarjeta` desde el mes `desde` (con
// `soloEseMes`, solo ese mes: el siguiente vuelve a la tarjeta que tenía). No toca los meses
// anteriores. Devuelve true si cambió algo.
function cambiarTarjetaFrecuente(t, desde, tarjeta, soloEseMes){
  if(!t || !t.frecuente || !desde || !tarjeta) return false;
  if(t.mesInicio && desde<t.mesInicio) desde=t.mesInicio;   // antes del inicio no hay meses que cambiar
  const previa=getTarjetaEnMes(t, desde);
  if(previa===tarjeta) return false;
  if(!Array.isArray(t.tarjetas)) t.tarjetas=[];
  const sig=addMonths(desde,1);
  const hayCambioSig=t.tarjetas.some(c=>c.desde===sig);
  const sigFueraDeRango=!!(t.mesFin && sig>t.mesFin);
  if(!soloEseMes && desde===t.mesInicio){
    // Desde el primer mes no hay historial que preservar: es la tarjeta original.
    t.tarjeta=tarjeta;
    t.tarjetas=t.tarjetas.filter(c=>c.desde>desde);
  } else {
    t.tarjetas=t.tarjetas.filter(c=>c.desde!==desde);
    t.tarjetas.push({desde, tarjeta});
    if(soloEseMes && !hayCambioSig && !sigFueraDeRango) t.tarjetas.push({desde:sig, tarjeta:previa});
  }
  // Se descartan los cambios que repiten la tarjeta que ya regía antes de ellos.
  t.tarjetas.sort((a,b)=>a.desde.localeCompare(b.desde));
  let vigente=t.tarjeta;
  t.tarjetas=t.tarjetas.filter(c=>{ if(c.tarjeta===vigente) return false; vigente=c.tarjeta; return true; });
  return true;
}

// Pura. Lo que hay que pagar por esos consumos: cada tarjeta se paga por separado, así que un saldo a favor en una (beneficios mayores que las compras) no baja la otra.
function totalAPagarTc(lista, usd){
  const por=new Map(); (lista||[]).forEach(m=>{ if((m.moneda==="USD")===!!usd) por.set(m.tarjeta||"", (por.get(m.tarjeta||"")||0)+(m.importe||0)); });
  return Math.round([...por.values()].reduce((s,v)=>s+Math.max(v,0),0)*100)/100;
}

// Devuelve los "movimientos virtuales" de cuotas / frecuentes que caen en el mes ym
function getTcMovsEnMes(ym){
  return tcs.map(t=>{
    const n = getCuotaEnMes(t, ym);
    if(!n) return null;
    const importeMes=getMontoEnMes(t, ym);
    const tarjetaMes=getTarjetaEnMes(t, ym);
    return {
      _isTc: true,
      id: t.id,
      tipo: "Tarjeta",
      desc: t.desc,
      tarjeta: tarjetaMes,
      cat: t.cat,
      subcat: tarjetaMes,
      moneda: t.moneda||"ARS",
      importe: importeMes,
      importeTotal: t.frecuente?null:t.total,
      beneficio: esBeneficioTc(t),
      cuotasTotal: t.cuotasTotal,
      nCuota: n,
      frecuente: !!t.frecuente,
      diaVto: t.frecuente ? (diaValido(t.diaVto)||undefined) : undefined,
      // Pagado es por mes, igual que en los gastos frecuentes: el de octubre puede estar pago y el de noviembre no.
      pagado: !!(t.frecuente && t.pagos && t.pagos[ym]),
      fecha: ym+"-01",
      nota: t.nota||""
    };
  }).filter(Boolean);
}

// ═══════════════════════════════════════════
// PAGO DEL RESUMEN DE LA TARJETA
// ═══════════════════════════════════════════
// Las compras con tarjeta no tocan el balance (la plata sale cuando pagás el resumen). Pagar el
// resumen es UN gasto común —el real: es cuando se te fue la plata— que además queda ligado al
// resumen que cancela (`pagoTarjeta: {ym, tarjeta, moneda}`). Así el resumen figura como pagado y
// lo que pagaste no se cuenta dos veces: ni en el balance (las compras nunca entraron) ni en los
// dólares del Dashboard (ver resumenUSDdelAnio, que de la tarjeta solo suma lo que resta pagar).
// Sale de tu cash o, con `usaAhorro`, del fondo de ahorro — el mismo mecanismo de siempre.
function esPagoTarjeta(m){ return !!m && !!m.pagoTarjeta; }
const SUBCAT_PAGO_TARJETA="Pago total";
// Pura. El gasto que cancela el resumen de una tarjeta, igual al "Pago total" que cargarías a mano. `monto` es lo que dice el resumen y
// `gastosAdmin` lo que la tarjeta suma encima (intereses, comisiones, impuestos, seguros): el movimiento lleva la SUMA, y los gastos
// administrativos quedan anotados aparte para poder mostrarlos. null si falta el monto, la fecha o el mes.
function crearPagoTarjeta({ym, tarjeta, moneda, monto, gastosAdmin, fecha, usaAhorro, cuenta, id}){
  const mon=monedaTc(moneda), r2=x=>Math.round((Number(x)||0)*100)/100;
  const base=r2(monto), adm=Math.max(r2(gastosAdmin),0), total=r2(base+adm);
  if(base<=0 || !fecha || !ym) return null;
  const f=v=>mon==="USD" ? `USD ${fmtNum2(v)}` : v%1===0 ? "$"+v.toLocaleString("es-AR") : fmtS(v);   // $15.000 si es redondo, $15.000,50 si no
  return {id:id||Date.now(), tipo:"Gasto", cat:"Tarjeta de crédito", subcat:SUBCAT_PAGO_TARJETA, fecha,
          nota:`Resumen ${tarjeta||"de la tarjeta"} · ${mesLbl(ym)}${adm>0 ? ` · incluye ${f(adm)} de gastos administrativos` : ""}`,
          moneda:mon, importe: mon==="USD" ? 0 : total, importeOrig: mon==="USD" ? total : null,
          cuenta:cuenta||"", esAhorro:false, usaAhorro:!!usaAhorro, traspaso:false, recuperable:0, tags:[],
          pagoTarjeta:{ym, tarjeta:tarjeta||"", moneda:mon, gastosAdmin:adm}};
}
function monedaTc(x){ return x==="USD" ? "USD" : "ARS"; }

// Lo que debe, lo que ya pagó y lo que resta de UNA tarjeta, en UNA moneda, en un mes.
function resumenTarjetaMes(ym, tarjeta, moneda, lista){
  const mon=monedaTc(moneda), nombre=tarjeta||"";
  const total=getTcMovsEnMes(ym)
    .filter(t=>(t.tarjeta||"")===nombre && monedaTc(t.moneda)===mon)
    .reduce((s,t)=>s+(t.importe||0),0);
  const pagos=(lista||[]).filter(m=>esPagoTarjeta(m) && m.pagoTarjeta.ym===ym
    && (m.pagoTarjeta.tarjeta||"")===nombre && monedaTc(m.pagoTarjeta.moneda)===mon);
  const pagado=pagos.reduce((s,m)=>s+(mon==="USD" ? (m.importeOrig||0) : (m.importe||0)),0);
  const r2=x=>Math.round(x*100)/100;
  return {ym, tarjeta:nombre, moneda:mon, total:r2(total), pagado:r2(pagado),
          resta:Math.max(r2(total-pagado),0), pagos};
}

// Un resumen por cada tarjeta y moneda que tiene compras ese mes (Visa en pesos y Visa en
// dólares son dos resúmenes: se pagan por separado).
function resumenesDelMes(ym, lista){
  const vistos=new Set(), out=[];
  getTcMovsEnMes(ym).forEach(t=>{
    const k=`${t.tarjeta||""}|${monedaTc(t.moneda)}`;
    if(vistos.has(k)) return;
    vistos.add(k);
    out.push(resumenTarjetaMes(ym, t.tarjeta||"", t.moneda, lista));
  });
  return out.sort((a,b)=>a.tarjeta.localeCompare(b.tarjeta) || a.moneda.localeCompare(b.moneda));
}

// ═══════════════════════════════════════════
// VENCIMIENTOS
// ═══════════════════════════════════════════
// Cuándo hay que pagar cada cosa, para avisar antes en vez de enterarse tarde:
//  · el resumen de una tarjeta, con las fechas REALES de cierre y de vencimiento de cada mes
//    (cambian de un mes a otro: se cargan con el calendario). Opcionalmente un día habitual, que
//    se usa en los meses donde todavía no cargaste nada. Y si ya lo pagaste: es una marca manual
//    se pone sola al pagar desde "Pagar" (que carga el gasto, con los gastos administrativos si los hay)
//    o al vincular un pago que ya cargaste a mano.
//  · un gasto frecuente: su `diaVto` opcional.
// Se avisa de lo que SIGUE sin pagar. Todo esto es una preferencia, no un dato financiero: va en
// localStorage llano, como la fecha del último backup.
const VENC_TC_KEY="fvenctc";
const VENC_AVISO_KEY="fvencaviso";
const VENC_AVISO_DEFECTO=2;    // se avisa de lo que vence en los próximos 2 días (configurable)
const VENC_AVISO_OPCIONES=[0,1,2,3,5,7];   // "el mismo día" hasta "una semana antes"
const VENC_VENCIDOS_DIAS=10;   // y de lo que venció hace poco; más viejo seguro ya se pagó y nadie lo tildó
const VENC_VENCIDOS_LARGO=45;  // en el aviso de "vencidos sin pagar" se mira más atrás: hasta 45 días
const VENC_AVISO_HOY_KEY="fvencavisohoy";   // el día en que ya se mostró el aviso de vencidos al abrir la app

// Cuántos días antes se avisa. Es una preferencia: localStorage llano, como el resto de lo de vencimientos.
function leerDiasAviso(){
  try{
    const n=parseInt(localStorage.getItem(VENC_AVISO_KEY),10);
    return Number.isInteger(n) && n>=0 && n<=30 ? n : VENC_AVISO_DEFECTO;
  }catch(e){ return VENC_AVISO_DEFECTO; }
}
function guardarDiasAviso(n){
  const v=parseInt(n,10);
  if(!Number.isInteger(v) || v<0 || v>30) return false;
  return guardarPreferencia(VENC_AVISO_KEY, String(v));
}
// El texto del aviso en Config: "el mismo día", "1 día antes", "2 días antes".
function textoAnticipacion(n){ return n===0 ? "el mismo día" : n===1 ? "1 día antes" : `${n} días antes`; }

function diaValido(d){
  const n=parseInt(d,10);
  return Number.isInteger(n) && n>=1 && n<=31 ? n : null;
}

// ¿Es una fecha real "AAAA-MM-DD"? (el 2026-02-30 no lo es)
function fechaValida(s){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||""));
  if(!m) return false;
  const d=new Date(+m[1], +m[2]-1, +m[3]);
  return d.getFullYear()===+m[1] && d.getMonth()===+m[2]-1 && d.getDate()===+m[3];
}

// El día `dia` del mes `ym`, o el último si el mes es más corto (un 31 en febrero cae el 28).
function fechaVencimiento(ym, dia){
  const d=diaValido(dia);
  if(d===null || !/^\d{4}-\d{2}$/.test(String(ym))) return null;
  const [y,m]=ym.split("-").map(Number);
  const ultimo=new Date(y, m, 0).getDate();
  return ym+"-"+String(Math.min(d,ultimo)).padStart(2,"0");
}

// Días de `hoyISO` a `fechaISO`: positivo = falta, 0 = hoy, negativo = ya pasó.
function diasEntre(hoyISO, fechaISO){
  const t=s=>{ const [y,m,d]=String(s).slice(0,10).split("-").map(Number); return Date.UTC(y,m-1,d); };
  return Math.round((t(fechaISO)-t(hoyISO))/86400000);
}

function textoDias(dias){
  if(dias===0) return "hoy";
  if(dias===1) return "mañana";
  if(dias>1) return `en ${dias} días`;
  if(dias===-1) return "ayer";
  return `hace ${-dias} días`;
}
function textoVencimiento(dias){
  if(dias===0) return "vence hoy";
  if(dias===1) return "vence mañana";
  if(dias>1) return `vence en ${dias} días`;
  if(dias===-1) return "venció ayer";
  return `venció hace ${-dias} días`;
}

function leerVencTc(){
  try{
    const o=JSON.parse(localStorage.getItem(VENC_TC_KEY)||"{}");
    return (o && typeof o==="object" && !Array.isArray(o)) ? o : {};
  }catch(e){ return {}; }
}
function guardarVencTc(obj){ return guardarPreferencia(VENC_TC_KEY, JSON.stringify(obj)); }

// Lo guardado de UNA tarjeta, venga como venga: un número es el formato viejo (solo el día de
// vencimiento, de cuando se cargaba con un cuadro de texto). Forma normal:
//   {dia:{cierre, vto}, meses:{"2026-11":{cierre:"2026-11-05", vto:"2026-11-15", pagado:{ARS,USD}}}}
function normalizarTc(v){
  if(typeof v==="number" || typeof v==="string") return {dia:{cierre:null, vto:diaValido(v)}, meses:{}};
  const o=(v && typeof v==="object" && !Array.isArray(v)) ? v : {};
  const dia=(o.dia && typeof o.dia==="object") ? o.dia : {};
  return {dia:{cierre:diaValido(dia.cierre), vto:diaValido(dia.vto)},
          meses:(o.meses && typeof o.meses==="object" && !Array.isArray(o.meses)) ? o.meses : {}};
}

// Las fechas y el estado del resumen de UNA tarjeta en UN mes: lo que se cargó para ese mes y, si
// no hay nada, el día habitual de la tarjeta.
function datosResumenTc(vencTc, tarjeta, ym){
  const t=normalizarTc((vencTc||{})[tarjeta]);
  const mes=t.meses[ym]||{};
  const pag=(mes.pagado && typeof mes.pagado==="object") ? mes.pagado : {};
  const elegir=(explicita, dia)=> fechaValida(explicita) ? explicita : fechaVencimiento(ym, dia);
  return {cierre:elegir(mes.cierre, t.dia.cierre), vto:elegir(mes.vto, t.dia.vto),
          pagado:{ARS:!!pag.ARS, USD:!!pag.USD},
          pagadoCon:{ARS:(pag.ARS && pag.ARS.mov) || null, USD:(pag.USD && pag.USD.mov) || null},   // el gasto que lo pagó, si se vinculó uno
          habitual:t.dia};
}

// Copia del objeto guardado con lo de una tarjeta ya cambiado y sin restos vacíos. Las dos
// funciones de abajo no tocan el original (son puras): quien llama decide si lo guarda.
function _conTarjeta(vencTc, tarjeta, cambiar){
  const nuevo=JSON.parse(JSON.stringify(vencTc||{}));
  const t=normalizarTc(nuevo[tarjeta]);
  cambiar(t);
  Object.keys(t.meses).forEach(ym=>{ if(!Object.keys(t.meses[ym]||{}).length) delete t.meses[ym]; });
  if(t.dia.cierre===null && t.dia.vto===null && !Object.keys(t.meses).length) delete nuevo[tarjeta];
  else nuevo[tarjeta]=t;
  return nuevo;
}

// Guarda las fechas de cierre y de vencimiento de UN mes (una fecha vacía o inválida la quita).
// Con `repetir`, el día de cada una pasa a ser el habitual de la tarjeta para los meses sin carga.
function conFechasResumen(vencTc, tarjeta, ym, {cierre, vto, repetir}){
  return _conTarjeta(vencTc, tarjeta, t=>{
    const mes={...(t.meses[ym]||{})};
    if(fechaValida(cierre)) mes.cierre=cierre; else delete mes.cierre;
    if(fechaValida(vto)) mes.vto=vto; else delete mes.vto;
    t.meses[ym]=mes;
    if(repetir){
      if(fechaValida(cierre)) t.dia.cierre=Number(cierre.slice(8));
      if(fechaValida(vto)) t.dia.vto=Number(vto.slice(8));
    }
  });
}

// Marca (o desmarca) como pagado el resumen de una tarjeta, en una moneda, en un mes.
// Con `movId` queda vinculado al gasto que ya cargaste como pago: es solo una referencia, no toca ese movimiento.
function conResumenPagado(vencTc, tarjeta, ym, moneda, valor, movId){
  return _conTarjeta(vencTc, tarjeta, t=>{
    const mes={...(t.meses[ym]||{})};
    const pag={...(mes.pagado||{})};
    if(valor) pag[monedaTc(moneda)]=movId ? {mov:movId} : true; else delete pag[monedaTc(moneda)];
    if(Object.keys(pag).length) mes.pagado=pag; else delete mes.pagado;
    t.meses[ym]=mes;
  });
}

// Lo que vence pronto o venció hace poco y sigue sin pagar, lo más urgente primero.
// `lista` es `movs`; `vencTc` lo guardado por tarjeta (leerVencTc). Función pura salvo
// getMesMov/getTcMovsEnMes, que leen los datos globales.
// Cada ítem: {tipo, nombre, fecha, dias, monto, moneda, ym} + {tarjeta} o {id} según el tipo, para
// poder marcarlo pagado desde la franja.
function proximosVencimientos(hoyISO, lista, vencTc, ventana, mesesAdelante, vencidosDias){
  const hoyYM=String(hoyISO).slice(0,7);
  const tope=ventana===undefined ? leerDiasAviso() : ventana;
  const meses=[addMonths(hoyYM,-1), hoyYM];
  for(let i=1;i<=(mesesAdelante===undefined?1:mesesAdelante);i++) meses.push(addMonths(hoyYM,i));
  // `todos` trae también lo ya pagado: sirve para saber cuál es el último mes vencido de cada ítem.
  const todos=[];
  const agregar=(v, pagado)=>{ v.pagado=pagado; todos.push(v); };
  meses.forEach(ym=>{
    resumenesDelMes(ym, lista).forEach(r=>{
      const d=datosResumenTc(vencTc, r.tarjeta, ym);
      if(!d.vto) return;
      // pagado: lo marcaste, o los pagos ligados lo cubren
      agregar({tipo:"tarjeta", nombre:r.tarjeta||"Tarjeta", tarjeta:r.tarjeta, ym, fecha:d.vto,
               dias:diasEntre(hoyISO,d.vto), monto:r.resta, moneda:r.moneda}, resumenMarcadoPagado(d, r.moneda, lista) || r.resta<=0);
    });
    // Un gasto frecuente de tarjeta con su propio día de vencimiento (además del resumen de la tarjeta).
    getTcMovsEnMes(ym).forEach(m=>{
      if(!m.frecuente) return;
      const fecha=fechaVencimiento(ym, m.diaVto);
      if(!fecha) return;
      agregar({tipo:"frecuenteTc", nombre:`${m.desc||"Gasto frecuente"}${m.tarjeta?` (${m.tarjeta})`:""}`, id:m.id, ym, fecha,
               dias:diasEntre(hoyISO,fecha), monto:m.importe||0, moneda:monedaTc(m.moneda)}, !!m.pagado);
    });
    getMesMov(ym).forEach(m=>{
      if(!m._isFrecVirtual || m.tipo!=="Gasto") return;   // un ingreso frecuente no vence: se cobra
      const fecha=fechaVencimiento(ym, m.diaVto);
      if(!fecha) return;
      const usd=m.moneda==="USD";
      const nombre=m.subcat && !SUBCAT_SIN_VALOR.includes(m.subcat) ? m.subcat : (m.cat||"Gasto frecuente");
      agregar({tipo:"frecuente", nombre, id:m.id, ym, fecha, dias:diasEntre(hoyISO,fecha),
               monto:usd?(m.importeOrig||0):(m.importe||0), moneda:usd?"USD":"ARS"}, !!m.pagado);
    });
  });
  const largo=vencidosDias>VENC_VENCIDOS_DIAS;
  // En la vista larga, de un mismo ítem solo cuenta su mes más reciente que ya llegó a su fecha: si ese ya está pagado (o es más nuevo), los
  // anteriores sin tildar seguro se pagaron y nadie los marcó. Un frecuente sin tildar no puede dar un aviso por cada mes.
  const llave=v=>v.tipo+"|"+(v.tarjeta!==undefined?v.tarjeta+"|"+v.moneda:v.id);
  const ultimo={};
  if(largo) todos.forEach(v=>{ if(v.dias<=0){ const k=llave(v); if(!ultimo[k]||v.ym>ultimo[k]) ultimo[k]=v.ym; } });
  const maxVencido=vencidosDias||VENC_VENCIDOS_DIAS;
  return todos
    .filter(v=>!v.pagado && v.dias<=tope && v.dias>=-maxVencido && !(largo && v.dias<0 && ultimo[llave(v)]!==v.ym))
    .map(v=>{ const {pagado, ...resto}=v; return resto; })
    .sort((a,b)=>a.dias-b.dias || a.nombre.localeCompare(b.nombre));
}

// Lo que ya venció y sigue sin marcarse como pagado (hasta VENC_VENCIDOS_DIAS), el más atrasado primero.
const vencidosSinPagar=(hoyISO, lista, vencTc)=>proximosVencimientos(hoyISO, lista, vencTc, -1, 0, VENC_VENCIDOS_LARGO);

// "Visa (venció hace 3 días), Alquiler (venció ayer)": para el aviso de vencidos.
const textoVencidos=(items, max)=>{
  const lim=max||4;
  const t=items.slice(0,lim).map(v=>`${v.nombre} (${textoVencimiento(v.dias)})`).join(", ");
  return items.length>lim ? `${t} y ${items.length-lim} más` : t;
};

// Al abrir la app: si hay vencimientos que pasaron sin marcarse como pagados, avisa (una vez por día).
// Devuelve cuántos avisó (0 si no había, ya avisó hoy, o hay otro diálogo abierto).
async function avisarVencidosSinPagar(){
  const hoy=hoyLocal();
  if(localStorage.getItem(VENC_AVISO_HOY_KEY)===hoy) return 0;
  const dlg=document.getElementById("modal-dialogo");
  if(dlg && dlg.classList.contains("open")) return 0;
  const venc=vencidosSinPagar(hoy, movs, leerVencTc());
  if(!venc.length) return 0;
  guardarPreferencia(VENC_AVISO_HOY_KEY, hoy);
  const ver=await mostrarConfirm(
    `${venc.length===1?"Hay 1 vencimiento":`Hay ${venc.length} vencimientos`} que ya pasó y sigue sin marcarse como pagado: ${textoVencidos(venc)}. Si ya lo pagaste, marcalo como pagado y deja de avisar.`,
    {titulo:"⚠️ Vencimientos sin pagar", textoOk:"Ver y marcar", textoCancelar:"Más tarde"});
  if(ver && typeof irAMovimientos==="function") irAMovimientos();
  return venc.length;
}

// Marca/desmarca como pagado UN mes de un gasto frecuente de tarjeta (solo el aviso de su vencimiento:
// no toca el resumen de la tarjeta ni el balance).
function toggleTcFrecPagado(id, ym){
  const t=tcs.find(x=>x.id===id && x.frecuente);
  if(!t) return;
  if(!t.pagos) t.pagos={};
  t.pagos[ym]=!t.pagos[ym];
  save();
  if(typeof actualizarFilaFrecPagado==="function") actualizarFilaFrecPagado(id, ym, !!t.pagos[ym], true);   // la fila de Movimientos, en el lugar
  pintarFranjaVencimientos();
  if(typeof renderTarjetas==="function" && document.getElementById("page-tc")?.classList.contains("active")) renderTarjetas();
}

function montoVenc(v){ return v.moneda==="USD" ? `USD ${fmtNum2(v.monto)}` : fmtS(v.monto); }

// La franja de Movimientos muestra los primeros vencimientos; "y N más" los despliega todos.
let vencFranjaAbierta=false;
function alternarVencFranja(){
  vencFranjaAbierta=!vencFranjaAbierta;
  if(typeof pintarFranjaVencimientos==="function") pintarFranjaVencimientos();
}
// Las líneas de la franja de Movimientos: "Visa vence mañana · resta $140.000", cada una con su
// botón para marcarla pagada si ya lo hiciste.
// `abierta`: muestra todos los vencimientos; si no, los primeros y un "y N más" que los despliega.
function vencimientosFranjaHTML(items, max, abierta){
  if(!items.length) return "";
  const vencidos=items.filter(v=>v.dias<0).length;
  const lim=abierta ? items.length : Math.max(max||3, vencidos);   // los vencidos sin pagar se muestran todos, no se esconden en "y N más"
  const filas=items.slice(0,lim).map(v=>{
    const color=v.dias<0 ? "var(--danger)" : v.dias<=1 ? "var(--warning)" : "var(--muted)";
    const accion=v.tipo==="tarjeta" ? `abrirPagoTc(${attrJS(v.tarjeta||"")},${attrJS(v.ym)},${attrJS(v.moneda)})`
      : v.tipo==="frecuenteTc" ? `toggleTcFrecPagado(${Number(v.id)},${attrJS(v.ym)})`
      : `toggleFrecPagado(${Number(v.id)},${attrJS(v.ym)})`;
    return `<div class="venc-fila${v.dias<0?" venc-vencida":""}"><span class="venc-nombre">${v.tipo==="tarjeta"?"💳":"🔁"} ${escapeHtml(v.nombre)}</span>
      <span class="venc-txt" style="color:${color}">${textoVencimiento(v.dias)}${v.tipo==="tarjeta"?" · resta":" ·"} <strong>${montoVenc(v)}</strong></span>
      <button type="button" class="venc-ok" aria-label="Marcar ${escapeHtml(v.nombre)} como pagado" onclick="${accion}">✓ Pagado</button></div>`;
  }).join("");
  const mas=items.length>lim ? `<button type="button" class="venc-mas" aria-expanded="false" onclick="alternarVencFranja()">y ${items.length-lim} más ›</button>`
    : abierta && items.length>Math.max(max||3, vencidos) ? `<button type="button" class="venc-mas" aria-expanded="true" onclick="alternarVencFranja()">Ver menos ‹</button>` : "";
  const titulo=vencidos ? `⚠️ ${vencidos===1?"1 vencimiento sin pagar":`${vencidos} vencimientos sin pagar`}` : "🗓 Vencimientos";
  return `<div class="venc-franja${vencidos?" venc-con-vencidos":""}"><div class="venc-titulo">${titulo}</div>${filas}${mas}</div>`;
}

// ── Vencimientos al calendario del teléfono (.ics) ──
// Una app web no puede avisar con la app cerrada, pero el calendario sí. Cada vencimiento sale como
// un evento de día completo con un recordatorio a las 9:00, `diasAviso` días antes. El UID es estable
// (mismo vencimiento = mismo UID), así que importar el archivo otra vez actualiza en vez de duplicar.
function icsEscapar(t){
  return String(t==null?"":t).replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");
}
// Las líneas de un .ics no pasan de 75 bytes: las largas se parten con CRLF + un espacio.
function icsPlegar(linea){
  const enc=new TextEncoder();
  let out="", actual="", bytes=0;
  for(const ch of linea){
    const n=enc.encode(ch).length;
    if(bytes+n>73){ out+=actual+"\r\n "; actual=""; bytes=1; }
    actual+=ch; bytes+=n;
  }
  return out+actual;
}
function icsDia(iso){ return String(iso).slice(0,10).replace(/-/g,""); }
function icsDiaSiguiente(iso){
  const [y,m,d]=String(iso).slice(0,10).split("-").map(Number);
  return icsDia(new Date(Date.UTC(y,m-1,d+1)).toISOString());
}
function nombreGastoFrecuente(m){
  return m.subcat && !SUBCAT_SIN_VALOR.includes(m.subcat) ? m.subcat : (m.cat||"Gasto frecuente");
}
function icsSlug(t){ return String(t==null?"":t).replace(/[^A-Za-z0-9_-]+/g,"_"); }

// "Todos los meses el día `dia`". Del 29 al 31 hay meses que no lo tienen: la regla toma el último día
// entre el 28 y el `dia`, que es lo mismo que hace fechaVencimiento() (un 31 en febrero cae el 28).
// Sin fecha de fin: se repite hasta que el usuario borre el evento de su calendario.
function reglaMensual(dia){
  const d=diaValido(dia);
  if(d===null) return null;
  if(d<=28) return `RRULE:FREQ=MONTHLY;BYMONTHDAY=${d}`;
  const dias=[]; for(let i=28;i<=d;i++) dias.push(i);
  return `RRULE:FREQ=MONTHLY;BYMONTHDAY=${dias.join(",")};BYSETPOS=-1`;
}

// Qué se manda al calendario. Cada elemento: {uid, titulo, descripcion, inicio, rrule}:
//  · cada gasto frecuente con día de vencimiento (de gastos o de tarjeta): UN evento mensual que se
//    repite sin fin;
//  · cada tarjeta con día de vencimiento habitual: también un evento mensual;
//  · los resúmenes con una fecha cargada distinta de la habitual (o de una tarjeta sin día habitual),
//    que sin pagar y de los próximos 3 meses: eventos sueltos.
// Un gasto que ya se dio de baja (mes de fin pasado) no se agrega. El UID no cambia nunca, así que
// volver a mandar el archivo actualiza los eventos en vez de duplicarlos.
// "Recordatorios sin detalle": los eventos del calendario (Google y .ics) no llevan nombres ni montos, solo "Vence un gasto fijo".
// Es para quien comparte el calendario o el celular con otra persona. Adentro de la app todo se ve igual.
const CAL_GENERICO_KEY="fcalgenerico";
function recordatoriosGenericos(){ try{ return localStorage.getItem(CAL_GENERICO_KEY)==="1"; }catch(e){ return false; } }
// Pura. El mismo evento (mismo día y misma repetición) con un texto que no dice qué ni cuánto.
function eventoSinDetalle(e){
  const tarjeta=/^enola-(tarjeta|resumen)-/.test(String(e.uid||""));
  return {...e, titulo: tarjeta ? "💳 Vence una tarjeta" : "🔁 Vence un gasto fijo", descripcion:"Abrí Enola para ver cuál y cuánto."};
}

function eventosParaCalendario(hoyISO, lista, listaTcs, vencTc){
  const hoyYM=String(hoyISO).slice(0,7);
  const out=[];
  const mensual=(uid, titulo, descripcion, mesInicio, dia)=>{
    const ym0=mesInicio && mesInicio>hoyYM ? mesInicio : hoyYM;
    out.push({uid, titulo, descripcion, inicio:fechaVencimiento(ym0, dia), rrule:reglaMensual(dia)});
  };
  (lista||[]).forEach(m=>{
    if(m.tipo!=="Gasto" || !m.frecuente || !m.mesInicio) return;
    const dia=diaValido(m.diaVto);
    if(dia===null || (m.mesFin && m.mesFin<hoyYM)) return;
    const monto=getGastoFrecMontoEnMes(m, hoyYM);
    mensual(`enola-gasto-${icsSlug(m.id)}@enola`, `🔁 ${nombreGastoFrecuente(m)} vence`,
      `Gasto frecuente · ${m.moneda==="USD" ? `USD ${fmtNum2(monto)}` : fmtS(monto)} este mes. Cargado en Enola; si ya lo pagaste, ignoralo.`,
      m.mesInicio, dia);
  });
  (listaTcs||[]).forEach(t=>{
    if(!t.frecuente || !t.mesInicio) return;
    const dia=diaValido(t.diaVto);
    if(dia===null || (t.mesFin && t.mesFin<hoyYM)) return;
    const monto=getMontoEnMes(t, hoyYM);
    mensual(`enola-tc-${icsSlug(t.id)}@enola`, `🔁 ${t.desc||"Gasto frecuente"} vence`,
      `Con ${getTarjetaEnMes(t,hoyYM)||"tarjeta"} · ${t.moneda==="USD" ? `USD ${fmtNum2(monto)}` : fmtS(monto)} este mes. Cargado en Enola; si ya lo pagaste, ignoralo.`,
      t.mesInicio, dia);
  });
  Object.keys(vencTc||{}).forEach(nombre=>{
    const dia=normalizarTc(vencTc[nombre]).dia.vto;
    if(dia===null) return;
    mensual(`enola-tarjeta-${icsSlug(nombre)}@enola`, `💳 ${nombre||"Tarjeta"} vence`,
      "Vencimiento del resumen de la tarjeta, cargado en Enola. Si ya lo pagaste, ignoralo.", hoyYM, dia);
  });
  proximosVencimientos(hoyISO, lista, vencTc, 120, 3).filter(v=>v.tipo==="tarjeta" && v.dias>=0).forEach(v=>{
    const habitual=normalizarTc((vencTc||{})[v.tarjeta]).dia.vto;
    if(habitual!==null && fechaVencimiento(v.ym, habitual)===v.fecha) return;   // ya lo cubre el evento mensual
    out.push({uid:`enola-resumen-${icsSlug(v.tarjeta)}-${v.moneda}-${v.fecha}@enola`, titulo:`💳 ${v.nombre} vence`,
      descripcion:`Resumen de la tarjeta · resta ${montoVenc(v)}. Cargado en Enola; si ya lo pagaste, ignoralo.`,
      inicio:v.fecha, rrule:null});
  });
  return recordatoriosGenericos() ? out.map(eventoSinDetalle) : out;
}

// `ahora` solo existe para que los tests puedan fijar el sello de tiempo.
function generarICS(eventos, diasAviso, ahora){
  const stamp=(ahora||new Date()).toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  const n=Number.isInteger(diasAviso)&&diasAviso>=0 ? diasAviso : VENC_AVISO_DEFECTO;
  // Recordatorio a las 9:00: el evento empieza a las 0:00 del día, así que "N días antes a las 9"
  // son N-1 días y 15 horas antes de esa hora; el mismo día es 9 horas después del comienzo.
  const trigger=n===0 ? "TRIGGER;RELATED=START:PT9H" : `TRIGGER:-P${n-1}DT15H`;
  const lineas=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Enola//Vencimientos//ES","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:Vencimientos Enola"];
  (eventos||[]).forEach(e=>{
    lineas.push("BEGIN:VEVENT",
      `UID:${e.uid}`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDia(e.inicio)}`, `DTEND;VALUE=DATE:${icsDiaSiguiente(e.inicio)}`);
    if(e.rrule) lineas.push(e.rrule);
    lineas.push(`SUMMARY:${icsEscapar(e.titulo)}`,
      `DESCRIPTION:${icsEscapar(e.descripcion)}`,
      "TRANSP:TRANSPARENT", "CLASS:PRIVATE",
      "BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${icsEscapar(e.titulo)}`, trigger, "END:VALARM",
      "END:VEVENT");
  });
  lineas.push("END:VCALENDAR");
  return lineas.map(icsPlegar).join("\r\n")+"\r\n";
}

// Un evento de PRUEBA para ver cómo llega la alerta sin esperar a un vencimiento real: empieza en
// `enMinutos` minutos y avisa 5 minutos antes (o al empezar, si falta menos). La hora va "flotante"
// (sin zona): el calendario la toma como hora local del celular. El UID es único cada vez, así que
// la prueba no pisa a la anterior ni a los vencimientos reales.
function generarICSPrueba(ahora, enMinutos){
  const min=enMinutos===undefined ? 10 : Math.max(enMinutos,0);
  const ini=new Date((ahora||new Date()).getTime() + min*60000);
  const fin=new Date(ini.getTime() + 15*60000);
  const p2=n=>String(n).padStart(2,"0");
  const local=d=>`${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
  const sello=(ahora||new Date()).toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  const antes=Math.min(5, min);
  const titulo="🔔 Prueba de aviso de Enola";
  const lineas=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Enola//Prueba//ES","CALSCALE:GREGORIAN","METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:enola-prueba-${sello}-${ini.getTime()}@enola`, `DTSTAMP:${sello}`,
    `DTSTART:${local(ini)}`, `DTEND:${local(fin)}`,
    `SUMMARY:${icsEscapar(titulo)}`,
    `DESCRIPTION:${icsEscapar("Así te va a llegar el aviso de un vencimiento. Podés borrar este evento.")}`,
    "BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${icsEscapar(titulo)}`,
    antes===0 ? "TRIGGER;RELATED=START:PT0S" : `TRIGGER:-PT${antes}M`,
    "END:VALARM","END:VEVENT","END:VCALENDAR"];
  return lineas.map(icsPlegar).join("\r\n")+"\r\n";
}

// [AAA tarjetas] Salida del vacío de la pantalla Tarjetas: abre Cargar con el tipo "Tarjeta" ya elegido.
function abrirCargaTarjeta(){
  abrirCarga();
  if(typeof setTipo==="function") setTipo("Tarjeta");
}

// "5 nov": para las fechas de cierre y vencimiento en las filas.
function fmtDiaMes(iso){ return `${Number(String(iso).slice(8,10))} ${abrevMes3(String(iso).slice(0,7)).toLowerCase()}`; }

// ── Hoja para cargar las fechas del resumen con el calendario ──
let fechasTcCtx=null;

function abrirFechasTc(tarjeta, ym){
  fechasTcCtx={tarjeta, ym};
  const d=datosResumenTc(leerVencTc(), tarjeta, ym);
  document.getElementById("fechas-tc-titulo").textContent=`${tarjeta||"Tarjeta"} · resumen de ${mesLbl(ym)}`;
  document.getElementById("fechas-tc-cierre").value=d.cierre||"";
  document.getElementById("fechas-tc-vto").value=d.vto||"";
  document.getElementById("fechas-tc-repetir").checked=false;
  document.getElementById("modal-fechas-tc").classList.add("open");
}
function cerrarFechasTc(){
  document.getElementById("modal-fechas-tc").classList.remove("open");
  fechasTcCtx=null;
}

function guardarFechasTc(){
  const ctx=fechasTcCtx;
  if(!ctx) return;
  const cierre=document.getElementById("fechas-tc-cierre").value;
  const vto=document.getElementById("fechas-tc-vto").value;
  if(cierre && vto && vto<cierre){ showToast("El vencimiento no puede ser antes del cierre"); return; }
  const repetir=document.getElementById("fechas-tc-repetir").checked;
  guardarVencTc(conFechasResumen(leerVencTc(), ctx.tarjeta, ctx.ym, {cierre, vto, repetir}));
  cerrarFechasTc();
  showToast(cierre||vto ? `Fechas guardadas${repetir?" · se repiten los meses siguientes":""} ✓` : "Fechas quitadas");
  renderTarjetas();
  if(typeof pintarFranjaVencimientos==="function") pintarFranjaVencimientos();
}

// ¿Está el resumen marcado como pagado? Si se vinculó a un gasto y ese gasto se borró, la marca ya no vale.
function resumenMarcadoPagado(d, moneda, lista){
  const mon=monedaTc(moneda);
  if(!d.pagado[mon]) return false;
  const id=d.pagadoCon[mon];
  return !id || (lista||[]).some(m=>m.id===id);
}

// Los gastos que pueden ser el pago de este resumen: gastos de "Tarjeta de crédito" en esa moneda, del mes del resumen o del
// siguiente (se paga después de cerrar), que no estén ya vinculados a otro resumen. Primero los que nombran a la tarjeta,
// después los de monto más parecido al resumen. El pago real no siempre coincide con lo cargado (compras que todavía no
// cargaste, intereses, gastos de emisión), por eso se elige a mano en vez de adivinarlo.
const CAT_PAGO_TARJETA="Tarjeta de crédito";
function candidatosPagoTc(lista, vencTc, ym, tarjeta, moneda, total){
  const mon=monedaTc(moneda), nombre=String(tarjeta||"").toLowerCase();
  const usados=new Set();
  Object.values(vencTc||{}).forEach(v=>Object.values(normalizarTc(v).meses).forEach(mes=>{
    ["ARS","USD"].forEach(k=>{ const id=mes.pagado && mes.pagado[k] && mes.pagado[k].mov; if(id) usados.add(id); });
  }));
  const meses=[ym, addMonths(ym,1)];
  const montoDe=m=>mon==="USD" ? (m.importeOrig||0) : (m.importe||0);
  const nombra=m=>!!nombre && `${m.nota||""} ${m.subcat||""}`.toLowerCase().includes(nombre);
  return (lista||[]).filter(m=>esGasto(m) && m.cat===CAT_PAGO_TARJETA && monedaTc(m.moneda)===mon && montoDe(m)>0
      && meses.includes(String(m.fecha||"").slice(0,7)) && !usados.has(m.id))
    .map(m=>({m, nombra:nombra(m), dif:Math.abs(montoDe(m)-(total||0))}))
    .sort((a,b)=>(b.nombra-a.nombra) || a.dif-b.dif || String(b.m.fecha).localeCompare(String(a.m.fecha)))
    .map(x=>x.m);
}

// Marca el resumen como pagado (o lo desmarca). Es solo una marca: no carga ni cambia ningún gasto ni el balance. El pago real
// ya lo cargaste vos como un gasto; con `movId` queda además vinculado a ese gasto.
function marcarPagadoTc(tarjeta, ym, moneda, valor, movId){
  guardarVencTc(conResumenPagado(leerVencTc(), tarjeta, ym, moneda, valor!==false, movId));
  showToast(valor===false ? "Pago desmarcado" : movId ? "✓ Vinculado a tu pago" : "✓ Marcado como pagado");
  renderTarjetas();
  if(typeof pintarFranjaVencimientos==="function") pintarFranjaVencimientos();
}

// ── Hoja "Pagar resumen": carga sola el pago, con la pregunta de los gastos administrativos ──
// Es como cargar a mano el "Pago total" de la tarjeta: sin gastos administrativos el gasto es el monto del resumen; con ellos, el
// resumen más los gastos, en un solo movimiento. La hoja muestra solo lo esencial (monto, gastos administrativos y el botón con el
// total); fecha, cuenta y "sale de mis ahorros" quedan resumidos en una línea que se abre con "Cambiar". En dólares sale por defecto
// del fondo en USD.
let pagoTcCtx=null;
const fmtPagoTc=(v,usd)=>usd ? `USD ${fmtNum2(v)}` : fmtS(v);
// Pura. La cuenta de la que sale el pago: el banco que le asignaste a la tarjeta (Mastercard → Galicia); si no tiene, la del último pago
// que cargaste de esa tarjeta; si tampoco, la que más usan sus compras. Solo vale si existe entre tus cuentas; "" si no hay ninguna.
function cuentaParaPagoTc(tarjeta, lista, tcsLista, bancos, cuentas){
  const nombre=tarjeta||"", norm=c=>String(c||"").trim().toLowerCase();
  const ok=c=>(cuentas||[]).find(k=>norm(k)===norm(c))||"";
  const banco=ok((bancos||{})[nombre]); if(banco) return banco;
  const pagos=(lista||[]).filter(m=>esPagoTarjeta(m) && (m.pagoTarjeta.tarjeta||"")===nombre && ok(m.cuenta)).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  if(pagos.length) return ok(pagos[0].cuenta);
  const usos={}; (tcsLista||[]).filter(t=>(t.tarjeta||"")===nombre && ok(t.cuenta)).forEach(t=>{ const c=ok(t.cuenta); usos[c]=(usos[c]||0)+1; });
  const top=Object.entries(usos).sort((a,b)=>b[1]-a[1])[0];
  return top ? top[0] : "";
}
function abrirPagoTc(tarjeta, ym, moneda){
  if(!document.getElementById("modal-pago-tc")) return;
  const r=resumenTarjetaMes(ym, tarjeta, moneda, movs), usd=r.moneda==="USD", $=id=>document.getElementById(id);
  pagoTcCtx={ym, tarjeta:r.tarjeta, moneda:r.moneda, admin:false};
  $("pago-tc-titulo").textContent=`${r.tarjeta||"Tarjeta"}${usd?" · dólares":""} · ${mesLbl(ym)}`;
  // Los impuestos que se leyeron del resumen ya vienen puestos, si no los pagaste antes.
  const b=bancoDelResumen(r.tarjeta, ym, r.moneda), cargosB=b && b.cargos>0 && !r.pagos.some(p=>p.pagoTarjeta.gastosAdmin>0) ? b.cargos : 0;
  $("pago-tc-sub").textContent=[r.pagado>0 ? `Resumen ${fmtPagoTc(r.total,usd)} · ya pagaste ${fmtPagoTc(r.pagado,usd)}` : "", b && b.total!==undefined && !(r.pagado>0) ? `El banco dice ${fmtPagoTc(b.total,usd)}` : ""].filter(Boolean).join(" · ");
  ["pago-tc-prefix","pago-tc-prefix-adm"].forEach(id=>{
    const pre=$(id); pre.textContent=usd?"USD":"$"; pre.parentElement.classList.toggle("amount-wrap-usd", usd);   // más lugar para "USD"
  });
  $("pago-tc-monto").value=r.resta>0 ? r.resta : r.total;
  $("pago-tc-adm").value="";
  $("pago-tc-adm-chk").checked=false;
  $("pago-tc-fecha").value=hoyLocal();
  $("pago-tc-ahorro").checked=usd;
  $("pago-tc-ahorro-txt").textContent=usd ? "💸 Sale de mi fondo en dólares" : "💸 Sale de mis ahorros";
  const cuentas=getCuentas();
  $("pago-tc-cuenta").innerHTML=cuentas.map(c=>`<option>${escapeHtml(c)}</option>`).join("");
  const sugerida=cuentaParaPagoTc(r.tarjeta, movs, tcs, leerBancosTc(), cuentas);
  if(sugerida) $("pago-tc-cuenta").value=sugerida;
  $("pago-tc-det").style.display="none"; $("pago-tc-det-btn").setAttribute("aria-expanded","false");
  pagoTcAdmin(cargosB>0);
  if(cargosB>0){ $("pago-tc-adm").value=cargosB; pagoTcActualizarTotal(); }
  $("modal-pago-tc").classList.add("open");
}
function cerrarPagoTc(){
  const m=document.getElementById("modal-pago-tc"); if(m) m.classList.remove("open");
  pagoTcCtx=null;
}
// ¿Tiene gastos administrativos? Con el interruptor encendido aparece el campo y el botón suma los dos montos.
function pagoTcAdmin(si){
  if(pagoTcCtx) pagoTcCtx.admin=!!si;
  document.getElementById("pago-tc-adm-chk").checked=!!si;
  document.getElementById("pago-tc-adm-wrap").style.display=si?"":"none";
  if(!si) document.getElementById("pago-tc-adm").value="";
  pagoTcActualizarTotal();
}
// Abre o cierra fecha, cuenta y "sale de mis ahorros".
function pagoTcDetalles(){
  const d=document.getElementById("pago-tc-det"), btn=document.getElementById("pago-tc-det-btn"), abrir=d.style.display==="none";
  d.style.display=abrir?"":"none"; btn.setAttribute("aria-expanded", String(abrir));
  document.getElementById("pago-tc-det-ir").textContent=abrir?"Listo ▴":"Cambiar ▾";
}
function pagoTcMontos(){
  const num=id=>Math.max(parseFloat(document.getElementById(id).value)||0,0);
  const base=num("pago-tc-monto"), adm=pagoTcCtx && pagoTcCtx.admin ? num("pago-tc-adm") : 0;
  return {base, adm, total:Math.round((base+adm)*100)/100};
}
// El total va en el botón de pagar, y la línea de abajo resume cuándo y de dónde sale.
function pagoTcActualizarTotal(){
  const btn=document.getElementById("pago-tc-guardar"); if(!btn || !pagoTcCtx) return;
  const usd=pagoTcCtx.moneda==="USD", {total}=pagoTcMontos();
  btn.textContent=`Pagar ${fmtPagoTc(total,usd)}`;
  const fecha=document.getElementById("pago-tc-fecha").value, cuenta=document.getElementById("pago-tc-cuenta").value;
  const partes=[fecha===hoyLocal() ? "Hoy" : fecha ? fmtDiaMes(fecha) : "Sin fecha", cuenta||"Sin cuenta"];
  if(document.getElementById("pago-tc-ahorro").checked) partes.push(usd ? "del fondo USD" : "de tus ahorros");
  document.getElementById("pago-tc-det-txt").textContent=partes.join(" · ");
}
function guardarPagoTc(){
  const ctx=pagoTcCtx; if(!ctx) return;
  const {base, adm}=pagoTcMontos(), fecha=document.getElementById("pago-tc-fecha").value;
  if(base<=0){ showToast("Ingresá el monto del resumen"); return; }
  if(ctx.admin && !(adm>0)){ showToast("Ingresá los gastos administrativos, o apagá el interruptor"); return; }
  if(!fecha){ showToast("Poné la fecha del pago"); return; }
  const usaAhorro=document.getElementById("pago-tc-ahorro").checked;
  const mov=crearPagoTarjeta({ym:ctx.ym, tarjeta:ctx.tarjeta, moneda:ctx.moneda, monto:base, gastosAdmin:adm, fecha, usaAhorro, cuenta:document.getElementById("pago-tc-cuenta").value});
  if(!mov){ showToast("No pude registrar el pago"); return; }
  movs.unshift(mov);
  // Queda vinculado al resumen, así "Gastos administrativos de las tarjetas" lo cuenta como cualquier otro pago vinculado.
  guardarVencTc(conResumenPagado(leerVencTc(), ctx.tarjeta, ctx.ym, ctx.moneda, true, mov.id));
  save();
  vibrar([15,50,15]);
  cerrarPagoTc();
  showToast(`Pago registrado${usaAhorro?" · del fondo de ahorro":""} ✓`);
  renderTarjetas();
  if(typeof renderMovs==="function") renderMovs();
  if(typeof renderAhorro==="function") renderAhorro();
  if(typeof pintarFranjaVencimientos==="function") pintarFranjaVencimientos();
}
// "Ya lo cargué yo": cierra esta hoja y abre la de vincular un gasto ya cargado.
function pagoTcYaCargado(){
  const c=pagoTcCtx; if(!c) return;
  cerrarPagoTc();
  abrirVincularPagoTc(c.tarjeta, c.ym, c.moneda);
}

// ── Hoja "¿Cómo lo pagaste?": vincular el gasto que ya cargaste, o solo marcarlo ──
let vincularPagoCtx=null;
function vincularPagoTcHTML(ctx, lista, vencTc){
  const r=resumenTarjetaMes(ctx.ym, ctx.tarjeta, ctx.moneda, lista);
  const cands=candidatosPagoTc(lista, vencTc, ctx.ym, ctx.tarjeta, ctx.moneda, r.total);
  const usd=monedaTc(ctx.moneda)==="USD";
  const montoDe=m=>usd ? (m.importeOrig||0) : (m.importe||0);
  const filas=cands.slice(0,8).map(m=>`<button type="button" class="vinc-pago-op" onclick="elegirVincularPagoTc(${Number(m.id)})">
      <span class="vinc-pago-t"><strong>${escapeHtml(fmtDiaMes(m.fecha))}</strong> · ${escapeHtml(m.subcat||"Pago")}${m.nota?` · ${escapeHtml(m.nota)}`:""}</span>
      <span class="vinc-pago-m">${fmt(montoDe(m),usd?"USD":"ARS")}</span>
      ${m.cuenta?`<span class="vinc-pago-c">${escapeHtml(m.cuenta)}</span>`:""}</button>`).join("");
  return {
    titulo:`${ctx.tarjeta||"Tarjeta"}${usd?" (USD)":""} · resumen de ${mesLbl(ctx.ym)}`,
    cuerpo:(cands.length
      ? `<p class="txt-sm" style="margin:0 0 8px">¿Cuál de tus gastos fue el pago de este resumen?</p>${filas}`
      : `<p class="txt-sm txt-muted" style="margin:0 0 8px">No encontré un gasto de "${CAT_PAGO_TARJETA}" de ${mesLbl(ctx.ym)} o ${mesLbl(addMonths(ctx.ym,1))} para vincular.</p>`)
      + `<button type="button" class="vinc-pago-op vinc-pago-solo" onclick="elegirVincularPagoTc(0)"><span class="vinc-pago-t">Solo marcarlo como pagado</span></button>
         <p class="txt-xs txt-muted" style="margin:8px 0 0;line-height:1.45">En los dos casos <strong>no se carga ningún gasto y tu balance no cambia</strong>: es solo una marca para que deje de avisarte.</p>`,
    cantidad:cands.length};
}
function abrirVincularPagoTc(tarjeta, ym, moneda){
  vincularPagoCtx={tarjeta, ym, moneda};
  const h=vincularPagoTcHTML(vincularPagoCtx, movs, leerVencTc());
  document.getElementById("vinc-pago-titulo").textContent=h.titulo;
  document.getElementById("vinc-pago-cuerpo").innerHTML=h.cuerpo;
  document.getElementById("modal-vincular-pago").classList.add("open");
}
function cerrarVincularPagoTc(){
  const m=document.getElementById("modal-vincular-pago");
  if(m) m.classList.remove("open");
  vincularPagoCtx=null;
}
// movId 0 = solo marcarlo.
function elegirVincularPagoTc(movId){
  const c=vincularPagoCtx;
  if(!c) return;
  cerrarVincularPagoTc();
  marcarPagadoTc(c.tarjeta, c.ym, c.moneda, true, movId||undefined);
}

// ═══════════════════════════════════════════
// CUOTAS PENDIENTES POR MES
// ═══════════════════════════════════════════
// Una caja por mes con lo que queda por pagar, desde el mes que estás mirando hacia adelante.
// Al tocar una caja se abre abajo el desglose de las compras que arman ese monto.
// Antes esto era un mini-recuadro fijo de 3 meses dentro de la card de balance, sin desglose.

// Hasta dónde proyectar. El horizonte lo marca la última cuota de las compras en cuotas: un
// gasto frecuente sin fecha de fin seguiría para siempre, así que no puede definir el límite
// (sí aparece DENTRO de los meses proyectados, porque también lo vas a pagar).
// El tope de 24 meses es una red por si quedara una compra con un plazo disparatado.
function horizonteCuotas(desde){
  let ultimo=desde;
  tcs.forEach(t=>{
    if(t.frecuente) return;
    const fin=addMonths(t.mesInicio, (t.cuotasTotal||1)-1);
    if(fin>ultimo) ultimo=fin;
  });
  let meses=0, ym=desde;
  while(ym<ultimo && meses<24){ ym=addMonths(ym,1); meses++; }
  return meses;
}

// Devuelve [{ym, movs, totalARS, totalUSD}] de los meses que tienen algo por pagar.
function mesesConCuotasPendientes(desde){
  const out=[];
  const cantidad=horizonteCuotas(desde);
  for(let i=0;i<=cantidad;i++){
    const ym=addMonths(desde,i);
    const movs=getTcMovsEnMes(ym);
    if(!movs.length) continue;
    const enARS=movs.filter(m=>m.moneda!=="USD");
    const enUSD=movs.filter(m=>m.moneda==="USD");
    out.push({
      ym, movs,
      totalARS: totalAPagarTc(enARS),
      totalUSD: totalAPagarTc(enUSD, true),
      // Alguna de las compras de este mes no tiene un monto usable: el total de abajo es una
      // suma parcial, no el total del mes.
      incompleto: movs.some(m=>numeroRoto(m.importe))
    });
  }
  return out;
}

// ═══════════════════════════════════════════
// LÍNEA DE TIEMPO DE MESES (pestaña Tarjetas)
// ═══════════════════════════════════════════
// Reemplaza la franja .month-nav y la proyección futura que tenía "Cuotas pendientes" (una
// caja por mes, tocar para desglosar): ahora cualquier mes de la tira —pasado, presente o
// futuro— se selecciona tocándolo (ver irAMesTc), y el desglose de cualquier mes se ve
// simplemente parado en él, en Balance del mes y Compras de este mes.

// Rango a dibujar: arranca 2 meses antes de currentYM() y llega hasta el último mes de
// horizonteCuotas; si navegaste con las flechas más allá de ese rango, se estira para incluir
// mesTc (igual que decía el handoff).
function rangoTcTimeline(){
  const hoy=currentYM();
  let desde=addMonths(hoy,-2);
  let hasta=addMonths(hoy, horizonteCuotas(hoy));
  if(mesTc<desde) desde=mesTc;
  if(mesTc>hasta) hasta=mesTc;
  return {desde,hasta};
}

function abrevMes3(ym){
  return MESES[parseInt(ym.split("-")[1])-1].slice(0,3);
}

function renderTcTimeline(){
  const el=document.getElementById("tc-timeline");
  if(!el) return;
  const {desde,hasta}=rangoTcTimeline();
  const hoyYM=currentYM();
  const datos=[];
  for(let ym=desde; ym<=hasta; ym=addMonths(ym,1)){
    const movs=getTcMovsEnMes(ym);
    datos.push({
      ym,
      ars: totalAPagarTc(movs),
      usd: movs.some(m=>m.moneda==="USD"),
      incompleto: movs.some(m=>numeroRoto(m.importe))
    });
  }
  // La altura de la barra se calcula solo con ARS (el punto USD es un indicador aparte).
  const max=Math.max(1, ...datos.map(d=>d.ars||0));
  el.innerHTML=datos.map(d=>{
    const sel=d.ym===mesTc, pasado=d.ym<hoyYM;
    const alto=Math.max(4, Math.round((d.ars||0)/max*62));
    const barColor = sel ? "var(--warning)" : pasado ? "var(--border)" : "color-mix(in srgb,var(--warning) 32%,var(--surface))";
    const trama = d.incompleto ? ";background-image:repeating-linear-gradient(45deg,rgba(0,0,0,.2) 0 3px,transparent 3px 6px)" : "";
    const colBg = sel ? "var(--warning-light)" : "transparent";
    const lblStyle = sel ? "color:var(--warning);font-weight:700" : "";
    const totalTxt = (d.incompleto ? "monto incompleto" : fmtTotal(d.ars)) + (d.usd ? ", incluye USD" : "");
    return `<button type="button" class="tc-col" data-t="${pasado?"pasado":d.ym===hoyYM?"actual":"futuro"}" style="background:${colBg}" aria-pressed="${sel}"
        aria-label="${escapeHtml(mesLbl(d.ym))}: ${escapeHtml(totalTxt)}" onclick="irAMesTc(${attrJS(d.ym)})">
      ${d.usd?'<span class="tc-col-usd"></span>':""}
      <span class="tc-col-bar" style="height:${alto}px;background:${barColor}${trama}"></span>
      <span class="tc-col-lbl" style="${lblStyle}">${abrevMes3(d.ym)}<br>'${d.ym.slice(2,4)}</span>
    </button>`;
  }).join("");
  // Scroll manual a la columna seleccionada (scrollIntoView también movería la página entera).
  const colSel=el.querySelector('.tc-col[aria-pressed="true"]');
  if(colSel) el.scrollLeft = colSel.offsetLeft - 60;
}

// Única otra forma de cambiar mesTc además de cambiarMesTc(delta): tocar una columna de la
// línea de tiempo salta directo a ese mes en vez de sumar de a uno, y anima en la dirección
// real del salto (no siempre "hacia adelante").
function irAMesTc(ym){
  if(ym===mesTc) return;
  const signo = ym>mesTc ? 1 : -1;
  mesTc=ym;
  renderTarjetas();
  animarCambioDeMes(signo, document.getElementById("tc-balance"), document.getElementById("tc-pendientes"));
}

// ═══════════════════════════════════════════
// COMPRAS DE ESTE MES (#tc-pendientes)
// ═══════════════════════════════════════════
// Antes esta card proyectaba los meses SIGUIENTES (una caja por mes, tocar para desglosar);
// esa navegación ahora vive en la línea de tiempo. Acá se ve el detalle del mes seleccionado
// —cada compra con su avance, tocable para editarla— más una línea de cierre con lo que queda
// después de este mes.
function renderTcPendientes(){
  const el=document.getElementById("tc-pendientes");
  if(!el) return;

  const movsMes=getTcMovsEnMes(mesTc);
  const ars=movsMes.filter(m=>m.moneda!=="USD").sort((a,b)=>b.importe-a.importe);
  const usd=movsMes.filter(m=>m.moneda==="USD").sort((a,b)=>b.importe-a.importe);
  const ordenado=[...ars, ...usd];
  const bancosTc=leerBancosTc();

  let html="";
  if(!ordenado.length){
    // [AAA tarjetas] Vacío con guía y salida (antes: "Sin gastos en …" suelto dentro de una tarjeta).
    html+=`<div class="empty tc-vacio"><div class="empty-icon" aria-hidden="true">💳</div>
      <div class="empty-titulo">Sin compras con tarjeta en ${escapeHtml(mesLbl(mesTc))}</div>
      <div class="empty-guia">Las compras en cuotas y los gastos fijos que cargues con tarjeta aparecen acá, mes a mes.</div>
      <button type="button" class="btn-primary empty-cta" onclick="abrirCargaTarjeta()">Cargar una compra con tarjeta</button></div>`;
  } else {
    html+=`<div class="seccion-label tc-sec-label">Compras de este mes</div>`;
    // Tocar la fila abre el mismo modal de edición que usa Movimientos: hoy esta pantalla no
    // tenía ningún acceso para corregir una compra con tarjeta.
    html+=`<div class="card tc-lista">`+ordenado.map((m,i)=>{
      const icon=getIcon(m.cat,"💳");
      const unaSola=m.beneficio && m.cuotasTotal===1, tag=m.frecuente?"🔁 Mensual fijo":(m.beneficio?"🎁 Beneficio":"")+(unaSola?"":`${m.beneficio?" · ":""}Cuota ${m.nCuota} de ${m.cuotasTotal}`);
      const barra=m.frecuente||unaSola?"":`<div class="tc-row-progreso" role="img" aria-label="Cuota ${m.nCuota} de ${m.cuotasTotal}"><div class="tc-row-progreso-fill" style="width:${Math.max(0,Math.round(m.nCuota/m.cuotasTotal*100))}%"></div></div>`;
      const monto=m.beneficio?`−${m.moneda==="USD"?`USD ${fmtNum2(-m.importe)}`:fmtS(-m.importe)}`:m.moneda==="USD"?`USD ${fmtNum2(m.importe||0)}`:fmtS(m.importe);
      const restantes=m.cuotasTotal-m.nCuota;
      const finYm=addMonths(mesTc,restantes);
      const fechaVto=m.frecuente ? fechaVencimiento(mesTc, m.diaVto) : null;
      const finTxt=m.frecuente ? (fechaVto ? (m.pagado?"✓ pagado":`vence ${fmtDiaMes(fechaVto)}`) : "")
                               : unaSola ? "resta del resumen" : (restantes<=0?"última cuota":`termina ${abrevMes3(finYm).toLowerCase()} ${finYm.slice(2,4)}`);
      return `<div class="tc-row" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}" onclick="openEditTcModal(${m.id},${attrJS(mesTc)})">
        <div class="tc-row-icon">${icon}</div>
        <div class="tc-row-mid">
          <div class="tc-row-desc">${escapeHtml(m.desc||"")}</div>
          <div class="tc-row-sub"><span>${tarjetaConBancoHTML(m.tarjeta, bancosTc)} · ${tag}</span></div>${barra}
        </div>
        <div class="tc-row-right">
          <div class="tc-row-monto${m.beneficio?" benef":""}">${monto}</div>
          ${finTxt?`<div class="tc-row-fin">${finTxt}</div>`:""}
        </div>
      </div>`;
    }).join("")+`</div>`;
  }

  // Línea de cierre: lo que queda por pagar DESPUÉS de este mes (que ya está detallado arriba).
  // mesesConCuotasPendientes sigue siendo inclusiva del mes que se le pasa, sin cambios.
  const meses=mesesConCuotasPendientes(addMonths(mesTc,1));
  if(!meses.length){
    if(ordenado.length) html+=`<div class="tc-cierre">No quedan cuotas después de este mes.</div>`;
  } else if(meses.some(m=>m.incompleto)){
    html+=`<div class="tc-cierre">Hay una compra sin monto, así que el total no se puede calcular. Está en el aviso del Dashboard.</div>`;
  } else {
    const totalARS=meses.reduce((s,m)=>s+m.totalARS,0);
    const totalUSD=meses.reduce((s,m)=>s+m.totalUSD,0);
    const ultimo=meses[meses.length-1].ym;
    html+=`<div class="tc-cierre">Después de ${escapeHtml(mesLbl(mesTc))} quedan <strong style="color:var(--warning)">${fmtTotal(totalARS)}</strong>${totalUSD>0?` + <strong style="color:var(--accent)">USD ${fmtNum2(totalUSD)}</strong>`:""} en ${meses.length} ${meses.length===1?"mes":"meses"}. La última cuota es en ${escapeHtml(mesLbl(ultimo))}.</div>`;
  }
  el.innerHTML=html;
}

// ═══════════════════════════════════════════
// TARJETAS
// ═══════════════════════════════════════════
// Vista de las barras de "Balance del mes": por tarjeta o por categoría, nunca las dos juntas
// (antes se mostraban siempre las dos, una debajo de la otra). Se recuerda entre sesiones
// porque es una preferencia de visualización, no un filtro de datos — igual idea que tcMesAbierto
// antes, pero persistida.
let tcVistaBarras = (function(){
  try{ return localStorage.getItem("enola-tc-vista")==="categoria" ? "categoria" : "tarjeta"; }
  catch(e){ return "tarjeta"; }
})();
function setTcVistaBarras(v){
  tcVistaBarras = v;
  try{ localStorage.setItem("enola-tc-vista", v); }catch(e){}
  renderTarjetas();
}

// Una fila de "Por tarjeta"/"Por categoría": nombre+monto arriba, pista de progreso debajo.
function filaBarraTc(nombreHtml, moneda, val, max){
  const fmt=moneda==="USD"?`USD ${fmtNum2(val)}`:fmtS(val);
  const badge=moneda==="USD"?` <span class="badge badge-accent">USD</span>`:"";
  const pct=Math.max(0, Math.round(val/max*100));
  return `<div class="tc-bar-row">
    <div class="tc-bar-top"><span>${nombreHtml}${badge}</span><span>${fmt}</span></div>
    <div class="tc-bar-track"><div class="tc-bar-fill" style="width:${pct}%"></div></div>
  </div>`;
}

function cambiarMesTc(delta){
  mesTc = addMonths(mesTc, delta);
  renderTarjetas();
  animarCambioDeMes(delta, document.getElementById("tc-balance"), document.getElementById("tc-pendientes"));
}

function renderTarjetas(){
  const ymSel = mesTc;
  const hoyYM = currentYM();
  document.getElementById("tc-mes-label").textContent=mesLbl(ymSel);

  renderTcTimeline();

  // ── BALANCE DEL MES SELECCIONADO ──
  const movsMes = getTcMovsEnMes(ymSel);
  const totalDe=usd=>movsMes.some(m=>(m.moneda==="USD")===usd && numeroRoto(m.importe)) ? NaN : totalAPagarTc(movsMes, usd);   // con una compra sin monto se ve «—», no un total de menos
  const totalMesARS = totalDe(false), totalMesUSD = totalDe(true);
  const cantidadMes = movsMes.length;
  const nFrec = movsMes.filter(m=>m.frecuente).length;
  const benefMes = movsMes.filter(m=>m.beneficio);
  const nCuotas = cantidadMes - nFrec - benefMes.length;
  // Subtotales por tarjeta (Visa, Master, etc.) y por categoría del mes — separados por
  // moneda, porque pesos y dólares no se suman entre sí.
  const porTarjeta = {};
  const porCategoria = {};
  movsMes.forEach(m=>{
    const moneda=m.moneda||"ARS";
    const key=`${m.tarjeta}|${moneda}`;
    porTarjeta[key] = (porTarjeta[key]||0) + m.importe;
    const cat=m.cat||"Sin categoría";
    const keyCat=`${cat}|${moneda}`;
    porCategoria[keyCat] = (porCategoria[keyCat]||0) + m.importe;
  });

  const balanceEl=document.getElementById("tc-balance");
  if(balanceEl){
    const esMesActual = ymSel===hoyYM;
    let subtitulo;
    if(!cantidadMes){
      subtitulo="Sin gastos con tarjeta";
    } else {
      const partes=[];
      if(totalMesUSD>0) partes.push(`+ USD ${fmtNum2(totalMesUSD)}`);
      if(nCuotas>0) partes.push(`${nCuotas} en cuotas`);
      if(nFrec>0) partes.push(`${nFrec} fijos`);
      const bARS=-benefMes.filter(m=>m.moneda!=="USD").reduce((s,m)=>s+m.importe,0), bUSD=-benefMes.filter(m=>m.moneda==="USD").reduce((s,m)=>s+m.importe,0);
      if(benefMes.length) partes.push(`🎁 ya descontados ${[bARS?fmtTotal(bARS):"", bUSD?`USD ${fmtNum2(bUSD)}`:""].filter(Boolean).join(" + ")} de beneficios`);
      subtitulo=partes.join(" · ");
    }
    // [AAA tarjetas] El total es la cifra protagonista: --n (largo del texto final) la achica sola si no entra (ver .tc-hero-monto).
    let html=`<div class="tc-hero">
      <div class="seccion-label">${esMesActual?"A pagar este mes":"A pagar en "+escapeHtml(mesLbl(ymSel))}</div>
      <div class="tc-hero-monto" style="--n:${fmtTotal(totalMesARS).length}" data-animar="${totalMesARS}">${fmtTotal(0)}</div>
      <div class="tc-hero-sub">${escapeHtml(subtitulo)}</div>
    </div>`;

    if(cantidadMes>0){
      // Selector Por tarjeta/Por categoría: reusa .seg-filter de Movimientos (mismo aspecto;
      // el handoff pide 14px de margen arriba en vez de 16px, diferencia mínima que no
      // justifica una clase aparte).
      html+=`<div class="seg-filter tc-seg">
        <button class="seg-btn${tcVistaBarras==="tarjeta"?" active":""}" onclick="setTcVistaBarras('tarjeta')">Por tarjeta</button>
        <button class="seg-btn${tcVistaBarras==="categoria"?" active":""}" onclick="setTcVistaBarras('categoria')">Por categoría</button>
      </div>`;

      const vistaCategoria=tcVistaBarras==="categoria";
      const entries=Object.entries(vistaCategoria?porCategoria:porTarjeta).sort((a,b)=>b[1]-a[1]);
      // Un solo máximo para las dos monedas hacía que, con un gasto en USD, su barra quedara
      // invisible al lado de las de pesos: cada moneda se escala contra su propio máximo.
      const maxPorMoneda={};
      entries.forEach(([key,val])=>{
        const moneda=key.slice(key.lastIndexOf("|")+1);
        maxPorMoneda[moneda]=Math.max(maxPorMoneda[moneda]||0, val);
      });
      html+=`<div class="tc-bars">`+entries.map(([key,val])=>{
        const sep=key.lastIndexOf("|");
        const nombre=key.slice(0,sep), moneda=key.slice(sep+1);
        const icono=vistaCategoria?getIcon(nombre,"💳"):"💳";
        return filaBarraTc(`${icono} ${vistaCategoria?escapeHtml(nombre):tarjetaConBancoHTML(nombre)}`, moneda, val, maxPorMoneda[moneda]||1);
      }).join("")+`</div>`;
      html+=resumenesTcHTML(ymSel)+cargosTarjetaHTML(ymSel);
    }

    balanceEl.innerHTML=html;
    animarNumerosDe(balanceEl);
  }

  renderTcPendientes();
}

// ── Resúmenes del mes: fechas de cierre y vencimiento, y si ya lo pagaste ──
// "Pagar" carga el pago como un gasto común (con la pregunta de los gastos administrativos, porque lo que
// pagás no siempre coincide con el resumen) o, si ya lo cargaste vos, lo vincula. La app avisa antes de que venza.
function resumenesTcHTML(ym){
  const rs=resumenesDelMes(ym, movs);
  if(!rs.length) return "";
  const fmt=(v,mon)=>mon==="USD"?`USD ${fmtNum2(v)}`:fmtS(v);
  const vencTc=leerVencTc(), hoy=hoyLocal(), bancosTc=leerBancosTc();
  return `<div class="tc-res"><div class="tc-res-titulo">Resumen de ${escapeHtml(mesLbl(ym))}</div>`+rs.map(r=>{
    const d=datosResumenTc(vencTc, r.tarjeta, ym);
    const badge=r.moneda==="USD"?` <span class="badge badge-accent">USD</span>`:"";
    const pagadoManual=resumenMarcadoPagado(d, r.moneda, movs);
    const movPago=d.pagadoCon[r.moneda] ? movs.find(m=>m.id===d.pagadoCon[r.moneda]) : null;
    const pagadoLigado=r.total>0 && r.resta===0;          // pagos cargados con la versión anterior
    const pagado=pagadoManual||pagadoLigado;
    const cargosB=(bancoDelResumen(r.tarjeta, ym, r.moneda)||{}).cargos||0, aFavor=r.total+cargosB<=0 && getTcMovsEnMes(ym).some(m=>m.beneficio && (m.tarjeta||"")===r.tarjeta && monedaTc(m.moneda)===r.moneda);   // los beneficios cubren todo el resumen

    // Las fechas, tocables para cambiarlas. Sin ninguna se ofrece cargarlas: es lo que enciende
    // los avisos de Movimientos y el Dashboard. El color urge solo si todavía falta pagar.
    const partes=[];
    if(d.cierre) partes.push(`Cierre ${fmtDiaMes(d.cierre)}`);
    let color="var(--muted)";
    if(d.vto){
      const dias=diasEntre(hoy, d.vto);
      if(!pagado) color=dias<0?"var(--danger)":dias<=1?"var(--warning)":"var(--muted)";
      partes.push(`Vence ${fmtDiaMes(d.vto)}${pagado?"":` (${textoDias(dias)})`}`);
    }
    const fechas=`<button type="button" class="tc-res-link tc-res-fechas" style="color:${color}" onclick="abrirFechasTc(${attrJS(r.tarjeta)},${attrJS(ym)})">📅 ${partes.length?escapeHtml(partes.join(" · "))+"\u00a0✎":"Cargar cierre y vencimiento"}</button>`;

    const args=`${attrJS(r.tarjeta)},${attrJS(ym)},${attrJS(r.moneda)}`;
    let sub, right;
    if(pagadoManual){
      sub=`<div class="tc-res-sub ok">✓ Pagado${movPago?` con tu gasto del ${escapeHtml(fmtDiaMes(movPago.fecha))} (${fmt(r.moneda==="USD"?(movPago.importeOrig||0):(movPago.importe||0), r.moneda)})`:""}</div>${movPago?diferenciaPagoTcHTML(r, movPago):""}`;
      right=movPago && esPagoTarjeta(movPago)
        ? `<button type="button" class="tc-res-btn tc-res-btn-sec" onclick="deshacerPagoTc(${attrJS(ym)},${attrJS(r.tarjeta)},${attrJS(r.moneda)})">Deshacer</button>`
        : `<button type="button" class="tc-res-btn tc-res-btn-sec" onclick="marcarPagadoTc(${args},false)">Deshacer</button>`;
    } else if(pagadoLigado){
      sub=`<div class="tc-res-sub ok">✓ Pagado ${fmt(r.pagado,r.moneda)}</div>`;
      right=`<button type="button" class="tc-res-btn tc-res-btn-sec" onclick="deshacerPagoTc(${attrJS(ym)},${attrJS(r.tarjeta)},${attrJS(r.moneda)})">Deshacer</button>`;
    } else if(aFavor){
      sub=`<div class="tc-res-sub ok">🎁 ${r.total<0?"Saldo a favor":"Los beneficios lo cubren"}: no hay nada que pagar</div>`; right="";
    } else {
      sub=`<div class="tc-res-sub">${r.pagado>0?`Pagaste ${fmt(r.pagado,r.moneda)} · resta <strong>${fmt(r.resta,r.moneda)}</strong>`:"Sin pagar"}</div>`;
      right=`<button type="button" class="tc-res-btn" onclick="abrirPagoTc(${args})">Pagar</button>`;
    }
    return `<div class="tc-res-row">
      <div class="tc-res-mid"><div class="tc-res-name">💳 ${tarjetaConBancoHTML(r.tarjeta, bancosTc)}${badge}</div>${sub}${pagado ? "" : bancoEnTarjetasHTML(r)}${fechas}</div>
      <div class="tc-res-right"><div class="tc-res-monto">${fmt(r.total,r.moneda)}</div>${right}</div>
    </div>`;
  }).join("")+`</div>`;
}

// Lo que pagaste de más (o de menos) respecto de las compras cargadas del resumen son los GASTOS ADMINISTRATIVOS de la
// tarjeta (intereses, comisiones, impuestos, seguros). Ya están dentro del pago que cargaste como gasto, así que el balance
// los cuenta: acá solo se muestran. Con menos de $1 de diferencia no dice nada.
function diferenciaPagoTcHTML(r, movPago){
  const pagado=r.moneda==="USD" ? (movPago.importeOrig||0) : (movPago.importe||0);
  const dif=Math.round((pagado-r.total)*100)/100;
  if(Math.abs(dif)<1) return "";
  return `<div class="tc-res-sub">${dif>0 ? `Gastos administrativos de la tarjeta: <strong>${fmt(dif,r.moneda)}</strong>` : `Pagaste ${fmt(-dif,r.moneda)} menos que las compras cargadas (bonificación o pago parcial).`}</div>`;
}

// ── Gastos administrativos de la tarjeta, mes a mes ──
// Solo de los resúmenes cuyo pago vinculaste (ver "Marcar pagado"): ahí se sabe cuánto pagaste de verdad.
// cargo = pagado − compras cargadas; pct = cargo sobre las compras.
function cargosDeTarjetaMes(ym, lista, vencTc){
  const r2=x=>Math.round(x*100)/100;
  return resumenesDelMes(ym, lista).map(r=>{
    const d=datosResumenTc(vencTc, r.tarjeta, ym);
    const id=d.pagadoCon[r.moneda];
    const mov=id && d.pagado[r.moneda] ? (lista||[]).find(m=>m.id===id) : null;
    if(!mov) return null;
    const pagado=r.moneda==="USD" ? (mov.importeOrig||0) : (mov.importe||0);
    return {ym, tarjeta:r.tarjeta, moneda:r.moneda, compras:r.total, pagado:r2(pagado), cargo:r2(pagado-r.total),
            pct:r.total>0 ? r2((pagado-r.total)/r.total*100) : 0};
  }).filter(Boolean);
}
// Los meses de `anio` ("2026") hasta `hastaYM`, solo los que tienen algún resumen vinculado:
// [{ym, items, ARS, USD}] con el total de cargos por moneda.
function cargosDeTarjetaAnio(anio, hastaYM, lista, vencTc){
  const out=[];
  for(let i=1;i<=12;i++){
    const ym=`${anio}-${String(i).padStart(2,"0")}`;
    if(ym>hastaYM) break;
    const items=cargosDeTarjetaMes(ym, lista, vencTc);
    if(!items.length) continue;
    const tot={ARS:0, USD:0};
    items.forEach(x=>{ tot[x.moneda]=Math.round((tot[x.moneda]+x.cargo)*100)/100; });
    out.push({ym, items, ARS:tot.ARS, USD:tot.USD});
  }
  return out;
}
// Los gastos administrativos van en un desplegable (cerrado al abrir) para no ocupar la pantalla: el título lleva el total del año y se recuerda si lo dejaste abierto.
let cargosTcAbierto=false;
function cargosEnDesplegable(resumen, cuerpo){
  return `<details class="tc-res tc-cargos" ${cargosTcAbierto?"open":""} ontoggle="cargosTcAbierto=this.open"><summary class="tc-cargos-sum"><span class="tc-res-titulo" style="padding:0">Gastos administrativos de las tarjetas</span>${resumen?`<span class="tc-cargos-tot">${resumen}</span>`:""}<span class="tc-cargos-flecha" aria-hidden="true">›</span></summary><div class="tc-cargos-cuerpo">${cuerpo}</div></details>`;
}
function cargosTarjetaHTML(ymSel){
  const lista=cargosDeTarjetaAnio(String(ymSel).slice(0,4), ymSel, movs, leerVencTc());
  const bancos=leerBancosTc();
  const fmtC=(v,mon)=>mon==="USD"?`USD ${fmtNum2(v)}`:fmtS(v);
  if(!lista.length) return cargosEnDesplegable("",`<p class="tc-res-sub tc-res-nota">Intereses, comisiones e impuestos que la tarjeta suma a tus compras. Se calculan al marcar un resumen como pagado y vincular el gasto con el que lo pagaste: la diferencia entre lo que pagaste y las compras cargadas.</p>`);
  const totARS=lista.reduce((s,x)=>s+x.ARS,0), totUSD=lista.reduce((s,x)=>s+x.USD,0);
  const totTxt=[totARS?fmtC(totARS,"ARS"):"", totUSD?fmtC(totUSD,"USD"):""].filter(Boolean).join(" + ") || fmtC(0,"ARS");
  const filas=lista.slice().reverse().map(x=>`<div class="tc-cargo-mes"><div class="tc-cargo-cab"><span>${escapeHtml(mesLbl(x.ym))}</span><strong>${[x.ARS?fmtC(x.ARS,"ARS"):"", x.USD?fmtC(x.USD,"USD"):""].filter(Boolean).join(" + ")||fmtC(0,"ARS")}</strong></div>`
    +x.items.map(i=>`<div class="tc-cargo-det"><span>${tarjetaConBancoHTML(i.tarjeta, bancos)}${i.moneda==="USD"?" (USD)":""}</span><span>${i.cargo>=0?fmtC(i.cargo,i.moneda):`−${fmtC(-i.cargo,i.moneda)}`}${i.compras>0?` · ${i.pct>0?"+":""}${String(i.pct).replace(".",",")}%`:""}</span></div>`).join("")+`</div>`).join("");
  return cargosEnDesplegable(`En ${escapeHtml(String(ymSel).slice(0,4))}: ${totTxt}`,`${filas}
    <p class="tc-res-sub tc-res-nota">Ya están dentro de los pagos de tarjeta que cargaste como gasto: acá solo se muestran. Solo cuentan los resúmenes con el pago vinculado.</p>`);
}

// Borra los pagos que la app cargó para un resumen ("Pagar"): son gastos comunes, así que también salen de Movimientos.
async function deshacerPagoTc(ym, tarjeta, moneda){
  const r=resumenTarjetaMes(ym, tarjeta, moneda, movs);
  if(!r.pagos.length) return;
  const fmt=v=>r.moneda==="USD"?`USD ${fmtNum2(v)}`:fmtS(v);
  if(!await mostrarConfirm(`Se borra${r.pagos.length>1?`n ${r.pagos.length} pagos`:" el pago"} de ${fmt(r.pagado)} de este resumen. El gasto también sale de Movimientos.`,
    {titulo:"Deshacer pago", textoOk:"Deshacer"})) return;
  const ids=new Set(r.pagos.map(p=>p.id));
  movs=movs.filter(m=>!ids.has(m.id));
  save();
  showToast("Pago deshecho");
  renderTarjetas();
  renderMovs();
  renderAhorro();
  if(typeof pintarFranjaVencimientos==="function") pintarFranjaVencimientos();
}

// ═══════════════════════════════════════════
// INVERSIONES (pestaña dedicada)
// ═══════════════════════════════════════════
function cambiarMesInv(delta){
  const hoyYM=currentYM();
  const nuevo=addMonths(mesInv, delta);
  if(nuevo>hoyYM) return; // no se puede ir al futuro (mismo criterio que Dashboard/Tarjetas)
  mesInv=nuevo;
  renderInv();
  const panelId = invVista==="cart" ? "inv-cartera" : invVista==="evo" ? "inv-evo-panel" : "inv-movs";
  animarCambioDeMes(delta, document.getElementById("inv-summary"), document.getElementById(panelId));
}

// Helper: detecta si una operación de inversión es SALIDA DEL PORTFOLIO
// (rescates/ventas/cupones que retornan cash al bolsillo del usuario).
// Suscripciones, compras y colocadas son ENTRADAS al portfolio (sale cash del bolsillo).
function isInvSalida(m){
  const txt=(m.subcat||"").toLowerCase()+" "+(m.cat||"").toLowerCase();
  return /rescate|venta|amortizaci|cup[oó]n|dividendo|rendimiento|tomada/.test(txt);
}

// ═══════════════════════════════════════════
// DUPLICADOS EN INVERSIONES
// ═══════════════════════════════════════════
// Se ofrecen para borrar solo los EXACTOS: mismo ticker, misma fecha, misma categoría y
// subcategoría, y el mismo importe (en pesos y en dólares, redondeado al centavo). Con esas
// cinco cosas iguales a la vez, la chance de que sean dos operaciones reales y distintas es
// prácticamente cero — nadie compra el mismo ticker, el mismo día, por el mismo monto exacto,
// dos veces. Es el patrón que deja cargar a mano algo que en realidad ya estaba importado, o
// importar el mismo archivo dos veces con un importador que no lo reconoce.
function claveInvExacta(m){
  return [m.ticker||"", String(m.fecha||"").slice(0,10), m.cat||"", m.subcat||"",
          Math.round((m.importe||0)*100), Math.round((m.importeUSD||0)*100)].join("|");
}

// Grupos de 2 o más movimientos de inversión que comparten esa clave. Cada grupo va ordenado
// por id (más viejo primero), para que "cuál se queda" sea siempre el mismo sin importar en
// qué orden estén guardados en `movs`.
function duplicadosExactosInversion(lista){
  const porClave={};
  (lista||[]).filter(m=>m && m.tipo==="Inversion").forEach(m=>{
    const k=claveInvExacta(m);
    (porClave[k]=porClave[k]||[]).push(m);
  });
  return Object.values(porClave)
    .filter(g=>g.length>1)
    .map(g=>g.slice().sort((a,b)=>(a.id||0)-(b.id||0)));
}

// Pares que se PARECEN pero no son iguales: mismo ticker, fecha a pocos días y monto a menos
// de 2% de diferencia. A propósito NO se ofrecen para borrar solos —el bruto y el neto de un
// broker pueden diferir un poco, y dos operaciones reales pueden coincidir de casualidad—,
// pero vale la pena que el usuario los mire con sus propios ojos.
const INV_SIM_DIAS=3, INV_SIM_PCT=0.02;
function montoDeInversion(m){
  return (m.importeUSD||0)>0 ? m.importeUSD : (m.importe||0);
}
function similaresInversion(lista){
  const invs=(lista||[]).filter(m=>m && m.tipo==="Inversion");
  const yaExactos=new Set();
  duplicadosExactosInversion(lista).forEach(g=>g.forEach(m=>yaExactos.add(m.id)));
  const out=[];
  for(let i=0;i<invs.length;i++){
    for(let j=i+1;j<invs.length;j++){
      const a=invs[i], b=invs[j];
      if(yaExactos.has(a.id) && yaExactos.has(b.id)) continue;   // ya van en el otro grupo
      if((a.ticker||"")!==(b.ticker||"")) continue;
      const dias=Math.abs(Date.parse(String(a.fecha||"").slice(0,10)) - Date.parse(String(b.fecha||"").slice(0,10)))/86400000;
      if(!(dias>=0 && dias<=INV_SIM_DIAS)) continue;
      const montoA=montoDeInversion(a), montoB=montoDeInversion(b);
      if(!montoA || !montoB) continue;
      const rel=Math.abs(montoA-montoB)/Math.max(Math.abs(montoA), Math.abs(montoB));
      if(rel>INV_SIM_PCT) continue;
      out.push([a,b]);
    }
  }
  return out;
}

// ═══════════════════════════════════════════
// DUPLICADOS EXACTOS: GASTOS E INGRESOS
// ═══════════════════════════════════════════
// Mismo criterio que arriba, aplicado al resto de los movimientos: un doble toque en
// "Guardar" —el freno de guardar() en form-cargar.js no existía hasta que se detectaron estos
// duplicados en Inversiones— crea el mismo duplicado exacto sea cual sea el tipo. La clave es
// exactamente lo que arma guardar() a partir del formulario (tipo, fecha, categoría,
// subcategoría, cuenta, moneda, importe en las dos monedas y la nota): dos toques sobre el
// mismo clic leen el mismo formulario y arman la clave idéntica.
//
// A propósito NO hay una versión "similares" para Gasto/Ingreso como la de Inversiones: dos
// compras de un monto parecido en la misma categoría y en días cercanos son moneda corriente
// en la vida real (dos changos de supermercado, por ejemplo), y avisar de esos pares sería
// puro ruido. Con Inversiones alcanzaba con el ticker para que la sugerencia significara algo;
// acá no hay un dato equivalente que reduzca tanto el universo.
function claveGastoIngresoExacta(m){
  return ["mov", m.tipo, String(m.fecha||"").slice(0,10), m.cat||"", m.subcat||"",
          m.cuenta||"", m.moneda||"", Math.round((m.importe||0)*100),
          Math.round((m.importeOrig||0)*100), (m.nota||"").trim()].join("|");
}

function duplicadosExactosGastoIngreso(lista){
  const porClave={};
  (lista||[]).filter(m=>m && (m.tipo==="Gasto"||m.tipo==="Ingreso")).forEach(m=>{
    const k=claveGastoIngresoExacta(m);
    (porClave[k]=porClave[k]||[]).push(m);
  });
  return Object.values(porClave)
    .filter(g=>g.length>1)
    .map(g=>g.slice().sort((a,b)=>(a.id||0)-(b.id||0)));
}

// Signo desde la perspectiva del PORTFOLIO (qué tan invertido estás).
// Suscripción=+1 (más portfolio), rescate=-1 (menos portfolio).
function invSigno(m){
  return isInvSalida(m) ? -1 : 1;
}
// Signo desde la perspectiva del CASH FLOW (efecto en tu bolsillo).
// Suscripción=-1 (sale cash), rescate=+1 (entra cash).
// Es exactamente el opuesto de invSigno.
function invSignoCash(m){
  return isInvSalida(m) ? 1 : -1;
}
// Suma neta del portfolio (lo que está invertido)
function sumInvNeto(arr){
  return arr.reduce((s,m)=>s+(m.importe||0)*invSigno(m),0);
}
function sumInvNetoUSD(arr){
  return arr.reduce((s,m)=>s+(m.importeUSD||0)*invSigno(m),0);
}
// Suma de impacto en cash flow (entra/sale del bolsillo)
function sumInvCash(arr){
  return arr.reduce((s,m)=>s+(m.importe||0)*invSignoCash(m),0);
}

// Selector Este mes/Cartera/Evolución (persistido, mismo patrón que tcVistaBarras)
let invVista=(function(){
  try{ const v=localStorage.getItem("enola-inv-vista"); return (v==="cart"||v==="evo")?v:"mes"; }
  catch(e){ return "mes"; }
})();
function setInvVista(v){
  invVista=v;
  try{ localStorage.setItem("enola-inv-vista", v); }catch(e){}
  renderInv();
}

// Helpers de formato propios de Inversiones (perspectiva cartera, nunca se suma ARS con USD)
function fmtUsdInv(n){ return "USD "+Math.abs(n||0).toLocaleString("es-AR",{maximumFractionDigits:2}); }
function fmtInvNeto(n){ return (n<0?"−":"+")+fmtTotal(Math.abs(n)); }
function fmtInvNetoUsd(n){ return (n<0?"−":"+")+fmtUsdInv(n); }
function fdInv(f){ f=String(f||""); return f.length<10 ? "" : Number(f.slice(8,10))+"/"+f.slice(5,7); }
function fdyInv(f){ f=String(f||""); return f.length<10 ? "" : Number(f.slice(8,10))+"/"+f.slice(5,7)+"/"+f.slice(2,4); }
// "COMPRA"/"COLOCADA" para lo que entra al portfolio, "COBRO" para lo que sale (perspectiva cartera)
function invBadgeTxt(m){
  if(isInvSalida(m)) return "COBRO";
  return /^colocada/i.test(m.subcat||"") ? "COLOCADA" : "COMPRA";
}
// Entra: monto sin signo en --text. Sale: monto con "+" en --success (perspectiva cartera)
function invMontoTxt(m){
  const sale=isInvSalida(m);
  const txt=(m.importeUSD||0)>0 ? fmtUsdInv(m.importeUSD) : fmtS(m.importe||0);
  return sale ? "+"+txt : txt;
}

// Gesto de swipe en las filas de "Este mes" (izquierda revela Editar, derecha revela Eliminar):
// versión liviana del patrón <tx-item>/_attachSwipe de Movimientos, sin custom element, porque
// acá alcanza con conectar el gesto sobre filas que ya se pintaron en HTML.
function attachInvSwipe(container){
  if(!container) return;
  container.querySelectorAll(".inv-swipe").forEach(wrap=>{
    const id=parseInt(wrap.dataset.id,10);
    const content=wrap.querySelector(".inv-row-content");
    const bgLeft=wrap.querySelector(".tx-swipe-bg-left");
    const bgRight=wrap.querySelector(".tx-swipe-bg-right");
    if(!content||!bgLeft||!bgRight) return;
    const REVEAL=78, SLOP=12;
    let openState=0, startX=0, startY=0, dx=0, dragging=false, locked=null;
    const mover=x=>{ content.style.transform=`translateX(${x}px)`; };
    const cerrar=()=>{ content.style.transition="transform .18s ease"; mover(0); openState=0; };
    bgLeft.addEventListener("click", ()=>{ cerrar(); openEditModal(id); });
    bgRight.addEventListener("click", e=>{ borrarMovInv(id, e.currentTarget); });
    content.addEventListener("touchstart", e=>{
      startX=e.touches[0].clientX; startY=e.touches[0].clientY;
      dragging=true; locked=null; content.style.transition="none";
    }, {passive:true});
    content.addEventListener("touchmove", e=>{
      if(!dragging) return;
      const touch=e.touches[0];
      const rawDx=touch.clientX-startX, rawDy=touch.clientY-startY;
      if(locked===null){
        if(Math.abs(rawDx)<SLOP && Math.abs(rawDy)<SLOP) return;
        locked = Math.abs(rawDx)>Math.abs(rawDy) ? "h" : "v";
      }
      if(locked==="v") return;
      dx=rawDx+(openState*REVEAL);
      dx=Math.max(-REVEAL, Math.min(REVEAL, dx));
      mover(dx);
    }, {passive:true});
    const onEnd=()=>{
      if(!dragging) return;
      dragging=false;
      content.style.transition="transform .18s ease";
      if(locked==="h"){
        if(dx<=-REVEAL*0.75){ mover(-REVEAL); openState=-1; }
        else if(dx>=REVEAL*0.75){ mover(REVEAL); openState=1; }
        else { mover(openState*REVEAL); }
      }
      dx=0; locked=null;
    };
    content.addEventListener("touchend", onEnd);
    content.addEventListener("touchcancel", onEnd);
    // [AAA inversiones] Tocar la fila cerrada abre el editor (igual que en Movimientos: antes solo se podía editar deslizando, y con
    // teclado o lector de pantalla no había forma; Enter/Espacio llegan como click por el listener de teclado de render-comun.js); si está abierta por el swipe, el toque la cierra.
    content.addEventListener("click", e=>{
      if(openState!==0){ e.stopPropagation(); e.preventDefault(); cerrar(); return; }
      openEditModal(id);
    }, true);

  });
}

function renderInv(){
  const ymSel=mesInv;
  const hoyYM=currentYM();
  document.getElementById("inv-mes-label").textContent=mesLbl(ymSel);
  // [AAA inversiones] En el mes actual la flecha › se deshabilita de verdad (disabled + aria-disabled) y el CSS la esconde sin mover
  // el rótulo (antes: color --border a 1,24:1 y se anunciaba como activa).
  const nextBtn=document.getElementById("inv-mes-next");
  if(nextBtn){ const tope=ymSel>=hoyYM; nextBtn.disabled=tope; nextBtn.setAttribute("aria-disabled", tope?"true":"false"); }

  ["mes","cart","evo"].forEach(v=>{
    const btn=document.getElementById("inv-tab-"+v);
    if(btn) btn.classList.toggle("active", invVista===v);
  });
  const panelMes=document.getElementById("inv-movs");
  const panelCart=document.getElementById("inv-cartera");
  const panelEvo=document.getElementById("inv-evo-panel");
  if(panelMes) panelMes.style.display = invVista==="mes" ? "" : "none";
  if(panelCart) panelCart.style.display = invVista==="cart" ? "" : "none";
  if(panelEvo) panelEvo.style.display = invVista==="evo" ? "" : "none";

  // Movimientos de inversión del mes seleccionado (orden fecha desc)
  const invsMes=movs.filter(m=>m.tipo==="Inversion" && String(m.fecha||"").slice(0,7)===ymSel)
    .sort((a,b)=>(b.fecha||"").localeCompare(a.fecha||""));

  renderInvSummary(ymSel, invsMes);
  renderInvMovs(invsMes, ymSel);
  renderInvCartera();
  renderInvHistorico();
}

// [AAA inversiones] Estado vacío con título, guía y una salida (antes: una línea suelta, sin qué hacer). Reusa .empty de Movimientos.
function invVacioHTML(icono, titulo, guia, conBoton){
  return `<div class="empty"><div class="empty-icon" aria-hidden="true">${icono}</div><div class="empty-titulo">${titulo}</div>${guia?`<div class="empty-guia">${guia}</div>`:""}${conBoton?`<button type="button" class="btn-primary empty-cta" onclick="abrirCargaInversion()">Cargar una inversión</button>`:""}</div>`;
}
// Abre Cargar ya en el tipo Inversión (la salida de los vacíos).
function abrirCargaInversion(){
  abrirCarga();
  setTipo("Inversion");
}

// Número grande del header: lo que se sumó (o se sacó) de la CARTERA en el mes (invSigno/sumInvNeto)
function renderInvSummary(ymSel, invsMes){
  const el=document.getElementById("inv-summary");
  const netoARS=sumInvNeto(invsMes), netoUSD=sumInvNetoUSD(invsMes);
  // Sin ninguna inversión cargada en toda la app no hay nada que resumir: la guía y el botón viven en el panel de abajo.
  if(!movs.some(m=>m.tipo==="Inversion")){ el.innerHTML=""; return; }
  if(!invsMes.length){
    el.innerHTML=`<div class="inv-hero">
      <span class="inv-hero-lbl">Sin movimientos</span>
      <span class="inv-hero-val inv-hero-vacio" aria-hidden="true">—</span>
    </div>`;
    return;
  }
  const soloUsd = !netoARS && !!netoUSD;
  const principal = soloUsd ? netoUSD : netoARS;
  const heroUp = principal>=0;
  const lbl = heroUp ? "Sumaste a la cartera" : "Sacaste de la cartera";
  const heroFmt = soloUsd ? "fmtInvNetoUsd" : "fmtInvNeto";
  const mostrarUsd = !soloUsd && netoUSD;
  const pusoArs=invsMes.filter(m=>!isInvSalida(m)).reduce((s,m)=>s+(m.importe||0),0);
  const pusoUsd=invsMes.filter(m=>!isInvSalida(m)).reduce((s,m)=>s+(m.importeUSD||0),0);
  const cobroArs=invsMes.filter(isInvSalida).reduce((s,m)=>s+(m.importe||0),0);
  const cobroUsd=invsMes.filter(isInvSalida).reduce((s,m)=>s+(m.importeUSD||0),0);
  const partes=(a,u)=>[a?fmtS(a):"", u?fmtUsdInv(u):""].filter(Boolean).join(" y ");
  // Solo se nombra lo que hubo: antes decía "Pusiste — · Cobraste $…" con un guion donde no hubo nada.
  // Cada parte es un bloque que no se parte por la mitad; el punto medio queda al final de la primera, nunca al principio de una línea.
  const trozos=[ (pusoArs||pusoUsd) ? `Pusiste ${partes(pusoArs,pusoUsd)}` : "", (cobroArs||cobroUsd) ? `Cobraste ${partes(cobroArs,cobroUsd)}` : "" ].filter(Boolean);
  const sub=trozos.map((t,i)=>`<span class="inv-hero-trozo">${t}${i<trozos.length-1?" ·":""}</span>`).join(" ");
  const txtPrincipal=window[heroFmt](principal);
  // --n = largo de la cifra: el CSS la achica para que entre entera (mismo recurso que los mosaicos de Movimientos).
  el.innerHTML=`<div class="inv-hero">
    <span class="inv-hero-lbl">${lbl}</span>
    <span class="inv-hero-val${heroUp?"":" baja"}" style="--n:${txtPrincipal.length}" data-animar="${principal}" data-animar-fmt="${heroFmt}">${txtPrincipal}</span>
    ${mostrarUsd?`<span class="inv-hero-usd${netoUSD>=0?"":" baja"}" data-animar="${netoUSD}" data-animar-fmt="fmtInvNetoUsd">${fmtInvNetoUsd(netoUSD)}</span>`:""}
    ${sub?`<span class="inv-hero-sub">${sub}</span>`:""}
  </div>`;
  animarNumerosDe(el);
}

// Panel "Este mes": lista con badge COMPRA/COLOCADA/COBRO y swipe editar/eliminar
function renderInvMovs(invsMes, ymSel){
  const el=document.getElementById("inv-movs");
  if(!invsMes.length){
    el.innerHTML = movs.some(m=>m.tipo==="Inversion")
      ? invVacioHTML("📭", `Sin movimientos en ${escapeHtml(mesLbl(ymSel))}`, "No cargaste compras ni cobros este mes. Mirá otro mes con las flechas o cargá una inversión.", true)
      : invVacioHTML("📈", "Todavía no cargaste inversiones", "Cuando cargues la compra de un fondo, acción o bono, vas a ver acá lo que pusiste y lo que cobraste cada mes.", true);
    return;
  }
  el.innerHTML=invsMes.map(m=>{
    const sale=isInvSalida(m);
    const nombre=escapeHtml(`Editar ${invBadgeTxt(m).toLowerCase()} de ${m.ticker||"sin ticker"}, ${m.cat}, ${fdInv(m.fecha)}, ${invMontoTxt(m)}`);
    return `<div class="inv-swipe" data-id="${m.id}">
      <div class="tx-swipe-bg tx-swipe-bg-left" aria-hidden="true">✎ Editar</div>
      <div class="tx-swipe-bg tx-swipe-bg-right" aria-hidden="true">🗑 Eliminar</div>
      <div class="inv-row inv-row-content" role="button" tabindex="0" aria-label="${nombre}">
        <div class="inv-row-icon" aria-hidden="true">${getIcon(m.cat,"📦")}</div>
        <div class="inv-row-mid">
          <div class="inv-row-top"><span class="inv-row-ticker">${escapeHtml(m.ticker||"?")}</span><span class="inv-row-badge ${sale?"sale":"entra"}">${invBadgeTxt(m)}</span></div>
          <span class="inv-row-sub"><span class="inv-row-cat">${escapeHtml(m.cat)}</span><span class="inv-row-fecha"> · ${fdInv(m.fecha)}</span></span>
        </div>
        <span class="inv-row-amt${sale?" sale":""}">${invMontoTxt(m)}</span>
      </div>
    </div>`;
  }).join("");
  attachInvSwipe(el);
}

// Panel "Cartera": agrupado por ticker (perspectiva cartera, invSigno), con posiciones cerradas colapsadas
// ── Posiciones (cantidad, precio promedio, rendimiento): ver calcularPosiciones() en resultado-inversiones.js ──
let invCartCat="todas";
function setInvCartCat(c){ invCartCat=c; renderInvCartera(); }
const fmtCantidad=n=>Number(n).toLocaleString("es-AR",{maximumFractionDigits:6});
const fmtPosMonto=(n,usd)=>usd ? fmtUsdInv(n) : fmtS(n);
const fmtPctPos=n=>(n>=0?"+":"-")+Math.abs(n).toLocaleString("es-AR",{maximumFractionDigits:2})+"%";
// Línea de datos de una posición para la fila de Cartera ("28 nom. · PPC $18.737 · Inicial $524.639" y, con precio, lo que vale hoy).
function posMetaHTML(pos){
  if(!pos) return "";
  const partes=[];
  if(pos.cartera>0){
    partes.push(`<span>${fmtCantidad(pos.cartera)} nom.</span>`, `<span>PPC ${fmtPosMonto(pos.costoUnit,pos.usd)}</span>`, `<span>Inicial ${fmtPosMonto(pos.valorInicial,pos.usd)}</span>`);
  } else if(pos.vendido>0){
    partes.push(`<span>Vendiste todo (${fmtCantidad(pos.vendido)} nom.)</span>`);
  }
  let html=partes.length ? `<div class="inv-pos-meta">${partes.join("")}</div>` : "";
  if(pos.valorActual!==null){
    html+=`<div class="inv-pos-meta"><span>Hoy ${fmtPosMonto(pos.valorActual,pos.usd)}</span><strong style="color:${pos.rend>=0?"var(--success)":"var(--danger)"}">${pos.rend>=0?"+":"-"}${fmtPosMonto(Math.abs(pos.rend),pos.usd)}${pos.rendPct!==null?" ("+fmtPctPos(pos.rendPct)+")":""}</strong></div>`;
  }
  if(pos.sinCantidad>0 && (pos.comprado>0 || pos.vendido>0)) html+=`<div class="inv-pos-meta" style="color:var(--warning)">⚠ ${pos.sinCantidad} ${pos.sinCantidad===1?"operación sin cantidad":"operaciones sin cantidad"}: los nominales pueden no cerrar</div>`;
  return html;
}
function guardarPreciosActuales(){
  setSensitiveRaw("fprecios", JSON.stringify(preciosActuales));
  if(typeof marcarDatosSucios==="function") marcarDatosSucios();
}
// Guarda el precio por unidad de hoy de un ticker (vacío lo quita) y repinta la hoja y la Cartera.
function guardarPrecioDeTicker(ticker){
  const el=document.getElementById("precio-ticker-input");
  if(!el) return;
  if(String(el.value).trim()===""){ quitarPrecioDeTicker(ticker); return; }
  const n=parseFloat(limpiarImporte(el.value));
  if(!(n>0) || n>=1e13){ showToast("Ingresá un precio válido"); return; }
  preciosActuales[tickerClave(ticker)]={precio:Math.round(n*10000)/10000, fecha:hoyLocal()};
  guardarPreciosActuales();
  showToast("Precio guardado ✓");
  renderInvCartera(); showInstrumentoDetail(ticker);
}
function quitarPrecioDeTicker(ticker){
  if(!preciosActuales[tickerClave(ticker)]) return;
  delete preciosActuales[tickerClave(ticker)];
  guardarPreciosActuales();
  showToast("Precio quitado");
  renderInvCartera(); showInstrumentoDetail(ticker);
}

// ── Completar cantidades de las operaciones viejas (todas juntas) ──
let cantidadesTicker=null;
function abrirCantidades(ticker){
  cantidadesTicker=ticker||null;
  const ops=operacionesSinCantidad(movs, cantidadesTicker);
  const cont=document.getElementById("cantidades-contenido");
  document.getElementById("cantidades-titulo").textContent=cantidadesTicker ? `Cantidades de ${cantidadesTicker}` : "Completar cantidades";
  if(!ops.length){ cont.innerHTML=`<p class="txt-md txt-muted" style="padding:12px 0">No hay operaciones sin cantidad. ✓</p>`; document.getElementById("modal-cantidades").classList.add("open"); return; }
  cont.innerHTML=`<p class="txt-xs txt-muted" style="margin:0 0 10px;line-height:1.45">Poné cuántos nominales o cuotapartes fueron en cada compra o venta. Las que dicen <em>sugerida</em> salen de la nota ("Spy x 18") o del depósito al fondo: revisalas antes de guardar. Las que dejés vacías quedan como están.</p>`+
  ops.map(m=>{
    const sug=sugerirCantidad(m, movs), usd=m.importeUSD>0&&!(m.importe>0), monto=usd?m.importeUSD:(m.importe||0), venta=isInvSalida(m);
    return `<div class="cant-fila">
      <div class="cant-fila-info"><strong>${escapeHtml(m.ticker||"Sin ticker")}</strong> <span class="txt-xs txt-muted">${venta?"Venta":"Compra"} · ${fdyInv(m.fecha)} · ${fmtPosMonto(monto,usd)}</span></div>
      <div class="cant-fila-campo"><input type="text" inputmode="decimal" id="cant-${m.id}" class="form-input" data-id="${m.id}" placeholder="Cantidad" aria-label="${escapeHtml(`Cantidad de ${m.ticker||""} del ${fdyInv(m.fecha)}`)}" value="${sug?String(sug).replace(".",","):""}">${sug?`<span class="cant-sug">sugerida</span>`:""}</div>
    </div>`;
  }).join("");
  document.getElementById("modal-cantidades").classList.add("open");
}
function cerrarCantidades(){ document.getElementById("modal-cantidades").classList.remove("open"); }
function guardarCantidades(){
  let n=0;
  document.querySelectorAll("#cantidades-contenido input[data-id]").forEach(el=>{
    const v=parseFloat(limpiarImporte(el.value))||0;
    if(!(v>0) || v>=1e13) return;
    const m=movs.find(x=>String(x.id)===el.dataset.id);
    if(m){ m.cantidad=Math.round(v*1e6)/1e6; n++; }
  });
  if(!n){ showToast("No completaste ninguna cantidad"); return; }
  save();
  cerrarCantidades();
  showToast(`${n} ${n===1?"cantidad guardada":"cantidades guardadas"} ✓`);
  renderInv();
}

// ═══════════════════════════════════════════
// REVISIÓN DE DATOS DE INVERSIONES (pantalla)
// ═══════════════════════════════════════════
// Cada problema que encuentra revisionInversiones() con su explicación y su arreglo. "Está bien así" lo saca de la lista (se recuerda por clave).
const REVISION_OK_KEY="frevinvok";
const revisionIgnorados=()=>new Set(leerJSONSeguro(REVISION_OK_KEY, "[]", "array"));
function revisionEstaBien(clave){
  guardarJSONSeguro(REVISION_OK_KEY, [...new Set([...revisionIgnorados(), clave])]);
  pintarRevisionInversiones(); renderInv();
}
function abrirRevisionInversiones(){
  pintarRevisionInversiones();
  document.getElementById("modal-revision-inv").classList.add("open");
}
function cerrarRevisionInversiones(){ document.getElementById("modal-revision-inv").classList.remove("open"); }
// La revisión junta TODO lo que revisa inversiones y fondo (antes eran cuatro lugares: esta hoja, "Conciliar con el broker" en
// Ahorros, "Ventas que salieron de ahorros" en Configuración y "Completar cantidades"). Pura sobre la lista: lo que se suma a
// los problemas de revisionInversiones() — {ventas: N ventas del fondo por revisar, broker: resumen de la conciliación o null}.
function revisionExtras(lista){
  let ventas=0, broker=null;
  try{ if(typeof ventasPorRevisar==="function") ventas=ventasPorRevisar(lista).length; }catch(e){ ventas=0; }
  try{ if(typeof conciliarCedears==="function"){ const r=resumenConciliacion(conciliarCedears(lista)); if(r.hayDatos) broker=r; } }catch(e){ broker=null; }
  return {ventas, broker};
}
// Cuántas cosas hay para revisar en total (la cifra del aviso de Cartera).
function cantidadParaRevisarInv(lista){
  const x=revisionExtras(lista);
  return revisionInversiones(lista, revisionIgnorados()).length + (x.ventas?1:0) + (x.broker && x.broker.pendientes?1:0);
}
function pintarRevisionInversiones(){
  const cont=document.getElementById("revision-inv-contenido"); if(!cont) return;
  const probs=revisionInversiones(movs, revisionIgnorados());
  const x=revisionExtras(movs);
  const m$=(n,mon)=>mon==="USD" ? fmtMoneda(n,"USD") : fmtS(n);
  const ok=c=>`<button type="button" class="btn-sm" onclick="revisionEstaBien(${attrJS(c)})">Está bien así</button>`;
  const extras=(x.ventas ? `<div class="rev-item">
      <div class="rev-tit">💸 ${x.ventas} ${x.ventas===1?"venta salió":"ventas salieron"} de tus ahorros y el fondo no lo refleja bien</div>
      <div class="rev-det">O el retiro está cargado dos veces. Revisalas: si ya cargaste el retiro a mano, se unen en un solo registro.</div>
      <div class="rev-acc"><button type="button" class="btn-sm" onclick="cerrarRevisionInversiones();abrirVentasFondo()">Revisar ventas</button></div></div>` : "")
    + (x.broker ? `<div class="rev-item">
      <div class="rev-tit">🔎 Conciliar con el broker: ${x.broker.pendientes ? `<span style="color:var(--warning)">${x.broker.pendientes} ${x.broker.pendientes===1?"diferencia":"diferencias"}</span>` : `<span style="color:var(--save)">tu fondo coincide ✓</span>`}</div>
      <div class="rev-det">Compara tus compras y ventas de CEDEARs con los movimientos de tu fondo (${x.broker.coinciden} ${x.broker.coinciden===1?"coincide":"coinciden"}).</div>
      <div class="rev-acc"><button type="button" class="btn-sm" onclick="cerrarRevisionInversiones();abrirConciliacion()">Ver detalle</button></div></div>` : "");
  if(!probs.length){ cont.innerHTML=(x.ventas || (x.broker && x.broker.pendientes))
      ? `<p class="txt-sm" style="margin:0 0 10px">✅ Tus resultados cierran. Queda esto por mirar:</p>`+extras
      : `<div class="empty" style="padding:24px 8px"><div class="empty-icon">✅</div>No encontré nada para revisar: tus inversiones cierran.</div>`+extras; return; }
  cont.innerHTML=`<p class="txt-xs txt-muted" style="margin:0 0 10px;line-height:1.45">Cosas que pueden estar haciendo que tus números de inversiones no sean reales. Arreglalas o marcá "Está bien así" si son correctas.</p>`+
  probs.map(p=>{
    if(p.tipo==="venta-sin-capital") return `<div class="rev-item rev-alta">
      <div class="rev-tit">⚠ Venta de ${escapeHtml(p.ticker)} del ${fdyInv(p.fecha)} contada casi entera como ganancia</div>
      <div class="rev-det">Cobraste ${m$(p.monto,p.moneda)} y la app solo conoce ${m$(p.capital,p.moneda)} de capital, así que suma <strong>${m$(p.ganancia,p.moneda)} de ganancia</strong> a ese mes. Casi siempre falta cargar la compra (o compras) de antes.</div>
      <div class="rev-acc"><button type="button" class="btn-sm" onclick="cerrarRevisionInversiones();irACargarInversion(${attrJS(p.ticker)},'compra')">Cargar la compra</button><button type="button" class="btn-sm" onclick="cerrarRevisionInversiones();showInstrumentoDetail(${attrJS(p.ticker)})">Ver ${escapeHtml(p.ticker)}</button>${ok(p.clave)}</div></div>`;
    if(p.tipo==="fondo-sin-inversion") return `<div class="rev-item">
      <div class="rev-tit">🏦 ${p.faltan} ${p.faltan===1?"depósito":"depósitos"} de ${escapeHtml(p.cat)} sin su compra en Inversiones</div>
      <div class="rev-det">Sin la compra, la app no sabe cuánto capital hay invertido en ${escapeHtml(p.ticker)} y el resultado de tus ventas sale inflado.</div>
      <div class="rev-acc"><button type="button" class="btn-sm" onclick="cerrarRevisionInversiones();abrirHistorialFondo(${attrJS(p.cat)})">Crear las compras</button>${ok(p.clave)}</div></div>`;
    if(p.tipo==="sin-vincular") return `<div class="rev-item">
      <div class="rev-tit">🔗 ${p.pares.length} ${p.pares.length===1?"compra cargada":"compras cargadas"} dos veces (inversión y depósito al fondo), sin vincular</div>
      <div class="rev-det">Vinculadas, al editar o borrar la compra el depósito la acompaña.${p.distintos.length?` <strong>${p.distintos.length} ${p.distintos.length===1?"tiene":"tienen"} montos distintos</strong>; el depósito se iguala al de la inversión:`:""}</div>
      ${p.distintos.length?`<div class="rev-lista">${p.distintos.map(d=>`<div>${fdyInv(d.fecha)} ${escapeHtml(d.ticker)}: depósito ${fmtS(d.deposito)} → <strong>${fmtS(d.inversion)}</strong></div>`).join("")}</div>`:""}
      <div class="rev-acc"><button type="button" class="btn-sm" onclick="revisionVincular()">Vincular${p.distintos.length?" e igualar":""}</button>${ok(p.clave)}</div></div>`;
    if(p.tipo==="nominales") return `<div class="rev-item">
      <div class="rev-tit">📉 Vendiste ${fmtCantidad(p.deMas)} ${escapeHtml(p.ticker)} más de los que la app sabe que tenías</div>
      <div class="rev-det">Falta una compra, una cantidad o un desdoblamiento (split): en la hoja del ticker podés registrarlo.</div>
      <div class="rev-acc"><button type="button" class="btn-sm" onclick="cerrarRevisionInversiones();showInstrumentoDetail(${attrJS(p.ticker)})">Ver ${escapeHtml(p.ticker)}</button><button type="button" class="btn-sm" onclick="cerrarRevisionInversiones();abrirCantidades(${attrJS(p.ticker)})">Completar cantidades</button>${ok(p.clave)}</div></div>`;
    if(p.tipo==="variantes") return `<div class="rev-item">
      <div class="rev-tit">🔤 El ticker ${escapeHtml(p.ticker)} está escrito de ${p.formas.length} formas: ${p.formas.map(f=>"«"+escapeHtml(f)+"»").join(", ")}</div>
      <div class="rev-det">La app ya las cuenta como el mismo; unificarlas deja las listas prolijas.</div>
      <div class="rev-acc"><button type="button" class="btn-sm" onclick="revisionUnificar(${attrJS(p.ticker)},${attrJS(p.sugerida)})">Unificar como «${escapeHtml(p.sugerida)}»</button>${ok(p.clave)}</div></div>`;
    if(p.tipo==="sin-cantidad") return `<div class="rev-item">
      <div class="rev-tit">🔢 ${p.n} ${p.n===1?"operación":"operaciones"} sin cantidad</div>
      <div class="rev-det">Son de tickers en los que ya llevás nominales: sin ellas la posición no cierra.</div>
      <div class="rev-acc"><button type="button" class="btn-sm" onclick="cerrarRevisionInversiones();abrirCantidades()">Completar</button>${ok(p.clave)}</div></div>`;
    return "";
  }).join("")+extras;
}
// Vincula cada compra con su depósito al fondo (origenInvId) e iguala el monto del depósito al de la inversión. Se puede deshacer.
function revisionVincular(){
  const p=revisionInversiones(movs, revisionIgnorados()).find(x=>x.tipo==="sin-vincular"); if(!p) return;
  const tocados=p.pares.map(x=>movs.find(m=>m.id===x.fondoId)).filter(Boolean);
  const invsTocadas=p.pares.map(x=>movs.find(m=>m.id===x.invId)).filter(Boolean);
  const r1=capturarCampos(tocados, ["origenInvId","importe","ticker","cantidad"]), r2=capturarCampos(invsTocadas, ["cantidad"]);
  const revertir=()=>{ r1(); r2(); };
  p.pares.forEach(x=>{
    const f=movs.find(m=>m.id===x.fondoId), inv=movs.find(m=>m.id===x.invId); if(!f || !inv) return;
    f.origenInvId=inv.id;
    f.importe=inv.importe||f.importe;
    if(inv.ticker) f.ticker=String(inv.ticker).trim().toUpperCase();
    if(inv.cantidad>0) f.cantidad=inv.cantidad; else if(f.cantidad>0) inv.cantidad=f.cantidad;
  });
  save();
  ofrecerDeshacerCambio(`${p.pares.length} ${p.pares.length===1?"compra vinculada":"compras vinculadas"} con su depósito ✓`, ()=>{ revertir(); pintarRevisionInversiones(); renderInv(); });
  pintarRevisionInversiones(); renderInv();
}
// Escribe igual todas las variantes de un ticker (en inversiones y en los movimientos del fondo). Se puede deshacer.
function revisionUnificar(clave, forma){
  const tocados=movs.filter(m=>m.ticker && tickerClave(m.ticker)===clave && m.ticker!==forma);
  if(!tocados.length) return;
  const revertir=capturarCampos(tocados, ["ticker"]);
  tocados.forEach(m=>{ m.ticker=forma; });
  save();
  ofrecerDeshacerCambio(`${tocados.length} ${tocados.length===1?"movimiento":"movimientos"} con el ticker «${forma}» ✓`, ()=>{ revertir(); pintarRevisionInversiones(); renderInv(); });
  pintarRevisionInversiones(); renderInv();
}

// ── Historial de inversiones desde el fondo de ahorro ──
let historialFondoCat=null;
function abrirHistorialFondo(cat){
  const fondos=fondosConComprasSinInversion(movs);
  const f=fondos.find(x=>x.cat===cat) || fondos[0];
  const cont=document.getElementById("historial-fondo-contenido");
  if(!f){ cont.innerHTML=`<p class="txt-md txt-muted" style="padding:12px 0">No hay compras del fondo sin inversión. ✓</p>`; document.getElementById("modal-historial-fondo").classList.add("open"); historialFondoCat=null; return; }
  historialFondoCat=f.cat;
  document.getElementById("historial-fondo-titulo").textContent=`Compras de ${f.cat} sin inversión`;
  const cands=comprasDelFondoSinInversion(movs, f.cat, f.ticker);
  cont.innerHTML=`<p class="txt-xs txt-muted" style="margin:0 0 10px;line-height:1.45">Estos depósitos de <strong>${escapeHtml(f.cat)}</strong> no tienen su compra en Inversiones. Al crearla, la app conoce todo el capital invertido y el <strong>resultado de tus ventas</strong> se calcula bien. Revisá el ticker y la cantidad (si hubo un desdoblamiento, poné los nominales de ese momento y registrá el split en el ticker). Se crean solo las tildadas.</p>
  <div id="hist-resumen" class="txt-xs" style="margin:0 0 10px"></div>`+
  cands.map(c=>{ const m=c.mov, ok=!!(c.ticker && c.cantidad);
    return `<div class="hist-fila">
      <label class="hist-chk"><input type="checkbox" class="chk-custom" data-id="${m.id}" ${ok?"checked":""} onchange="resumenHistorialFondo()" aria-label="${escapeHtml(`Crear la compra del ${fdyInv(m.fecha)}`)}"></label>
      <div class="hist-info"><strong>${fdyInv(m.fecha)}</strong> <span class="txt-xs txt-muted">${fmtS(m.importe)}${m.nota?" · "+escapeHtml(m.nota):""}</span></div>
      <input type="text" class="form-input hist-tk" data-tk="${m.id}" value="${escapeHtml(c.ticker)}" placeholder="Ticker" aria-label="Ticker" style="text-transform:uppercase" oninput="resumenHistorialFondo()">
      <input type="text" inputmode="decimal" class="form-input hist-cant" data-cant="${m.id}" value="${c.cantidad?String(c.cantidad).replace(".",","):""}" placeholder="Cant." aria-label="Cantidad" oninput="resumenHistorialFondo()">
    </div>`; }).join("");
  document.getElementById("modal-historial-fondo").classList.add("open");
  resumenHistorialFondo();
}
function cerrarHistorialFondo(){ document.getElementById("modal-historial-fondo").classList.remove("open"); }
// Las compras tildadas con ticker válido, tal como se van a crear.
function comprasTildadasHistorial(){
  const out=[];
  document.querySelectorAll("#historial-fondo-contenido input[data-id]:checked").forEach(chk=>{
    const id=chk.dataset.id, m=movs.find(x=>String(x.id)===id); if(!m) return;
    const tk=nombreSeguro((document.querySelector(`[data-tk="${id}"]`)?.value||"").trim()).toUpperCase();
    const cant=parseFloat(limpiarImporte(document.querySelector(`[data-cant="${id}"]`)?.value||""))||0;
    if(!tk) return;
    out.push({mov:m, ticker:tk, cantidad:(cant>0&&cant<1e13)?Math.round(cant*1e6)/1e6:null});
  });
  return out;
}
function armarInversionDeFondo(c, id){
  const prev=movs.filter(x=>x.tipo==="Inversion" && String(x.ticker||"").toUpperCase()===c.ticker && x.cat).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)))[0];
  const cat=prev ? prev.cat : "CEDEARs";
  const inv={id, tipo:"Inversion", cat, subcat:cat+" Compra", ticker:c.ticker, importe:c.mov.importe, importeUSD:0, fecha:c.mov.fecha, cuenta:c.mov.cuenta||"", nota:"", mep:false};
  if(c.cantidad) inv.cantidad=c.cantidad;
  return inv;
}
// Muestra qué cambia en "Resultado inv." de cada mes si se crean las compras tildadas.
function resumenHistorialFondo(){
  const el=document.getElementById("hist-resumen"); if(!el) return;
  const tild=comprasTildadasHistorial();
  if(!tild.length){ el.innerHTML=`<span class="txt-muted">No hay compras tildadas.</span>`; return; }
  const nuevas=tild.map((c,i)=>armarInversionDeFondo(c, -1-i));
  const antes=calcularResultadoInv(movs).gananciaPorMes, despues=calcularResultadoInv([...movs,...nuevas]).gananciaPorMes;
  const cambios=Object.keys({...antes,...despues}).sort().map(ym=>({ym, a:(antes[ym]||{ars:0}).ars, d:(despues[ym]||{ars:0}).ars})).filter(x=>Math.round(x.a)!==Math.round(x.d));
  const cap=tild.reduce((s,c)=>s+c.mov.importe,0);
  el.innerHTML=`Se crean <strong>${tild.length}</strong> ${tild.length===1?"compra":"compras"} por <strong>${fmtS(cap)}</strong>.`+
    (cambios.length ? `<div style="margin-top:6px">Cambia el resultado de inversiones de:${cambios.map(x=>`<div>· ${mesLbl(x.ym)}: ${fmtS(x.a)} → <strong>${fmtS(x.d)}</strong></div>`).join("")}</div>` : `<div class="txt-muted">No cambia el resultado de ningún mes.</div>`);
}
async function crearInversionesDesdeFondo(){
  const tild=comprasTildadasHistorial();
  if(!tild.length){ showToast("No tildaste ninguna compra"); return; }
  try{ await guardarCopiaLocal("seguridad"); }catch(e){ console.warn("No se pudo guardar la copia de seguridad previa:", e); }
  let id=Date.now(); const creadas=[];
  tild.forEach(c=>{ while(movs.some(x=>x.id===id)||creadas.some(x=>x.id===id)) id++; creadas.push(armarInversionDeFondo(c,id)); id++;
    c.mov.ticker=c.ticker; if(c.cantidad) c.mov.cantidad=c.cantidad; });   // el depósito también queda con su ticker y cantidad
  movs.unshift(...creadas);
  save();
  cerrarHistorialFondo();
  ofrecerDeshacerCambio(`${creadas.length} ${creadas.length===1?"compra creada":"compras creadas"} desde el fondo ✓`, ()=>{ const ids=new Set(creadas.map(x=>x.id)); movs=movs.filter(x=>!ids.has(x.id)); invalidarResultadoInv(); renderInv(); });
  renderInv();
}

function renderInvCartera(){
  const el=document.getElementById("inv-cartera");
  const allInv=movs.filter(m=>m.tipo==="Inversion");
  if(!allInv.length){
    el.innerHTML=invVacioHTML("📈", "Todavía no cargaste inversiones", "Cuando cargues la compra de un fondo, acción o bono, vas a ver acá cada posición con su monto.", true);
    return;
  }
  const porTicker={};
  allInv.forEach(m=>{
    const t=tickerClave(m.ticker);
    if(!porTicker[t]) porTicker[t]={ticker:m.ticker||"Sin ticker", cat:m.cat, ars:0, usd:0, count:0};
    porTicker[t].ars+=(m.importe||0)*invSigno(m);
    porTicker[t].usd+=(m.importeUSD||0)*invSigno(m);
    porTicker[t].count++;
  });
  const posiciones=calcularPosiciones(movs, preciosActuales, hoyLocal(), splitsInv);
  const items=Object.values(porTicker).map(p=>({...p, esUsd:p.usd!==0}));
  // Cerrada: pusiste menos de lo que sacaste, o (por las cantidades) vendiste TODO lo que tenías aunque lo cobrado no alcance lo puesto: una posición vendida
  // con pérdida (puesto > cobrado) figuraba como abierta, con la pérdida como si siguiera invertida.
  const cerradaPorCantidad=p=>{ const q=posiciones[tickerClave(p.ticker)]; return !!q && q.comprado>0 && q.cartera<=1e-9 && !(q.sinCantidad>0) && !(q.vendidoDeMas>1e-9); };
  const esCerrada=p=>(p.esUsd?p.usd:p.ars)<=0 || cerradaPorCantidad(p);
  const todasAbiertas=items.filter(p=>!esCerrada(p));
  // Filtro por categoría (Acciones, CEDEARs, FCI…), como en el broker. Si la categoría elegida ya no existe, vuelve a "Todas".
  const catsAb=[...new Set(todasAbiertas.map(p=>p.cat||"Sin categoría"))];
  if(invCartCat!=="todas" && !catsAb.includes(invCartCat)) invCartCat="todas";
  const abiertas=todasAbiertas.filter(p=>invCartCat==="todas" || (p.cat||"Sin categoría")===invCartCat);
  const cerradas=items.filter(esCerrada);
  const usdAb=abiertas.filter(p=>p.esUsd).sort((a,b)=>b.usd-a.usd);
  const arsAb=abiertas.filter(p=>!p.esUsd).sort((a,b)=>b.ars-a.ars);
  // Sin un tipo de cambio de referencia global en la app, se listan primero las posiciones en
  // USD y después las en ARS (cada grupo por monto) — es el modo que el handoff deja como
  // alternativa cuando no hay TC para intercalarlas.
  const ordenAbiertas=[...usdAb, ...arsAb];
  const totArs=arsAb.reduce((s,p)=>s+p.ars,0), totUsd=usdAb.reduce((s,p)=>s+p.usd,0);

  // Rendimiento total de las posiciones con precio cargado (pesos y dólares por separado).
  const rendTot={ars:{ini:0,act:0,n:0}, usd:{ini:0,act:0,n:0}};
  abiertas.forEach(p=>{ const q=posiciones[tickerClave(p.ticker)]; if(q && q.valorActual!==null){ const k=q.usd?"usd":"ars"; rendTot[k].ini+=q.valorInicial; rendTot[k].act+=q.valorActual; rendTot[k].n++; } });
  const rendTxt=["ars","usd"].filter(k=>rendTot[k].n).map(k=>{ const d=rendTot[k].act-rendTot[k].ini; return `<strong style="color:${d>=0?"var(--success)":"var(--danger)"}">${d>=0?"+":"-"}${fmtPosMonto(Math.abs(d),k==="usd")}</strong> <span class="inv-pos-meta-i">sobre ${fmtPosMonto(rendTot[k].ini,k==="usd")}</span>`; }).join(" · ");
  const chips=catsAb.length>1 ? `<div class="inv-cart-chips" role="group" aria-label="Filtrar por categoría">`+["todas",...catsAb].map(c=>`<button type="button" class="filter-chip${invCartCat===c?" active":""}" aria-pressed="${invCartCat===c}" onclick="setInvCartCat(${attrJS(c)})">${c==="todas"?"Todas":escapeHtml(c)}</button>`).join("")+`</div>` : "";
  // Un solo aviso para todo lo que hay que revisar (antes eran uno por tipo de problema): se abre la revisión con cada cosa y su arreglo.
  const nRev=cantidadParaRevisarInv(movs);
  // Siempre a mano: es la puerta a la revisión, la conciliación con el broker, las ventas del fondo y las cantidades.
  const avisoRevision=nRev ? `<button type="button" class="inv-cerradas-link" onclick="abrirRevisionInversiones()">🔎 ${nRev} ${nRev===1?"cosa para revisar":"cosas para revisar"} en tus inversiones · Revisar ›</button>`
    : `<button type="button" class="inv-cerradas-link inv-revisar-ok" onclick="abrirRevisionInversiones()">🔎 Revisar tus inversiones · todo cierra ›</button>`;
  let html=chips+avisoRevision+`<div class="inv-cart-head">
    <span>${abiertas.length} ${abiertas.length===1?"posición":"posiciones"}</span>
    <span class="inv-cart-tot">${totArs?`<strong>${fmtS(totArs)}</strong>`:""}${totArs&&totUsd?" · ":""}${totUsd?`<strong>${fmtUsdInv(totUsd)}</strong>`:""}</span>
  </div>${rendTxt?`<div class="inv-cart-head" style="padding-top:0"><span>Rendimiento</span><span class="inv-cart-tot">${rendTxt}</span></div>`:""}`;
  if(!abiertas.length){
    html+=`<p class="inv-vacio">Sin posiciones abiertas</p>`;
  } else {
    html+=ordenAbiertas.map(p=>{
      const maxV = p.esUsd ? (usdAb[0]?usdAb[0].usd:1) : (arsAb[0]?arsAb[0].ars:1);
      const val = p.esUsd ? p.usd : p.ars;
      const pct = Math.max(0, Math.round(val/(maxV||1)*100));
      const share = p.esUsd ? pct+"% de tus USD" : pct+"% de tus $";
      const valTxt = p.esUsd?fmtUsdInv(p.usd):fmtS(p.ars);
      const abrir=`showInstrumentoDetail(${attrJS(p.ticker)})`;
      return `<div class="inv-row inv-row-tap" role="button" tabindex="0" aria-label="${escapeHtml(`Ver el detalle de ${p.ticker}, ${valTxt}`)}" onclick="${abrir}">
        <div class="inv-row-icon" aria-hidden="true">${getIcon(p.cat,"📦")}</div>
        <div class="inv-pos-col">
          <div class="inv-pos-top"><span class="inv-row-ticker">${escapeHtml(p.ticker)}</span><span class="inv-pos-val">${valTxt}</span></div>
          <div class="inv-pos-bar-row"><div class="inv-pos-track"><div class="inv-pos-fill" style="width:${pct}%"></div></div><span class="inv-pos-share">${share}</span></div>
          ${posMetaHTML(posiciones[tickerClave(p.ticker)])}
        </div>
      </div>`;
    }).join("");
  }
  if(cerradas.length){
    html+=`<button type="button" class="inv-cerradas-link" data-cerrado="1" data-n="${cerradas.length}" aria-expanded="false" onclick="toggleInvCerradas(this)">Ver ${cerradas.length} ${cerradas.length===1?"posición cerrada":"posiciones cerradas"} ›</button>
      <div class="inv-cerradas-lista" style="display:none">`+cerradas.map(p=>{
        // De una posición cerrada importa lo que quedó, no lo "invertido" (que daba negativo si ganaste y positivo si perdiste): puesto − cobrado, con el signo al revés.
        const neto = p.esUsd ? p.usd : p.ars, res = -neto;
        const monto = p.esUsd ? fmtUsdInv(Math.abs(res)) : fmtS(Math.abs(res));
        const cuenta = Math.abs(res)<0.005 ? "Sin ganancia ni pérdida" : (res>0 ? "Ganaste" : "Perdiste");
        const valTxt = Math.abs(res)<0.005 ? monto : `${res>0?"+":"−"}${monto}`;
        const abrir=`showInstrumentoDetail(${attrJS(p.ticker)})`;
        return `<div class="inv-row inv-row-tap" role="button" tabindex="0" aria-label="${escapeHtml(`Ver el detalle de ${p.ticker} (cerrada), ${cuenta} ${monto}`)}" onclick="${abrir}">
          <div class="inv-row-icon" aria-hidden="true">${getIcon(p.cat,"📦")}</div>
          <div class="inv-row-mid"><span class="inv-row-ticker">${escapeHtml(p.ticker)}</span><span class="inv-row-sub">${escapeHtml(p.cat)} · ${cuenta}</span></div>
          <span class="inv-pos-val" style="color:${Math.abs(res)<0.005?"var(--muted)":res>0?"var(--success)":"var(--danger)"}">${valTxt}</span>
        </div>`;
      }).join("")+`</div>`;
  }
  el.innerHTML=html;
}
function toggleInvCerradas(btn){
  const panel=btn.nextElementSibling;
  if(!panel) return;
  const abrir=btn.dataset.cerrado==="1";
  panel.style.display=abrir?"":"none";
  btn.dataset.cerrado=abrir?"0":"1";
  btn.setAttribute("aria-expanded", abrir?"true":"false");
  btn.textContent=abrir?"Ocultar posiciones cerradas ‹":`Ver ${btn.dataset.n} ${btn.dataset.n==="1"?"posición cerrada":"posiciones cerradas"} ›`;
}

// Panel "Evolución": selector Pesos/Dólares + gráfico interactivo (acumulado de sumInvNeto/
// sumInvNetoUSD) + top 3 tickers. Estado propio (no se comparte con el de Ahorros).
let invEvoCur="ars";
let invEvoChartSel={v:null};
function setInvEvoCur(c){
  invEvoCur=c;
  invEvoChartSel={v:null};
  renderInvHistorico();
}
// [AAA inversiones] Etiquetas del eje Y compactas (K / M) y en la moneda elegida: con 12 dígitos la etiqueta entera se cortaba contra el borde.
function fmtEjeInv(pref){
  return v=>{
    const abs=Math.abs(v), sg=v<0?"−":"";
    const num=(n,dec)=>n.toLocaleString("es-AR",{maximumFractionDigits:dec});
    if(abs>=1e6) return sg+pref+num(abs/1e6, abs>=1e8?0:1)+"M";
    if(abs>=1e3) return sg+pref+num(abs/1e3, 0)+"K";
    return sg+pref+num(abs,0);
  };
}
function renderInvHistorico(){
  const allInv=movs.filter(m=>m.tipo==="Inversion");
  const kpisEl=document.getElementById("inv-historico-kpis");
  const canvas=document.getElementById("chart-inv-historico");
  const topEl=document.getElementById("inv-top-tickers");
  const cajaGrafico=document.getElementById("inv-evo-grafico");
  if(!kpisEl||!canvas||!topEl) return;

  if(!allInv.length){
    kpisEl.innerHTML=invVacioHTML("📈", "Todavía no cargaste inversiones", "Cuando cargues la compra de un fondo, acción o bono, vas a ver acá cómo crece lo que invertiste mes a mes.", true);
    if(cajaGrafico) cajaGrafico.style.display="none";
    canvas.getContext("2d").clearRect(0,0,canvas.width,canvas.height);
    topEl.innerHTML="";
    return;
  }
  if(cajaGrafico) cajaGrafico.style.display="";

  kpisEl.innerHTML=`<div class="inv-cur-pills" role="group" aria-label="Moneda del gráfico">
      <button type="button" class="inv-cur-btn${invEvoCur==="ars"?" active":""}" aria-pressed="${invEvoCur==="ars"}" onclick="setInvEvoCur('ars')">Pesos</button>
      <button type="button" class="inv-cur-btn${invEvoCur==="usd"?" active":""}" aria-pressed="${invEvoCur==="usd"}" onclick="setInvEvoCur('usd')">Dólares</button>
    </div>
    <div id="inv-evo-lectura" class="inv-evo-lectura"></div>`;

  // Acumulado mensual en perspectiva CARTERA (invSigno), en la moneda elegida — nunca se suma
  // ARS con USD. Meses sin movimiento se completan en 0 para que el eje no mienta sobre el tiempo.
  const campo = invEvoCur==="usd" ? "importeUSD" : "importe";
  const porMes={};
  allInv.forEach(m=>{
    const ym=String(m.fecha||"").slice(0,7);
    if(!ym||ym.length!==7) return;
    porMes[ym]=(porMes[ym]||0)+(m[campo]||0)*invSigno(m);
  });
  const serie=rellenarMesesSinMovimiento(Object.keys(porMes).sort().map(ym=>({mes:ym, monto:porMes[ym]})));
  const labels=serie.map(d=>d.mes);
  let acum=0;
  const values=serie.map(d=>{ acum+=d.monto; return Math.round(acum*100)/100; });

  const tipEl=document.getElementById("inv-evo-lectura");
  const fmtLinea=(ym,v)=>`<span class="inv-evo-lbl">Invertido a fin de ${mesLbl(ym).split(" ")[0]}</span>
    <span class="inv-evo-val">${invEvoCur==="usd"?(v<0?"−":"")+fmtUsdInv(v):fmtTotal(v)}</span>`;
  // El eje Y también tiene que hablar en la moneda elegida: un "$552" en la vista Dólares sería
  // plata que no es (regla del handoff: pesos y dólares nunca se mezclan ni se confunden). Sin
  // el prefijo "USD" (el pill de arriba ya aclara la moneda): con él, el texto no entraba en
  // los 44px del margen izquierdo del gráfico y se recortaba.
  drawInteractiveLine(canvas, labels, values, themeColor("--invest"), tipEl, fmtLinea, invEvoChartSel,
    fmtEjeInv(invEvoCur==="usd" ? "" : "$"));
  // El gráfico es un <canvas>: sin texto alternativo un lector de pantalla no recibe nada. La lectura de arriba cambia al tocar un punto.
  const ultimo=values.length-1;
  canvas.setAttribute("role","img");
  canvas.setAttribute("aria-label",`Gráfico de lo invertido en ${invEvoCur==="usd"?"dólares":"pesos"}, acumulado mes a mes, de ${mesLbl(labels[0])} a ${mesLbl(labels[ultimo])}. A fin de ${mesLbl(labels[ultimo])}: ${invEvoCur==="usd"?(values[ultimo]<0?"menos ":"")+fmtUsdInv(values[ultimo]):fmtTotal(values[ultimo])}.`);

  // "Dónde más pusiste": top 3 tickers de la moneda elegida (perspectiva cartera)
  const porTicker={};
  allInv.forEach(m=>{
    const t=tickerClave(m.ticker);
    if(!porTicker[t]) porTicker[t]={ars:0,usd:0};
    porTicker[t].ars+=(m.importe||0)*invSigno(m);
    porTicker[t].usd+=(m.importeUSD||0)*invSigno(m);
  });
  const topItems=Object.entries(porTicker)
    .map(([ticker,d])=>({ticker, val: invEvoCur==="usd" ? d.usd : d.ars}))
    .filter(x=>x.val>0)
    .sort((a,b)=>b.val-a.val)
    .slice(0,3);
  if(topItems.length){
    const maxV=topItems[0].val;
    topEl.innerHTML=`<div class="inv-top">
      <span class="inv-top-tit">Dónde más pusiste</span>`+
      topItems.map(p=>`<div class="inv-top-row">
        <span class="inv-top-tick">${escapeHtml(p.ticker)}</span>
        <div class="inv-top-track"><div class="inv-top-fill" style="width:${Math.round(p.val/maxV*100)}%"></div></div>
        <span class="inv-top-val">${invEvoCur==="usd"?fmtUsdInv(p.val):fmtS(p.val)}</span>
      </div>`).join("")+`</div>`;
  } else {
    topEl.innerHTML="";
  }
}

function borrarMovInv(id,btn){
  if(btn && btn.dataset.confirm!=="1"){
    // [AAA inversiones] Pide confirmar con un texto que se lee (antes: rojo sobre el fondo rojo del botón, "?", y a los 2,5 s el
    // rótulo quedaba como "×" en vez de "🗑 Eliminar").
    btn.dataset.confirm="1";
    btn.dataset.txt=btn.textContent;
    btn.classList.add("confirmando");
    btn.textContent="¿Seguro?";
    setTimeout(()=>{
      if(btn){btn.dataset.confirm="0";btn.classList.remove("confirmando");btn.textContent=btn.dataset.txt||"🗑 Eliminar";}
    },2500);
    return;
  }
  eliminarConDeshacer("mov", m=>m.id===id, "Inversión eliminada");
  renderInv();
}

// ═══════════════════════════════════════════
// EDITAR TARJETA
// ═══════════════════════════════════════════
let editingTcId=null;
// Mes que el usuario estaba mirando al abrir la edición: de ahí sale la tarjeta que se muestra y el
// "desde" de un cambio de tarjeta.
let editingTcYM=null;

function openEditTcModal(id, ym){
  const t=tcs.find(x=>x.id===id);
  if(!t) return;
  editingTcId=id;
  editingTcYM=/^\d{4}-\d{2}$/.test(ym||"") ? ym : currentYM();
  editTcVista="datos"; editVista="datos";
  document.getElementById("edit-form-content").innerHTML=renderEditTcForm(t);
  const tituloEd=document.getElementById("edit-modal-titulo"); if(tituloEd) tituloEd.textContent=esBeneficioTc(t) ? "Editar beneficio de la tarjeta" : "Editar compra con tarjeta";
  document.getElementById("modal-edit").classList.add("open");
  const rep=document.getElementById("edit-repetir"); if(rep) rep.style.display="none";   // "Repetir" del editor es solo para movimientos
  // Reemplazo el handler del botón de guardar
  const btnGuardar=document.querySelector("#modal-edit .btn-primary");
  if(btnGuardar) btnGuardar.setAttribute("onclick","guardarEditTc()");
}

// VISTAS DEL EDITOR DE UN GASTO FRECUENTE. El formulario tiene muchos bloques (datos, tarjeta, fechas, monto) y en el celular obligaba a recorrer una pantalla
// larguísima para tocar una sola cosa. Los filtros de arriba muestran de a un grupo; "Todo" vuelve a mostrar el formulario completo. Los campos ocultos siguen
// en la página (solo se esconden), así que "Guardar" lee todo igual, esté o no a la vista.
const VISTAS_EDIT_TC=[["datos","Datos"],["tarjeta","Tarjeta"],["fechas","Fechas"],["monto","Monto"],["todo","Todo"]];
let editTcVista="datos";
const claseVistaEditTc=v=>(editTcVista==="todo"||editTcVista===v)?"":"vista-oculta";
function vistasEditTcHTML(){
  return `<div class="seg-filter edit-vistas" role="tablist" aria-label="Qué parte del gasto frecuente editar">${
    VISTAS_EDIT_TC.map(([k,n])=>`<button type="button" class="seg-btn${editTcVista===k?" active":""}" role="tab" aria-selected="${editTcVista===k}" data-vista-btn="${k}" onclick="setVistaEditTc('${k}')">${n}</button>`).join("")
  }</div>`;
}
function setVistaEditTc(v){
  if(!VISTAS_EDIT_TC.some(x=>x[0]===v)) return;
  editTcVista=v;
  const cont=document.getElementById("edit-form-content");
  if(!cont) return;
  cont.querySelectorAll("[data-vista]").forEach(el=>el.classList.toggle("vista-oculta", !(v==="todo"||el.dataset.vista===v)));
  cont.querySelectorAll("[data-vista-btn]").forEach(b=>{ const on=b.dataset.vistaBtn===v; b.classList.toggle("active",on); b.setAttribute("aria-selected",on?"true":"false"); });
}

function renderEditTcFormBase(t){
  const hoyYM=currentYM();
  if(t.frecuente){
    const montoActual=getMontoEnMes(t,hoyYM);
    const cambios=Array.isArray(t.cambios)?t.cambios.slice().sort((a,b)=>a.desde.localeCompare(b.desde)):[];
    // Mes que se estaba mirando (nunca antes del inicio del gasto) y la tarjeta que regía en él.
    let ymTarj=editingTcYM||hoyYM;
    if(t.mesInicio && ymTarj<t.mesInicio) ymTarj=t.mesInicio;
    const tarjetaSel=getTarjetaEnMes(t,ymTarj);
    const cambiosTarj=Array.isArray(t.tarjetas)?t.tarjetas.slice().sort((a,b)=>a.desde.localeCompare(b.desde)):[];
    return `
      <div style="display:inline-block;font-size:10px;font-weight:600;padding:3px 9px;border-radius:10px;background:var(--warning-light);color:var(--warning);margin-bottom:10px">🔁 GASTO FRECUENTE</div>
      ${vistasEditTcHTML()}
      <div data-vista="datos" class="${claseVistaEditTc("datos")}">
      <div class="form-group"><label class="form-label" for="edit-tc-desc">Descripción</label>
        <input type="text" id="edit-tc-desc" class="form-input" value="${escapeHtml(t.desc)}">
      </div>
      <div class="form-group"><label class="form-label" for="edit-tc-cat">Categoría</label>
        <input type="text" id="edit-tc-cat" class="form-input" value="${escapeHtml(t.cat)}">
      </div>
      <div class="form-group"><label class="form-label" for="edit-tc-cuenta">Cuenta</label>
        <div class="u-row">
          <select id="edit-tc-cuenta" class="form-select u-flex1">
            ${getCuentas().map(c=>`<option ${t.cuenta===c?'selected':''}>${escapeHtml(c)}</option>`).join("")}
            ${t.cuenta && !getCuentas().includes(t.cuenta)?`<option selected>${escapeHtml(t.cuenta)}</option>`:""}
          </select>
          <button type="button" class="btn-sm" onclick="agregarCuentaRapida('edit-tc-cuenta')" title="Agregar cuenta nueva">+ Cta</button>
        </div>
      </div>
      <div class="form-group"><label class="form-label" for="edit-tc-nota">Nota</label>
        <textarea id="edit-tc-nota" class="form-textarea">${escapeHtml(t.nota)}</textarea>
      </div>
      </div>
      <div data-vista="tarjeta" class="${claseVistaEditTc("tarjeta")}">
      <div>
        <div class="form-group"><label class="form-label" for="edit-tc-tarj">Tarjeta</label>
          <div class="u-row-6">
            <select id="edit-tc-tarj" class="form-select u-flex1" onchange="aplicarBancoDeTarjeta('edit-tc-tarj','edit-tc-cuenta',true)">
              ${getTarjetas().map(nm=>`<option ${tarjetaSel===nm?'selected':''}>${escapeHtml(nm)}</option>`).join("")}
              ${tarjetaSel && !getTarjetas().includes(tarjetaSel)?`<option selected>${escapeHtml(tarjetaSel)}</option>`:""}
            </select>
            <button type="button" class="btn-sm" onclick="agregarTarjetaRapida('edit-tc-tarj')" title="Agregar tarjeta nueva">+</button>
          </div>
        </div>
      </div>
      <div class="inset" id="edit-tc-tarj-opc">
        <div class="two-col">
          <div class="form-group"><label class="form-label" for="edit-tc-tarj-mes">Tarjeta desde el mes</label>
            <input type="month" id="edit-tc-tarj-mes" class="form-input" value="${ymTarj}" onchange="onEditTcTarjMes()">
          </div>
          <div class="form-group"><label class="form-label">&nbsp;</label>
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;min-height:40px;cursor:pointer">
              <input type="checkbox" id="edit-tc-tarj-solo" class="chk-custom" style="--chk:var(--warning)"> Solo ese mes
            </label>
          </div>
        </div>
        <p style="font-size:11px;color:var(--muted)">Si cambiás la tarjeta, se aplica desde ese mes en adelante (o solo ese mes, y el siguiente vuelve a la anterior). Los meses anteriores conservan la tarjeta que tenían.</p>
      </div>
      ${cambiosTarj.length?`
        <div class="seccion-label mb-6">Historial de tarjeta</div>
        <div style="background:var(--bg);border-radius:var(--radius-sm);padding:8px 12px;margin-bottom:12px">
          <div style="display:flex;justify-content:space-between;font-size:13px;padding:4px 0;border-bottom:1px solid var(--border)">
            <span>Desde ${mesLbl(t.mesInicio||ymTarj)}: <strong>${escapeHtml(t.tarjeta||"")}</strong></span>
          </div>
          ${cambiosTarj.map((c,i)=>`
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;padding:4px 0;${i<cambiosTarj.length-1?'border-bottom:1px solid var(--border)':''}">
              <span>${mesLbl(c.desde)}: <strong>${escapeHtml(c.tarjeta)}</strong></span>
              <button class="tx-del" style="color:var(--danger)" onclick="borrarCambioTarjeta(${i})" title="Eliminar este cambio de tarjeta">×</button>
            </div>
          `).join("")}
        </div>`:""}
      </div>
      <div data-vista="fechas" class="${claseVistaEditTc("fechas")}">
      <div class="two-col">
        <div class="form-group"><label class="form-label" for="edit-tc-inicio">Mes de inicio</label>
          <input type="month" id="edit-tc-inicio" class="form-input" value="${t.mesInicio||''}">
        </div>
        <div class="form-group"><label class="form-label" for="edit-tc-fin">Mes de fin (opcional)</label>
          <input type="month" id="edit-tc-fin" class="form-input" value="${t.mesFin||''}">
        </div>
      </div>
      <div class="form-group"><label class="form-label" for="edit-tc-frec-dia">Día de vencimiento (opcional)</label>
        <input type="number" id="edit-tc-frec-dia" class="form-input" value="${diaValido(t.diaVto)||""}" placeholder="Ej: 10" inputmode="numeric" min="1" max="31" step="1">
        <p style="font-size:10px;color:var(--muted);margin-top:4px">Para que la app te avise antes de que venza este gasto.</p>
      </div>
      </div>
      <div data-vista="monto" class="${claseVistaEditTc("monto")}">
      <div class="form-group"><label class="form-label" for="edit-tc-moneda-frec">Moneda</label>
        <select id="edit-tc-moneda-frec" class="form-select" onchange="document.getElementById('edit-tc-aum-prefix').textContent=this.value==='USD'?'USD':'$'">
          <option value="ARS" ${(t.moneda||'ARS')==='ARS'?'selected':''}>🇦🇷 Pesos (ARS)</option>
          <option value="USD" ${t.moneda==='USD'?'selected':''}>🇺🇸 Dólares (USD)</option>
        </select>
        <p style="font-size:10px;color:var(--muted);margin-top:4px">Cambiar la moneda afecta el monto vigente y todos los aumentos del historial.</p>
      </div>
      <div class="inset">
        <div class="seccion-label mb-6">Monto vigente este mes</div>
        <div style="font-size:18px;font-weight:600;color:var(--warning)">${fmtMoneda(montoActual,t.moneda)}</div>
      </div>
      <div style="background:var(--warning-light);border-radius:var(--radius-sm);padding:12px;margin-bottom:12px">
        <div style="font-size:13px;font-weight:600;margin-bottom:8px">📈 Registrar aumento de precio</div>
        <p style="font-size:11px;color:var(--muted);margin-bottom:8px">El nuevo monto se aplicará desde el mes elegido en adelante. Los meses anteriores conservan el monto que ya tenían.</p>
        <div class="form-group"><label class="form-label" for="edit-tc-aum-mes">Desde el mes</label>
          <input type="month" id="edit-tc-aum-mes" class="form-input" value="${hoyYM}">
        </div>
        <div class="form-group aum-edit-monto"><label class="form-label" for="edit-tc-aum-monto">Nuevo monto</label>
          <div class="amount-wrap"><span class="amount-prefix" id="edit-tc-aum-prefix">${t.moneda==='USD'?'USD':'$'}</span>
            <input type="number" id="edit-tc-aum-monto" class="form-input amount-input" placeholder="${montoActual}" inputmode="decimal" step="any">
          </div>
        </div>
      </div>
      ${cambios.length?`
        <div class="seccion-label mb-6">Historial de aumentos</div>
        <div style="background:var(--bg);border-radius:var(--radius-sm);padding:8px 12px;margin-bottom:12px">
          ${cambios.map((c,i)=>`
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;padding:4px 0;${i<cambios.length-1?'border-bottom:1px solid var(--border)':''}">
              <span>${mesLbl(c.desde)}: <strong>${fmtMoneda(c.monto,t.moneda)}</strong></span>
              <button class="tx-del" style="color:var(--danger)" onclick="borrarCambio(${i})" title="Eliminar este aumento">×</button>
            </div>
          `).join("")}
        </div>`:""}
      </div>
      <div data-vista="fechas" class="${claseVistaEditTc("fechas")}">
      <div style="background:var(--danger-light);border-radius:var(--radius-sm);padding:12px;margin-bottom:12px">
        <div style="font-size:13px;font-weight:600;margin-bottom:6px;color:var(--danger)">🛑 Dar de baja el gasto frecuente</div>
        <p style="font-size:11px;color:var(--muted);margin-bottom:8px">Configurá un "Mes de fin" para que deje de aparecer desde ese mes en adelante. Los meses anteriores se mantienen en el historial.</p>
        <button type="button" class="btn-sm" style="color:var(--danger);width:100%" onclick="darDeBajaFrec(${t.id})">Dar de baja desde el próximo mes</button>
      </div>
      </div>
    `;
  }
  // Cuotas: edición simple
  return `
    <div style="display:inline-block;font-size:10px;font-weight:600;padding:3px 9px;border-radius:10px;background:var(--warning-light);color:var(--warning);margin-bottom:10px">${esBeneficioTc(t) ? "🎁 BENEFICIO" : `CUOTAS · ${t.cuotasTotal}x`}</div>
    <div class="form-group"><label class="form-label" for="edit-tc-desc">Descripción</label>
      <input type="text" id="edit-tc-desc" class="form-input" value="${(t.desc||'').replace(/"/g,'&quot;')}">
    </div>
    <div class="two-col">
      <div class="form-group"><label class="form-label" for="edit-tc-tarj">Tarjeta</label>
        <div class="u-row-6">
          <select id="edit-tc-tarj" class="form-select u-flex1" onchange="aplicarBancoDeTarjeta('edit-tc-tarj','edit-tc-cuenta',true)">
            ${getTarjetas().map(nm=>`<option ${t.tarjeta===nm?'selected':''}>${escapeHtml(nm)}</option>`).join("")}
            ${t.tarjeta && !getTarjetas().includes(t.tarjeta)?`<option selected>${escapeHtml(t.tarjeta)}</option>`:""}
          </select>
          <button type="button" class="btn-sm" onclick="agregarTarjetaRapida('edit-tc-tarj')" title="Agregar tarjeta nueva">+</button>
        </div>
      </div>
      <div class="form-group"><label class="form-label" for="edit-tc-cat">Categoría</label>
        <input type="text" id="edit-tc-cat" class="form-input" value="${escapeHtml(t.cat)}">
      </div>
    </div>
    <div class="form-group"><label class="form-label" for="edit-tc-moneda">Moneda</label>
      <select id="edit-tc-moneda" class="form-select" onchange="document.getElementById('edit-tc-prefix').textContent=this.value==='USD'?'USD':'$'">
        <option value="ARS" ${(t.moneda||'ARS')==='ARS'?'selected':''}>🇦🇷 Pesos (ARS)</option>
        <option value="USD" ${t.moneda==='USD'?'selected':''}>🇺🇸 Dólares (USD)</option>
      </select>
    </div>
    <div class="form-group"><label class="form-label" for="edit-tc-total">Monto total</label>
      <div class="amount-wrap"><span class="amount-prefix" id="edit-tc-prefix">${t.moneda==='USD'?'USD':'$'}</span>
        <input type="number" id="edit-tc-total" class="form-input amount-input" value="${t.total||0}" inputmode="decimal" step="any">
      </div>
      <label class="opt-row" style="--chk:var(--success);margin-top:10px"><span class="opt-icon">🎁</span><span class="opt-text"><span class="opt-title">Es un beneficio o devolución</span><span class="opt-sub">Resta de lo que pagás en el resumen</span></span>
        <input type="checkbox" id="edit-tc-beneficio" class="chk-custom"${esBeneficioTc(t)?" checked":""}></label>
    </div>
    <div class="two-col">
      <div class="form-group"><label class="form-label" for="edit-tc-cuotas">Cuotas totales</label>
        <input type="number" id="edit-tc-cuotas" class="form-input" value="${t.cuotasTotal||1}" min="1">
      </div>
      <div class="form-group"><label class="form-label" for="edit-tc-inicio">1ª cuota en</label>
        <input type="month" id="edit-tc-inicio" class="form-input" value="${t.mesInicio||''}">
      </div>
    </div>
    <div class="form-group"><label class="form-label" for="edit-tc-cuenta">Cuenta</label>
      <div class="u-row">
        <select id="edit-tc-cuenta" class="form-select u-flex1">
          ${getCuentas().map(c=>`<option ${t.cuenta===c?'selected':''}>${escapeHtml(c)}</option>`).join("")}
          ${t.cuenta && !getCuentas().includes(t.cuenta)?`<option selected>${escapeHtml(t.cuenta)}</option>`:""}
        </select>
        <button type="button" class="btn-sm" onclick="agregarCuentaRapida('edit-tc-cuenta')" title="Agregar cuenta nueva">+ Cta</button>
      </div>
    </div>
    <div class="form-group"><label class="form-label" for="edit-tc-nota">Nota</label>
      <textarea id="edit-tc-nota" class="form-textarea">${(t.nota||'').replace(/</g,'&lt;')}</textarea>
    </div>
  `;
}

// El formulario de una compra en cuotas se ve por partes (Datos · Monto y cuotas · Todo); el del gasto frecuente ya trae su propia barra (ver renderEditTcFormBase).
function renderEditTcForm(t){
  return t.frecuente ? renderEditTcFormBase(t) : conVistasEdicion(renderEditTcFormBase(t), "cuotas");
}
// Al elegir otro mes en "Tarjeta desde el mes", el selector muestra la tarjeta que regía en ese mes.
function onEditTcTarjMes(){
  const t=tcs.find(x=>x.id===editingTcId);
  const mes=document.getElementById("edit-tc-tarj-mes").value;
  const sel=document.getElementById("edit-tc-tarj");
  if(!t || !mes || !sel) return;
  const nombre=getTarjetaEnMes(t, (t.mesInicio && mes<t.mesInicio) ? t.mesInicio : mes);
  if(nombre && ![...sel.options].some(o=>o.value===nombre)) sel.add(new Option(nombre));
  if(nombre) sel.value=nombre;
}

// Elimina un cambio de tarjeta del historial del gasto frecuente en edición (los meses afectados
// vuelven a la tarjeta que regía antes de ese cambio).
function borrarCambioTarjeta(idx){
  const t=tcs.find(x=>x.id===editingTcId);
  if(!t||!Array.isArray(t.tarjetas)) return;
  const ord=t.tarjetas.slice().sort((a,b)=>a.desde.localeCompare(b.desde));
  const quitar=ord[idx];
  if(!quitar) return;
  t.tarjetas=t.tarjetas.filter(c=>c!==quitar);
  save();
  renderTarjetas();
  document.getElementById("edit-form-content").innerHTML=renderEditTcForm(t);
}

function borrarCambio(idx){
  const t=tcs.find(x=>x.id===editingTcId);
  if(!t||!Array.isArray(t.cambios)) return;
  t.cambios.splice(idx,1);
  save();
  // Re-renderizar el modal
  document.getElementById("edit-form-content").innerHTML=renderEditTcForm(t);
}

// Cierra un gasto frecuente de tarjeta poniendo mesFin = mes actual.
// Preserva todos los movimientos anteriores (siguen apareciendo en sus meses).
async function darDeBajaFrec(id){
  const t=tcs.find(x=>x.id===id);
  if(!t||!t.frecuente){return;}
  // Usa el mes que el usuario está viendo en la pestaña Tarjetas
  const mesDeBaja = (typeof mesTc==="string" && mesTc) ? mesTc : currentYM();
  if(!await mostrarConfirm(`¿Dar de baja "${t.desc}" desde ${mesLbl(mesDeBaja)} en adelante?\n\nLos meses anteriores se mantienen en el historial.`, {textoOk:"Dar de baja"})){return;}
  // mesFin es el último mes INCLUIDO: dar de baja desde X significa mesFin = X-1
  t.mesFin = addMonths(mesDeBaja, -1);
  save();
  showToast(`Gasto frecuente dado de baja desde ${mesLbl(mesDeBaja)} ✓`);
  closeEditModal();
  renderMovs();
  renderTarjetas();
}

// Versión para GASTO frecuente (movs[], no tcs[])
async function darDeBajaFrecGasto(id){
  const m=movs.find(x=>x.id===id);
  if(!m||!m.frecuente){return;}
  const nom=nombreFrecuente(m), Nom=nom.charAt(0).toUpperCase()+nom.slice(1);
  // Usa el mes que el usuario está viendo en la pestaña Movimientos
  const mesDeBaja = (typeof mesActual==="string" && mesActual) ? mesActual : currentYM();
  if(!await mostrarConfirm(`¿Dar de baja este ${nom} desde ${mesLbl(mesDeBaja)} en adelante?\n\nLos meses anteriores se mantienen en el historial.`, {textoOk:"Dar de baja"})){return;}
  m.mesFin = addMonths(mesDeBaja, -1);
  save();
  showToast(`${Nom} dado de baja desde ${mesLbl(mesDeBaja)} ✓`);
  closeEditModal();
  renderMovs();
}

// Elimina un cambio del historial de aumentos del gasto frecuente en edición
function borrarCambioFrec(idx){
  const m=movs.find(x=>x.id===editingId);
  if(!m||!Array.isArray(m.cambios)) return;
  m.cambios.splice(idx,1);
  save();
  document.getElementById("edit-form-content").innerHTML=renderEditForm(m);
  if(m.tipo==="Gasto"||m.tipo==="Ingreso") populateEditCatSelect(m.tipo,m.cat,m.subcat);
}

function guardarEditTc(){
  const t=tcs.find(x=>x.id===editingTcId);
  if(!t){closeEditModal();return;}
  const desc=document.getElementById("edit-tc-desc").value.trim();
  if(!desc){ irAlCampoEdit("edit-tc-desc"); showToast("La descripción no puede estar vacía");return;}
  t.desc=desc;
  const tarjetaElegida=document.getElementById("edit-tc-tarj").value.trim();
  if(t.frecuente){
    // Un frecuente no reescribe su tarjeta: el cambio rige desde el mes elegido y los anteriores quedan igual.
    const desdeTarj=document.getElementById("edit-tc-tarj-mes").value||editingTcYM||currentYM();
    cambiarTarjetaFrecuente(t, desdeTarj, tarjetaElegida, document.getElementById("edit-tc-tarj-solo").checked);
  } else {
    t.tarjeta=tarjetaElegida||t.tarjeta;
  }
  t.cat=document.getElementById("edit-tc-cat").value.trim()||t.cat;
  t.nota=document.getElementById("edit-tc-nota").value.trim();
  const cuentaEl=document.getElementById("edit-tc-cuenta");
  if(cuentaEl) t.cuenta=cuentaEl.value;
  if(t.frecuente){
    const ini=document.getElementById("edit-tc-inicio").value;
    const fin=document.getElementById("edit-tc-fin").value||null;
    if(!ini){showToast("Indicá el mes de inicio");return;}
    if(fin&&fin<ini){showToast("El mes de fin no puede ser antes del inicio");return;}
    t.mesInicio=ini;
    t.mesFin=fin;
    const diaTc=diaValido(document.getElementById("edit-tc-frec-dia")?.value);
    if(diaTc!==null) t.diaVto=diaTc; else delete t.diaVto;
    // Guardar moneda
    const monedaFrecEl=document.getElementById("edit-tc-moneda-frec");
    if(monedaFrecEl) t.moneda=monedaFrecEl.value;
    // Procesar aumento si está cargado
    const aumMes=document.getElementById("edit-tc-aum-mes").value;
    const aumMonto=parseFloat(document.getElementById("edit-tc-aum-monto").value)||0;
    if(aumMes&&aumMonto>0){
      if(!Array.isArray(t.cambios)) t.cambios=[];
      // Si ya hay un cambio para ese mes, lo reemplazamos
      const existIdx=t.cambios.findIndex(c=>c.desde===aumMes);
      if(existIdx>=0) t.cambios[existIdx].monto=Math.round(aumMonto*100)/100;
      else t.cambios.push({desde:aumMes, monto:Math.round(aumMonto*100)/100});
    }
  } else {
    const total=parseFloat(document.getElementById("edit-tc-total").value)||0;
    const cuotas=parseInt(document.getElementById("edit-tc-cuotas").value)||1;
    const ini=document.getElementById("edit-tc-inicio").value;
    const monedaEl=document.getElementById("edit-tc-moneda");
    if(total<=0){showToast("Ingresá un monto válido");return;}
    if(!ini){showToast("Indicá el mes de la 1ª cuota");return;}
    t.total=Math.round(total*100)/100;
    if(document.getElementById("edit-tc-beneficio")?.checked) t.beneficio=true; else delete t.beneficio;
    t.cuotasTotal=cuotas;
    t.mesInicio=ini;
    if(monedaEl) t.moneda=monedaEl.value;
  }
  save();
  closeEditModal();
  showToast("Tarjeta actualizada ✓");
  renderTarjetas();
  // Restaurar handler original del botón guardar (para movimientos)
  const btnGuardar=document.querySelector("#modal-edit .btn-primary");
  if(btnGuardar) btnGuardar.setAttribute("onclick","guardarEdit()");
  editingTcId=null;
}

