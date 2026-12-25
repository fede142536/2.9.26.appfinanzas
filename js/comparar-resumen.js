// ═══════════════════════════════════════════
// COMPARAR CON EL RESUMEN DEL BANCO O DE LA TARJETA
// ═══════════════════════════════════════════
// Conciliar dice CUÁNTO no coincide; esto dice QUÉ. Se elige el archivo que da el banco (Excel, CSV o PDF) o se pega el texto, y cada renglón se busca entre lo
// cargado: lo que falta cargar, lo que está con otro monto y lo que está en la app pero no en el resumen. No depende del banco: las columnas se detectan solas.
// El archivo se lee en el celular: no se manda a ningún lado y no se guarda (al cerrar la app hay que volver a elegirlo). Nada se carga sin que lo toques.

const CR_MESES={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,set:9,oct:10,nov:11,dic:12};
const COMP_DIAS=5;            // el banco suele registrar la compra unos días después
const COMP_DIAS_LEJOS=12;     // mismo monto, fecha bastante distinta: probablemente sea ese
// Renglones que no son un movimiento: totales, saldos, vencimientos.
const COMP_IGNORAR=/\b(saldo (anterior|inicial|final|actual|al|del|pendiente)|(sub)?total(es)? (a pagar|consumos?|del?|en|cuotas?|general|pesos|dolares|tarjeta|resumen|impuestos?|titular|adicional)\b|(sub)?total(es)?:?$|pago minimo|su pago|vencimiento|proximo (cierre|vto)|cierre (anterior|actual)|limite de|tasa nominal|t\.?n\.?a\b|cft)/;

