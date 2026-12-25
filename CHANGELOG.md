# Changelog de Enola

Historial de cambios de la app, del más reciente al más viejo. Se genera solo desde el historial de git con `node scripts/generar-changelog.js`.

**Versión actual: v310**

## Lo más importante, por etapas

**Septiembre 2026 · Inversiones y balance honesto**
- Importador del resumen de Balanz, posición inicial por ticker, resultado de inversiones realizado y no realizado.
- Un solo balance coherente entre Movimientos y Dashboard; comprar dólares (MEP) deja de contarse como gasto o inversión doble.
- Gastos frecuentes: marcar pagados mes a mes; promedios mensuales en el Dashboard.

**Octubre 2026 · Rediseño y vencimientos**
- Rediseño de todas las pantallas (Cargar, Movimientos, Tarjetas, Ahorros, Dashboard, Inversiones), calculadora flotante y resumen con mosaicos.
- El Balance del mes pasa a mostrar lo disponible (descuenta lo ahorrado). Pagar el resumen de la tarjeta y "Frecuentes por pagar".
- Vencimientos de tarjetas y gastos frecuentes, con aviso configurable, archivo de calendario y sincronización con Google Calendar (nunca borra nada).
- Copia de seguridad: copias automáticas en el celular, envío a Drive/WhatsApp y copia diaria en Google Drive con restauración.
- Metas atadas a un fondo de ahorro, con fecha objetivo; conciliación de CEDEARs con el broker.
- Deshacer y papelera, filtro por cuenta, cuenta en lote, banco por tarjeta, ingresos frecuentes, resumen y cierre guiado del mes, huella o rostro.
- Carga rápida por texto y por voz (gasto, ingreso, inversión, tarjeta y cambio de moneda) con "Guardar ahora"; atajos en el ícono de la app.
- Detector de aumentos en gastos fijos, ventas que salen de ahorros, decimales con coma en toda la app, selector de mes compacto, calendario privado y botón "Cobrar" para el monto recuperable.

---

## 25 de diciembre de 2026

- **v310** · Los beneficios de la tarjeta restan del resumen, no suman como ingreso
  - Bonificaciones, reintegros y devoluciones se cargan como movimiento de tarjeta con la marca
    `beneficio`: bajan el resumen, la tarjeta y la categoría, y no tocan los ingresos ni el balance.
  - Al comparar con el resumen se reconocen solos; el pago del resumen anterior no se ofrece.
    Si ya estaba cargado como ingreso, se puede pasar a la tarjeta (el ingreso va a la papelera).
  - Cargar › Tarjeta y el editor tienen la opción «Es un beneficio o devolución».
  - «A pagar» suma tarjeta por tarjeta: el saldo a favor de una no descuenta de otra.
  - Resúmenes que traen las compras en negativo se leen con el signo correcto.
- **v309** · Comparar con el resumen del banco, aviso de repetido y total por etiqueta
  - Comparar con el resumen (Excel, CSV, PDF o texto pegado): muestra qué falta cargar, qué tiene
    otro monto y qué está en la app pero no en el resumen. Se lee en el dispositivo, sin enviar ni
    guardar nada. Extracciones, pagos de tarjeta, inversiones y traspasos propios quedan señalados.
  - Al guardar algo casi igual a lo ya cargado se pregunta antes (configurable).
  - Más > Etiquetas: cuánto sumó cada #etiqueta, cruzando categorías y tarjetas.
  - Arreglo: los avisos automáticos del arranque (copia, vencimientos, novedades) ya no aparecen
    encima de una carga en curso ni se quedan con el toque de Guardar.
  - PDF.js 4.10.38 autohospedado; se carga solo al elegir un PDF.
- **v308** · Lo que cargás ya no se pierde
  - Borrador de Cargar: sobrevive a cerrar o recargar la app y avisa en Movimientos.
  - La actualización automática espera a que no haya nada a medio hacer.
  - App abierta dos veces: al guardar se suma lo de la otra ventana en vez de pisarlo.
  - Carga rápida: el segundo toque en «Cargar» ya no tapa el «Revisá y tocá Guardar».
