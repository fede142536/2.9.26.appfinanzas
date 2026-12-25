// ═══════════════════════════════════════════
// LA APP ABIERTA DOS VECES
// ═══════════════════════════════════════════
// La app instalada y una pestaña del navegador comparten los datos, pero cada una trabaja con su copia en memoria. Al guardar se escribía la lista entera:
// la segunda ventana pisaba lo que había cargado la primera y ese movimiento desaparecía sin aviso. Ahora, antes de escribir, se compara lo que hay en el
// disco con lo último que vio esta ventana; si cambió, se SUMA lo de la otra. Y al volver a una ventana que quedó atrás, se pone al día.

const LISTAS_CON_ID=["fmovs3","ftcs3","fmetas","freglas"];

// Pura. `base` = lo último que ambas compartían, `mia` = lo de esta ventana, `ajena` = lo que hay en el disco. Lo mío conserva el orden y lo nuevo va adelante.
// Un alta de cualquiera de las dos queda; un borrado de cualquiera vale, salvo que la otra lo haya editado; si las dos editaron lo mismo, gana esta ventana.
function fusionarListas(base, mia, ajena){
  const j=JSON.stringify, porId=l=>new Map(l.map(x=>[x.id,x]));
  const B=porId(base), M=porId(mia), A=porId(ajena), out=[];
  ajena.forEach(a=>{ if(!M.has(a.id) && (!B.has(a.id) || j(B.get(a.id))!==j(a))) out.push(a); });
  mia.forEach(m=>{
    const b=B.get(m.id), a=A.get(m.id);
    if(!b){ out.push(m); return; }                       // alta mía
    const yoEdite=j(b)!==j(m);
    if(!a){ if(yoEdite) out.push(m); return; }           // la otra lo borró
    out.push(yoEdite ? m : a);
  });
  return out;
}
// Pura. Lo mismo con los textos guardados. Lo que no es una lista con id: si yo no lo toqué, vale lo del disco.
function fusionarCrudo(clave, base, mio, ajeno){
  if(ajeno===null || ajeno===undefined || ajeno===base || ajeno===mio) return mio;
  if(mio===base) return ajeno;
  if(LISTAS_CON_ID.includes(clave)){
    try{ return JSON.stringify(fusionarListas(JSON.parse(base||"[]"), JSON.parse(mio||"[]"), JSON.parse(ajeno))); }catch(e){ return mio; }
  }
  return mio;
}

let sobreVisto=null, baseCifrada=null;   // con PIN: el último sobre que esta ventana leyó o escribió, y su contenido
let ventanaAlDia=false;                  // ya se cargaron los datos: recién ahí tiene sentido comparar

// Lo que hay en memoria es lo que hay en el disco: el punto de partida para comparar.
function marcarVentanaAlDia(){
  ultimoGuardadoOk=fotoEnDisco();
  if(isEncActive()){ sobreVisto=localStorage.getItem("fencblob"); baseCifrada={...encCache}; }
  ventanaAlDia=true;
}
// Reemplaza una lista en memoria sin cambiar los objetos que quedaron iguales (un "Deshacer" pendiente puede estar apuntando a ellos).
function aplicarFusion(clave, texto){
  const actual={fmovs3:()=>movs, ftcs3:()=>tcs, fmetas:()=>metas}[clave];
  const vivos=actual ? new Map(actual().map(x=>[x.id,x])) : null;
  CLAVES_GUARDADO[clave].aplicar(texto);
  if(!vivos) return;
  const lista=actual();
  lista.forEach((x,i)=>{ const v=vivos.get(x.id); if(v && JSON.stringify(v)===JSON.stringify(x)) lista[i]=v; });
}

// Sin PIN: se llama justo antes de escribir. Devuelve true si había algo de otra ventana.
function sumarOtraVentana(){
  if(!ventanaAlDia || !ultimoGuardadoOk || isEncActive()) return false;
  let hubo=false;
  Object.entries(CLAVES_GUARDADO).forEach(([k,def])=>{
    const disco=localStorage.getItem(k);
    if(disco===null || disco===ultimoGuardadoOk[k]) return;   // una clave que falta no es "la otra borró todo"
    const mio=def.valor(), junto=fusionarCrudo(k, ultimoGuardadoOk[k], mio, disco);
    if(junto!==mio){ aplicarFusion(k, junto); hubo=true; }
    ultimoGuardadoOk={...ultimoGuardadoOk, [k]:disco};
  });
  return hubo;
}
// Con PIN: igual, pero lo que cambia es el sobre cifrado. Si no abre con mi clave, la otra ventana cambió el PIN: se corta para no pisarlo.
async function sumarSobreAjeno(){
  const crudo=localStorage.getItem("fencblob");
  if(!ventanaAlDia || !encKey || !encCache || !sobreVisto || !crudo || crudo===sobreVisto) return false;
  const disco=await decryptBlob(encKey, leerSobre());
  let hubo=false;
  ENC_KEYS.forEach(k=>{
    const mio=encCache[k], junto=fusionarCrudo(k, (baseCifrada||{})[k], mio, disco[k]);
    if(junto===mio) return;
    encCache[k]=junto;
    if(CLAVES_GUARDADO[k]){ aplicarFusion(k, junto); if(ultimoGuardadoOk) ultimoGuardadoOk={...ultimoGuardadoOk, [k]:junto}; }
    if(k!==BORRADOR_KEY) hubo=true;
  });
  sobreVisto=crudo; baseCifrada={...disco};
  return hubo;
}
// Trae lo que cambió en la otra ventana y repinta. No toca el formulario de Cargar ni lo que tengas abierto.
async function ponerseAlDia(){
  if(!ventanaAlDia) return false;
  if(isEncActive() && !encKey){ recargarApp(); return false; }   // la otra ventana activó un PIN: acá también hay que ingresarlo
  let hubo=false;
  try{ hubo=isEncActive() ? await enColaDelSobre(sumarSobreAjeno) : sumarOtraVentana(); }
  catch(e){ console.warn("No se pudo leer lo de la otra ventana:", e); return false; }
  // Lo demás (presupuestos, reglas, cuentas…) se relee del disco; lo de arriba ya quedó sumado en memoria y se conserva.
  const m=movs, t=tcs, c=custom, g=metas;
  loadSensitiveIntoMemory(); movs=m; tcs=t; custom=c; metas=g;
  if(hubo){ if(typeof invalidarResultadoInv==="function") invalidarResultadoInv(); marcarDatosSucios(); }
  if(typeof refrescarVistas==="function") refrescarVistas();
  return hubo;
}

let otraVentanaTimer=null;
const discoCambio=()=>isEncActive() ? localStorage.getItem("fencblob")!==sobreVisto
  : !!ultimoGuardadoOk && Object.keys(CLAVES_GUARDADO).some(k=>{ const d=localStorage.getItem(k); return d!==null && d!==ultimoGuardadoOk[k]; });
window.addEventListener("storage", e=>{   // solo llega cuando escribió OTRA ventana
  if(!ventanaAlDia || !(e.key==="fencblob" || (ENC_KEYS.includes(e.key) && e.key!==BORRADOR_KEY))) return;
  clearTimeout(otraVentanaTimer); otraVentanaTimer=setTimeout(ponerseAlDia, 250);
});
document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible" && ventanaAlDia && discoCambio()) ponerseAlDia(); });   // si el celular la tenía congelada, el aviso puede no haber llegado