// ── Leer montos y fechas ──
// Pura. "1.234,56" · "1,234.56" · "$ -1.234" · "(500,00)" · "500,00-" → número con signo, o null.
function montoDeResumen(v){
  if(typeof v==="number") return isFinite(v) ? v : null;
  let s=String(v==null ? "" : v).trim(); if(!/\d/.test(s)) return null;
  const neg=/^\(.*\)$/.test(s) || /[-−–]\s*(u\$s|us\$|usd|\$)?\s*[\d.,]+\s*$/i.test(s) || /\d\s*[-−–]$/.test(s) || /^[-−–]/.test(s);
  s=s.replace(/u\$s|us\$|usd|ars|[$()\s−–+-]/gi,"");
  if(!/^[\d.,]+$/.test(s)) return null;
  const c=s.lastIndexOf(","), p=s.lastIndexOf(".");
  if(c>=0 && p>=0) s=c>p ? s.replace(/\./g,"").replace(",",".") : s.replace(/,/g,"");
  else if(c>=0) s=/,\d{1,2}$/.test(s) && s.indexOf(",")===c ? s.replace(",",".") : s.replace(/,/g,"");
  else if(p>=0 && (s.indexOf(".")!==p || /\.\d{3}$/.test(s))) s=s.replace(/\./g,"");   // "1.234" son mil doscientos, no uno con veintitrés
  const n=parseFloat(s); return isFinite(n) ? (neg ? -n : n) : null;
}
const isoValida=(y,m,d)=>{ const f=new Date(Date.UTC(y,m-1,d)); return y>=2000 && y<2100 && f.getUTCMonth()===m-1 && f.getUTCDate()===d ? f.toISOString().slice(0,10) : ""; };
// Pura. Busca una fecha al PRINCIPIO del texto. Devuelve {iso, resto} o null. Sin año, se toma el más reciente que no quede en el futuro.
function fechaAlPrincipio(texto, hoyISO){
  const s=String(texto||"").replace(/^[\s|*•·]+/,"");
  let m=s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?!\d)/), y, mes, d;
  if(m){ y=+m[1]; mes=+m[2]; d=+m[3]; }
  else if((m=s.match(/^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{4}|\d{2}))?(?![\d,]|\.\d)/))){ d=+m[1]; mes=+m[2]; y=m[3] ? +m[3] : 0; }
  else if((m=s.match(/^(\d{1,2})(?:\s+de)?[\s\/.-]+(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?(?:(?:\s+de)?[\s\/.-]+(\d{4}|\d{2})(?![\d.,\/]))?/i))){ d=+m[1]; mes=CR_MESES[m[2].toLowerCase()]; y=m[3] ? +m[3] : 0; }
  else return null;
  if(y>0 && y<100) y+=2000;
  if(!y){ y=+String(hoyISO).slice(0,4); if(isoValida(y,mes,d)>sumarDiasISO(hoyISO,5)) y--; }
  const iso=isoValida(y,mes,d); return iso ? {iso, resto:s.slice(m[0].length)} : null;
}
// Pura. Una celda de fecha: texto, o el número de serie de Excel.
function fechaDeCelda(v, hoyISO){
  if(typeof v==="number") return v>30000 && v<80000 ? new Date(Math.round((Math.floor(v)-25569)*86400000)).toISOString().slice(0,10) : "";
  const f=fechaAlPrincipio(v, hoyISO); return f ? f.iso : "";
}
// Pura. "Cuota 3/6", "C.03/06", "03/06" → {n, de}.
function cuotaDeTexto(s){
  const m=String(s||"").match(/(?:^|[\s(])(?:c(?:uota|ta)?s?\.?\s*)?0*(\d{1,2})\s*(?:\/|de)\s*0*(\d{1,2})(?=$|[\s)])/i);
  return m && +m[1]>=1 && +m[2]>=2 && +m[2]<=60 && +m[1]<=+m[2] ? {n:+m[1], de:+m[2], txt:m[0]} : null;
}
// Pura. Saca códigos y mayúsculas sostenidas: "K MERPAGO*VERDULERIA 0045812" → "Merpago verduleria".
function descDeResumen(s){
  let t=String(s||"").replace(/[*_|]+/g," ").replace(/\b\d{5,}\b/g," ").replace(/\s+/g," ").trim().replace(/^[A-Z*]\s+(?=\S{3})/,"").replace(/[\s\-–·.,:]+$/,"");
  if(t && t===t.toUpperCase()) t=t.charAt(0)+t.slice(1).toLowerCase();
  return t.slice(0,80);
}
const sinAcentosMin=s=>String(s==null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
// «Intereses financiación TNA 80%» es un cargo, aunque nombre la tasa.
const seIgnora=desc=>{ const t=sinAcentosMin(desc); return COMP_IGNORAR.test(t) && !(esCargoDeTarjeta(t) && !/\b(total(es)?|subtotal|saldo|limite|pago|vencimiento|cierre)\b/.test(t)); };
const sirveFila=f=>f && f.fecha && f.monto && !seIgnora(f.desc);

// ── Una planilla (Excel, CSV o una tabla pegada) ──
// Pura. `m`: filas de celdas. Devuelve [{fecha, desc, monto (con signo), columna:"debito"|"credito"|"importe", moneda, cuota}].
function filasDeTabla(m, hoyISO){
  const N=c=>sinAcentosMin(c), tipos=c=>{
    const t=N(c); if(!t || t.length>45) return "";
    if(/saldo|balance/.test(t)) return "saldo";
    if(/fecha|^dia$|date/.test(t)) return "fecha";
    if(/cuota/.test(t)) return "cuota";
    if(/^moneda|currency/.test(t)) return "moneda";
    if(/dolar|usd|u\$s|us\$/.test(t)) return "usd";
    if(/debito|^debe|egreso|salida/.test(t)) return "debito";
    if(/credito|^haber|entrada|^ingreso/.test(t)) return "credito";
    if(/importe|monto|pesos|valor|amount|^\$$/.test(t)) return "importe";
    if(/descrip|detalle|concepto|comercio|establecimiento|movimiento|operacion|referencia|leyenda|transaction/.test(t)) return "desc";
    return "";
  };
  let cab=-1, cols=[];
  for(let i=0;i<Math.min(m.length,60);i++){
    const t=(m[i]||[]).map(tipos);
    if(t.includes("fecha") && t.some(x=>["importe","debito","credito","usd"].includes(x))){ cab=i; cols=t; break; }
  }
  const col=x=>cols.indexOf(x);
  if(cab<0){   // sin encabezado: se mira qué hay en cada columna
    const ancho=Math.max(0,...m.map(f=>(f||[]).length)), filas=m.filter(f=>(f||[]).some(c=>String(c).trim()!==""));
    if(!filas.length) return [];
    const parte=(i,fn)=>filas.filter(f=>fn(f[i])).length/filas.length;
    cols=Array(ancho).fill("");
    let iF=-1; for(let i=0;i<ancho && iF<0;i++) if(parte(i,c=>typeof c==="string" && !!fechaDeCelda(c,hoyISO))>=.6 || parte(i,c=>typeof c==="number" && c>40000 && c<60000 && Number.isInteger(c))>=.9) iF=i;
    if(iF<0) return [];
    cols[iF]="fecha";
    const nums=[]; for(let i=0;i<ancho;i++) if(i!==iF && parte(i,c=>montoDeResumen(c)!==null && !fechaDeCelda(typeof c==="string"?c:"",hoyISO))>=.5 && parte(i,c=>/[.,]\d{1,2}\D*$|\$/.test(String(c)))>0) nums.push(i);
    if(!nums.length) for(let i=0;i<ancho;i++) if(i!==iF && parte(i,c=>montoDeResumen(c)!==null)>=.9){ nums.push(i); break; }
    if(!nums.length) return [];
    cols[nums[0]]="importe"; if(nums.length>1) cols[nums[nums.length-1]]="saldo";
    let iD=-1, largo=0; for(let i=0;i<ancho;i++) if(!cols[i]){ const l=filas.reduce((s,f)=>s+(/[a-z]{3}/i.test(String(f[i]||"")) ? String(f[i]).length : 0),0); if(l>largo){ largo=l; iD=i; } }
    if(iD>=0) cols[iD]="desc";
  }
  const iDesc=cols.map((c,i)=>c==="desc"?i:-1).filter(i=>i>=0), out=[];
  m.slice(cab+1).forEach(f=>{
    f=f||[]; const fecha=fechaDeCelda(f[col("fecha")], hoyISO); if(!fecha) return;
    const desc=[...new Set(iDesc.map(i=>String(f[i]||"").trim()).filter(x=>x && /[a-z]{2}/i.test(x)))].slice(0,2).join(" ");
    const v=c=>col(c)>=0 ? montoDeResumen(f[col(c)]) : null;
    const cuota=(col("cuota")>=0 ? cuotaDeTexto(f[col("cuota")]) : null) || cuotaDeTexto(desc);
    const mon=col("moneda")>=0 && /usd|dolar|u\$s|us\$/.test(N(f[col("moneda")])) ? "USD" : "ARS";
    const poner=(monto,columna,moneda)=>{ if(monto) out.push({fecha, desc:descDeResumen(cuota ? desc.replace(cuota.txt," ") : desc), monto, columna, moneda, cuota:cuota ? {n:cuota.n,de:cuota.de} : null}); };
    poner(v("debito") && Math.abs(v("debito")),"debito",mon); poner(v("credito") && Math.abs(v("credito")),"credito",mon);
    if(!v("debito") && !v("credito")) poner(v("importe"),"importe",mon);
    poner(v("usd"),"importe","USD");
  });
  return out.filter(sirveFila);
}

// ── Texto suelto (pegado del homebanking, o sacado de un PDF) ──
// Un monto lleva centavos ("1.234,56") o el signo $; así no se confunden los números de comprobante.
const RE_MONTO=/([-−–(]\s*)?(u\$s|us\$|usd|\$)?\s*([-−–]\s*)?(\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+[.,]\d{2}|(?<=\$\s?[-−–]?\s?)\d{1,3}(?:\.\d{3})*)(?![\d\/]|[.,]\d)(\s*[-−–)](?=\s|$))?/gi;
function montosDeLinea(s){
  const out=[]; for(const m of String(s).matchAll(RE_MONTO)){
    const n=montoDeResumen(m[4]); if(n===null) continue;
    const neg=!!(m[1]||m[3]||(m[5]&&/[-−–)]/.test(m[5])));
    out.push({valor:neg ? -n : n, usd:/u|s\$/i.test(m[2]||""), i:m.index});
  }
  return out;
}
// Pura. Cada movimiento empieza con su fecha; la descripción y el monto pueden venir en los renglones siguientes (así copian las apps de los bancos).
function filasDeTexto(texto, hoyISO){
  const tab=String(texto||"").split(/\r?\n/).filter(l=>l.trim()).map(l=>l.split("\t"));
  if(tab.filter(f=>f.length>=3).length>=Math.max(1,tab.length*.5)){ const t=filasDeTabla(tab, hoyISO); if(t.length) return t; }
  const out=[]; let ab=null, previa="", ultima="";
  String(texto||"").split(/\r?\n/).forEach(cruda=>{
    const l=cruda.replace(/\t/g,"  ").trim(); if(!l) return;
    const f=fechaAlPrincipio(l, hoyISO); let resto=l;
    if(!f && !ab){ const c=cargoSinFecha(l); if(c){ out.push({fecha:ultima||hoyISO, desc:descDeResumen(c.desc), crudo:c.desc, monto:c.monto, saldo:null, columna:"importe", moneda:c.usd ? "USD" : "ARS", cuota:null, sinFecha:true}); return; } }
    if(f){ const otra=fechaAlPrincipio(f.resto, hoyISO); resto=otra ? otra.resto : f.resto; ab={fecha:f.iso, desc:"", n:0}; ultima=f.iso; }   // "fecha de la compra, fecha del cargo": vale la primera
    else if(!ab){ previa=l; return; }
    resto=resto.replace(RES_PORCENTAJE," ");
    const ms=montosDeLinea(resto);
    if(!ms.length){ ab.desc=(ab.desc+" "+resto).trim(); if(++ab.n>4){ ab=null; } return; }
    let d=(ab.desc+" "+resto.slice(0,ms[0].i)).trim(); if(!/[a-z]{2}/i.test(d)) d=previa;
    const cuota=cuotaDeTexto(d), usd=ms.find(x=>x.usd);
    out.push({fecha:ab.fecha, desc:descDeResumen(cuota ? d.replace(cuota.txt," ") : d.replace(/(u\$s|us\$|usd|\$)\s*$/i,"")), crudo:d, monto:(usd||ms[0]).valor, saldo:!usd && ms.length>1 ? ms[ms.length-1].valor : null,
      columna:"importe", moneda:usd ? "USD" : "ARS", cuota:cuota ? {n:cuota.n,de:cuota.de} : null});
    ab=null; previa="";
  });
  // En el resumen de una cuenta el segundo número es el saldo: si sube o baja justo en el importe, dice si entró o salió.
  out.forEach((r,i)=>{
    const va=o=>o && o.saldo!==null && r.saldo!==null && Math.abs(Math.abs(r.saldo-o.saldo)-Math.abs(r.monto))<.02 ? Math.sign(r.saldo-o.saldo) : 0;
    const s=va(out[i-1])||va(out[i+1]); if(s){ r.columna=s>0 ? "credito" : "debito"; r.monto=Math.abs(r.monto); }
  });
  return out.some(r=>!r.sinFecha) ? out.filter(r=>r.monto && !seIgnora(r.crudo)).map(({crudo,saldo,...r})=>r) : [];   // solo letra chica: no es un resumen
}