- **v307** · Un solo balance en toda la app, FCI sin doble conteo y «Resto mes pasado» una sola vez

## 24 de diciembre de 2026

- **v306** · 'Solo cierra la posición' en inversiones y escudo contra el doble toque en los avisos

## 23 de diciembre de 2026

- **v305** · Patrimonio = balance (Mi balance) + inversiones, dólares a mano sin negativos y Resumen con Mi balance
- **v304** · Tu patrimonio en el menú Más y la tarjeta del Resumen dice cuando falta algo o falla
- **v303** · Efectivo (sacar del banco como traspaso, saldo y aviso) y evolución del patrimonio mes a mes
- Test de los gastos administrativos plegables: revisar el total directamente en el título
- **v302** · Gastos administrativos de las tarjetas en un desplegable cerrado
- **v301** · Cuotas que terminan (Tarjetas) y recordatorio semanal opcional de conciliar
- **v300** · Pasar compras viejas al banco de su tarjeta (con vista previa de ejemplos y deshacer)
- **v299** · FCI en el balance a medida: rescates de capital como ingreso y suscripciones como gasto
- **v298** · Conciliar compara contra Mi balance cuando usás el balance a tu medida
- **v297** · FCI en el balance a tu medida (renglón opcional, destildado por defecto)
- **v296** · Respaldo siempre a la vista (aviso en Movimientos, estado unificado archivo + Drive)
  Nuevo js/respaldo-visible.js: un solo estado que combina el backup en archivo y la copia automática en
  Drive (ok hasta 7 días, aviso de 8 a 30, alerta después). Aviso en Movimientos con 'Hacer backup' y
  atajo para automatizar con Drive, descartable por 3 días; Configuración y el cierre del mes usan el
  mismo estado. Tests unitarios y escenario e2e.
- **v295** · Conciliar el mes con la plata real (diferencia, pistas y ajuste con deshacer)
  Nuevo js/conciliar-mes.js: escribís lo que tenés a mano, la app compara con el balance del mes,
  sugiere dónde buscar la diferencia (mismo monto, duplicados, inversiones, MEP sin liquidar, gastos
  fijos impagos) y puede registrarla como ajuste. Se ofrece también en el cierre del mes.
  Tests unitarios y escenario e2e.
- **v294** · Compra de dólares MEP pendiente de liquidar (aviso, etiqueta y atajo a los dólares)
  Nuevo js/mep-pendiente.js: detecta las compras MEP en pesos sin dólares, las marca '⏳ sin liquidar'
  en la lista, muestra un aviso en Movimientos (destacado si ya pasó el día) y un atajo que abre el
  editor parado en el campo de dólares. Escenario e2e del recorrido completo.
- Suite e2e en celular emulado (scripts/e2e-movil.js) y paso en la integración continua
  11 escenarios con toques reales: guardar de un toque en los 4 tipos, 1ª cuota y banco de la tarjeta,
  editar, borrar y deshacer, baja de frecuentes (gasto, ingreso, tarjeta en USD), compra en cuotas y
  balance a tu medida. Verificado que falla con el bug del doble toque.
- **v293** · Los frecuentes (gasto, ingreso, tarjeta) se eliminan con una sola regla
  eliminarFrecuente() unifica el borrado: baja desde el mes visto (mesFin), 'Eliminar todo…' como
  segunda opción y borrado directo en el primer mes. borrarMov y confirmarBorrarTc la usan; el
  botón 'Dar de baja' del editor nombra bien al ingreso.
- **v292** · Borrar un gasto fijo de tarjeta se da de baja desde el mes visto (no pierde el historial)
  confirmarBorrarTc eliminaba el registro entero: en un gasto fijo mensual o en cuotas desaparecían
  también todos los meses anteriores. Ahora un fijo se da de baja desde el mes que se mira
  (mesFin), con 'Eliminar todo' como segunda opción, y una compra en cuotas avisa de qué meses a
  qué meses se va. Todo sigue yendo a la papelera / Deshacer.

