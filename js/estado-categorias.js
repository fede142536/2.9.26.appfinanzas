// ═══════════════════════════════════════════
// ═══════════════════════════════════════════
// FALLBACK HISTÓRICO (vacío por defecto - solo se usa si el usuario no tiene datos)
// ═══════════════════════════════════════════
const HIST_MONTHLY = [];
const HIST_CAT_YEAR = {};
const FONDO_DATA = [];

// ═══════════════════════════════════════════
// CATEGORÍAS REALES
// ═══════════════════════════════════════════
const DEFAULT_CATS = {
  Gasto:{
    "Casa":["Alquiler","Bazar","Baño","Cocina","Electrodomésticos","Ferretería","Garrafa","Gastos Lujan","Luz","Streaming","Vivero","Otros"],
    "Supermercado":["Almacen","Bebidas/Agua bidones","Carnicería","Comida TRABAJO","Fiambreria","Limpieza","Panadería","Pastas","Polleria","Verduleria","Otros"],
    "Tarjeta de crédito":["Pago total","Gastos Tarjeta","Netflix, HBO, Paramount, Apple TV","Otros"],
    "Auto":["Nafta","Estacionamiento","Peajes","TelePASE","Reparación","Service","Patente","VTV","Aire","Otros"],
    "Salidas":["Restaurante","Asados","Bar","Cine","Helado","Meriendas","Recital","Stand up","Teatro","Otros"],
    "Gastos propios":["Ropa","Celular","Educacion","Fútbol","Gimnasio","Peluqueria","Psicologo","Obra social","Spotify","Tramites personales","Zapatillas","Otros"],
    "Tany":["Gastos Grales","Tarjeta de Crédito","FCI","Seguros","SUBE","Celular","Vacaciones","Otros"],
    "Delivery":["Pizza","Empanadas","Hamburguesas","Helado","Rotiseria","Otros"],
    "Salud":["Médico","Dentista","Farmacia","RPG","Otros"],
    "Enola":["Alimento","Veterinario","Peluqueria","Ropa","Otros"],
    "Inversiones":["Cedears","MEP","ON","Otros"],
    "Fondo de Retiro":["Cedears"],
    "Vacaciones Gastos":["Alemania","Bariloche","Chascomus","Italia","La Costa","San Rafael","Otros"],
    "Regalos":["Familia","Trabajo","Otros"],
    "Transporte":["Nafta","SUBE","Uber/Didi","Otros"],
    "Otros":["Varios"]
  },
  Ingreso:{
    "Salario":["Salario","Aguinaldo","Plus","Adelanto de sueldo","Regalo cumpleaños"],
    "Alquiler Lujan":["Alquiler"],
    "Tany":["Gastos Grales","Crédito","Usd Tany","Vacaciones","Otros"],
    "Dinero extra":["AFIP","Cashback","Cuenta DNI","Devolución IVA","Mercado Libre","MODO","Regalo","Reintegro OSDE","Otros"],
    "Crédito":["BPat","Banco","Préstamo personal","Otros"],
    "Inversiones":["Cedears","ON","MEP","FCI Rendimiento","Otros"]
  },
  Inversion:{
    "FCI":["Suscripción","Rescate capital","Rendimiento"],
    "Bonos USD":["Compra AL30","Compra GD30","Compra GD35","Venta","Cupón","Amortización"],
    "CEDEARs":["Compra SPY","Compra QQQ","Compra NVDA","Compra KO","Compra otro","Venta","Dividendo"],
    "ONs Corporativas":["Compra IRCFO","Compra MGC9O","Compra TLCMO","Compra otra","Venta","Cupón"],
    "Caución":["Colocada","Tomada"],
    "Otros":["Varios"]
  },
  Tarjeta:{
    "Supermercado":["Otros"],
    "Tecnología":["Otros"],
    "Ropa":["Otros"],
    "Salud":["Otros"],
    "Educación":["Otros"],
    "Viajes":["Otros"],
    "Entretenimiento":["Otros"],
    "Streaming":["Netflix","Spotify","HBO","Disney","Apple TV","Otros"],
    "Servicios":["Otros"],
    "Beneficios":["Otros"],
    "Otros":["Varios"]
  }
};

const ICONS={"Beneficios":"🎁","Casa":"🏠","Supermercado":"🛒","Tarjeta de crédito":"💳","Auto":"🚗","Salidas":"🍽️","Gastos propios":"👤","Tany":"👩","Salud":"❤️","Delivery":"🛵","Enola":"🐕","Inversiones":"📈","Fondo de Retiro":"🏦","Vacaciones Gastos":"✈️","Regalos":"🎁","Transporte":"🚌","Otros":"📦","Salario":"💼","Alquiler Lujan":"🏢","Crédito":"💰","Dinero extra":"✨","FCI":"📊","Bonos USD":"🇺🇸","CEDEARs":"📈","ONs Corporativas":"🏭","Caución":"🔒"};

// ═══════════════════════════════════════════
// ÍCONOS PERSONALIZADOS POR CATEGORÍA
// ═══════════════════════════════════════════
// El usuario puede elegir un ícono propio para cualquier categoría (default o custom).
// Se guarda aparte de ICONS (que son los emojis de fábrica) para no tocar el objeto fuente.
let iconsCustom = {};
function saveIconsCustom(){ setSensitiveRaw("ficons", JSON.stringify(iconsCustom)); marcarDatosSucios(); }
// Devuelve el ícono efectivo de una categoría: el elegido por el usuario si existe,
// si no el de fábrica, si no un fallback (por defecto "•").
// El mapa ICONS de arriba son las categorías con las que arrancó la app. Cualquier categoría
// que crees después no figura ahí y quedaba con un puntito gris, igual que todas las otras
// categorías nuevas: en una lista no se distinguían entre sí.
// Estas reglas adivinan un ícono por el nombre, para no tener que elegirlo a mano cada vez.
// El orden importa: gana la primera que coincide, así que lo específico va antes que lo general
// ("farmacia" antes que "salud" no hace falta porque son íconos distintos, pero "nafta" sí
// tiene que ir antes que cualquier regla amplia de auto).
const ICONOS_POR_PALABRA=[
  [/cambio\s*de\s*moneda|\bmep\b|d[oó]lar|\bblue\b|\bccl\b|contado\s*con\s*liqui/, "💱"],
  [/supermercad|^super|almacen|verduler|carnicer|fiambrer|panader|kiosco|chino|coto|dia\b|jumbo|carrefour/, "🛒"],
  [/restaurant|resto|comida|delivery|pedido|rappi|cena|almuerzo|parrilla|pizzer|sushi/, "🍽️"],
  [/cafe|cafeter|starbuck|desayuno/, "☕"],
  [/cerveza|bar\b|boliche|trago|vino|birra/, "🍺"],
  [/nafta|combustible|ypf|shell|axion|peaje|estacionamient|cochera/, "⛽"],
  [/auto|mecanic|neumatic|cubierta|patente|vtv|seguro.*auto/, "🚗"],
  [/transport|colectivo|sube|subte|tren|micro|bondi/, "🚌"],
  [/taxi|uber|cabify|didi|remis/, "🚕"],
  [/farmac|remedio|medicament/, "💊"],
  [/salud|medic|obra social|prepaga|osde|swiss|galeno|dentist|odontolog|psicolog|terapia/, "❤️"],
  [/gimnasio|gym|entrenamient|crossfit|pilates|yoga/, "🏋️"],
  [/luz|edesur|edenor|electricidad|servicio/, "💡"],
  [/gas\b|metrogas|camuzzi/, "🔥"],
  [/agua|aysa|absa/, "💧"],
  [/internet|wifi|fibertel|telecentro|movistar|claro|personal|celular|telefon/, "📶"],
  [/netflix|spotify|disney|hbo|prime|streaming|suscripcion/, "🎬"],
  [/cine|teatro|recital|concierto|entrada|show/, "🎫"],
  [/ocio|salida|juego|videojuego|steam|playstation|xbox/, "🎮"],
  [/alquiler|renta|inquilin/, "🏢"],
  [/expensa|abl|impuest|afip|arba|monotributo|rentas/, "🧾"],
  [/casa|hogar|ferreter|mueble|deco|sodimac|easy/, "🏠"],
  [/ropa|indument|zapatill|calzado|zara|vestiment/, "👗"],
  [/educac|curso|facultad|universidad|colegio|cuota.*escolar|libro|apunte/, "🎓"],
  [/mascota|veterinar|perro|gato|petshop|alimento.*balanceado/, "🐾"],
  [/regalo|cumple|navidad|aguinaldo.*regalo/, "🎁"],
  [/viaje|vacacion|pasaje|avion|vuelo|hotel|airbnb/, "✈️"],
  [/peluquer|barber|belleza|cosmetic|perfum|uñas/, "✂️"],
  [/bebe|pañal|infantil|jugueter/, "👶"],
  [/ahorro|fondo|reserva/, "🏦"],
  [/inversion|bono|accion|cedear|plazo fijo|fci|caucion|dolar/, "📈"],
  [/sueldo|salario|honorario|freelance|trabajo|cobro/, "💼"],
  [/tarjeta|credito|visa|mastercard|amex/, "💳"]
];