// Pura. Le pone a cada renglón si la plata salió (-1), entró (1) o no se sabe (0). En una tarjeta un importe positivo es un consumo; en una cuenta, un ingreso.
const COMP_BENEFICIO=/\b(bonif\w*|devol\w*|dev|reint\w*|benef\w*|promo\w*|descuentos?|dto|cashback|anulac\w*|ajustes?|nota de credito|creditos?|cred|cr|ahorro)\b/;
function conSentido(filas, esTarjeta){
  if(esTarjeta){   // algunos resúmenes ponen las COMPRAS en negativo: si la mayoría lo está (y no son bonificaciones), se lee al revés
    const conSigno=filas.filter(f=>f.columna==="importe" && !COMP_BENEFICIO.test(sinAcentosMin(f.desc)) && !/\bpagos?\b|\bgracias\b/.test(sinAcentosMin(f.desc))), neg=conSigno.filter(f=>f.monto<0).length;
    if(neg>1 && neg>conSigno.length-neg) filas=filas.map(f=>f.columna==="importe" ? {...f, monto:-f.monto} : f);
  }
  const hayNeg=filas.some(f=>f.columna==="importe" && f.monto<0);
  return filas.map(f=>({...f, monto:Math.round(Math.abs(f.monto)*100)/100,
    signo:f.columna==="debito" ? -1 : f.columna==="credito" ? 1 : esTarjeta ? (f.monto>0 ? -1 : 1) : hayNeg ? (f.monto<0 ? -1 : 1) : 0}));
}

// Pura. Gasto o ingreso, para armar la carga. Si el resumen no lo dice, se mira cómo se llama.
const tipoDeRenglon=f=>f.signo>0 || (f.signo===0 && /\b(haber(es)?|sueldo|acredita\w*|recibid[ao]|deposito|reintegro|devolucion|cobro)\b/.test(sinAcentosMin(f.desc))) ? "Ingreso" : "Gasto";

// Pura. Renglones del banco que mueven plata pero no son un gasto ni un ingreso: cargarlos como tales la contaría dos veces. null si es un movimiento común.
function pistaDeRenglon(f){
  const t=sinAcentosMin(f.desc), sale=f.signo<=0;
  if(/\b(comision|impuesto|iva|percepcion|sellos|interes(es)?)\b/.test(t)) return null;   // la comisión por la extracción sí es un gasto
  if(sale && /\bextracc\w*|\bretiro\b.*\b(efectivo|cajero|atm|dinero)\b|\bcajero autom/.test(t)) return "efectivo";
  if(sale && /\bpago\b.*\b(tarjetas?|tarj|tc|visa|master(card)?|amex|american express)\b|\bresumen (de )?(la )?(tarjeta|visa|master)/.test(t) && !/\bpago con\b|\b(tarjeta|tarj|visa|master\w*) (de )?debito\b(?! aut)/.test(t)) return "tarjeta";
  if(/\b(fima|fci|fondos? comun(es)?|cuotapartes?|plazo fijo|rescate|suscripcion (de |a )?fondos?)\b/.test(t)) return "inversion";
  if(/\bcuentas? propias?\b|\bmismo titular\b|\bentre (mis |tus |sus )?cuentas\b/.test(t)) return "propia";
  return null;
}
// Pura. Lo que viene a favor en el resumen de una TARJETA: un beneficio (baja lo que pagás) o tu propio pago del resumen anterior.
function pistaDeTarjeta(f){
  if(!(f.signo>0)) return null;
  const t=sinAcentosMin(f.desc);
  return /\bpagos?\b|\bgracias\b|\btransferencias?\b/.test(t) && !COMP_BENEFICIO.test(t) ? "pagotc" : "beneficio";
}
// El mismo beneficio cargado antes como ingreso (así lo hacía la app): si se carga también en la tarjeta, cuenta dos veces.
const ingresoDelBeneficio=f=>movs.find(m=>m.tipo==="Ingreso" && !m.frecuente && !m.cambioId && !m.devolucionDeId && !m.origenInvId && (m.moneda==="USD" ? "USD" : "ARS")===f.moneda
  && Math.abs((f.moneda==="USD" ? m.importeOrig : m.importe)-f.monto)<=1 && diasEntreISO(String(m.fecha||"").slice(0,10), f.fecha)<=COMP_DIAS);