## 22 de diciembre de 2026

- **v291** · Tarjetas: 1ª cuota el mes siguiente y cuenta = banco de la tarjeta
  La 1ª cuota se completa con el mes posterior a la fecha de carga y la sigue si cambia la fecha
  (salvo que se elija a mano). Al elegir tarjeta (en cargar, carga rápida, reglas y edición) la
  cuenta pasa a ser el banco asociado a esa tarjeta; el banco manda sobre la predicción por categoría.
- **v290** · Guardar de un solo toque con el teclado abierto
  Al apretar un botón con el teclado abierto, focusin quitaba 'escribiendo' al instante, la
  barra volvía y el Guardar subía 62px entre mousedown y mouseup: el clic se perdía y había que
  tocar dos veces. Ahora focusin solo agrega la clase y la barra vuelve cuando no hay un dedo apoyado.

## 16 de diciembre de 2026

- **v289** · La compra MEP en pesos resta del balance desde que se carga
  Una operación MEP en pesos es un cambio de moneda: los pesos salen aunque falten los dólares.
  Al completarla desde el editor pasa a ser cambio (gasto ARS + ingreso USD) y deja de ser
  inversión, sin doble conteo.
- **v288** · Balance a tu medida (tildás qué ingresos y gastos cuentan en el balance de Movimientos)
  Nuevo js/balance-personalizado.js: hoja con un tilde por categoría de ingreso y de gasto
  y por renglones especiales (ahorrado, retiros, inversiones, cedears/acciones, tarjetas).
  Con todo tildado coincide con resumenDePeriodo().disponible. Solo afecta a Movimientos.
- V287 - Dólares: lo que se paga con ahorros va aparte
  Lo pagado con ahorros en USD ya no suma a Ingresos USD ni a Gastos USD; se ve en el mosaico «De ahorros USD».
- V286 - Cedears y acciones: comprar resta, vender suma
  El balance resta la compra de un cedear o acción y suma la venta (lo cobrado), con la misma regla para los dos lados. Fondos, cauciones y bonos MEP siguen neutros (plata que gira dentro del broker). Compras con depósito al fondo y ventas con retiro ligado no se cuentan dos veces.
- V285 - El balance vuelve a no contar compras ni ventas de inversión
  La regla de la v284 (comprar resta, vender suma) no coincidía con la plata a mano cuando lo vendido queda en el broker: noviembre daba 101.131 contra 83.560 reales. Se vuelve a la regla anterior (de las inversiones solo cuenta el resultado). Se mantiene el arreglo de la barra de abajo.
- V284 - Comprar resta, vender suma; la barra de abajo vuelve sola
  - Balance del mes: una compra de inversión resta y una venta suma (capital que vuelve), con la misma regla. Compras con depósito al fondo y ventas con retiro ligado no se cuentan dos veces. Ingresos y Gastos no cambian; el renglón bajo el balance dice cuánto se descontó por inversiones.
  - La barra de abajo solo se esconde con el teclado (no con selectores ni fechas) y vuelve al guardar, al cambiar de tipo y de pantalla.

## 12 de diciembre de 2026

- **v283** · Una regla de ingreso decide el tipo en la carga rápida
  Sin decir «ingreso», una nota que coincidía con una regla de Ingreso se cargaba como gasto.
  Ahora la regla (la más específica; si empatan, la más nueva) define el tipo, salvo que
  hayas dicho «gasto» o usado un verbo de pago.

## 11 de diciembre de 2026

- **v282** · Reglas automáticas también para tarjetas e inversiones
  Una regla puede ser de Gasto, Ingreso, Tarjeta (mira la descripción, puede elegir la tarjeta)
  o Inversión (mira ticker y nota, completa categoría, operación y cuenta). Se aplican solas en
  los formularios, en la carga rápida (tarjeta) y pueden corregir lo ya cargado.
  Además, el test de franja por cobrar ya no depende del mes en que se corra.

## 30 de noviembre de 2026