// Saca tildes y pasa a minúsculas para que "Educación" y "educacion" matcheen igual.
function normalizarTexto(txt){
  return String(txt||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
}

function iconoPorPalabra(cat){
  const t=normalizarTexto(cat);
  if(!t) return "";
  for(const [patron, icono] of ICONOS_POR_PALABRA){
    if(patron.test(t)) return icono;
  }
  return "";
}

// Un ícono es un emoji o una letra. Nunca tiene por qué contener HTML.
//
// Importa porque getIcon() se interpola en innerHTML en más de quince lugares, y su valor puede
// venir de iconsCustom, que se restaura TAL CUAL desde un backup. Un backup preparado a mala fe
// podía traer, en vez de un emoji, código que se ejecutaba al renderizar cualquier pantalla —
// con la app ya desbloqueada y los datos descifrados en memoria.
//
// Se corta acá y no en cada interpolación a propósito: escapar en dieciséis lugares es cuestión
// de tiempo hasta que alguien agregue el diecisiete y se olvide. Además el valor sale limpio
// también para los usos con textContent, donde escapar mostraría "&amp;" literal.
const ICONO_MAX_LARGO = 8;
function iconoSeguro(valor){
  const t=String(valor==null ? "" : valor).trim();
  if(!t || t.length>ICONO_MAX_LARGO) return "";
  // Cualquier carácter con el que se pueda abrir una etiqueta o un atributo lo descalifica.
  if(/[<>&"'`]/.test(t)) return "";
  return t;
}

function getIcon(cat, fallback){
  // Sin fallback explícito se usa la inicial en vez de un punto: dos categorías distintas
  // se veían exactamente igual, y la letra al menos las diferencia de un vistazo.
  // Con fallback explícito se respeta lo que pidió quien llama, incluido el vacío: los chips
  // de filtro pasan "" justamente para no mostrar nada cuando la categoría no tiene ícono.
  const sinFallback = fallback===undefined;
  if(sinFallback){
    const t=String(cat||"").trim();
    fallback = t ? t[0].toUpperCase() : "•";
  }
  return iconoSeguro(iconsCustom[cat]) || iconoSeguro(ICONS[cat]) || iconoSeguro(iconoPorPalabra(cat))
      || iconoSeguro(fallback) || (sinFallback ? "•" : "");
}

// Set curado de emojis para elegir, agrupados por tema (se muestran todos juntos en una grilla)
const ICON_CHOICES=["🏠","🏢","🛒","💳","🚗","🍽️","🍔","🍕","☕","🍺","👤","🤝","❤️","🏥","💊","🛵","🐾","🐕","🐱","📈","📉","📊","🏦","✈️","🧳","🎁","🚌","🚕","⛽","📦","💼","🏭","💰","✨","🔒","🎓","📚","🎮","📱","💻","👗","👟","💡","⚽","🎬","🎵","🎫","🧴","✂️","🔧","🌳","🍿","🍷","🎂","👶","🐣","🏋️","🚴","🏖️","🧾","🔥","💧","📶","🐷","💵","🪙","🏷️","🎯","📌","⭐"];
let iconPickerTarget=null; // null | {mode:'new'} | {mode:'edit', cat}
function openIconPicker(target){
  iconPickerTarget=target;
  document.getElementById("icon-picker-grid").innerHTML=ICON_CHOICES.map(ic=>
    `<button type="button" class="icon-opt" onclick="elegirIcono('${ic}')">${ic}</button>`
  ).join("");
  document.getElementById("modal-icon-picker").classList.add("open");
}
function closeIconPicker(){ document.getElementById("modal-icon-picker").classList.remove("open"); }
function elegirIcono(ic){
  if(iconPickerTarget && iconPickerTarget.mode==="new"){
    nuevoCatIcono=ic;
    document.getElementById("new-cat-icon-preview").textContent=ic;
  } else if(iconPickerTarget && iconPickerTarget.mode==="edit"){
    iconsCustom[iconPickerTarget.cat]=iconoSeguro(ic);
    saveIconsCustom();
    renderCatManager();
    buildCats(); buildTcCats(); buildInvCats();
    showToast("Ícono actualizado ✓");
  }
  closeIconPicker();
}
let nuevoCatIcono=null; // ícono elegido para la categoría que se está por crear

// ═══════════════════════════════════════════
// ESTADO
// ═══════════════════════════════════════════
let tipo="Gasto";
// Migrate data from older storage keys if present
function migrateStorage(){
  // Si el cifrado ligado al PIN ya está activo, "fmovs3" en texto plano no existe
  // (se migró/nunca existió en claro), así que no hay nada para migrar acá.
  // (Se usa localStorage.getItem directo en vez de isEncActive() porque esta función
  // corre antes de que se cargue el módulo de cifrado — ver js/seguridad-pin.js.)
  if(localStorage.getItem("fencblob") || localStorage.getItem("fencsalt")) return;
  const oldMovs = localStorage.getItem("fmovs2")||localStorage.getItem("fmovs")||"[]";
  // Esta función es la PRIMERA línea que corre en el PRIMER script que carga la app (ver el
  // migrateStorage() suelto, dos líneas más abajo). Un throw acá corta la ejecución de este
  // archivo a la mitad: todo lo que viene después —cientos de funciones y variables, incluida
  // "let movs"— queda sin declarar. Reproducido con una clave vieja ("fmovs") corrupta de una
  // versión anterior: la app quedaba en blanco, sin pantalla de PIN ni nada, con
  // "Cannot access 'movs' before initialization" en la consola.
  let existing, migrated;
  try{ existing = JSON.parse(localStorage.getItem("fmovs3")||"[]"); }catch(e){ existing=[]; }
  if(!Array.isArray(existing)) existing=[];
  if(!existing.length){
    try{ migrated = JSON.parse(oldMovs); }catch(e){ migrated=[]; }
    if(Array.isArray(migrated) && migrated.length){
      localStorage.setItem("fmovs3", oldMovs);
      console.log("Migrated", migrated.length, "movs from old key");
    }
  }
}
migrateStorage();
// NOTA: estos arrancan con valores por defecto vacíos, NO leyendo localStorage acá.
// Los datos reales (en claro o descifrados desde el blob cifrado) se cargan recién en
// loadSensitiveIntoMemory(), llamada desde bootApp() después de que checkLock() resuelve
// (es decir, después de que no hay PIN o de que el PIN correcto ya se ingresó).
let movs=[];
let tcs=[];
let custom={"Gasto":{},"Ingreso":{},"Inversion":{},"Tarjeta":{}};
// Migración: si custom existe pero no tiene la clave Tarjeta, la agregamos
if(!custom.Tarjeta) custom.Tarjeta={};
let metas=[];
let papelera=[];   // lo eliminado en los últimos 30 días (ver papelera.js)
let importHistory=[];
// Devuelve el mes actual "YYYY-MM" usando hora LOCAL (no UTC).
// Importante en Argentina (UTC-3): a partir de las 21:00 del último día del mes,
// new Date().toISOString() ya está en el mes siguiente y eso confunde al usuario.
// (Relocada acá, antes de usarse por primera vez más abajo — su definición original
// vive junto al resto de los helpers de cuotas/tarjetas en js/tarjetas-inversiones.js,
// pero ese archivo carga después y estas variables se inicializan al arrancar.)
function currentYM(){
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2, "0");
}
// Versión completa "YYYY-MM-DD" en hora local (para inputs de fecha).
function currentYMD(){
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
}
// Arrancar en el último mes con datos, o el mes actual si no hay datos
let mesActual = currentYM(); // mes seleccionado en pestaña Movimientos (arranca en el mes actual real)
let mesTc = currentYM(); // mes seleccionado en pestaña Tarjetas
let mesInv = currentYM(); // mes seleccionado en pestaña Inversiones
let searchQuery = ""; // búsqueda actual en Movimientos
let filtroTarjeta = ""; // filtro por nombre de tarjeta dentro del filtro Tarjeta ("" = todas)
let filtroCuenta = ""; // filtro por cuenta (banco/billetera) en Todos/Gasto/Ingreso ("" = todas, SIN_CUENTA = las sin cuenta elegida)
let filtroCategoria = ""; // filtro por categoría dentro de filtros Gasto/Ingreso ("" = todas)
let filtro="Todos";
let dashYear=2026;
let chartMensual=null, chartBalance=null, chartFondo=null, chartAcum=null;

const MESES=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

// ═══════════════════════════════════════════
// ORDEN CUSTOM DE CATEGORÍAS
// ═══════════════════════════════════════════
// El usuario puede reordenar las categorías a su gusto desde Config.
// Se guarda por tipo: { Gasto:[...nombres en orden], Ingreso:[...], Inversion:[...], Tarjeta:[...] }
// Las categorías que no están en la lista (nuevas) se agregan al final automáticamente.
let catOrder = {};
function saveCatOrder(){ setSensitiveRaw("fcatorder", JSON.stringify(catOrder)); marcarDatosSucios(); }

// Presupuestos mensuales por categoría — formato: { "Supermercado": 300000, ... }
// Se declara ACÁ (y no junto a sus funciones, más abajo) porque renderMovs() la lee: al
// declararla con `let` más abajo, el primer render tiraba ReferenceError por temporal dead
// zone y cortaba la función entera, dejando la pantalla de Movimientos completamente vacía.
let presupuestos = {};
// Lo que vale HOY cada fondo de ahorro (categoría), cargado a mano: { "Fondo de retiro": {ars:600, usd:null, fecha:"2026-11-16"} }. Es informativo: no entra al balance.
let valoresFondos = {};
// El último precio por unidad de cada ticker, cargado a mano (lo que ves en el broker): { "SPY": {precio:21080, fecha:"2026-11-13"} }. Informativo: no entra al balance.
let preciosActuales = {};
// Desdoblamientos (splits) por ticker: { "SPY": [ {fecha:"2026-06-01", factor:3} ] }. Los nominales cargados ANTES de la fecha se multiplican por el factor en Cartera.
let splitsInv = {};
// El saldo REAL de cada cuenta que cargaste a mano (lo que dice el banco), como punto de partida: { "Galicia": {saldo:250000, fecha:"2026-11-17", ts:1794...} }.
let saldosCuentas = {};
let resumenesBanco = {};   // lo que dijo el banco de cada resumen de tarjeta (ver datos-resumen.js)

// Devuelve los nombres de categoría de `catsObj` en el orden guardado por el usuario.
// Si no hay orden guardado para ese tipo, devuelve el orden natural del objeto.
function ordenarCats(tipo, catsObj){
  const nombres=Object.keys(catsObj);
  const orden=catOrder[tipo];
  if(!orden || !orden.length) return nombres;
  const enOrden=orden.filter(c=>nombres.includes(c));
  const nuevas=nombres.filter(c=>!orden.includes(c)); // categorías que no estaban guardadas (nuevas)
  return [...enOrden, ...nuevas];
}

// Mueve una categoría una posición arriba/abajo en el orden guardado (dir: -1 o +1)
function moverCategoriaOrden(tipo, cat, dir){
  const cats=getCats(tipo);
  let orden=ordenarCats(tipo, cats); // orden actual (guardado o natural)
  const idx=orden.indexOf(cat);
  const nuevoIdx=idx+dir;
  if(idx<0 || nuevoIdx<0 || nuevoIdx>=orden.length) return;
  orden=[...orden];
  [orden[idx], orden[nuevoIdx]] = [orden[nuevoIdx], orden[idx]];
  catOrder[tipo]=orden;
  saveCatOrder();
  renderCatManager();
  buildCats(); // refresca el select de Cargar por si el tipo actual coincide
}
// Para cada categoría, mergea sus subcategorías: default subs + subs agregadas por el usuario.
// Migración: si el usuario ya tenía movimientos/tarjetas con categorías que existían como
// default en una versión anterior de la app y luego se sacaron de los defaults (por ejemplo,
// al genericizar la lista para publicar en Play Store), esas categorías quedarían "huérfanas"
// y desaparecerían del selector aunque los movimientos viejos las sigan usando.
// Esta función las detecta y las mueve a "custom" para que no se pierdan ni dejen de poder editarse.
function migrarCategoriasHuerfanas(){
  let cambios=false;
  const tiposConMovs={Gasto:[],Ingreso:[],Inversion:[]};
  movs.forEach(m=>{ if(tiposConMovs[m.tipo]) tiposConMovs[m.tipo].push(m); });
  const tiposConTcs={Tarjeta: tcs};
  const todos={...tiposConMovs, ...tiposConTcs};

  Object.keys(todos).forEach(t=>{
    const def=DEFAULT_CATS[t]||{};
    if(!custom[t]) custom[t]={};
    const catsUsadas={}; // cat -> Set de subcats históricamente usadas
    todos[t].forEach(item=>{
      const cat=item.cat;
      if(!cat) return;
      if(!catsUsadas[cat]) catsUsadas[cat]=new Set();
      if(item.subcat) catsUsadas[cat].add(item.subcat);
    });
    Object.entries(catsUsadas).forEach(([cat,subsSet])=>{
      // Si la categoría ya está en defaults o ya está migrada a custom, no hacer nada
      if(def[cat] || custom[t][cat]) return;
      custom[t][cat]=subsSet.size ? Array.from(subsSet) : ["Otros"];
      cambios=true;
    });
  });
  if(cambios){
    setSensitiveRaw("fcustom3", JSON.stringify(custom));
    console.log("Categorías huérfanas migradas a custom");
  }
}

function getCats(t){
  const merged={};
  const def=DEFAULT_CATS[t]||{};
  const cust=custom[t]||{};
  // Primero copio defaults
  Object.entries(def).forEach(([cat,subs])=>{
    merged[cat]=[...subs];
  });
  // Después agrego/mergeo custom
  Object.entries(cust).forEach(([cat,subs])=>{
    if(merged[cat]){
      // Cat default: agrego subs custom evitando duplicados
      const set=new Set(merged[cat]);
      subs.forEach(s=>set.add(s));
      merged[cat]=Array.from(set);
    } else {
      // Cat nueva del usuario
      merged[cat]=[...subs];
    }
  });
  return merged;
}

// ═══════════════════════════════════════════
// QUÉ CUENTA COMO GASTO Y COMO INGRESO
// ═══════════════════════════════════════════
// El modelo, en una frase: CADA PESO SE CUENTA UNA VEZ, CUANDO SE MUEVE.
//
//   Depositás en el fondo   → es un gasto (la plata se va de la mano)
//   Sacás del fondo         → es un ingreso (la plata vuelve a la mano)
//   Pagás algo con esa plata→ es un gasto (se va de nuevo)
//
// Un retiro es el único movimiento que cuenta DOS veces y en sentidos opuestos: la app lo
// guarda como un solo registro (un Gasto con usaAhorro) que representa la compra pagada con
// ahorros, así que suma como ingreso (el retiro) Y resta como gasto (la compra). Se cancelan
// en el balance y el fondo baja, que es exactamente lo que pasó.
//
// Esta regla estaba escrita a mano en 55 lugares del código y no todos decían lo mismo:
// el gráfico por categoría y los presupuestos contaban la compra, pero los totales del mes
// y del dashboard la sumaban como ingreso y NUNCA la restaban como gasto. El balance quedaba
// inflado en exactamente la plata que sacabas del fondo.
//
// Si alguna vez querés cambiar el criterio, se cambia ACÁ y vale para toda la app.

function esGasto(m){
  return !!m && m.tipo==="Gasto";
}
// Depósito al fondo de ahorro.
function esDepositoAhorro(m){
  return esGasto(m) && !!m.esAhorro;
}
// Compra pagada con plata del fondo. Es un gasto: consumiste, y el fondo baja.
function esRetiroAhorro(m){
  return esGasto(m) && !!m.usaAhorro;
}
// Un TRASPASO mueve plata entre bolsillos tuyos —del fondo a una inversión, de una cuenta a
// otra— sin que dejes de tenerla. No es ingreso ni gasto.
//
// Hacía falta porque la app no tenía forma de decirlo: marcar "sale de mis ahorros" en un gasto
// obliga a que el movimiento sea consumo. Para sacar plata del fondo y ponerla en CEDEARs no
// había casilla correcta, y esa plata figuraba gastada. En los datos reales eran $1.040.321 en
// cuatro movimientos, todos en los meses que daban rojo.
function esTraspaso(m){
  return !!m && !!m.traspaso;
}
// Plata que dejaste de tener. Es LA definición que usan el balance, el dashboard y los chips:
// un gasto que no es ni un depósito al fondo ni un traspaso.
function esConsumo(m){
  return esGasto(m) && !esDepositoAhorro(m) && !esTraspaso(m);
}
// Plata que ENTRA a tu patrimonio: solo los ingresos propiamente dichos.
//
// Antes un retiro del fondo también contaba como ingreso, porque el balance medía "plata a la
// mano". Ya no: el balance mide cuánto creció tu patrimonio, y sacar plata de tu propio fondo
// no te hace más rico. La compra que pagaste con ese retiro sí es un gasto, y ahí baja el
// patrimonio — una sola vez, donde corresponde.
function esIngreso(m){
  return !!m && m.tipo==="Ingreso";
}

// Totales de plata de un conjunto de movimientos, en un solo lugar y sin tocar el DOM,
// para que la regla de arriba se pueda probar de verdad y no haya dos versiones dando vueltas.
// `balance` es cuánto cambió la plata que tenés a mano en ese período.
// Los pesos de un movimiento. Un movimiento en dólares guarda su monto en `importeOrig` y deja
// `importe` en 0; si por un dato viejo `importe` trae el mismo número (ver repararImporteUSDDuplicado),
// sumarlo contaría los dólares como si fueran pesos. Toda suma en pesos pasa por acá.
function montoARS(m){
  return m && m.moneda==="USD" ? 0 : ((m && m.importe)||0);
}

// ── METAS ATADAS AL FONDO ──
// Una meta puede tomar su monto de una categoría de ahorro (`meta.fondoCat`): el saldo en pesos de esa
// categoría (lo depositado menos lo retirado), el mismo que muestra Ahorros. Así el monto de la meta nunca
// se desfasa del fondo ni hace falta cargarlo a mano. Sin `fondoCat`, el monto es el `actual` que se carga a mano.
function saldoAhorroCategoria(lista, cat, sub){
  let s=0;
  (lista||[]).forEach(m=>{
    if((m.cat||"Sin categoría")!==cat) return;
    if(sub && m.subcat!==sub) return;   // meta atada solo a una subcategoría (ej. Fondo de Retiro › Cedears)
    if(esDepositoAhorro(m)) s+=montoARS(m); else if(esRetiroAhorro(m)) s-=montoARS(m);
  });
  return Math.round(s*100)/100;
}
// Las categorías de ahorro con saldo en pesos distinto de cero, la más grande primero: [{cat, saldo}].
function categoriasDeAhorroARS(lista){
  const cats=new Set();
  (lista||[]).forEach(m=>{ if((esDepositoAhorro(m)||esRetiroAhorro(m)) && montoARS(m)) cats.add(m.cat||"Sin categoría"); });
  return [...cats].map(cat=>({cat, saldo:saldoAhorroCategoria(lista,cat)})).filter(x=>x.saldo!==0).sort((a,b)=>Math.abs(b.saldo)-Math.abs(a.saldo));
}
// Las subcategorías con saldo, solo de las categorías que tienen más de una: [{cat, sub, saldo}].
function subcategoriasDeAhorroARS(lista){
  const por={};
  (lista||[]).forEach(m=>{
    if((esDepositoAhorro(m)||esRetiroAhorro(m)) && montoARS(m) && m.subcat){ const c=m.cat||"Sin categoría"; (por[c]=por[c]||new Set()).add(m.subcat); }
  });
  const out=[];
  Object.entries(por).forEach(([cat,subs])=>{ if(subs.size>1) subs.forEach(sub=>{ const saldo=saldoAhorroCategoria(lista,cat,sub); if(saldo) out.push({cat,sub,saldo}); }); });
  return out.sort((a,b)=>Math.abs(b.saldo)-Math.abs(a.saldo));
}
// La meta atada a esa categoría (y subcategoría, si la meta es solo de una): la primera que encuentra, o null.
function metaDeCategoria(listaMetas, cat, sub){
  return (listaMetas||[]).find(m=>m && m.fondoCat===cat && (!m.fondoSub || m.fondoSub===sub)) || null;
}
// Gastos en pesos de esa categoría (y subcategoría) que NO están marcados como ahorro ni son traspasos ni frecuentes:
// no suman a una meta atada porque la meta solo cuenta lo que se marcó como ahorro.
function gastosSinMarcarComoAhorro(lista, cat, sub){
  return (lista||[]).filter(m=>esGasto(m) && !m.esAhorro && !m.usaAhorro && !esTraspaso(m) && !m.frecuente
    && (m.cat||"Sin categoría")===cat && (!sub || m.subcat===sub) && montoARS(m)>0);
}
// "Fondo de Retiro" o "Fondo de Retiro › Cedears": de dónde toma su monto una meta atada.
const nombreFondoMeta=m=>m && m.fondoCat ? (m.fondoCat+(m.fondoSub?" › "+m.fondoSub:"")) : "";
function montoDeMeta(m, lista){
  if(m && m.fondoCat) return Math.max(saldoAhorroCategoria(lista, m.fondoCat, m.fondoSub), 0);
  return (m && m.actual) || 0;
}
// ── PLAN DE UNA META: fecha objetivo, cuánto ahorrar por mes y a qué ritmo vas ──
// `meta.fechaObjetivo` ("YYYY-MM-DD") es opcional. De ahí sale cuánto hay que ahorrar por mes para llegar. Si la meta está atada a
// un ahorro, el ritmo real son los depósitos netos de los últimos 90 días (depósitos − retiros, por mes) y con eso se estima cuándo
// llegaría; una meta cargada a mano no tiene historia, así que no tiene ritmo. Función pura: recibe `hoyISO`.
//   estado: "cumplida" · "sinFecha" · "vencida" (pasó la fecha y falta) · "aTiempo" · "atrasada" · "conFecha" (sin ritmo para comparar)
const DIAS_POR_MES=30.4375;
const RITMO_DIAS=90;
const sumarDiasISO=(iso, dias)=>{ const [y,m,d]=String(iso).slice(0,10).split("-").map(Number); return new Date(Date.UTC(y,m-1,d+Math.round(dias))).toISOString().slice(0,10); };
function ritmoMensualDeMeta(m, lista, hoyISO){
  if(!m || !m.fondoCat) return null;
  const desde=sumarDiasISO(hoyISO, -RITMO_DIAS);
  let neto=0;
  (lista||[]).forEach(x=>{
    if((x.cat||"Sin categoría")!==m.fondoCat || (m.fondoSub && x.subcat!==m.fondoSub)) return;
    const f=String(x.fecha||"").slice(0,10);
    if(!f || f<=desde || f>hoyISO) return;
    if(esDepositoAhorro(x)) neto+=montoARS(x); else if(esRetiroAhorro(x)) neto-=montoARS(x);
  });
  return Math.max(neto,0)/(RITMO_DIAS/DIAS_POR_MES);
}
function planDeMeta(m, lista, hoyISO){
  const monto=montoDeMeta(m,lista), objetivo=(m&&m.objetivo)||0, falta=Math.max(objetivo-monto,0);
  const ritmo=ritmoMensualDeMeta(m,lista,hoyISO);
  const out={monto, falta, fecha:(m&&m.fechaObjetivo)||null, mesesRestantes:null, porMes:null, ritmo, llegaEn:null, estado:"sinFecha"};
  if(objetivo>0 && falta<=0){ out.estado="cumplida"; return out; }
  if(ritmo>0) out.llegaEn=sumarDiasISO(hoyISO, falta/ritmo*DIAS_POR_MES);
  if(!out.fecha) return out;
  const dias=diasEntre(hoyISO, out.fecha);
  if(dias<=0){ out.estado="vencida"; return out; }
  out.mesesRestantes=dias/DIAS_POR_MES;
  out.porMes=falta/Math.max(out.mesesRestantes,1);
  out.estado = ritmo===null ? "conFecha" : (ritmo>=out.porMes*0.95 ? "aTiempo" : "atrasada");
  return out;
}

// Ata solas las metas cuyo monto cargado a mano coincide (±$1) con el saldo de UNA sola categoría de ahorro: es lo
// que pasa cuando el usuario ya venía igualándolas a mano. Una meta que el usuario dejó en "manual" no se toca.
// Devuelve [{meta, cat}] de lo que ató, para avisarle.
function vincularMetasAlFondo(listaMetas, lista){
  const atadas=[];
  const cats=categoriasDeAhorroARS(lista).filter(c=>c.saldo>0);
  (listaMetas||[]).forEach(m=>{
    if(m.fondoCat || m.fondoManual) return;
    const coinciden=cats.filter(c=>Math.abs(c.saldo-(m.actual||0))<1);
    if(coinciden.length===1){ m.fondoCat=coinciden[0].cat; atadas.push({meta:m.nombre, cat:m.fondoCat}); }
  });
  return atadas;
}

// Arregla el dato que dejaba un bug viejo del editor: un movimiento en USD con el mismo número en
// `importe` y en `importeOrig`. Solo toca esa firma exacta (los dólares nunca llevan `importe`), así
// que nada legítimo se modifica. Devuelve cuántos corrigió, para que quien llama sepa si hay que guardar.
function repararImporteUSDDuplicado(lista){
  let n=0;
  (lista||[]).forEach(m=>{
    if(m && m.moneda==="USD" && m.importe>0 && m.importe===m.importeOrig){ m.importe=0; n++; }
  });
  return n;
}

// Dos movimientos con el MISMO id (una importación vieja los dejó así): editar, borrar o marcar uno
// toca siempre el primero que aparece, y el otro queda inalcanzable. Se renumera cada repetido con
// el primer id libre. El id lo conserva, en cada grupo, el que forma parte de un cambio de moneda
// (cambioId): sus patas se ubican por cambioId, pero así quedan numeradas como siempre (id, id+1). Si
// ninguno es de un cambio, lo conserva el primero. Devuelve cuántos renumeró.
function repararIdsDuplicados(lista){
  const grupos=new Map();
  (lista||[]).forEach(m=>{
    if(!m || m.id===undefined || m.id===null) return;
    if(!grupos.has(m.id)) grupos.set(m.id, []);
    grupos.get(m.id).push(m);
  });
  const usados=new Set((lista||[]).filter(m=>m && m.id!==undefined && m.id!==null).map(m=>m.id));
  let n=0;
  grupos.forEach((grupo, id)=>{
    if(grupo.length<2) return;
    const duenio=grupo.find(m=>m.cambioId!==undefined && m.cambioId!==null) || grupo[0];
    grupo.forEach(m=>{
      if(m===duenio) return;
      let nuevo=Number(id)+1;
      while(usados.has(nuevo)) nuevo++;
      usados.add(nuevo); m.id=nuevo; n++;
    });
  });
  return n;
}
function hayIdsDuplicados(lista){
  const vistos=new Set();
  return (lista||[]).some(m=>{ if(!m || m.id===undefined) return false; if(vistos.has(m.id)) return true; vistos.add(m.id); return false; });
}

// EL MODELO DE LA PLATA, en un solo lugar.
//
// Ingresos = lo que entró a tu patrimonio.
// Gastos   = lo que consumiste. Guardar plata NO es consumirla, así que los depósitos al fondo
//            y el capital que ponés en inversiones quedan afuera. Gastar plata del fondo SÍ es
//            consumo, y por eso los retiros se quedan adentro.
// Balance  = cuánto creció tu patrimonio este mes, esté donde esté esa plata (en la cuenta, en
//            el fondo o invertida).
//
// De las inversiones solo cuenta el RESULTADO, y lo calcula resultado-inversiones.js, que
// necesita toda la historia (para saber si una venta es ganancia hay que saber cuánto capital
// venías poniendo desde antes). Por eso llega como parámetro en vez de calcularse acá:
// totalesDePlata() ve una lista suelta y no puede saberlo. Sin ese parámetro las inversiones
// son neutras, que es la respuesta correcta cuando no se sabe.
function totalesDePlata(lista, gananciaInv){
  const ingresos = lista.filter(m=>m.tipo==="Ingreso").reduce((s,m)=>s+montoARS(m),0);
  const depositos= lista.filter(esDepositoAhorro).reduce((s,m)=>s+montoARS(m),0);
  const retiros  = lista.filter(esRetiroAhorro).reduce((s,m)=>s+montoARS(m),0);
  // Todo lo que tiene tipo "Gasto" menos lo que seguís teniendo: lo que fue a parar al fondo y
  // los traspasos entre tus propios bolsillos.
  const gastos   = lista.filter(m=>esConsumo(m)).reduce((s,m)=>s+montoARS(m),0);
  const traspasos= lista.filter(esTraspaso).reduce((s,m)=>s+montoARS(m),0);
  const inversiones = lista.filter(m=>m.tipo==="Inversion");
  // Los flujos brutos quedan para mostrarlos como informativos. NO entran al balance: son la
  // misma plata yendo y viniendo, y contarlos enteros infla los dos totales en cada vuelta.
  const invEntra = inversiones.filter(m=>isInvSalida(m)).reduce((s,m)=>s+(m.importe||0),0);
  const invSale  = inversiones.filter(m=>!isInvSalida(m)).reduce((s,m)=>s+(m.importe||0),0);
  const ganancia = (gananciaInv && gananciaInv.ars) || 0;
  return {
    ingresos, gastos, depositos, retiros, traspasos, invEntra, invSale,
    gananciaInv: ganancia,
    // Una ganancia suma a ingresos; una pérdida resta, y por eso se parte en dos.
    ingresosTotal: Math.round((ingresos + Math.max(ganancia,0))*100)/100,
    gastosTotal:   Math.round((gastos   + Math.max(-ganancia,0))*100)/100,
    balance: Math.round((ingresos + ganancia - gastos)*100)/100
  };
}

// EL BALANCE QUE VE EL USUARIO, en un solo lugar. Lo usan "Balance del mes" de Movimientos, el
// Dashboard (titular, gráficos, año y detalle de cada mes) y el reporte PDF: si dos pantallas
// dicen "balance", tienen que decir lo mismo. Cambiar el criterio es cambiarlo ACÁ.
//
// Sobre totalesDePlata() suma lo que el usuario ve en pantalla:
//   ingresos   = ingresos puros + lo retirado del fondo que se consumió + la ganancia de inversión.
//                El retiro entra a la mano y la compra que pagó sale como gasto: se cancelan y el
//                fondo baja, que es lo que pasó.
//   gastos     = consumo + la pérdida de inversión (si la hubo).
//   ahorrado   = lo que se mandó al fondo este período. Sigue siendo tuyo, pero ya no está a mano.
//   disponible = ingresos − gastos − ahorrado + lo sacado del fondo que quedó a mano (retiradoAMano) + inversionNeta (ventas − compras de inversión): lo que quedó a mano. ES el "Balance del mes".
// BALANCE DE CAJA DE CEDEARS Y ACCIONES: una sola regla para los dos lados. Comprar saca plata de tu bolsillo (resta) y vender la devuelve (suma); lo que sobra de la
// venta por encima del capital es la ganancia, que ya suma por su cuenta. Antes la compra no restaba y la venta sí sumaba, y el balance se inflaba en lo que invertías.
// Una compra con su depósito al fondo ya resta como "Ahorrado", y una venta con su retiro ligado ya suma por ese retiro: esas no se cuentan otra vez.
// Ingresos y Gastos no cambian (siguen sin mezclar el flujo bruto de inversión); lo que sube o baja el balance se ve aparte, en `inversionNeta`.
// `lista` ya con los gastos frecuentes expandidos por mes (getMesMov / getMovsEnRango).
// Retiro del fondo que quedó a mano: el que acompaña a la venta o el rescate de una inversión cargada con "Sale de mis ahorros"
// (ver retiro-por-venta.js). Es un traspaso (no se gastó), pero a diferencia de uno que va a otra inversión, esa plata VUELVE A LA MANO.
const esRetiroAMano=m=>esRetiroAhorro(m) && esTraspaso(m) && !!m.origenInvId;

function resumenDePeriodo(lista, ganInv){
  const r2=x=>Math.round(x*100)/100;
  const t=totalesDePlata(lista||[], ganInv);
  const retirosGastados=(lista||[]).filter(m=>esRetiroAhorro(m)&&esConsumo(m))
    .reduce((s,m)=>s+montoARS(m),0);
  const ganancia=(ganInv&&ganInv.ars)||0;
  const ingresos=r2(t.ingresos+retirosGastados+Math.max(ganancia,0));
  const gastos=r2(t.gastos+Math.max(-ganancia,0));
  const ahorrado=r2(t.depositos);
  // Lo sacado del fondo que quedó a mano (solo pesos). Depositar baja lo disponible; sacar del fondo para tenerlo a mano lo sube.
  const retiradoAMano=r2((lista||[]).filter(esRetiroAMano).reduce((s,m)=>s+montoARS(m),0));
  // Neto de compras y ventas de inversión en pesos (negativo = pusiste más de lo que sacaste). Viene calculado con toda la historia (resultado-inversiones.js).
  const inversionNeta=r2((ganInv&&ganInv.cajaARS)||0);
  return {ingresos, gastos, ahorrado, retiradoAMano, inversionNeta, balanceCaja:r2(ingresos-gastos), disponible:r2(ingresos-gastos-ahorrado+retiradoAMano+inversionNeta)};
}

// LO QUE SOBRÓ DEL MES ANTERIOR. Cargarlo como ingreso («Resto mes pasado») está bien para UN mes: es plata que tenés a mano. Pero al sumar varios meses (el año, un informe,
// un rango de fechas) esa plata ya estaba contada en el mes en que entró, y aparecía otra vez en cada mes que la arrastraba. Al sumar meses cuenta solo la del primero.
const esRestoMesPasado=m=>!!m && m.tipo==="Ingreso" && /^(resto|saldo|sobrante|remanente)\b.*\bmes\b.*\b(pasado|anterior)\b/.test(normalizarTexto(m.cat||""));
// Pura. Los «Resto mes pasado» de `lista` que se contarían dos veces: todos menos los del primer mes con datos.
function restosRepetidos(lista){
  const ymDe=m=>String(m && m.fecha || "").slice(0,7);
  let primero="";
  (lista||[]).forEach(m=>{ const y=ymDe(m); if(y.length===7 && (!primero || y<primero)) primero=y; });
  return (lista||[]).filter(m=>esRestoMesPasado(m) && ymDe(m)>primero);
}

// ═══════════════════════════════════════════
// SALDO DE UNA CUENTA (para ajustarlo al del banco)
// ═══════════════════════════════════════════
// La app no sabe cuánta plata hay en una cuenta: sabe lo que entra y sale. Por eso se parte de un saldo REAL que cargás vos (lo que dice el banco hoy) y
// desde ahí se suman los movimientos de esa cuenta, en pesos. Si después el banco dice otra cosa, la diferencia es algo que no está cargado (una comisión,
// un gasto olvidado, intereses) y se puede registrar como ajuste, o solo corregir el saldo.
function normalizarSaldosCuentas(o){
  const out={};
  if(!o || typeof o!=="object" || Array.isArray(o)) return out;
  Object.keys(o).forEach(c=>{
    const v=o[c]; if(c==="__proto__" || !v || typeof v!=="object") return;
    const saldo=(typeof v.saldo==="number" && isFinite(v.saldo) && Math.abs(v.saldo)<1e13) ? Math.round(v.saldo*100)/100 : null;
    if(saldo===null || !/^\d{4}-\d{2}-\d{2}$/.test(v.fecha||"")) return;
    out[c]={saldo, fecha:v.fecha, ts:(typeof v.ts==="number" && isFinite(v.ts)) ? v.ts : 0};
  });
  return out;
}
// Pura. Cuánto mueve un movimiento la plata de `cuenta` (en pesos; los dólares van aparte):
//   ingreso +; gasto, pago de tarjeta, depósito al fondo o traspaso a otra cuenta −; sacar del fondo a la cuenta (traspaso) +;
//   pagar algo con plata del fondo no la toca; un traspaso que llega desde otra cuenta (cuentaDestino) +. Las inversiones no se siguen acá.
function flujoDeCuenta(m, cuenta){
  if(!m || m.moneda==="USD" || m.tipo==="Inversion") return 0;
  const monto=m.importe||0;
  if(m.cuenta===cuenta){
    if(m.tipo==="Ingreso") return monto;
    if(m.tipo==="Gasto"){
      if(esRetiroAhorro(m)) return esTraspaso(m) ? monto : 0;
      return -monto;
    }
    return 0;
  }
  if(m.tipo==="Gasto" && esTraspaso(m) && !esRetiroAhorro(m) && m.cuentaDestino===cuenta) return monto;
  return 0;
}
// Pura. El saldo que la app calcula para `cuenta`: el saldo real cargado (`ancla`) más todo lo que pasó DESPUÉS en esa cuenta y hasta `hoy`.
// "Después" = fecha posterior, o la misma fecha pero cargado después del saldo (id/ts mayor). `lista` = los movimientos ya expandidos por mes.
function saldoCuentaSegunApp(lista, cuenta, ancla, hoy){
  if(!ancla) return null;
  let saldo=ancla.saldo, n=0;
  (lista||[]).forEach(m=>{
    const f=String(m && m.fecha || "").slice(0,10);
    if(!f || f>hoy) return;
    if(f<ancla.fecha || (f===ancla.fecha && (m.id||0)<=(ancla.ts||0))) return;
    const d=flujoDeCuenta(m, cuenta);
    if(d){ saldo+=d; n++; }
  });
  return {saldo:Math.round(saldo*100)/100, movimientos:n};
}

// ── SEGURIDAD ──
// Devuelve un valor listo para usar como ARGUMENTO dentro de un onclick="...".
// Hay DOS contextos anidados y hay que respetar los dos: el atributo HTML (delimitado por
// comillas dobles) y, adentro, el literal de JavaScript. El patrón viejo
//     onclick="f('${valor.replace(/'/g,"\\'")}')"
// solo escapaba la comilla simple, así que un nombre de cuenta o categoría con comilla
// DOBLE cerraba el atributo antes de tiempo y permitía inyectar otros (onerror=, etc.).
// JSON.stringify produce un literal JS válido con cualquier contenido, y escapeHtml lo
// vuelve seguro como atributo; el navegador decodifica las entidades antes de evaluar el JS,
// así que el valor llega entero a la función.
//    attrJS(`Visa "Oro"`)  →  &quot;Visa \&quot;Oro\&quot;&quot;
// Uso: onclick="setFiltroTarjeta(${attrJS(t)})"   ← sin comillas alrededor, ya las trae
function attrJS(valor){
  return escapeHtml(JSON.stringify(String(valor==null?"":valor)));
}

// Escapa caracteres especiales de HTML para evitar XSS al interpolar texto libre
// ingresado por el usuario (notas, nombres custom, tickers, etc.) dentro de innerHTML.
function escapeHtml(str){
  if(str===undefined||str===null) return "";
  return String(str)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;")
    .replace(/'/g,"&#39;");
}
// ── FORMAT ──
// Lo que se muestra cuando un número NO es un número: un registro cargado a medias, un
// import raro, un campo que quedó vacío. No puede ser "$0".
//
// Un cero es un DATO ("este mes no gastaste nada"); esto es la AUSENCIA de dato. Mostrar los
// dos igual es lo que escondió durante meses el saldo USD mal calculado: una tarjeta sin
// `total` daba NaN, el total del mes daba NaN, y la pantalla decía "$0" como si estuviera
// todo bien. Con "—" se ve que falta algo y se puede ir a buscarlo.
const SIN_DATO = "—";

// `isFinite(Number(x))` cubre NaN e Infinity de una. Los chequeos de antes son porque
// Number(null) y Number("") dan 0, no NaN: sin ellos, un campo vacío pasaría como un cero.
function numeroRoto(n){
  return n===undefined || n===null || n==="" || typeof n==="boolean" || !isFinite(Number(n));
}

function fmt(n){
  if(numeroRoto(n))return SIN_DATO;
  const abs=Math.abs(n);
  const rounded=Math.round(abs*100)/100;
  const sign=n<0?"-":"";
  // Siempre 2 decimales, separador de miles punto, decimal coma (es-AR)
  return sign+"$"+rounded.toLocaleString("es-AR",{minimumFractionDigits:2,maximumFractionDigits:2});
}
// Un número con 2 decimales en formato es-AR: punto de miles y COMA decimal ("1.234,56"). Es el único formato de decimales de la app:
// no se usa toFixed() en pantalla (pone punto). Ver también fmt(), fmtS() y fmtMoneda().
function fmtNum2(n){
  if(numeroRoto(n))return SIN_DATO;
  return (Math.round(Number(n)*100)/100).toLocaleString("es-AR",{minimumFractionDigits:2,maximumFractionDigits:2});
}
// fmtTotal = para TOTALES y balances (chips de resumen, balance del año, saldo de una cuenta).
// Sin centavos: en una cifra de siete u ocho dígitos los centavos son dos dígitos que nadie va
// a usar y que hacen más lento leer el número. En la app convivían "$14.236.967,97" arriba y
// "$2.1M" abajo, o sea tres precisiones distintas en la misma pantalla.
// Los centavos siguen estando donde SÍ importan: en el importe de un movimiento (fmtS).
function fmtTotal(n){
  if(numeroRoto(n))return SIN_DATO;
  const abs=Math.abs(n);
  const sign=n<0?"-":"";
  return sign+"$"+Math.round(abs).toLocaleString("es-AR",{minimumFractionDigits:0,maximumFractionDigits:0});
}
// fmtS = mismo formato completo para chips y listas (no abreviar K/M)
// Extrae hashtags (#palabra) del texto de una nota. Devuelve array de tags en minúsculas,
// sin el "#" y sin duplicados. Acepta letras (con tildes/ñ), números y guión bajo.
function extraerTags(texto){
  if(!texto) return [];
  const matches=texto.match(/#[\p{L}0-9_]+/gu) || [];
  return [...new Set(matches.map(t=>t.slice(1).toLowerCase()))];
}
// Devuelve el HTML de los chips de etiquetas de un movimiento (o "" si no tiene ninguna)
function renderTagsChips(m){
  const tags=extraerTags(m.nota);
  if(!tags.length) return "";
  return `<div class="tx-tags">${tags.map(t=>`<button type="button" class="tag-chip" aria-label="Ver cuánto sumó #${t}" onclick="event.stopPropagation();abrirEtiquetas('${t}')">#${t}</button>`).join("")}</div>`;
}
function fmtS(n){
  return fmt(n);
}
// Devuelve HTML con el signo (+/-) en tamaño reducido y el monto en tamaño normal,
// para los balances grandes destacados (más legible: el ojo va directo a la cifra).
function fmtSignoGrande(valor){
  const neg=valor<0;
  const signo=neg?"-":"+";
  const abs=Math.abs(valor);
  return `<span style="font-size:.6em;font-weight:500;vertical-align:2px">${signo}</span>${fmtTotal(abs)}`;
}
// fmtAbbr = versión abreviada solo para ejes de gráficos donde no hay espacio
function fmtAbbr(n){
  if(numeroRoto(n))return SIN_DATO;
  if(n===0)return "$0";
  const abs=Math.abs(n);
  const sign=n<0?"-":"";
  if(abs>=1000000)return sign+"$"+(abs/1000000).toLocaleString("es-AR",{minimumFractionDigits:1,maximumFractionDigits:1})+"M";   // con puntos de miles: "$123.456,8M"
  if(abs>=1000)return sign+"$"+(abs/1000).toFixed(0)+"K";
  return fmt(n);
}
function mesLbl(ym){if(!ym)return"";const[y,m]=ym.split("-");return MESES[parseInt(m)-1]+" "+y;}
// Formatea un monto según su moneda. ARS usa el formato es-AR ($), USD usa "USD X,XX" (misma coma decimal)
function fmtMoneda(n, moneda){
  if(numeroRoto(n))return SIN_DATO;
  if(moneda==="USD"){
    const abs=Math.abs(n||0);
    const sign=(n||0)<0?"-":"";
    return sign+"USD "+fmtNum2(abs);
  }
  return fmt(n);
}


// ═══════════════════════════════════════════
// DATOS DE AFUERA: nombres seguros y backup validado
// ═══════════════════════════════════════════
// Todo lo que entra de afuera (un backup, un Excel) o se escribe a mano termina como nombre de categoría, cuenta, tarjeta o ticker, y esos
// nombres se usan como CLAVE de diccionarios en toda la app (totales por categoría, presupuestos, íconos…). Un nombre como "__proto__" o
// "constructor" rompe esos diccionarios sin avisar: el monto desaparece del total o da NaN. Por eso se les agrega un guion bajo al entrar.
const NOMBRES_RESERVADOS=new Set(["__proto__","constructor","prototype","toString","valueOf","hasOwnProperty","isPrototypeOf","propertyIsEnumerable","toLocaleString","__defineGetter__","__defineSetter__","__lookupGetter__","__lookupSetter__"]);
// Pura. El mismo nombre, salvo que sea uno reservado: ese queda con un "_" al final. Lo que no es texto vuelve igual.
function nombreSeguro(s){
  return typeof s==="string" && NOMBRES_RESERVADOS.has(s) ? s+"_" : s;
}
const TIPOS_DE_MOVIMIENTO=["Gasto","Ingreso","Inversion","Cambio","Tarjeta"];
const MAX_TEXTO_BACKUP=2000;
const esObjetoPlano=x=>!!x && typeof x==="object" && !Array.isArray(x);

// Pura (modifica `datos` en el lugar y cuenta lo que tocó). Deja un backup listo para usar sin que un archivo armado a mano pueda romper la app:
//  · listas que traen cualquier cosa que no sea un registro (null, textos, números) → se descartan esos elementos
//  · movimientos con un tipo que la app no conoce → se descartan
//  · nombres reservados (__proto__, constructor…) en categorías, cuentas, tarjetas y tickers, y en las claves de los diccionarios → llevan "_"
//  · importes que no son números → se corrigen (un texto numérico se convierte; si no, queda en 0)
//  · textos larguísimos → se cortan; etiquetas que no son una lista de textos → se vacían
// Un backup normal de la app pasa SIN cambios (ver el test con un backup real). Devuelve {descartados, renombrados, corregidos, total}.
function sanearBackupDatos(datos){
  const r={descartados:0, renombrados:0, corregidos:0};
  if(!esObjetoPlano(datos)) return {...r, total:0};
  const lista=(arr, ok)=>{ if(!Array.isArray(arr)) return []; const out=arr.filter(x=>esObjetoPlano(x) && (!ok || ok(x))); r.descartados+=arr.length-out.length; return out; };
  const nombre=(o,k)=>{ if(typeof o[k]==="string"){ const n=nombreSeguro(o[k]); if(n!==o[k]){ o[k]=n; r.renombrados++; } } };
  const clavesSeguras=o=>{ if(!esObjetoPlano(o)) return o; let hay=false; const out={}; for(const k of Object.keys(o)){ const nk=nombreSeguro(k); if(nk!==k){ hay=true; r.renombrados++; } out[nk]=o[k]; } return hay ? out : o; };
  const numero=(o,k)=>{ if(o[k]===undefined || o[k]===null || (typeof o[k]==="number" && isFinite(o[k]))) return;
    const n=typeof o[k]==="string" && o[k].trim()!=="" ? Number(o[k]) : NaN; o[k]=isFinite(n) ? n : 0; r.corregidos++; };
  const texto=(o,k)=>{ if(o[k]===undefined || o[k]===null) return; if(typeof o[k]!=="string"){ o[k]=""; r.corregidos++; } else if(o[k].length>MAX_TEXTO_BACKUP){ o[k]=o[k].slice(0,MAX_TEXTO_BACKUP); r.corregidos++; } };
  const etiquetas=o=>{ if(o.tags===undefined) return; if(!Array.isArray(o.tags) || o.tags.some(t=>typeof t!=="string")){ o.tags=Array.isArray(o.tags) ? o.tags.filter(t=>typeof t==="string") : []; r.corregidos++; } };
  const textos=["nota","desc","nombre","banco","motivo"], nombres=["cat","subcat","cuenta","tarjeta","ticker","tickerOrig","cuentaDestino"], importes=["importe","importeOrig","importeUSD","total","monto","cantidad"];

  datos.movs=lista(datos.movs, m=>typeof m.tipo==="string" && TIPOS_DE_MOVIMIENTO.includes(m.tipo));
  datos.movs.forEach(m=>{ nombres.forEach(k=>nombre(m,k)); textos.forEach(k=>texto(m,k)); importes.forEach(k=>numero(m,k)); etiquetas(m);
    if(m.id!==undefined && !(typeof m.id==="number" && isFinite(m.id))){ const n=Number(m.id); m.id=isFinite(n) && m.id!=="" ? n : Date.now()+r.corregidos; r.corregidos++; } });
  if(datos.tcs!==undefined){ datos.tcs=lista(datos.tcs); datos.tcs.forEach(t=>{ nombres.forEach(k=>nombre(t,k)); textos.forEach(k=>texto(t,k)); importes.forEach(k=>numero(t,k)); etiquetas(t);
    (Array.isArray(t.tarjetas) ? t.tarjetas : []).forEach(c=>{ if(esObjetoPlano(c)){ nombre(c,"tarjeta"); importes.forEach(k=>numero(c,k)); } }); }); }
  if(datos.metas!==undefined){ datos.metas=lista(datos.metas); datos.metas.forEach(m=>{ nombres.forEach(k=>nombre(m,k)); textos.forEach(k=>texto(m,k)); importes.concat(["objetivo","montoObjetivo","montoInicial"]).forEach(k=>numero(m,k)); }); }
  if(datos.importHistory!==undefined){ datos.importHistory=lista(datos.importHistory); datos.importHistory.forEach(h=>{ textos.forEach(k=>texto(h,k)); }); }
  ["cuentasCustom","tarjetasCustom","cuentasOcultas","tarjetasOcultas"].forEach(k=>{ if(datos[k]===undefined) return; const arr=Array.isArray(datos[k]) ? datos[k] : []; const out=arr.filter(x=>typeof x==="string" && x.trim()!=="").map(x=>{ const n=nombreSeguro(x); if(n!==x) r.renombrados++; return n; }); r.descartados+=arr.length-out.length; datos[k]=out; });
  if(datos.custom!==undefined){ if(!esObjetoPlano(datos.custom)){ datos.custom={Gasto:{},Ingreso:{},Inversion:{},Tarjeta:{}}; r.descartados++; }
    for(const t of Object.keys(datos.custom)){ const porTipo=clavesSeguras(datos.custom[t]); if(!esObjetoPlano(porTipo)){ datos.custom[t]={}; r.descartados++; continue; }
      for(const c of Object.keys(porTipo)){ if(Array.isArray(porTipo[c])){ const subs=porTipo[c].filter(x=>typeof x==="string"); r.descartados+=porTipo[c].length-subs.length; porTipo[c]=subs.map(x=>{ const n=nombreSeguro(x); if(n!==x) r.renombrados++; return n; }); } else { porTipo[c]=[]; r.corregidos++; } }
      datos.custom[t]=porTipo; } }
  ["presupuestos","iconsCustom","catOrder","bancosTarjeta","mesesCerrados","vencimientosTc","cuentasRenombradas","valoresFondos","preciosActuales","splitsInv","saldosCuentas","resumenesBanco"].forEach(k=>{ if(datos[k]!==undefined) datos[k]=clavesSeguras(esObjetoPlano(datos[k]) ? datos[k] : {}); });
  if(datos.reglasCat!==undefined) datos.reglasCat=typeof normalizarReglas==="function" ? normalizarReglas(datos.reglasCat) : [];
  return {...r, total:r.descartados+r.renombrados+r.corregidos};
}