const COMP_PISTAS={beneficio:"🎁 Beneficio: resta de lo que pagás", pagotc:"Es tu pago de un resumen anterior, no un beneficio", efectivo:"Es plata que sacaste, no un gasto: pasa a Efectivo", tarjeta:"Es el pago de la tarjeta: esas compras ya cuentan en Tarjetas", inversion:"Parece una inversión, no un gasto ni un ingreso", propia:"Parece plata entre tus cuentas: no es gasto ni ingreso"};

// ── Comparar ──
// Pura. `cands`: lo cargado en la app: {id, tc, fecha, montos:[…], moneda, signo, texto, propia (es de esta cuenta o tarjeta), flexible (se repite cada mes: no importa el día), cuotas, cuenta}.
// Cada renglón se queda con el candidato más parecido y cada candidato se usa una sola vez, así dos viajes iguales necesitan dos cargas.
function compararFilas(filas, cands, {desde, hasta}={}){
  const pares=[];
  filas.forEach((f,i)=>{
    const pal=new Set(palabrasClave(f.desc));
    cands.forEach((c,j)=>{
      if(c.moneda!==f.moneda || (f.signo && c.signo && f.signo!==c.signo)) return;
      if(f.cargo && !esCargoYaCargado(c.texto)) return;   // un impuesto no es «la compra que justo costó lo mismo»
      const dm=Math.min(...c.montos.map(x=>Math.abs(x-f.monto)));
      if(dm>1 && dm>f.monto*.1) return;
      const mismaCuota=f.cuota && c.cuotas===f.cuota.de;
      const dd=mismaCuota ? 0 : c.flexible ? (c.fecha.slice(0,7)===f.fecha.slice(0,7) ? 1 : diasEntreISO(c.fecha,f.fecha)) : diasEntreISO(c.fecha,f.fecha);
      const palabra=palabrasClave(c.texto).some(p=>pal.has(p));
      let nivel=-1;
      if(dm<=1) nivel=dd<=COMP_DIAS ? 0 : dd<=COMP_DIAS_LEJOS || (palabra && dd<=20) ? 1 : -1;
      else if(dd<=3 && (palabra || dm<=f.monto*.02)) nivel=2;
      if(nivel<0) return;
      pares.push({i,j,nivel,costo:nivel*1000+dd*10+dm/f.monto*100+(c.propia?0:15)-(palabra?8:0)});
    });
  });
  pares.sort((a,b)=>a.costo-b.costo);
  const deFila=new Map(), usado=new Set();
  pares.forEach(p=>{ if(deFila.has(p.i) || usado.has(p.j)) return; deFila.set(p.i,p); usado.add(p.j); });
  const r={coinciden:[], distintos:[], faltan:[], sobran:[]};
  filas.forEach((f,i)=>{ const p=deFila.get(i); if(!p) r.faltan.push({i,f}); else (p.nivel===2 ? r.distintos : r.coinciden).push({i,f,c:cands[p.j],lejos:p.nivel===1}); });
  r.sobran=cands.filter((c,j)=>!usado.has(j) && c.propia && !c.noEsperar && c.fecha>=desde && c.fecha<=hasta);
  return r;
}

function mesesDesdeHasta(a,b){ const out=[]; for(let ym=a; ym<=b && out.length<60; ym=addMonths(ym,1)) out.push(ym); return out; }
// Lo que la app tiene de esa cuenta (y de las demás, por si lo cargaste en otra) alrededor de esas fechas.
function candidatosDeCuenta(cuenta, desde, hasta){
  const out=[], a=sumarDiasISO(desde,-20), b=sumarDiasISO(hasta,20);
  mesesDesdeHasta(a.slice(0,7), b.slice(0,7)).forEach(ym=>getMesMov(ym).forEach(m=>{
    const fecha=String(m.fecha||"").slice(0,10), virtual=!!m._isFrecVirtual;
    if(!virtual && (fecha<a || fecha>b)) return;
    if(m.soloPosicion || m.ajusteSaldo) return;
    let moneda=m.moneda==="USD" ? "USD" : "ARS", monto=moneda==="USD" ? m.importeOrig : m.importe, signo=m.tipo==="Ingreso" ? 1 : -1;
    if(m.tipo==="Inversion"){ moneda=m.importeUSD>0 && !(m.importe>0) ? "USD" : "ARS"; monto=moneda==="USD" ? m.importeUSD : m.importe; signo=isInvSalida(m) ? 1 : -1; }
    if(!(monto>0)) return;
    out.push({id:m.id, tc:false, fecha, montos:[monto], moneda, signo, texto:[m.nota,m.ticker,m.cat,m.subcat].filter(Boolean).join(" "), titulo:m.nota||m.ticker||m.subcat||m.cat||m.tipo, cuenta:m.cuenta||"",
      propia:(m.cuenta||"")===cuenta, flexible:virtual, noEsperar:!!(m.esAhorro||m.usaAhorro||m.traspaso||m.origenInvId) || (virtual && !m.pagado)});   // los movimientos de tus fondos no siempre pasan por el banco
    // La otra punta de un traspaso: en el resumen de la cuenta que la recibe, esa plata figura entrando.
    if(m.cuentaDestino && m.cuentaDestino===cuenta) out.push({...out[out.length-1], signo:1, cuenta, propia:true, noEsperar:true});
  }));
  return out;
}
function candidatosDeTarjeta(tarjeta, desde, hasta){
  const out=[], ini=addMonths(desde.slice(0,7),-1), fin=addMonths(hasta.slice(0,7),2);
  tcs.forEach(t=>{
    const base={id:t.id, tc:true, moneda:t.moneda==="USD"?"USD":"ARS", signo:esBeneficioTc(t) ? 1 : -1, texto:[t.desc,t.nota,t.cat].filter(Boolean).join(" "), titulo:t.desc||t.cat||"Compra", cuenta:t.tarjeta||""};
    if(t.frecuente){
      mesesDesdeHasta(desde.slice(0,7), hasta.slice(0,7)).forEach(ym=>{ if(getCuotaEnMes(t,ym) || getCuotaEnMes(t,addMonths(ym,1))) out.push({...base, fecha:`${ym}-01`, flexible:true, montos:[...new Set([getMontoEnMes(t,ym),getMontoEnMes(t,addMonths(ym,1))])], propia:getTarjetaEnMes(t,ym)===tarjeta, noEsperar:true}); });
      return;
    }
    if(!mesesDesdeHasta(ini,fin).some(ym=>getCuotaEnMes(t,ym))) return;
    out.push({...base, fecha:String(t.fecha||(t.mesInicio+"-01")).slice(0,10), montos:[...new Set([montoTcSinSigno(t,t.mesInicio),t.total])], cuotas:t.cuotasTotal, propia:t.tarjeta===tarjeta});
  });
  return out;
}