- **v281** · El Excel trae los aumentos de los frecuentes

## 28 de noviembre de 2026

- **v280** · El Excel de un período incluye los frecuentes creados antes

## 21 de noviembre de 2026

- **v279** · El Excel marca los movimientos frecuentes (columnas Frecuente, Desde, Hasta)

## 20 de noviembre de 2026

- **v278** · Bonos MEP no dejan una pérdida falsa al cerrar la posición
  El cierre de posición (v276) solo se aplica en una moneda si hubo compras y
  ventas en esa moneda. Un bono comprado en pesos y vendido en dólares (compra de
  dólares MEP, como AL30) dejaba los pesos como «pérdida» al completar las
  cantidades.
- **v277** · Cartera — las posiciones cerradas muestran el resultado
  La lista de posiciones cerradas mostraba puesto − cobrado: negativo si habías
  ganado (INSTITUA −31.548) y positivo si habías perdido (MCD 657), lo que
  confundía. Ahora muestra «Ganaste» o «Perdiste» con el monto en verde o rojo.
  Además, una posición que se vendió entera por las cantidades pero con pérdida
  (cobrado < puesto) figuraba como abierta; ahora pasa a cerradas.
- **v276** · Posición cerrada — el capital que no volvió se cuenta como pérdida
  Si por las cantidades la app sabe que se vendió TODO lo de un ticker (0
  nominales, sin operaciones sin cantidad ni ventas de más), el capital que no
  volvió pasa a ser pérdida (o ganancia) del mes de la última operación, en vez de
  quedar «invertido» para siempre. No toca el fondo de ahorro, las ventas con
  retiro ligado ni los fondos con rescate y resuscripción. Los splits se tienen en
  cuenta y se invalida el cálculo al registrarlos.

## 18 de noviembre de 2026

- **v275** · Más funciones para ocultar, agrupadas por pantalla
  Funciones de la app suma interruptores para la carga rápida, las reglas (ocultas
  dejan de aplicarse), fin de mes, presupuestos, vencimientos (franja, aviso al
  abrir y su ajuste), cerrar el mes, tu patrimonio, dólares del año, gastos que se
  repiten, novedades al abrir e inflación (también su actualización sola). La lista
  va en desplegables por pantalla (Cargar, Movimientos, Dashboard y Ahorros,
  Avisos, Configuración y herramientas), de a uno y con cuántas se ven.
- **v274** · Una app más simple — funciones que se pueden ocultar
  - Configuración › General › Funciones de la app: interruptores para ocultar o
    mostrar Google (calendario y Drive), exportar para BI, carga por voz, resumen
    anual e informe de otro período, «Para tener en cuenta», Reparar datos, gastos
    compartidos, metas, avisos de aumentos, simulador de cuotas y cambio de moneda.
    No se borra nada. Las avanzadas arrancan ocultas (Google solo si no se usa).
  - Revisión de inversiones unificada: suma las ventas que salieron de ahorros y la
    conciliación con el broker; se quitan sus tarjetas sueltas de Ahorros y de
    Configuración, y el acceso de Cartera queda siempre a mano. …
- **v273** · La serie de inflación se actualiza sola
  Al abrir la app, si a la serie le falta el mes pasado (o no hay serie) se baja
  sola; si no se puede, se reintenta cada 3 días sin avisar, y cuando llega un mes
  nuevo un aviso corto lo cuenta. Se conservan los meses que ya había.
  Arreglo: con el PIN activo la serie se guardaba en localStorage pero se leía del
  sobre cifrado, así que nunca se encontraba («Sin serie cargada» para siempre).
- **v272** · Cuentas, tarjetas y categorías con bloques desplegables
  Reemplaza los chips de filtro por desplegables con flecha, con la misma forma
  que las secciones de Configuración: Cuentas, Nombres de tarjetas, Categorías,
  Reglas, Presupuestos e Inflación, de a uno abiertos y con un resumen de cuánto
  hay adentro. Las categorías se despliegan por tipo (también de a uno, y el
  abierto se mantiene al repintar); el buscador abre solo los tipos con
  coincidencias.
