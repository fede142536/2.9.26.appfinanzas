// ═══════════════════════════════════════════
// NOVEDADES: qué cambió en esta versión y dónde está
// ═══════════════════════════════════════════
// Al abrir una versión nueva, una hoja cuenta en dos o tres líneas lo nuevo desde la última que viste, con un botón "Ver" que te lleva a donde está. Antes los
// cambios llegaban sin aviso: no se sabía que existían ni dónde buscarlos. La lista es a mano (no sale del historial técnico): una entrada por versión que trae algo
// que se ve o se usa; las que solo corrigen algo interno no hace falta anotarlas. Hay un test que pide que la versión actual tenga la suya.
// Cada entrada: {v: número de versión, titulo, texto, ir: nombre de una de las acciones de NOVEDADES_IR (opcional)}.
const NOVEDADES=[
  {v:311, titulo:"El resumen de la tarjeta, completo", texto:"Al comparar el resumen de una tarjeta, la app lee también el cierre, el vencimiento, el total y los impuestos y comisiones, y te dice si lo cargado coincide con lo que dice el banco. Los impuestos no se cargan como compras: tocá «Guardar en Tarjetas» y aparecen solos cuando pagás el resumen, así cuentan una sola vez.", ir:"comparar"},
  {v:310, titulo:"Beneficios de la tarjeta que restan", texto:"Las bonificaciones, reintegros y devoluciones del resumen ahora se cargan en la tarjeta y bajan lo que vas a pagar, en vez de sumar como ingreso. Al comparar el resumen se reconocen solos; y en Cargar › Tarjeta está la opción «Es un beneficio o devolución». Si ya cargaste alguno como ingreso, la comparación te ofrece pasarlo.", ir:"tarjetas"},
  {v:309, titulo:"Compará con el resumen del banco", texto:"Elegí el resumen de una cuenta o tarjeta (Excel, CSV o PDF) y la app te muestra qué te falta cargar y qué tiene otro monto. Se lee en tu celular, sin mandar nada. Además, si guardás algo casi igual a lo que ya cargaste, te pregunta antes; y si escribís #vacaciones en las notas, en Más › Etiquetas ves cuánto sumó.", ir:"comparar"},
  {v:308, titulo:"Lo que cargás ya no se pierde", texto:"Si dejás un movimiento a medio cargar, la app te avisa en Movimientos con «Seguir», aunque la hayas cerrado. Además, ya no se actualiza sola mientras estás cargando, y si la tenés abierta dos veces (instalada y en el navegador) una no borra lo que guardaste en la otra.", ir:"movimientos"},
  {v:307, titulo:"El mismo balance en todas las pantallas", texto:"Si usás «Mi balance», ahora es el número del mes en toda la app: también en el cierre del mes, el año completo, los informes, el PDF y «¿Llego a fin de mes?», que seguían mostrando el de siempre. Además, la ganancia de un fondo (FCI) ya no se cuenta dos veces en «Mi balance», los rendimientos de FCI ahora suman, y «Resto mes pasado» se cuenta una sola vez al sumar varios meses. Por eso algunos números pueden cambiar.", ir:"movimientos"},
  {v:306, titulo:"Cerrar una posición sin plata y doble toque seguro", texto:"Al cargar o editar una operación de Inversiones hay una casilla nueva: «Solo cierra la posición». Sirve para dejar en cero un fondo o una cartera cuando la plata no entró ni salió de tu bolsillo: no suma ni resta en tu balance ni en Mi balance. Además, Conciliar te avisa si hay rescates que suman al balance y podrían ser de este tipo. Y arreglamos un doble toque en «Guardar»: si aparecía el aviso de «importe muy alto, ¿es correcto?», el segundo toque lo cancelaba o lo aceptaba sin que lo leyeras y el movimiento podía no guardarse. Ahora los avisos ignoran los toques en su primer instante.", ir:"movimientos"},
  {v:305, titulo:"Patrimonio = tu balance + lo invertido", texto:"Tu patrimonio ahora se calcula como lo invertido (fondos e inversiones) más el balance que ves en Movimientos, el de «Mi balance» si lo usás. Podés volver a los saldos de cuentas con un interruptor en el detalle. Los dólares a mano ya no restan nunca, y el Resumen del Dashboard usa tu «Mi balance» en vez del balance de siempre. La evolución mes a mes sigue la misma cuenta.", ir:"patrimonio"},
  {v:304, titulo:"Tu patrimonio, en Más", texto:"Ahora «💎 Tu patrimonio» tiene su lugar en el menú Más, siempre a mano (con el botón para ver su evolución mes a mes). Y la tarjeta del Resumen ya no desaparece en silencio: si falta algún dato o no se pudo calcular, te lo dice.", ir:"patrimonio"},
  {v:303, titulo:"Efectivo y evolución del patrimonio", texto:"«💵 Sacar efectivo del banco» (en Cargar): pasás plata de tu cuenta a «Efectivo» sin que cuente como gasto ni cambie el balance. Los gastos que cargues con la cuenta Efectivo van bajando ese saldo y, si gastás más de lo que sacaste, Movimientos te avisa que falta un retiro. Además, en «Tu patrimonio» hay un botón para ver cómo evolucionó mes a mes (cuentas, ahorros, inversiones y dólares).", ir:"movimientos"},
  {v:302, titulo:"Gastos administrativos, plegados", texto:"En Tarjetas, «Gastos administrativos de las tarjetas» ahora es un desplegable que arranca cerrado y muestra el total del año en el título. Tocalo para ver el detalle mes a mes; si lo dejás abierto, se queda así mientras usás la app.", ir:"tarjetas"},
  {v:301, titulo:"Cuotas que terminan y recordatorio de conciliar", texto:"En Tarjetas, el botón «📉 Cuotas que terminan» muestra cuánto pagás por mes en cuotas, qué compra termina cuándo y cuánta plata se libera: ideal para planear cuándo invertir más. Además, una vez por semana Movimientos te recuerda conciliar tu plata real: es opcional, «Conciliar» te lleva a la pantalla y la × lo deja para dentro de una semana. Lo podés apagar en Configuración › Funciones.", ir:"movimientos"},
  {v:300, titulo:"Compras viejas al banco de su tarjeta", texto:"En Configuración › Nombres de tarjetas hay un botón nuevo: «Pasar compras viejas al banco de su tarjeta». Primero te muestra ejemplos de lo que cambiaría en cada tarjeta (sin tocar nada); recién cuando tocás «Aplicar» lo hace. Por defecto solo completa las compras sin cuenta, y podés elegir también cambiar las que ya tienen otra. Se puede deshacer.", ir:"tarjetasCfg"},
  {v:299, titulo:"FCI: rescates como ingreso, suscripciones como gasto", texto:"En «⚙️ Personalizar balance» los fondos comunes de inversión ahora tienen dos renglones: «Rescates de capital de fondos (FCI)» entre los ingresos y «Suscripciones a fondos (FCI)» entre los gastos. Vienen tildados y los podés destildar por separado. El rendimiento no se suma acá porque ya está en la ganancia de inversiones.", ir:"movimientos"},
  {v:298, titulo:"Conciliar usa tu balance a medida", texto:"Si estás usando «Mi balance» (balance a tu medida, con los FCI u otros conceptos tildados), «Conciliar con mi plata real» ahora compara contra ese mismo número y lo aclara en la pantalla. Antes comparaba contra el balance de siempre y la diferencia no tenía sentido.", ir:"movimientos"},
  {v:297, titulo:"FCI en tu balance a medida", texto:"En «⚙️ Personalizar balance» ahora hay un renglón para los fondos comunes de inversión: «Suscripciones a fondos (FCI)» o «Rescates de fondos (FCI)», según lo que haya predominado en el período. Viene destildado (el balance normal no los cuenta); tildalo si querés ver cuánta plata mandaste o sacaste de tus fondos.", ir:"movimientos"},
  {v:296, titulo:"Tu respaldo, siempre a la vista", texto:"Ahora la app junta el backup en archivo y la copia en Drive en un solo estado. Si pasan más de 7 días sin respaldo, te lo avisa en Movimientos (antes recién a los 30 y en un diálogo), con «Hacer backup» y, si no tenés Drive activado, un atajo para dejar la copia automática. Lo podés descartar por 3 días. En Configuración ves el mismo estado con colores.", ir:"copiasCfg"},
  {v:295, titulo:"Conciliá el mes con tu plata real", texto:"En Movimientos, debajo del balance, tocá «⚖️ Conciliar con mi plata real»: escribís lo que tenés a mano y la app te muestra la diferencia con su cálculo. Te da pistas para ubicarla (un movimiento con ese monto, algo cargado dos veces, gastos fijos sin pagar, plata que está en el broker) y, si no la encontrás, la registra como un ajuste que se puede deshacer. También aparece en el cierre del mes.", ir:"movimientos"},
  {v:294, titulo:"Compra de dólares MEP: no te la olvidás", texto:"Cargás los pesos hoy (con la casilla «Operación MEP») y la compra queda marcada «⏳ sin liquidar», con un aviso en Movimientos y un botón «Cargar dólares» que te lleva directo al campo para anotar los USD que te llegaron. Los pesos ya salen del balance desde el primer momento, y al cargar los dólares pasa a ser un cambio de moneda.", ir:"movimientos"},
  {v:293, titulo:"Frecuentes: se eliminan siempre igual", texto:"Un gasto, un ingreso o un gasto con tarjeta frecuente se elimina con la misma regla: te ofrece darlo de baja desde el mes que estás viendo (los meses anteriores quedan en tu historial) y, si de verdad querés, «Eliminar todo…». Antes cada tipo preguntaba distinto."},
  {v:292, titulo:"Borrar un gasto fijo de tarjeta ya no pierde el historial", texto:"Si eliminás un gasto fijo mensual con tarjeta (por ejemplo una suscripción en USD), la app te ofrece darlo de baja desde el mes que estás viendo: los meses anteriores quedan en tu historial. En una compra en cuotas, el aviso te dice de qué meses a qué meses se va. Lo que se elimina sigue 30 días en la Papelera."},
  {v:291, titulo:"Tarjetas: 1ª cuota y banco", texto:"Al cargar una compra con tarjeta, la 1ª cuota ahora cae el mes siguiente a la fecha de carga (y se mueve sola si cambiás la fecha), y la cuenta se completa con el banco de la tarjeta que elegiste. El banco de cada tarjeta se define en Configuración › Organizar › Nombres de tarjetas.", ir:"tarjetasCfg"},
  {v:290, titulo:"Guardar de un solo toque", texto:"Arreglado: al cargar un movimiento con el teclado abierto había que tocar «Guardar» dos veces (el primer toque solo cerraba el teclado). Ahora guarda a la primera, en gastos, ingresos, tarjetas e inversiones."},
  {v:289, titulo:"Dólares MEP: los pesos salen del balance", texto:"Cuando cargás una compra MEP en pesos, esos pesos se descuentan del balance enseguida, sin esperar a cargar los dólares que recibiste. Al día siguiente, al completar los dólares desde el editor, la compra pasa a ser un cambio de moneda y no se descuenta dos veces."},
  {v:288, titulo:"Balance a tu medida", texto:"En Movimientos, debajo del balance, tocá «Personalizar balance»: elegís con tildes qué ingresos y qué gastos cuentan (cada categoría, lo ahorrado, las inversiones, las tarjetas…) y el número grande se arma solo con lo que dejaste tildado. Con todo tildado da lo mismo que el balance de siempre; podés apagarlo o restablecerlo cuando quieras."},
  {v:287, titulo:"Dólares: lo que pagás con ahorros va aparte", texto:"Si pagás algo con tus ahorros en dólares, ya no suma a Ingresos USD ni a Gastos USD: aparece en un mosaico propio, «De ahorros USD». Así Ingresos USD muestra solo los dólares que de verdad entraron (por ejemplo, los que compraste)."},
  {v:286, titulo:"Cedears y acciones: comprar resta, vender suma", texto:"En el Balance del mes, la compra de un cedear o una acción resta y la venta suma lo que cobraste, con la misma regla para los dos lados. Los fondos, cauciones y bonos MEP no se tocan: son plata que gira dentro del broker. Si la compra ya tiene su depósito al fondo o la venta su retiro, no se cuentan dos veces. Debajo del balance dice cuánto se descontó o sumó."},
  {v:283, titulo:"Las reglas respetan si es ingreso o gasto", texto:"En la carga rápida, si tu regla dice que una nota es un ingreso (por ejemplo «Alquiler Luján»), ahora se carga como ingreso aunque no escribas «ingreso». Si decís «gasto» o usás un verbo de pago, manda lo que dijiste.", ir:"reglas"},
  {v:282, titulo:"Reglas también para tarjetas e inversiones", texto:"Una regla puede ser de Gasto, Ingreso, Tarjeta o Inversión. En una tarjeta mira la descripción y pone la categoría (y la tarjeta, si querés); en una inversión mira el ticker o la nota y completa la categoría y la cuenta.", ir:"reglas"},
  {v:281, titulo:"El Excel trae los aumentos de los frecuentes", texto:"La hoja Movimientos suma la columna Aumentos (mes: monto) de cada gasto o ingreso frecuente, para ver el monto que la app usa en cada mes y no solo el original."},
  {v:280, titulo:"El Excel de un mes trae todos los frecuentes", texto:"Al exportar un período, ahora también salen los gastos e ingresos frecuentes creados antes (el alquiler, el salario…) con el monto de ese período. Antes faltaban y el balance del Excel no coincidía con el de la app."},
  {v:279, titulo:"El Excel marca los frecuentes", texto:"La hoja Movimientos del Excel tiene tres columnas nuevas: Frecuente, Desde y Hasta. Un gasto o ingreso frecuente es un solo movimiento que se repite cada mes: ahora se distingue de un duplicado."},
  {v:278, titulo:"Bonos MEP y posiciones cerradas", texto:"Un bono comprado en pesos y vendido en dólares (compra de dólares MEP) ya no cierra los pesos como una pérdida al completar sus cantidades.", ir:"cartera"},
  {v:277, titulo:"Posiciones cerradas más claras", texto:"En Inversiones › Cartera, las posiciones cerradas muestran lo que ganaste o perdiste (verde o rojo), no un «invertido» que daba negativo si ganabas. Y una posición que vendiste entera con pérdida ya no figura como abierta.", ir:"cartera"},
  {v:276, titulo:"Posiciones cerradas: la pérdida o ganancia que quedaba sin contar", texto:"Si vendiste TODO lo que tenías de un ticker (con las cantidades cargadas) y lo cobrado no cubrió lo que pusiste, la diferencia ahora cuenta como pérdida en el mes de la última venta. Antes quedaba «invertida» para siempre.", ir:"revision"},
  {v:275, titulo:"Más cosas para ocultar", texto:"En Funciones de la app ahora también podés ocultar la carga rápida, las reglas, fin de mes, presupuestos, vencimientos, cerrar el mes, tu patrimonio, los dólares del año, los avisos de gastos que se repiten, las novedades y la inflación. Están agrupadas por pantalla.", ir:"funciones"},
  {v:274, titulo:"Una app más simple", texto:"En Configuración › General › Funciones de la app ocultás lo que no usás (y lo volvés a mostrar cuando quieras). La revisión de inversiones junta todo en un lugar, Importar agrupa las herramientas en «Reparar datos» y Movimientos muestra menos tarjetas.", ir:"funciones"},
  {v:273, titulo:"La inflación se actualiza sola", texto:"Cuando el INDEC publica un mes nuevo, la app lo baja sola al abrirse. Además se arregló que, con el PIN activo, la serie se guardaba pero no se encontraba.", ir:"inflacion"},
  {v:272, titulo:"Cuentas, tarjetas y categorías, desplegables", texto:"Cada bloque (Cuentas, Tarjetas, Categorías, Reglas, Presupuestos, Inflación) se abre con su flecha, de a uno, como las demás secciones. Las categorías se despliegan por tipo y tienen buscador.", ir:"organizar"},
  {v:270, titulo:"Tu patrimonio", texto:"Arriba del Dashboard, todo lo que tenés en un número: cuentas, fondos de ahorro, inversiones y dólares, sin contar dos veces lo que está en un fondo. Tocalo para ver el detalle.", ir:"patrimonio"},
  {v:269, titulo:"¿Llego a fin de mes?", texto:"En Movimientos, la tarjeta 🔮 Fin de mes estima con cuánto terminás el mes: tu balance de hoy, lo que falta cobrar, los resúmenes por pagar y lo que solés gastar en los días que quedan.", ir:"findemes"},
  {v:268, titulo:"Gastos que se repiten", texto:"Si cargás a mano lo mismo todos los meses (Netflix, el gimnasio), la app te avisa y lo pasás a frecuente de un toque: desde ahí aparece solo cada mes.", ir:"repetidos"},
  {v:267, titulo:"Reglas automáticas", texto:"Decile a la app «si la nota dice Netflix, es Suscripciones» y lo pone sola al cargar, en la carga rápida y al importar. Te sugiere reglas según lo que ya cargaste.", ir:"reglas"},
  {v:266, titulo:"Ajustar el saldo de una cuenta", texto:"En Dashboard › Ver el año completo › Saldo por cuenta, tocá una cuenta y cargá lo que dice el banco: la app sigue el saldo y, si no coincide, registra la diferencia como ajuste.", ir:"saldoCuenta"},
  {v:265, titulo:"Nueva barra de abajo", texto:"Movimientos, Tarjetas e Inversiones a un toque, el + del medio para cargar y «Más» para el resto (Dashboard, Ahorros, Cerrar el mes, Configuración, Ayuda…). Reemplaza al menú ☰."},
  {v:264, titulo:"Secciones de a una", texto:"En Configuración y en el manual, al abrir una sección se cierra la que estaba abierta: la pantalla queda corta y ordenada."},
  {v:263, titulo:"Manual de uso", texto:"En Configuración › Ayuda y manual: cómo cargar cada movimiento y preguntas frecuentes, con un buscador y un botón que te lleva a cada pantalla.", ir:"manual"},
  {v:262, titulo:"Novedades al actualizar", texto:"Cada vez que la app se actualiza te cuenta qué hay de nuevo y dónde está. Podés volver a verlas en Configuración › General › Versión de la app."},
  {v:261, titulo:"Revisión de tus inversiones", texto:"Detecta ventas contadas casi enteras como ganancia, compras cargadas dos veces, nominales que no cierran y tickers escritos distinto, con el arreglo de cada uno.", ir:"revision"},
  {v:261, titulo:"La compra del fondo, una sola vez", texto:"Al cargar una compra, «Es de mi fondo de ahorro» crea el depósito al fondo solo (se tilda sola si el ticker ya va a un fondo).", ir:"cargarInversion"},
  {v:260, titulo:"Editar por partes", texto:"Al editar cualquier movimiento, los campos se agrupan (Datos · Fecha y cuenta · Opciones · Todo) para no recorrer un formulario larguísimo."},
  {v:259, titulo:"Inversiones de todo el año", texto:"En la card Inversiones de Movimientos, «Todo el año» muestra cómo rindió cada instrumento de enero a diciembre.", ir:"movimientos"},
  {v:258, titulo:"Una sola card de Inversiones", texto:"En Movimientos, invertido, resultado y neto van en una card; al tocarla ves cada instrumento y cómo rindió.", ir:"movimientos"},
  {v:256, titulo:"Splits y compras desde el fondo", texto:"Registrá un desdoblamiento en la hoja de cada ticker, y creá las compras que solo estaban como depósitos al fondo.", ir:"cartera"},
  {v:254, titulo:"Ticker y cantidad en el fondo", texto:"Los depósitos y retiros del fondo de ahorro guardan el ticker y cuántos nominales compraste o vendiste.", ir:"ahorros"},
  {v:253, titulo:"Completar cantidades", texto:"En Inversiones › Cartera, una pantalla para cargar de una vez las cantidades de las compras y ventas viejas.", ir:"cartera"},
  {v:251, titulo:"Tu cartera como en el broker", texto:"Nominales, precio promedio, valor inicial y, con el precio de hoy, rendimiento, días de tenencia y TNA.", ir:"cartera"},
  {v:250, titulo:"Valor actual de tus fondos", texto:"En Ahorros, cargá cuánto vale hoy un fondo y ves la ganancia sin realizar.", ir:"ahorros"},
  {v:249, titulo:"Filtros en el gasto frecuente", texto:"El editor de un gasto frecuente de tarjeta se ve por partes: Datos, Tarjeta, Fechas y Monto."}
];
const NOVEDADES_VISTA_KEY="fnovedadesvista";
const NOVEDADES_MAX=4;   // más que esto y deja de leerse: se muestran las más nuevas
const irAPagina=p=>showPage(p, document.querySelector(`.nav-btn[onclick*="'${p}'"]`));
const NOVEDADES_IR={
  revision:()=>{ irAPagina("inv"); setInvVista("cart"); abrirRevisionInversiones(); },
  cartera:()=>{ irAPagina("inv"); setInvVista("cart"); },
  movimientos:()=>irAPagina("mov"),
  comparar:()=>{ irAPagina("mov"); abrirComparar(); },
  tarjetas:()=>irAPagina("tc"),
  patrimonio:()=>{ irAPagina("dash"); abrirPatrimonio(); },
  ahorros:()=>irAPagina("ahorro"),
  cargarInversion:()=>{ irAPagina("cargar"); if(typeof setTipo==="function") setTipo("Inversion"); },
  manual:()=>abrirManual(),
  dashboard:()=>irAPagina("dash"),
  saldoCuenta:()=>irASaldoPorCuenta(),
  reglas:()=>irAReglas(),
  repetidos:()=>{ irAPagina("mov"); abrirRepetidos(); },
  findemes:()=>{ irAPagina("mov"); abrirFinDeMes(); },
  patrimonio:()=>{ irAPagina("dash"); abrirPatrimonio(); },
  organizar:()=>{ irAPagina("config"); abrirSeccionConfig("cfg-sec-organizar"); },
  inflacion:()=>{ irAPagina("config"); abrirSubConfig("cfg-sub-inflacion"); },
  copiasCfg:()=>{ irAPagina("config"); abrirSeccionConfig("cfg-sec-copias"); },
  tarjetasCfg:()=>{ irAPagina("config"); abrirSubConfig("cfg-sub-tarjetas"); },
  funciones:()=>{ irAPagina("config"); abrirSeccionConfig("cfg-sec-general"); setTimeout(()=>{ const c=document.getElementById("funciones-card"); if(c) c.scrollIntoView({behavior:"smooth", block:"start"}); },250); }
};
// La versión que está corriendo, del <meta name="enola-version" content="enola-v262"> (el mismo número que el caché del service worker).
function versionActualApp(){
  const m=document.querySelector('meta[name="enola-version"]');
  const n=parseInt(String(m && m.content || "").replace(/\D+/g,""),10);
  return isFinite(n) ? n : 0;
}
// Pura. Las novedades que no viste: las de versiones posteriores a `vista` y hasta `actual`, las más nuevas primero (como mucho NOVEDADES_MAX).
// Sin `vista` (nunca se mostraron): las de la versión actual.
function novedadesPendientes(vista, actual, lista){
  const desde=vista>0 ? vista : actual-1;
  return (lista||NOVEDADES).filter(n=>n.v>desde && n.v<=actual).sort((a,b)=>b.v-a.v).slice(0, NOVEDADES_MAX);
}
function novedadesHTML(items, todas){
  return items.map(n=>`<div class="nov-item">
      <div class="nov-cab"><strong>${escapeHtml(n.titulo)}</strong><span class="nov-v">v${n.v}</span></div>
      <p class="nov-txt">${escapeHtml(n.texto)}</p>
      ${n.ir && NOVEDADES_IR[n.ir] ? `<button type="button" class="btn-sm" onclick="verNovedad(${attrJS(n.ir)})">Ver</button>` : ""}
    </div>`).join("")+(todas ? "" : `<button type="button" class="nov-todas" onclick="verTodasLasNovedades()">Ver todas las novedades</button>`);
}
function abrirNovedades(items, todas){
  document.getElementById("novedades-contenido").innerHTML=novedadesHTML(items, todas);
  document.getElementById("modal-novedades").classList.add("open");
}
function cerrarNovedades(){
  document.getElementById("modal-novedades").classList.remove("open");
  guardarPreferencia(NOVEDADES_VISTA_KEY, String(versionActualApp()));
}
function verNovedad(clave){ cerrarNovedades(); try{ NOVEDADES_IR[clave](); }catch(e){ console.warn("No se pudo abrir la novedad:", e); } }
function verTodasLasNovedades(){ abrirNovedades(NOVEDADES.slice().sort((a,b)=>b.v-a.v), true); }
// Al arrancar: si hay novedades sin ver, se muestran — pero sin tapar otro aviso (backup, vencimientos, huella): si hay uno abierto, se reintenta un poco después.
// En la primera vez que se usa la app (sin datos) no se muestran: no hay nada "nuevo" para alguien que recién empieza.
const bloqueoVisible=()=>{ const l=document.getElementById("lock-screen"); return !!l && l.style.display!=="none"; };
function avisarNovedades(intento){
  const actual=versionActualApp(); if(!actual) return;
  const vista=parseInt(localStorage.getItem(NOVEDADES_VISTA_KEY)||"0",10)||0;
  if(vista>=actual) return;
  if(!movs.length && !tcs.length){ guardarPreferencia(NOVEDADES_VISTA_KEY, String(actual)); return; }
  if(document.querySelector(".modal-overlay.open") || document.querySelector("#modal-dialogo.open") || bloqueoVisible()){
    if((intento||0)<6) setTimeout(()=>avisarNovedades((intento||0)+1), 4000);
    return;
  }
  const items=novedadesPendientes(vista, actual);
  if(!items.length){ guardarPreferencia(NOVEDADES_VISTA_KEY, String(actual)); return; }
  abrirNovedades(items, false);
  novedadesSolaTs=Date.now();
}
// Se abrió sola: un toque que ya venía en camino no la cierra sin que la veas (el mismo cuidado que en los diálogos).
let novedadesSolaTs=0;
document.addEventListener("click", e=>{ if(Date.now()-novedadesSolaTs<DIALOGO_GRACIA_MS && e.target && e.target.closest && e.target.closest("#modal-novedades")){ e.stopPropagation(); e.preventDefault(); } }, true);