// ── Leer el archivo ──
function matrizDeArchivo(buffer, nombre){
  if(/\.(csv|txt)$/i.test(nombre)){
    const bytes=new Uint8Array(buffer); let t;
    try{ t=new TextDecoder("utf-8",{fatal:true}).decode(bytes); }catch(e){ t=new TextDecoder("windows-1252").decode(bytes); }   // varios bancos exportan con la codificación vieja de Windows
    t=t.replace(/^\uFEFF/,"");
    if(/\.txt$/i.test(nombre)) return {texto:t};
    return {hojas:[XLSX.utils.sheet_to_json(Object.values(XLSX.read(t,{type:"string",raw:true}).Sheets)[0],{header:1,raw:true,defval:""})]};
  }
  const wb=XLSX.read(new Uint8Array(buffer),{type:"array",raw:true,cellDates:false});
  return {hojas:wb.SheetNames.map(n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:""}))};
}
// Pura. Los pedacitos de texto de una página de PDF → renglones. `cols` recuerda dónde está la columna de dólares, que en el texto suelto se perdería.
function renglonesDePdf(items, cols){
  const filas=[]; items.filter(t=>t.str && t.str.trim()).map(t=>({s:t.str, x:t.transform[4], y:t.transform[5], x2:t.transform[4]+(t.width||0), alto:t.height||8}))
    .sort((a,b)=>b.y-a.y || a.x-b.x).forEach(t=>{ const f=filas.find(r=>Math.abs(r.y-t.y)<=Math.max(2,t.alto*.35)); if(f) f.t.push(t); else filas.push({y:t.y,t:[t]}); });
  return filas.map(f=>{
    f.t.sort((a,b)=>a.x-b.x);
    const pes=f.t.find(t=>/pesos/i.test(t.s)), dol=f.t.find(t=>/d[oó]lares|u\$s/i.test(t.s));
    if(pes && dol && pes!==dol){ cols.pesos=pes.x2; cols.dolares=dol.x2; }
    let out="", fin=null;
    f.t.forEach(t=>{
      const esMonto=/^\s*[-−]?\s*[\d.]+,\d{2}\s*[-−]?\s*$/.test(t.s), usd=esMonto && cols.dolares!==undefined && Math.abs(t.x2-cols.dolares)<Math.abs(t.x2-cols.pesos);
      const hueco=fin===null ? "" : t.x-fin>8 ? "  " : t.x-fin>.8 ? " " : "";
      out+=hueco+(usd ? "USD " : "")+t.s; fin=t.x2;
    });
    return out.trim();
  });
}
async function textoDePdf(buffer){
  const base=new URL("js/vendor/", document.baseURI).href, pdfjs=await import(base+"pdf.min.js");   // 1,8 MB: se carga recién cuando elegís un PDF
  pdfjs.GlobalWorkerOptions.workerSrc=base+"pdf.worker.min.js";
  const tarea=pdfjs.getDocument({data:new Uint8Array(buffer), isEvalSupported:false, disableFontFace:true, verbosity:0});
  let cancelo=false;
  tarea.onPassword=(poner, motivo)=>{
    mostrarPrompt(motivo===2 ? "Esa clave no abre el PDF. Probá de nuevo:" : "El PDF tiene clave (muchos bancos usan tu DNI). Se usa solo para abrirlo acá, no se guarda.", {titulo:"PDF con clave", tipoInput:"password", textoOk:"Abrir"})
      .then(c=>{ if(c===null || c===undefined){ cancelo=true; tarea.destroy(); } else poner(c); });
  };
  try{
    const pdf=await tarea.promise, out=[], cols={};
    for(let i=1;i<=Math.min(pdf.numPages,60);i++) out.push(...renglonesDePdf((await (await pdf.getPage(i)).getTextContent()).items, cols));
    return out.join("\n");
  }catch(e){ if(cancelo) return null; throw e; }
  finally{ try{ await tarea.destroy(); }catch(e){ /* ya cerrado */ } }
}

// ── Pantalla ──
let comp=null;            // {origen:"c:Banco"|"t:Visa", filas, nombre, ignoradas:Set, compras:Set (parecían impuestos y no lo son), meta (fechas y total), ym, mesSeguro}: vive en memoria, no se guarda
const compNuevo=origen=>({origen, filas:null, nombre:"", ignoradas:new Set(), compras:new Set(), meta:null, ym:"", mesSeguro:false});
let compReemplaza=0;       // el ingreso que se borra al guardar ese beneficio en la tarjeta
let compVolver=false;     // se fue a Cargar desde acá: al guardar, vuelve
// El banco que más usaste en los últimos meses: «Cuentas» y «Efectivo» no tienen resumen.
function bancoHabitual(){
  const cs=getCuentas().filter(c=>!["Cuentas","Tarjetas de crédito"].includes(c) && !/efectivo/i.test(c)), desde=sumarDiasISO(currentYMD(),-120), n={};
  movs.forEach(m=>{ if(String(m.fecha||"")>=desde && cs.includes(m.cuenta)) n[m.cuenta]=(n[m.cuenta]||0)+1; });
  return cs.sort((a,b)=>(n[b]||0)-(n[a]||0))[0] || getCuentas()[0] || "";
}
function abrirComparar(origen){
  document.querySelectorAll(".modal-overlay.open").forEach(o=>o.classList.remove("open"));
  if(!comp || (origen && !comp.filas)) comp=compNuevo(origen||("c:"+bancoHabitual()));
  renderComparar();
  document.getElementById("modal-comparar").classList.add("open");
}
function cerrarComparar(){ document.getElementById("modal-comparar").classList.remove("open"); }
function otroResumen(){ comp=compNuevo(comp ? comp.origen : "c:"+bancoHabitual()); renderComparar(); }
function compElegirOrigen(v){ comp.origen=v; if(comp.filas) renderComparar(); }
function compAviso(txt, mal){ const e=document.getElementById("comp-estado"); if(e){ e.textContent=txt; e.style.color=mal ? "var(--danger)" : "var(--muted)"; } }
function compTomar(filas, nombre, texto){
  if(!filas.length){ compAviso("No encontré movimientos ahí. Tiene que haber una fecha y un importe por renglón. Probá con el Excel o el CSV del banco, o pegá el texto.", true); return false; }
  const origen=comp.origen, meta=datosDeResumen(texto, currentYMD());
  comp=compNuevo(origen); comp.nombre=nombre; comp.meta=meta; comp.filas=sinCargosDeMas(filas, meta).map(f=>f.sinFecha && meta.cierre ? {...f, fecha:meta.cierre} : f);
  comp.ym=mesDelResumen(meta, comp.filas); comp.mesSeguro=!!(meta.vto || meta.cierre); renderComparar(); return true;
}
async function compArchivo(input){
  const file=input.files[0]; if(!file) return;
  input.value="";
  const pdf=/\.pdf$/i.test(file.name) || file.type==="application/pdf";
  if(!pdf && !xlsxDisponible()) return;
  if(file.size>25e6){ compAviso("El archivo es demasiado grande (más de 25 MB).", true); return; }
  compAviso("⏳ Leyendo el archivo…");
  try{
    const buf=await file.arrayBuffer(), hoy=currentYMD(); let filas=[], texto="";
    if(pdf){ const t=await textoDePdf(buf); if(t===null){ compAviso("No se abrió el PDF."); return; }
      if(!t.trim()){ compAviso("Ese PDF es una imagen (escaneado): no tiene texto para leer. Probá con el que se baja del banco.", true); return; }
      texto=t; filas=filasDeTexto(t, hoy); }
    else{ const r=matrizDeArchivo(buf, file.name); texto=r.texto!==undefined ? r.texto : textoDeHojas(r.hojas); filas=r.texto!==undefined ? filasDeTexto(r.texto, hoy) : r.hojas.map(h=>filasDeTabla(h, hoy)).sort((a,b)=>b.length-a.length)[0]||[]; }
    compTomar(filas, file.name, texto);
  }catch(e){ console.warn("Comparar resumen:", e); compAviso("No pude leer el archivo"+(pdf && !navigator.onLine ? ": la primera vez que abrís un PDF hace falta internet." : ". Probá con otro formato o pegá el texto."), true); }
}
function compPegado(){ const t=document.getElementById("comp-texto").value; if(!t.trim()){ compAviso("Pegá primero los movimientos.", true); return; } compTomar(filasDeTexto(t, currentYMD()), "Texto pegado", t); }