- **v271** · Filtros en Configuración › Cuentas, tarjetas y categorías
  Chips arriba de la sección para ver de a un grupo (Cuentas, Tarjetas,
  Categorías, Reglas, Presupuestos, Inflación o Todo), con la cantidad de cada uno
  y la elección recordada. Las categorías se ven de a un tipo (Gastos, Ingresos,
  Inversiones, Tarjeta) y tienen un buscador que encuentra por categoría o
  subcategoría en todos los tipos.
- **v270** · Patrimonio total
  Tarjeta «Tu patrimonio hoy» arriba del Dashboard y hoja con el detalle: cuentas
  con saldo real, fondos de ahorro (a valor actual si está cargado), inversiones
  que no son parte de un fondo (a precio de hoy con cantidad y precio; si no, el
  capital invertido) y dólares a mano (sin lo guardado ni lo invertido), sin contar
  dos veces lo del fondo. Los USD se pasan a pesos con el dólar del último cambio
  o el que se escriba en la hoja.
- **v269** · ¿llego a fin de mes?
  Tarjeta «Fin de mes» en Movimientos (mes en curso) con la estimación de cómo
  terminás el mes: balance de hoy (ya con los fijos del mes) + ingresos frecuentes
  por cobrar − resúmenes de tarjeta por pagar (si se pagan con «Pagar resumen») −
  la mediana de lo que gastaste del día siguiente a fin de mes en los últimos 6
  meses (o el ritmo del mes si no hay historial). Al tocarla, la hoja con la cuenta.
- **v268** · Gastos que se repiten → pasarlos a frecuente
  Detecta los gastos que cargás a mano una vez por mes (Netflix, el gimnasio) y que
  no son frecuentes, y ofrece volverlos frecuentes de un toque: al guardar el gasto
  (aviso con «Hacerlo frecuente»), arriba de Movimientos, en «Para tener en cuenta»
  y en la hoja «Gastos que se repiten». «No es fijo» lo saca de las sugerencias.
  El aviso de guardado ahora se muestra después de limpiar el formulario, para que
  la sugerencia de cuenta no lo pise.
- **v267** · Reglas automáticas de categoría
  «Si la nota dice X → categoría/subcategoría (y cuenta)». Las reglas mandan sobre
  el historial y los comercios conocidos, se aplican solas en Cargar, en la carga
  rápida y al importar un Excel (lo que viene sin categoría). En Configuración ›
  Cuentas, tarjetas y categorías › Reglas automáticas: alta, edición, borrado con
  Deshacer, ideas según las notas que se repiten y opción de corregir lo ya cargado.
  Guardadas cifradas (freglas) y en el backup.

## 17 de noviembre de 2026

- **v266** · Ajustar el saldo de una cuenta al del banco
  En Dashboard › Ver el año completo › Saldo por cuenta, cada cuenta puede llevar su
  saldo real: se carga lo que dice el banco y la app lo sigue con los movimientos
  posteriores. Si no coincide, la diferencia se registra como gasto/ingreso de
  ajuste (cat. Ajustes) o solo se corrige el saldo. Guardado cifrado (fsaldoscta),
  incluido en el backup, con Deshacer. Manual y novedades actualizados.
- **v265** · Barra de navegación abajo (Movimientos, Tarjetas, Cargar, Inversiones y Más) en lugar del menú ☰
- **v264** · En Configuración y en el manual, abrir una sección cierra la que estaba abierta
- **v263** · Manual de uso en Configuración › Ayuda y manual: cómo cargar cada movimiento y preguntas frecuentes, con buscador y botón para ir a cada pantalla
- **v262** · Al abrir una versión nueva, la app muestra qué hay de nuevo y dónde está (y se puede volver a ver desde Configuración)
- **v261** · Revisión de datos de inversiones (ventas contadas como ganancia, compras sin vincular, nominales, variantes) y la compra de un fondo de ahorro crea su depósito ligado: un solo registro
- **v260** · Todos los editores (gasto o ingreso común, frecuente, inversión y compra en cuotas) se ven por partes, con los grupos propios de cada tipo
- **v259** · El detalle de Inversiones se puede ver de todo el año, con el resultado de cada instrumento acumulado
- **v258** · Una sola card Inversiones en Movimientos (invertido, resultado y neto) que abre el detalle de cada instrumento: lo que puso, cobró, su resultado y cómo rinde la cartera