function resultadoComparar(){
  const esTc=comp.origen.startsWith("t:"), nombre=comp.origen.slice(2), todas0=filasDelOrigen(), deUso=todas0.filter(f=>!f.nula), compras=deUso.filter(f=>!f.cargo), filas=compras.length ? compras : deUso;
  const fechas=filas.filter(f=>!(f.cuota && f.cuota.n>1)).map(f=>f.fecha).sort(), todas=filas.map(f=>f.fecha).sort();   // la cuota 5 de 6 trae la fecha de la compra, de hace meses
  const desde=(fechas.length ? fechas : todas)[0], hasta=(fechas.length ? fechas : todas).slice(-1)[0];
  const r=compararFilas(deUso, esTc ? candidatosDeTarjeta(nombre,desde,hasta) : candidatosDeCuenta(nombre,desde,hasta), {desde,hasta});
  ["coinciden","distintos","faltan"].forEach(k=>r[k].forEach(x=>{ x.i=x.f.idx; }));
  const pend=r.faltan.filter(x=>!comp.ignoradas.has(x.i)), cargos=pend.filter(x=>x.f.cargo), faltan=pend.filter(x=>!x.f.cargo);
  const base={...r, faltan, cargos, otroMes:[], banco:[], ignoradas:comp.ignoradas.size, desde, hasta, esTc, nombre, ym:comp.ym, total:deUso.length-r.faltan.filter(x=>x.f.cargo).length};
  return esTc ? conMesDelResumen(base, todas0) : base;
}
// Cada renglón con su lugar en la lista (`idx`), y si es un impuesto de la tarjeta. Los que no traen fecha solo valen en una tarjeta.
function filasDelOrigen(){
  const esTc=comp.origen.startsWith("t:");
  return conSentido(comp.filas, esTc).map((f,idx)=>({...f, idx, nula:!esTc && !!f.sinFecha, cargo:esTc && f.signo<0 && !comp.compras.has(idx) && esCargoDeTarjeta(f.desc)}));
}
// De una tarjeta se sabe además de qué mes es el resumen: qué compras están anotadas en otro, cuáles sobran en ese, y si el total cierra con el del banco.
function conMesDelResumen(r, filas){
  const ym=r.ym, usados=new Set([...r.coinciden,...r.distintos].map(x=>x.c.id));
  if(comp.mesSeguro){
    r.otroMes=[...r.coinciden,...r.distintos].map(x=>({...x, t:tcs.find(t=>t.id===x.c.id), n:x.f.cuota ? x.f.cuota.n : 1}))
      .filter(x=>x.t && !x.t.frecuente && x.c.propia && x.t.cuotasTotal===(x.f.cuota ? x.f.cuota.de : 1) && getCuotaEnMes(x.t,ym)!==x.n).map(x=>({...x, mes:addMonths(ym,-(x.n-1))}));
    const ya=new Set(r.sobran.map(c=>c.id));
    getTcMovsEnMes(ym).filter(m=>(m.tarjeta||"")===r.nombre && !usados.has(m.id) && !ya.has(m.id)).forEach(m=>{ const t=tcs.find(x=>x.id===m.id);
      r.sobran.push({id:m.id, tc:true, fecha:t.frecuente ? m.fecha : t.fecha||m.fecha, montos:[Math.abs(m.importe)], moneda:monedaTc(m.moneda), signo:m.beneficio ? 1 : -1, titulo:m.desc||m.cat||"Compra", cuota:m.cuotasTotal>1 && !m.frecuente ? {n:m.nCuota,de:m.cuotasTotal} : null}); });
  }
  r.banco=RES_MONEDAS.map(mon=>({mon, ...cuentaDelBanco(filas, comp.meta||{}, mon), compras:resumenTarjetaMes(ym, r.nombre, mon, movs).total, cargos:resR2(r.cargos.filter(x=>x.f.moneda===mon).reduce((s,x)=>s+x.f.monto,0))}));
  return r;
}
const fechaCortaAr=f=>String(f||"").slice(5,10).split("-").reverse().join("/");
function renderComparar(){
  const body=document.getElementById("comp-body"); if(!body) return;
  const op=(v,t)=>`<option value="${escapeHtml(v)}"${comp.origen===v?" selected":""}>${escapeHtml(t)}</option>`;
  const origen=`<div class="form-group"><label class="form-label" for="comp-origen">¿De qué es el resumen?</label><select id="comp-origen" class="form-input" onchange="compElegirOrigen(this.value)">
    <optgroup label="Cuentas">${getCuentas().map(c=>op("c:"+c,c)).join("")}</optgroup><optgroup label="Tarjetas">${getTarjetas().map(t=>op("t:"+t,t)).join("")}</optgroup></select></div>`;
  if(!comp.filas){
    body.innerHTML=`<p class="txt-sm txt-muted comp-intro">Encontrá qué compras te faltan cargar. Bajá del banco los movimientos o el resumen y elegilo acá.</p>${origen}
      <label class="imp-zona"><input type="file" id="comp-file" class="imp-file" accept=".xlsx,.xls,.csv,.pdf,.txt,application/pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onchange="compArchivo(this)">
        <div class="imp-zona-ico">🧾</div><div class="imp-zona-tit">Elegir el archivo</div><div class="imp-zona-sub">Excel · CSV · PDF</div></label>
      <div class="form-group" style="margin-top:14px"><label class="form-label" for="comp-texto">…o pegá los movimientos</label><textarea id="comp-texto" class="form-input" rows="4" placeholder="23/12 Supermercado 15.300,00"></textarea></div>
      <p id="comp-estado" class="txt-sm" role="status" aria-live="polite" style="margin:8px 2px"></p>
      <button type="button" class="btn-primary comp-btn" onclick="compPegado()">Comparar lo pegado</button>
      <p class="txt-xs txt-muted" style="margin:10px 2px 0">🔒 Se lee en tu celular: el archivo no se manda a ningún lado ni se guarda.</p>
      <div class="concil-pie"><button type="button" class="btn-sm" onclick="cerrarComparar()">Cerrar</button></div>`;
    return;
  }
  const r=resultadoComparar(), m=(n,mon)=>mon==="USD" ? `USD ${fmtNum2(n)}` : fmtS(n);
  const fila=(f,acc,sub)=>`<div class="comp-fila"><div class="comp-info"><div class="comp-t">${escapeHtml(f.titulo||f.desc||"Sin descripción")}</div><div class="comp-s">${f.sinFecha?"":fechaCortaAr(f.fecha)}${f.cuota?` · cuota ${f.cuota.n}/${f.cuota.de}`:""}${sub?` · ${sub}`:""}</div></div>
    <div class="comp-m num${f.signo>0?" pos":""}">${f.signo>0?(r.esTc?"−":"+"):""}${m(f.montos ? f.montos[0] : f.monto, f.moneda)}</div>${acc?`<div class="comp-a">${acc}</div>`:""}</div>`;
  const ver=c=>`<button type="button" class="btn-sm" onclick="compVer(${Number(c.id)},${c.tc?"true":"false"})">Ver</button>`;
  const sec=(t,x)=>x ? `<div class="concil-sec">${t}</div>${x}` : "";
  const enBloque=!r.esTc && r.faltan.filter(x=>x.f.moneda==="ARS" && !pistaDeRenglon(x.f)).length>1;
  const falta=x=>{ const p=r.esTc ? pistaDeTarjeta(x.f) : pistaDeRenglon(x.f), ya=p==="beneficio" && ingresoDelBeneficio(x.f), boton=p==="pagotc" ? "" : ya ? "Pasar a la tarjeta" : p==="tarjeta" ? "Ir a Tarjetas" : p==="efectivo" ? "Cargar retiro" : p==="propia" && x.f.signo>0 ? "" : "Cargar";
    return fila(x.f, `${boton?`<button type="button" class="btn-sm comp-si" onclick="compCargar(${x.i})">${boton}</button>`:""}<button type="button" class="cierre-x" aria-label="No cargar este renglón" onclick="compIgnorar(${x.i})">×</button>`, p ? `<span class="comp-pista">${COMP_PISTAS[p]}${ya ? ". Lo tenés cargado como ingreso" : ""}</span>` : ""); };
  const plataCargos=RES_MONEDAS.map(mon=>[mon,r.cargos.filter(x=>x.f.moneda===mon).reduce((s,x)=>s+x.f.monto,0)]).filter(x=>x[1]).map(([mon,n])=>m(n,mon)).join(" + ");
  body.innerHTML=`${origen}${!r.esTc && comp.meta && comp.meta.esTarjeta ? `<p class="comp-aviso">💳 Parece el resumen de una tarjeta. Elegila arriba para que las compras vayan a Tarjetas.</p>` : ""}${r.esTc ? datosResumenHTML(r) : ""}
    <div class="comp-res"><strong class="${r.faltan.length?"":"ok"}">${r.faltan.length ? `Te ${r.faltan.length===1?"falta":"faltan"} cargar ${r.faltan.length}` : "✓ No te falta cargar nada"}</strong>
      <span>${r.coinciden.length} de ${r.total} ya ${r.coinciden.length===1?"está":"están"} en la app · del ${fechaCortaAr(r.desde)} al ${fechaCortaAr(r.hasta)}</span></div>
    ${sec("Falta cargar", r.faltan.map(falta).join("")
      +(enBloque?`<button type="button" class="btn-sm comp-todas" onclick="compCargarTodas()">Revisar y cargar todas juntas</button>`:""))}
    ${r.cargos.length ? `<details class="concil-plegable comp-cargos"><summary>Impuestos y comisiones (${r.cargos.length}) · ${plataCargos}</summary>${r.cargos.map(x=>fila({...x.f, titulo:nombreDeCargo(x.f.desc)}, `<button type="button" class="btn-sm" onclick="compEsCompra(${x.i})">Es una compra</button>`)).join("")}</details><p class="txt-xs txt-muted comp-nota">No hace falta cargarlos: se suman solos cuando pagás el resumen.</p>` : ""}
    ${sec(`Anotadas en otro mes`, r.otroMes.map(x=>fila(x.f, "", `en la app: 1ª cuota en <strong>${mesLbl(x.t.mesInicio)}</strong>`)).join("")+(r.otroMes.length ? `<button type="button" class="btn-sm comp-todas" onclick="compPasarDeMes()">${r.otroMes.length===1 ? "Pasarla" : `Pasar las ${r.otroMes.length}`} al resumen de ${mesLbl(r.ym)}</button>` : ""))}
    ${sec("Con otro monto", r.distintos.map(x=>fila(x.f, ver(x.c), `en la app: <strong>${m(x.c.montos[0],x.c.moneda)}</strong> · ${escapeHtml(x.c.titulo)}`)).join(""))}
    ${sec("En la app, pero no en el resumen", r.sobran.map(c=>fila(c, ver(c))).join("")+(r.sobran.length?`<p class="txt-xs txt-muted" style="margin:6px 2px 0">Puede ser algo pagado con otro medio, cargado dos veces, o que el banco todavía no registró.</p>`:""))}
    ${r.coinciden.length?`<details class="concil-plegable"><summary>Coinciden (${r.coinciden.length})</summary>${r.coinciden.map(x=>fila(x.f, "", `${escapeHtml(x.c.titulo)}${x.lejos?` · cargado el ${fechaCortaAr(x.c.fecha)}`:""}${x.c.propia?"":` · figura en ${escapeHtml(x.c.cuenta||"otra cuenta")}`}`)).join("")}</details>`:""}
    ${r.ignoradas?`<p class="txt-xs txt-muted" style="margin:10px 2px 0">Descartaste ${r.ignoradas}. <button type="button" class="comp-enlace" onclick="comp.ignoradas=new Set();renderComparar()">Volver a mostrar</button></p>`:""}
    <div class="concil-pie"><button type="button" class="btn-sm" onclick="otroResumen()">Otro resumen</button><button type="button" class="btn-sm" onclick="cerrarComparar()">Cerrar</button></div>`;
}
function compIgnorar(i){ comp.ignoradas.add(i); renderComparar(); }
function compVer(id, tc){ cerrarComparar(); if(tc) openEditTcModal(id); else openEditModal(id); }
const compSugerida=(desc,tp)=>{ const s=sugerirParaCargaRapida(desc,tp), cats=getCats(tp); return s && cats[s.cat] ? s : null; };
// Lleva el renglón al formulario de Cargar, ya completo. No guarda: lo revisás y tocás Guardar, y volvés a la lista.
async function compCargar(i){
  const f=filasDelOrigen()[i], esTc=comp.origen.startsWith("t:"), nombre=comp.origen.slice(2), pista=esTc ? pistaDeTarjeta(f) : pistaDeRenglon(f), ya=pista==="beneficio" ? ingresoDelBeneficio(f) : null;
  if(pista==="pagotc" || f.cargo) return;
  if(pista==="tarjeta"){ cerrarComparar(); irAPagina("tc"); return; }
  if(pista==="efectivo"){
    abrirSacarEfectivo(); if(!document.getElementById("modal-efectivo").classList.contains("open")) return;
    crPonerMonto("efectivo-monto", f.monto, formatearNumeroConMiles); crPonerSelect("efectivo-origen", nombre); document.getElementById("efectivo-fecha").value=f.fecha;
    cerrarComparar(); compVolver=true; return;
  }
  if(hayCargaSinGuardar() && !await mostrarConfirm(`En Cargar tenés sin guardar ${describirBorrador(borradorDelFormulario())}. ¿Lo reemplazo por este renglón?`, {titulo:"Hay algo sin guardar", textoOk:"Reemplazar"})) return;
  const tp=esTc ? "Tarjeta" : pista==="inversion" ? "Inversion" : tipoDeRenglon(f), s=(tp!=="Inversion" && compSugerida(f.desc, tp))||{};
  let reemplaza=0;
  if(ya){
    const pasar=await mostrarConfirm(`Ya lo tenés cargado como ingreso el ${fechaCortaAr(ya.fecha)}${ya.nota ? ` («${ya.nota}»)` : ""}.\n\nAl guardarlo en la tarjeta, ese ingreso se borra para que no cuente dos veces.`, {titulo:"Pasar a la tarjeta", textoOk:"Pasarlo", textoCancelar:"Es otro"});
    if(pasar) reemplaza=ya.id;
  }
  cerrarComparar(); showPage("cargar", null); vaciarFormularioDeCarga(tipo); compReemplaza=reemplaza;
  aplicarCargaRapida(esTc ? {tipo:tp, nota:f.desc, importe:f.cuota ? Math.round(f.monto*f.cuota.de*100)/100 : f.monto, moneda:f.moneda, tarjeta:nombre, cat:s.cat||(pista==="beneficio" ? "Beneficios" : ""), cuenta:"", cuotas:f.cuota ? f.cuota.de : 1, fecha:f.fecha, beneficio:pista==="beneficio"}
    : pista==="inversion" ? {tipo:tp, nota:f.desc, importe:f.monto, moneda:f.moneda, cat:/plazo fijo/i.test(f.desc) ? "" : "FCI", subcat:f.signo>0 ? "Rescate capital" : "Suscripción", ticker:"", cuenta:nombre, fecha:f.fecha}
    : {tipo:tp, nota:f.desc, importe:f.monto, moneda:f.moneda, cat:s.cat||"", subcat:s.subcat||"", cuenta:comp.origen.startsWith("c:") ? nombre : "", fecha:f.fecha});
  if(pista==="propia"){ const t=document.getElementById("inp-traspaso"); t.checked=true; t.dispatchEvent(new Event("change",{bubbles:true})); }
  if(esTc && comp.mesSeguro){   // se sabe en qué resumen cae: la 1ª cuota va en ese mes, no en el que supone la fecha
    const v=addMonths(comp.ym, -((f.cuota ? f.cuota.n : 1)-1)); ["tc-mes-inicio","tc-mes-inicio-frec"].forEach(id=>{ const e=document.getElementById(id); if(e){ e.value=v; e.dataset.manual="1"; } });
    if(typeof refreshSimIfOpen==="function") refreshSimIfOpen();
  }
  if(typeof ajustarTodosLosMontos==="function") ajustarTodosLosMontos();
  window.scrollTo(0,0); compVolver=true; guardarBorradorYa();
  showToast(pista==="beneficio" ? "Resta del resumen: revisá y tocá Guardar" : f.signo ? "Revisá la categoría y tocá Guardar" : "Revisá si es gasto o ingreso, y tocá Guardar");
}
function compCargarTodas(){
  const r=resultadoComparar(), base=Date.now();
  const items=r.faltan.filter(x=>x.f.moneda==="ARS" && !pistaDeRenglon(x.f)).map(({f},n)=>{ const tp=tipoDeRenglon(f), s=compSugerida(f.desc,tp)||{}; return {id:base+n, tipo:tp, importe:f.monto, moneda:"ARS", cat:s.cat||"Otros", subcat:s.subcat||"Varios", cuenta:r.nombre, fecha:f.fecha, nota:f.desc, tags:[], _source:"resumen"}; });
  cerrarComparar(); compVolver=true; openImportPreview(items, `Resumen: ${r.nombre}`);
}
// La llaman guardar() y la importación cuando algo quedó guardado.
function volverAComparar(){ if(!compVolver || !comp || !comp.filas) return; compVolver=false; setTimeout(()=>abrirComparar(), 500); }