## 16 de noviembre de 2026

- **v257** · Los tickers no distinguen mayúsculas (una venta cargada como 'Spy' ya no cuenta entera como ganancia) y la cartera suma las cantidades que se llevan en el fondo de ahorro
- **v256** · Desdoblamientos (splits) por ticker, crear las compras que faltan desde los depósitos del fondo de ahorro (con vista previa del efecto) y el Excel exporta ticker y cantidad
- **v255** · Un retiro de venta viejo o cargado a mano conserva el monto entero al editar o unir la venta; solo se recalcula el que nació por el capital
- **v254** · Los movimientos del fondo de ahorro (depósito o retiro) tienen ticker y cantidad, al cargar y al editar; el retiro de una venta toma los de la venta
- **v253** · Pantalla para completar de una vez las cantidades de las compras y ventas viejas, con sugerencias desde la nota o el depósito al fondo
- **v252** · En la hoja de cada instrumento, las operaciones sin cantidad se marcan para completarlas al editarlas
- **v251** · Posiciones como en el broker: cantidad en cada compra y venta, y en Cartera nominales, precio promedio, valor inicial, rendimiento, días de tenencia y TNA con el precio de hoy
- **v250** · Valor actual de cada fondo de ahorro (ganancia sin realizar) y la venta con 'Sale de mis ahorros' retira solo el capital: la ganancia cuenta como ganancia

## 13 de noviembre de 2026

- Changelog: regenerado con el historial completo (el clon recortado había borrado entradas viejas en la v249)
- **v249** · El editor de un gasto frecuente de tarjeta tiene filtros de vista (Datos, Tarjeta, Fechas, Monto, Todo) para no recorrer un formulario larguísimo

## 12 de noviembre de 2026

- **v248** · Un 'Rendimiento' de fondo vuelve a devolver capital primero (la v245 inflaba el balance de octubre en $200.000); cupón y dividendo siguen siendo ganancia entera
- **v247** · Un fondo rescatado y vuelto a suscribir en el mes suma la diferencia como resultado de inversión (BMMA y BCAHA), aunque quede capital viejo
- **v246** · La tarjeta Resultado inv. no desaparece cuando da $0 con rescates o rendimientos: sigue visible y explica por qué
- **v245** · El resultado de inversiones cuenta como ganancia entera los rendimientos, cupones y dividendos (antes se descontaban del capital)
- **v244** · Configuración muestra por qué se desactivó la huella (motivo y fecha)
- **v243** · La huella ya no se borra por una espera de intentos fallidos u otro motivo ajeno, y se ofrece reactivarla cuando se pierde
- **v242** · Un ingreso puede salir de un fondo de ahorro (Cargar y editor): crea el retiro ligado y baja el fondo sin duplicar el balance

## 6 de noviembre de 2026

- **v241** · Ingresos frecuentes de meses que vienen figuran en Por cobrar, y el editor permite volver frecuente un gasto o ingreso común
- **v240** · Frecuentes por pagar (solo gastos) separado de Frecuentes por cobrar (ingresos frecuentes)
- **v239** · Mosaicos de Movimientos interactivos (tocar uno filtra la lista a lo que lo compone)
- **v238** · Marcar pagado un gasto frecuente de tarjeta desde Movimientos (por mes)

## 5 de noviembre de 2026

- **v237** · Quitar de la lista las cuentas y tarjetas de fábrica que no usás (y volver a mostrarlas)
- **v236** · Menores de la revisión (burbuja del balance, menos tipográfico, mes sin año partido, cierre de mes vacío, títulos del editor y de la zona de peligro)
- Merge: v235 - editar cuentas
