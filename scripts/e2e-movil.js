#!/usr/bin/env node
// Pruebas "de punta a punta" en un celular emulado (Pixel 7, con pantalla táctil). A diferencia de tests.html, que prueba funciones sueltas, estas hacen lo que hace un dedo:
// tocar un campo, escribir, tocar «Guardar», borrar, deshacer. Son las que habrían atrapado el doble toque en «Guardar» y el borrado que se llevaba el historial.
//
//     node scripts/e2e-movil.js            (necesita Playwright, igual que correr-tests.js)
//     node scripts/e2e-movil.js 1/3        (solo la primera de tres partes: lanzando las tres a la vez termina antes)
//
// Sale con código 1 si algún escenario falla. Corre sin red: bloquea los CDN y las APIs externas, y arma sus propios datos (no toca los tuyos: cada escenario arranca
// de un navegador limpio). Variables opcionales:  CHROMIUM_PATH · TIMEOUT_MS (por escenario, 30000)

const http = require("http");
const fs = require("fs");
const path = require("path");

const RAIZ = path.resolve(__dirname, "..");
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS) || 30000;

function cargarPlaywright() {
  for (const ruta of ["playwright", "/opt/node22/lib/node_modules/playwright"]) {
    try { return require(ruta); } catch (e) { /* probar la siguiente */ }
  }
  console.error("Falta Playwright. Instalalo con:  npm install --no-save playwright");
  process.exit(2);
}

const TIPOS = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon"
};

function servirEstatico() {
  const servidor = http.createServer((req, res) => {
    const limpia = decodeURIComponent(req.url.split("?")[0]);
    const archivo = path.normalize(path.join(RAIZ, limpia === "/" ? "index.html" : limpia));
    if (!archivo.startsWith(RAIZ)) { res.writeHead(403); return res.end(); }
    fs.readFile(archivo, (err, datos) => {
      if (err) { res.writeHead(404); return res.end("no existe"); }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(archivo)] || "application/octet-stream" });
      res.end(datos);
    });
  });
  return new Promise(ok => servidor.listen(0, "127.0.0.1", () => ok(servidor)));
}

const igual = (real, esperado, msg) => {
  if (JSON.stringify(real) !== JSON.stringify(esperado)) throw new Error(`${msg}: se esperaba ${JSON.stringify(esperado)} y hay ${JSON.stringify(real)}`);
};
const cierto = (cond, msg) => { if (!cond) throw new Error(msg); };

// ── Escenarios ──
// Cada uno recibe {p} (la página ya cargada, con onboarding y avisos cerrados) y una función `sembrar(datos)` que recarga con datos propios.
const ESCENARIOS = [];
const escenario = (nombre, fn) => ESCENARIOS.push({ nombre, fn });

// Toca un botón con un TOQUE REAL en el centro de donde está. Si el botón se mueve entre apretar y soltar (la barra de abajo que vuelve, un teclado que se cierra), el toque
// cae en otro lado y no pasa nada: es justo lo que queremos detectar.
async function tocar(p, selector) {
  // Los diálogos ignoran los toques en su primer instante (escudo contra el doble toque): se espera a que esté abierto y atienda, no un tiempo fijo.
  if (selector.startsWith("#dialogo-btn")) await p.waitForFunction(() => document.getElementById("modal-dialogo").classList.contains("open") && !_dialogoEnGracia());
  await p.evaluate(sel => { const el = document.querySelector(sel); if (el && !el.closest(".save-bar")) el.scrollIntoView({ block: "center" }); }, selector);
  await p.waitForTimeout(150);
  const [x, y] = await p.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, selector);
  await p.touchscreen.tap(x, y);
}
const hoyYM = p => p.evaluate(() => currentYM());
const cuenta = p => p.evaluate(() => movs.length + tcs.length);
async function abrirCargar(p, tipo) {
  await p.evaluate(t => { document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open")); showPage("cargar"); setTipo(t); window.scrollTo(0, 0); }, tipo);
  await p.waitForTimeout(400);
}
async function escribir(p, selector, texto) {
  await p.tap(selector); await p.waitForTimeout(120);
  await p.keyboard.type(texto); await p.waitForTimeout(120);
}

// 1. Guardar con UN solo toque, en cada tipo, con el teclado abierto.
[
  ["Gasto", [["#inp-importe", "1500"]]],
  ["Ingreso", [["#inp-importe", "2500"]]],
  ["Tarjeta", [["#tc-desc", "Netflix"], ["#tc-total", "9000"]]],
  ["Inversion", [["#inv-importe", "10000"], ["#inv-ticker", "PG"]]]
].forEach(([tipo, campos]) => escenario(`Guardar de un toque: ${tipo}`, async ({ p }) => {
  await abrirCargar(p, tipo);
  const antes = await cuenta(p);
  for (const [sel, val] of campos) await escribir(p, sel, val);
  cierto(await p.evaluate(() => document.body.classList.contains("escribiendo")), "con el teclado abierto la barra de abajo tiene que esconderse");
  await tocar(p, "#btn-guardar");
  await p.waitForTimeout(600);
  igual((await cuenta(p)) - antes, 1, "con un solo toque tiene que guardar");
}));

// 2. Tarjeta: 1ª cuota el mes siguiente y la cuenta sigue al banco de la tarjeta.
escenario("Tarjeta: 1ª cuota el mes siguiente y cuenta = banco de la tarjeta", async ({ p }) => {
  const info = await p.evaluate(() => ({ tarjetas: getTarjetas(), cuentas: getCuentas(), ym: currentYM() }));
  const banco = info.cuentas[info.cuentas.length - 1];
  await p.evaluate(([t, b]) => guardarBancosTc({ [t]: b }), [info.tarjetas[0], banco]);
  await abrirCargar(p, "Tarjeta");
  await p.selectOption("#tc-tarjeta", info.tarjetas[0]);
  igual(await p.inputValue("#tc-cuenta"), banco, "la cuenta tiene que ser el banco de la tarjeta");
  igual(await p.inputValue("#tc-mes-inicio"), await p.evaluate(ym => addMonths(ym, 1), info.ym), "la 1ª cuota cae el mes siguiente");
  await escribir(p, "#tc-desc", "Zapatillas"); await escribir(p, "#tc-total", "60000");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(600);
  const t = await p.evaluate(() => tcs[0]);
  igual([t.cuenta, t.mesInicio], [banco, await p.evaluate(ym => addMonths(ym, 1), info.ym)], "lo guardado");
});

// 3. Editar un gasto y guardar los cambios con un toque.
escenario("Editar un gasto: cambiar el importe y guardar", async ({ p, sembrar }) => {
  const ym = await hoyYM(p);
  await sembrar({ movs: [{ id: 5001, tipo: "Gasto", cat: "Comida", subcat: "Supermercado", importe: 1000, moneda: "ARS", fecha: ym + "-03", cuenta: "Efectivo", nota: "Super" }] });
  await p.evaluate(() => { document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open")); showPage("mov"); openEditModal(5001); });
  await p.waitForTimeout(500);
  await p.tap("#edit-importe"); await p.fill("#edit-importe", "2750");
  await tocar(p, "#modal-edit .edit-acciones .btn-primary");
  await p.waitForTimeout(500);
  igual(await p.evaluate(() => movs.find(m => m.id === 5001).importe), 2750, "el importe editado se guarda con un toque");
});

// 3b. Doble toque en «Guardar» (a distintas velocidades): el movimiento se guarda UNA vez, ni cero ni dos, y el aviso dice que se guardó.
[0, 60, 200, 450].forEach(pausa => escenario(`Doble toque en Guardar (${pausa} ms entre toques): se guarda una vez`, async ({ p }) => {
  await abrirCargar(p, "Gasto");
  await escribir(p, "#inp-importe", "1500");
  const antes = await cuenta(p);
  await p.evaluate(sel => { const el = document.querySelector(sel); el.scrollIntoView({ block: "center" }); }, "#btn-guardar");
  const [x, y] = await p.evaluate(() => { const r = document.querySelector("#btn-guardar").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.touchscreen.tap(x, y);
  if (pausa) await p.waitForTimeout(pausa);
  await p.touchscreen.tap(x, y);
  await p.waitForTimeout(900);
  igual(await cuenta(p) - antes, 1, "tras el doble toque tiene que haber exactamente un movimiento nuevo");
  cierto(!/importe válido/i.test(await p.evaluate(() => document.getElementById("toast").innerText)), "el segundo toque no tapa el «guardado» con un error");
}));

// 3c. Lo mismo en los otros tipos de carga.
[
  ["Ingreso", [["#inp-importe", "2500"]]],
  ["Tarjeta", [["#tc-desc", "Netflix"], ["#tc-total", "9000"]]],
  ["Inversion", [["#inv-importe", "10000"], ["#inv-ticker", "PG"]]]
].forEach(([tipo, campos]) => escenario(`Doble toque en Guardar: ${tipo}`, async ({ p }) => {
  await abrirCargar(p, tipo);
  for (const [sel, txt] of campos) await escribir(p, sel, txt);
  const antes = await cuenta(p);
  await p.evaluate(() => document.querySelector("#btn-guardar").scrollIntoView({ block: "center" }));
  const [x, y] = await p.evaluate(() => { const r = document.querySelector("#btn-guardar").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.touchscreen.tap(x, y);
  await p.waitForTimeout(80);
  await p.touchscreen.tap(x, y);
  await p.waitForTimeout(900);
  igual(await cuenta(p) - antes, 1, "tras el doble toque tiene que haber exactamente un movimiento nuevo");
}));

// 3d. Un importe muy alto pide confirmación («¿sobra un cero?»): el segundo toque del doble toque no tiene que cancelar el guardado en silencio.
escenario("Doble toque en Guardar con importe muy alto: el aviso aparece y confirmar guarda", async ({ p, sembrar }) => {
  const ym = new Date().toISOString().slice(0, 7);
  const base = { tipo: "Gasto", cat: "Comida", subcat: "", moneda: "ARS", importeOrig: null, cuenta: "", tags: [], esAhorro: false, usaAhorro: false, traspaso: false, recuperable: 0, nota: "" };
  await sembrar({ movs: [1, 2, 3, 4, 5, 6].map(i => ({ ...base, id: i, importe: 1000, fecha: ym + "-0" + i })) });
  await abrirCargar(p, "Gasto");
  await escribir(p, "#inp-importe", "80000");
  const antes = await cuenta(p);
  await p.evaluate(() => document.querySelector("#btn-guardar").scrollIntoView({ block: "center" }));
  const [x, y] = await p.evaluate(() => { const r = document.querySelector("#btn-guardar").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.touchscreen.tap(x, y);
  await p.waitForTimeout(80);
  await p.touchscreen.tap(x, y);
  await p.waitForTimeout(700);
  const abierto = await p.evaluate(() => document.getElementById("modal-dialogo").classList.contains("open"));
  cierto(abierto, "el aviso de importe alto tiene que seguir esperando tu respuesta (el segundo toque no lo cancela)");
  await tocar(p, "#dialogo-btn-cancelar");
  await p.waitForTimeout(400);
  cierto(/No se guardó/.test(await p.evaluate(() => document.getElementById("toast").innerText)), "cancelar avisa que no se guardó");
  await tocar(p, "#btn-guardar");
  await tocar(p, "#dialogo-btn-ok");
  await p.waitForTimeout(700);
  igual(await cuenta(p) - antes, 1, "al confirmar se guarda una vez");
});

// 4. Borrar un movimiento común: doble toque de confirmación, aviso «Deshacer» y que deshacer lo devuelve.
escenario("Borrar un gasto común y deshacerlo", async ({ p, sembrar }) => {
  const ym = await hoyYM(p);
  await sembrar({ movs: [{ id: 5002, tipo: "Gasto", cat: "Comida", subcat: "Supermercado", importe: 1000, moneda: "ARS", fecha: ym + "-03", cuenta: "Efectivo", nota: "Super" }] });
  await p.evaluate(() => { document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open")); showPage("mov"); });
  await p.waitForTimeout(600);
  const borrar = () => p.evaluate(() => document.querySelector("tx-item .tx-swipe-bg-right").click());
  await borrar(); await p.waitForTimeout(200);
  igual(await p.evaluate(() => movs.length), 1, "el primer toque solo pide confirmar");
  await borrar(); await p.waitForTimeout(500);
  igual(await p.evaluate(() => movs.length), 0, "el segundo lo elimina");
  cierto(await p.evaluate(() => /Deshacer/.test(document.getElementById("toast").textContent)), "tiene que aparecer el aviso con «Deshacer»");
  await p.evaluate(() => document.querySelector("#toast .toast-accion").click()); await p.waitForTimeout(400);
  igual(await p.evaluate(() => movs.length), 1, "Deshacer lo devuelve");
});

// 5. Gastos fijos (gasto, ingreso, tarjeta): se dan de baja desde el mes que mirás y el historial se mantiene.
async function bajaDeFijo(p, sembrar, datos, ymBaja, porQue) {
  await sembrar(datos);
  await p.evaluate(ym => { document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open")); showPage("mov"); }, ymBaja);
  await p.waitForTimeout(300);
}
const mesesAtras = (p, n) => p.evaluate(k => addMonths(currentYM(), -k), n);

escenario("Gasto fijo con tarjeta en USD: baja sin perder el historial", async ({ p, sembrar }) => {
  const ini = await mesesAtras(p, 3), ahora = await hoyYM(p);
  await sembrar({ tcs: [{ id: 6001, desc: "Suscripción USD", tarjeta: "Visa", cat: "Otros", cuenta: "", moneda: "USD", total: 10, cuotasTotal: 1, mesInicio: ini, mesFin: null, frecuente: true, cambios: [], fecha: ini + "-05", nota: "" }] });
  await p.evaluate(() => { document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open")); showPage("mov"); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { confirmarBorrarTc(6001, currentYM()); });
  await p.waitForSelector("#dialogo-btn-ok", { state: "visible" });
  cierto(/baja desde/i.test(await p.evaluate(() => document.querySelector(".modal-overlay.open")?.textContent || "")), "tiene que ofrecer la baja");
  await tocar(p, "#dialogo-btn-ok"); await p.waitForTimeout(500);
  const t = await p.evaluate(() => tcs.find(x => x.id === 6001));
  cierto(t, "el gasto fijo NO se tiene que borrar");
  igual(t.mesFin, await p.evaluate(ym => addMonths(ym, -1), ahora), "queda dado de baja desde este mes");
  cierto(await p.evaluate(([x, ym]) => getCuotaEnMes(x, ym) > 0, [t, await mesesAtras(p, 2)]), "los meses anteriores siguen en el historial");
});

escenario("Gasto e ingreso fijos: baja desde el mes que se mira", async ({ p, sembrar }) => {
  const ini = await mesesAtras(p, 3), ahora = await hoyYM(p);
  await sembrar({ movs: [
    { id: 6002, tipo: "Gasto", cat: "Servicios", importe: 5000, moneda: "ARS", fecha: ini + "-05", frecuente: true, mesInicio: ini, mesFin: null },
    { id: 6003, tipo: "Ingreso", cat: "Alquiler", importe: 300000, moneda: "ARS", fecha: ini + "-05", frecuente: true, mesInicio: ini, mesFin: null }
  ] });
  await p.evaluate(() => { document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open")); showPage("mov"); });
  await p.waitForTimeout(400);
  for (const id of [6002, 6003]) {
    await p.evaluate(([i, ym]) => { borrarMov(i, null, ym); }, [id, ahora]);
    await p.waitForSelector("#dialogo-btn-ok", { state: "visible" });
    await tocar(p, "#dialogo-btn-ok"); await p.waitForTimeout(400);
  }
  const fin = await p.evaluate(() => movs.map(m => [m.id, m.mesFin]));
  const esperado = await p.evaluate(ym => addMonths(ym, -1), ahora);
  igual(fin, [[6002, esperado], [6003, esperado]], "los dos quedan dados de baja, sin borrarse");
});

escenario("Compra en cuotas: el aviso dice que se va entera y cancelar no borra", async ({ p, sembrar }) => {
  const ini = await mesesAtras(p, 2);
  await sembrar({ tcs: [{ id: 6004, desc: "Celular", tarjeta: "Visa", cat: "Otros", cuenta: "", moneda: "ARS", total: 120000, cuotasTotal: 6, mesInicio: ini, mesFin: null, frecuente: false, cambios: [], fecha: ini + "-20", nota: "" }] });
  await p.evaluate(() => { document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open")); showPage("mov"); confirmarBorrarTc(6004, currentYM()); });
  await p.waitForSelector("#dialogo-btn-cancelar", { state: "visible" });
  cierto(/6 cuotas/.test(await p.evaluate(() => document.querySelector(".modal-overlay.open").textContent)), "el aviso nombra las 6 cuotas");
  await tocar(p, "#dialogo-btn-cancelar"); await p.waitForTimeout(400);
  igual(await p.evaluate(() => tcs.length), 1, "cancelar no borra nada");
});

// 5b. Compra de dólares MEP: se carga con los pesos, queda «sin liquidar» con su aviso, y al cargar los dólares pasa a ser un cambio.
escenario("Compra MEP: pesos hoy, dólares después (aviso, etiqueta y conversión)", async ({ p }) => {
  await abrirCargar(p, "Inversion");
  await p.evaluate(() => { document.getElementById("inv-mep").checked = true; });
  await escribir(p, "#inv-importe", "10000"); await escribir(p, "#inv-ticker", "AL30");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(600);
  const inv = await p.evaluate(() => movs.find(m => m.tipo === "Inversion"));
  cierto(inv && inv.mep === true && inv.importe === 10000, "la compra MEP se guardó con los pesos");
  await p.evaluate(() => { document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open")); showPage("mov"); });
  await p.waitForTimeout(700);
  cierto(/SIN LIQUIDAR/.test(await p.evaluate(() => document.getElementById("tx-list").innerText)), "la fila tiene que decir «sin liquidar»");
  cierto(await p.evaluate(() => document.getElementById("mov-mep-aviso").style.display !== "none"), "tiene que aparecer el aviso en Movimientos");
  await tocar(p, "#mov-mep-aviso .btn-sm"); await p.waitForSelector("#edit-mep-usd", { state: "visible" }); await p.waitForTimeout(500);
  cierto(await p.evaluate(() => document.activeElement && document.activeElement.id === "edit-mep-usd"), "el atajo lleva directo al campo de dólares");
  await p.keyboard.type("6.5");
  await tocar(p, "#modal-edit .edit-acciones .btn-primary"); await p.waitForTimeout(700);
  const r = await p.evaluate(() => ({ inv: movs.filter(m => m.tipo === "Inversion").length, sale: movs.find(m => m.cambioPata === "sale"), entra: movs.find(m => m.cambioPata === "entra"), aviso: document.getElementById("mov-mep-aviso").style.display }));
  igual(r.inv, 0, "deja de ser inversión");
  igual([r.sale && r.sale.importe, r.entra && r.entra.importeOrig], [10000, 6.5], "pesos que salen y dólares que entran");
  igual(r.aviso, "none", "el aviso desaparece");
});

// 5c. Conciliar el mes: escribir lo real, ver la diferencia y registrarla como ajuste (con deshacer).
escenario("Conciliar con la plata real: diferencia, ajuste y deshacer", async ({ p, sembrar }) => {
  const hoy = new Date().toISOString().slice(0, 7);
  await sembrar({ movs: [
    { id: 1, tipo: "Ingreso", cat: "Sueldo", subcat: "", importe: 100000, moneda: "ARS", importeOrig: null, cuenta: "", fecha: hoy + "-01", nota: "", tags: [], esAhorro: false, usaAhorro: false, traspaso: false, recuperable: 0 },
    { id: 2, tipo: "Gasto", cat: "Comida", subcat: "", importe: 30000, moneda: "ARS", importeOrig: null, cuenta: "", fecha: hoy + "-02", nota: "", tags: [], esAhorro: false, usaAhorro: false, traspaso: false, recuperable: 0 }
  ] });
  await p.evaluate(() => { showPage("mov"); });
  await p.waitForTimeout(600);
  await tocar(p, ".bal-pers-btn[onclick*='abrirConciliarMes']"); await p.waitForSelector("#concil-real", { state: "visible" });
  await tocar(p, "#concil-real"); await p.keyboard.type("75000"); await p.waitForTimeout(300);
  const txt = await p.evaluate(() => document.getElementById("concil-res").innerText);
  cierto(/Diferencia/.test(txt) && /5\.000/.test(txt), "muestra la diferencia de $5.000: " + txt.slice(0, 80));
  await tocar(p, "#concil-res .btn-primary"); await p.waitForTimeout(600);
  const r = await p.evaluate(() => ({ aj: movs.find(m => m.ajusteSaldo), ok: leerConciliados()[currentYM()] }));
  cierto(r.aj && r.aj.tipo === "Ingreso" && r.aj.importe === 5000, "se registró el ajuste de ingreso");
  cierto(r.ok && r.ok.ajustado === true, "el mes quedó conciliado");
  await tocar(p, ".toast-accion"); await p.waitForTimeout(500);
  igual(await p.evaluate(() => movs.some(m => m.ajusteSaldo)), false, "deshacer saca el ajuste");
});

// 5d. Respaldo visible: con una copia vieja aparece el aviso en Movimientos; se descarta y vuelve a callar.
escenario("Respaldo visible: aviso en Movimientos y descarte", async ({ p, sembrar }) => {
  const hoy = new Date().toISOString().slice(0, 7);
  await sembrar({ movs: [{ id: 1, tipo: "Gasto", cat: "Comida", subcat: "", importe: 1000, moneda: "ARS", importeOrig: null, cuenta: "", fecha: hoy + "-02", nota: "", tags: [], esAhorro: false, usaAhorro: false, traspaso: false, recuperable: 0 }] });
  await p.evaluate(() => { localStorage.setItem("fultimobackup", new Date(Date.now() - 12 * 86400000).toISOString()); localStorage.removeItem("frespaldoavisado"); showPage("mov"); renderMovs(); });
  await p.waitForTimeout(700);
  const txt = await p.evaluate(() => { const el = document.getElementById("mov-respaldo-aviso"); return el.style.display === "none" ? "" : el.innerText; });
  cierto(/Hace 12 días/.test(txt), "el aviso dice cuántos días pasaron: " + txt.slice(0, 80));
  await tocar(p, "#mov-respaldo-aviso .cierre-x"); await p.waitForTimeout(300);
  igual(await p.evaluate(() => document.getElementById("mov-respaldo-aviso").style.display), "none", "descartado, se oculta");
});

// 5e. Compras viejas al banco de su tarjeta: vista previa sin tocar nada, aplicar y deshacer.
escenario("Compras viejas al banco de su tarjeta: ejemplos, aplicar y deshacer", async ({ p, sembrar }) => {
  const ini = new Date().toISOString().slice(0, 7);
  const tc = (id, cuenta) => ({ id, desc: "Compra " + id, tarjeta: "Visa", cat: "Otros", cuenta, moneda: "ARS", total: 1000, cuotasTotal: 1, mesInicio: ini, mesFin: null, frecuente: false, cambios: [], fecha: ini + "-05", nota: "" });
  await sembrar({ tcs: [tc(7001, ""), tc(7002, ""), tc(7003, "Galicia")] });
  await p.evaluate(() => { guardarBancosTc({ Visa: "BPat" }); abrirMigrarBanco(); });
  await p.waitForSelector("#migrar-banco-body .migr-tc", { state: "visible" });
  const txt = await p.evaluate(() => document.getElementById("migrar-banco-body").innerText);
  cierto(/Visa/.test(txt) && /BPat/.test(txt) && /sin cuenta → BPat/.test(txt), "muestra ejemplos con el cambio: " + txt.slice(0, 120));
  cierto(/Aplicar a 2 compras/.test(txt), "por defecto solo las 2 sin cuenta");
  igual(await p.evaluate(() => tcs.map(t => t.cuenta)), ["", "", "Galicia"], "la vista previa no cambia nada");
  await tocar(p, "#migrar-banco-body .btn-primary"); await p.waitForSelector("#dialogo-btn-ok", { state: "visible" });
  await tocar(p, "#dialogo-btn-ok"); await p.waitForTimeout(600);
  igual(await p.evaluate(() => tcs.map(t => t.cuenta)), ["BPat", "BPat", "Galicia"], "completó las vacías y respetó la que ya tenía otra");
  await tocar(p, ".toast-accion"); await p.waitForTimeout(500);
  igual(await p.evaluate(() => tcs.map(t => t.cuenta)), ["", "", "Galicia"], "deshacer vuelve todo como estaba");
});

// 5f. Recordatorio de conciliar: aparece con datos y sin conciliar, «Conciliar» abre la pantalla y «Ahora no» lo silencia.
escenario("Recordatorio semanal de conciliar y cuotas que terminan", async ({ p, sembrar }) => {
  const ini = new Date().toISOString().slice(0, 7);
  const movs = Array.from({ length: 12 }, (_, i) => ({ id: 8000 + i, tipo: "Gasto", cat: "Comida", subcat: "", importe: 1000 + i, moneda: "ARS", importeOrig: null, cuenta: "", fecha: ini + "-02", nota: "", tags: [], esAhorro: false, usaAhorro: false, traspaso: false, recuperable: 0 }));
  const tcs = [{ id: 8100, desc: "Celular", tarjeta: "Visa", cat: "Otros", cuenta: "", moneda: "ARS", total: 30000, cuotasTotal: 3, mesInicio: ini, mesFin: null, frecuente: false, cambios: [], fecha: ini + "-05", nota: "" }];
  await sembrar({ movs, tcs });
  await p.evaluate(() => { localStorage.removeItem("fconcilrecordado"); localStorage.removeItem("fconcilmes"); showPage("mov"); renderMovs(); });
  await p.waitForTimeout(700);
  const txt = await p.evaluate(() => { const el = document.getElementById("mov-conciliar-aviso"); return el.style.display === "none" ? "" : el.innerText; });
  cierto(/Todavía no contaste/.test(txt) && /opcional/.test(txt), "aparece el recordatorio: " + txt.slice(0, 80));
  await tocar(p, "#mov-conciliar-aviso .btn-sm"); await p.waitForSelector("#concil-real", { state: "visible" });
  await p.evaluate(() => { cerrarConciliarMes(); });
  await tocar(p, "#mov-conciliar-aviso .cierre-x"); await p.waitForTimeout(300);
  igual(await p.evaluate(() => document.getElementById("mov-conciliar-aviso").style.display), "none", "«Ahora no» lo oculta");
  await p.evaluate(() => { showPage("tc"); renderTarjetas(); abrirCuotasFin(); });
  await p.waitForSelector("#cuotas-fin-body .cf-fila", { state: "visible" });
  const cf = await p.evaluate(() => document.getElementById("cuotas-fin-body").innerText);
  cierto(/Celular/.test(cf) && /qué termina y cuándo/i.test(cf), "lista qué termina: " + cf.slice(0, 100));
});

// 5g. Efectivo: sacar plata del banco (traspaso, no gasto) y el aviso si se gasta más de lo sacado.
escenario("Efectivo: sacar del banco no cambia el balance y avisa si queda negativo", async ({ p, sembrar }) => {
  const hoy = new Date().toISOString().slice(0, 10), ym = hoy.slice(0, 7);
  const base = { subcat: "", moneda: "ARS", importeOrig: null, tags: [], esAhorro: false, usaAhorro: false, traspaso: false, recuperable: 0, nota: "" };
  await sembrar({ movs: [
    { ...base, id: 1, tipo: "Ingreso", cat: "Sueldo", importe: 500000, cuenta: "Galicia", fecha: ym + "-01" },
    { ...base, id: 2, tipo: "Gasto", cat: "Comida", importe: 70000, cuenta: "Efectivo", fecha: hoy }
  ] });
  await p.evaluate(() => { showPage("cargar"); });
  const antes = await p.evaluate(() => resumenDePeriodo(getMesMov(currentYM()), {ars:0}).disponible);
  await tocar(p, "button[onclick='abrirSacarEfectivo()']"); await p.waitForSelector("#efectivo-monto", { state: "visible" });
  await tocar(p, "#efectivo-monto"); await p.keyboard.type("50000");
  await tocar(p, "#modal-efectivo .btn-primary"); await p.waitForTimeout(700);
  const r = await p.evaluate(() => ({ ret: movs.find(m => m.subcat === "Retiro de efectivo"), disp: resumenDePeriodo(getMesMov(currentYM()), {ars:0}).disponible, ef: saldoEfectivoHoy().saldo }));
  cierto(r.ret && r.ret.cuenta === "Galicia" && r.ret.cuentaDestino === "Efectivo" && r.ret.traspaso === true, "se guardó el retiro Galicia → Efectivo");
  igual(r.disp, antes, "el balance del mes no cambia");
  igual(r.ef, -20000, "50.000 sacados − 70.000 gastados en efectivo");
  await p.evaluate(() => { localStorage.removeItem("fefectivoavisado"); showPage("mov"); renderMovs(); }); await p.waitForTimeout(600);
  cierto(/−\$?\s?20\.000/.test(await p.evaluate(() => document.getElementById("mov-efectivo-aviso").innerText)), "avisa que el efectivo da −$20.000");
});

// 5h. «Mi balance» manda también en el Resumen y en el patrimonio (balance + inversiones), y los dólares nunca restan.
escenario("Resumen y patrimonio usan Mi balance; dólares a mano no da negativo", async ({ p, sembrar }) => {
  const ym = new Date().toISOString().slice(0, 7);
  const base = { subcat: "", moneda: "ARS", importeOrig: null, cuenta: "", tags: [], esAhorro: false, usaAhorro: false, traspaso: false, recuperable: 0, nota: "" };
  await sembrar({ movs: [
    { ...base, id: 1, tipo: "Ingreso", cat: "Sueldo", importe: 100000, fecha: ym + "-01" },
    { ...base, id: 2, tipo: "Gasto", cat: "Comida", importe: 30000, fecha: ym + "-02" },
    { ...base, id: 3, tipo: "Gasto", cat: "Viajes", importe: 72500, moneda: "USD", importeOrig: 50, fecha: ym + "-03" }
  ] });
  await p.evaluate(() => { localStorage.setItem("fbalpers", JSON.stringify({ on: true, v: { "g:Comida": false, "g:Viajes": false } })); showPage("dash"); renderDashResumen(); });
  await p.waitForTimeout(700);
  const r = await p.evaluate(() => ({ titular: document.getElementById("dash-headline").innerText, sub: document.getElementById("dash-headline-sub").innerText, pat: patrimonioActual() }));
  cierto(/\$100K/.test(r.titular), "el titular usa Mi balance ($100K): " + r.titular);
  cierto(/Mi balance/.test(r.sub), "avisa que es el de Mi balance");
  igual([r.pat.modo, r.pat.partes.cuentas.ars, r.pat.partes.dolares.usd], ["balance", 100000, 0], "el patrimonio suma Mi balance y los dólares no restan");
  igual(r.pat.totalARS, 100000, "sin fondos ni inversiones, el patrimonio es el balance");
});

// 5i. Un solo balance: con «Mi balance» activo, todas las pantallas dicen el mismo número.
escenario("Mi balance da lo mismo en Movimientos, Dashboard, cierre, año, informe, fin de mes y patrimonio", async ({ p, sembrar }) => {
  const ym = new Date().toISOString().slice(0, 7);
  const base = { subcat: "", moneda: "ARS", importeOrig: null, cuenta: "", tags: [], esAhorro: false, usaAhorro: false, traspaso: false, recuperable: 0, nota: "" };
  const fci = { ...base, tipo: "Inversion", cat: "FCI", ticker: "FONDOX", importeUSD: 0 };
  await sembrar({ movs: [
    { ...base, id: 1, tipo: "Ingreso", cat: "Sueldo", importe: 500000, fecha: ym + "-01" },
    { ...base, id: 2, tipo: "Gasto", cat: "Comida", importe: 30000, fecha: ym + "-01" },
    { ...fci, id: 3, subcat: "FCI Suscripción", importe: 400000, fecha: ym + "-01" },
    { ...fci, id: 4, subcat: "FCI Rescate capital", importe: 5000, fecha: ym + "-01" }
  ] });
  const r = await p.evaluate(ym => {
    localStorage.setItem("fbalpers", JSON.stringify({ on: true, v: {} }));
    renderMovs();
    const inf = informeDePeriodo(ym, ym, getMesMov, e => gananciaInvDelMes(e, movs), balancePersDelMes);
    showPage("dash"); renderDashResumen();
    abrirCierreMes(ym);
    const num = s => Number(String(s).replace(/[^0-9]/g, ""));
    return [balancePersDelMes(ym).total, getDashData(Number(ym.slice(0, 4))).monthly.find(d => d.mes === ym).balance, resumenDeAnio(Number(ym.slice(0, 4))).disponible,
      inf.disponible, finDeMesActual().disponibleHoy, patrimonioActual().partes.cuentas.ars, num(document.querySelector("#modal-cierre .cierre-hero-num").innerText)];
  }, ym);
  igual(r, r.map(() => 75000), "500.000 − 30.000 − 400.000 + 5.000 en todas las pantallas");
});

// 6. El balance a tu medida abre, destilda un gasto y recalcula.
escenario("Balance a tu medida: destildar un gasto cambia el número", async ({ p, sembrar }) => {
  const ym = await hoyYM(p);
  await sembrar({ movs: [
    { id: 7001, tipo: "Ingreso", cat: "Sueldo", importe: 2000000, moneda: "ARS", fecha: ym + "-02" },
    { id: 7002, tipo: "Gasto", cat: "Supermercado", importe: 300000, moneda: "ARS", fecha: ym + "-03" },
    { id: 7003, tipo: "Gasto", cat: "Casa", importe: 700000, moneda: "ARS", fecha: ym + "-04" }
  ] });
  await p.evaluate(() => { document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open")); showPage("mov"); });
  await p.waitForTimeout(700);
  await tocar(p, ".bal-pers-btn"); await p.waitForTimeout(500);
  const marcar = clave => p.evaluate(c => { const f = [...document.querySelectorAll("#balpers-body label.balpers-fila")].find(l => l.textContent.includes(c)); f.querySelector("input[type=checkbox]").click(); }, clave);
  await marcar("Supermercado"); await p.waitForTimeout(300);
  await p.evaluate(() => cerrarBalancePers()); await p.waitForTimeout(2000);
  cierto(/1\.300\.000/.test(await p.evaluate(() => document.getElementById("page-mov").innerText)), "el balance tiene que ser 2.000.000 − 700.000 = 1.300.000");
});

// ── Que un movimiento no se pueda perder ──
const enDisco = p => p.evaluate(() => JSON.parse(localStorage.getItem("fmovs3") || "[]").map(m => m.nota).sort());
const altaDirecta = (p, nota) => p.evaluate(n => { movs.unshift({ id: Date.now() + Math.floor(Math.random() * 1000), tipo: "Gasto", cat: "Supermercado", subcat: "", importe: 1000, moneda: "ARS", fecha: currentYMD(), tags: [], cuenta: "", nota: n }); save(); }, nota);
async function otraVentana(p) {
  const q = await p.context().newPage();
  await q.route(u => !u.href.startsWith("http://127.0.0.1"), r => r.abort());
  await q.goto(p.url()); await q.waitForTimeout(1200);
  return q;
}
const texto = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e && e.style.display !== "none" ? e.innerText : ""; }, sel);

escenario("Una compra a medio cargar no se pierde: avisa en Movimientos, sobrevive a cerrar la app y se guarda una vez", async ({ p }) => {
  await abrirCargar(p, "Gasto");
  await escribir(p, "#inp-importe", "4500");
  await escribir(p, "#inp-nota", "verduleria");
  await p.evaluate(() => { document.activeElement.blur(); showPage("mov"); }); await p.waitForTimeout(400);
  cierto(/sin guardar.*gasto de \$4\.500 · verduleria/.test(await texto(p, "#mov-borrador-aviso")), "en Movimientos avisa qué quedó sin guardar: " + await texto(p, "#mov-borrador-aviso"));
  igual(await cuenta(p), 0, "un borrador no es un movimiento");
  await p.reload(); await p.waitForTimeout(1200);
  cierto(/4\.500/.test(await texto(p, "#mov-borrador-aviso")), "el aviso sigue después de cerrar y abrir la app");
  await tocar(p, "#mov-borrador-aviso .btn-sm"); await p.waitForTimeout(500);
  igual(await p.evaluate(() => [document.getElementById("page-cargar").classList.contains("active"), document.getElementById("inp-importe").value, document.getElementById("inp-nota").value]), [true, "4.500", "verduleria"], "«Seguir» muestra lo que habías escrito");
  cierto(/Recuperé/.test(await texto(p, "#cargar-borrador-aviso")), "en Cargar dice que lo recuperó");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(700);
  igual(await enDisco(p), ["verduleria"], "se guarda una sola vez");
  await p.evaluate(() => showPage("mov")); await p.waitForTimeout(300);
  igual([await texto(p, "#mov-borrador-aviso"), await texto(p, "#cargar-borrador-aviso")], ["", ""], "guardado, el aviso se va");
  await p.reload(); await p.waitForTimeout(1200);
  igual([await texto(p, "#mov-borrador-aviso"), await cuenta(p)], ["", 1], "y no vuelve al abrir la app");
});

escenario("Descartar lo que quedó sin guardar se puede deshacer, y cada tipo de carga vuelve igual", async ({ p }) => {
  await abrirCargar(p, "Ingreso");
  await escribir(p, "#inp-importe", "7000");
  await p.evaluate(() => { document.activeElement.blur(); showPage("mov"); }); await p.waitForTimeout(300);
  await tocar(p, "#mov-borrador-aviso .cierre-x"); await p.waitForTimeout(300);
  igual([await texto(p, "#mov-borrador-aviso"), await p.evaluate(() => document.getElementById("inp-importe").value)], ["", ""], "descartado");
  await p.evaluate(() => document.querySelector("#toast .toast-accion").click()); await p.waitForTimeout(300);
  cierto(/ingreso de \$7\.000/.test(await texto(p, "#mov-borrador-aviso")), "«Deshacer» lo trae de vuelta");
  const difs = await p.evaluate(() => {
    const out = [], poner = (id, v) => { const e = document.getElementById(id); if (e.type === "checkbox") e.checked = v; else e.value = v; e.dispatchEvent(new Event("change", { bubbles: true })); };
    const ultima = id => { const o = document.getElementById(id).options; return o[o.length - 1].value; };
    const casos = {
      Gasto: () => { pillMoneda("inp-moneda", "USD"); poner("inp-importe", "120"); poner("inp-cat", ultima("inp-cat")); poner("inp-subcat", ultima("inp-subcat")); poner("inp-cuenta", ultima("inp-cuenta")); poner("inp-fecha", "2026-03-04"); poner("inp-recup-switch", true); poner("inp-recup", "30"); },
      Ingreso: () => { poner("inp-importe", "9.000"); poner("inp-cat", ultima("inp-cat")); poner("inp-nota", "x"); poner("inp-frec-ingreso", true); },
      Inversion: () => { poner("inv-importe", "50.000"); poner("inv-cat", ultima("inv-cat")); poner("inv-subcat", ultima("inv-subcat")); poner("inv-ticker", "AL30"); poner("inv-sin-plata", true); poner("inv-fecha", "2026-02-01"); },
      Tarjeta: () => { poner("tc-desc", "heladera"); poner("tc-total", "600.000"); poner("tc-tarjeta", ultima("tc-tarjeta")); poner("tc-cat", ultima("tc-cat")); poner("tc-cuenta", ultima("tc-cuenta")); pickCuotas(6); poner("tc-mes-inicio", "2027-02"); },
      Cambio: () => { poner("cambio-usd", "100"); poner("cambio-ars", "150.000"); poner("cambio-nota", "mep"); }
    };
    Object.entries(casos).forEach(([t, f]) => {
      vaciarFormularioDeCarga(tipo); setTipo(t); f();
      const a = JSON.stringify(borradorDelFormulario()); vaciarFormularioDeCarga(t);
      if (hayCargaSinGuardar()) out.push(t + " no se vació");
      ponerBorradorEnFormulario(JSON.parse(a)); const b = JSON.stringify(borradorDelFormulario());
      if (a !== b) out.push(t + ": " + a + " ≠ " + b);
    });
    return out;
  });
  igual(difs, [], "cada formulario vuelve igual a como estaba");
});

escenario("La versión nueva no recarga la app mientras estás cargando", async ({ p }) => {
  await p.evaluate(() => { window.__recargas = 0; recargarApp = () => { window.__recargas++; }; });
  await abrirCargar(p, "Gasto");
  await escribir(p, "#inp-importe", "800");
  await p.evaluate(() => { document.activeElement.blur(); recargarPorVersionNueva(); }); await p.waitForTimeout(6500);
  igual(await p.evaluate(() => window.__recargas), 0, "con una carga a medias espera");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(2000);
  igual(await p.evaluate(() => [movs.length, window.__recargas]), [1, 0], "recién guardado tampoco interrumpe");
  await p.waitForFunction(() => window.__recargas === 1, null, { timeout: 9000 });
});

escenario("App abierta dos veces: lo que carga una no pisa lo de la otra", async ({ p }) => {
  await altaDirecta(p, "vieja");
  const q = await otraVentana(p);
  await q.evaluate(() => { ponerseAlDia = async () => false; });   // como si el celular la tuviera congelada: no se entera hasta que guarda
  await altaDirecta(p, "de la primera"); await p.waitForTimeout(400);
  await altaDirecta(q, "de la segunda");
  igual(await enDisco(p), ["de la primera", "de la segunda", "vieja"], "quedan los movimientos de las dos");
  await p.waitForTimeout(600);
  igual(await p.evaluate(() => movs.map(m => m.nota).sort()), ["de la primera", "de la segunda", "vieja"], "la primera se pone al día sola");
  await p.evaluate(() => { movs = movs.filter(m => m.nota !== "vieja"); save(); }); await p.waitForTimeout(300);
  await altaDirecta(q, "otra más");
  igual(await enDisco(p), ["de la primera", "de la segunda", "otra más"], "lo borrado en una no revive al guardar en la otra");
});

escenario("App abierta dos veces con PIN: tampoco se pierde nada, y el borrador va cifrado", async ({ p }) => {
  // Un PIN inventado para esta prueba, con pocas vueltas de derivación para que no tarde.
  await p.evaluate(async () => { const salt = randomSaltB64(), k = await deriveKey("482916", salt, 1000); await guardarSobre(k, salt, { fmovs3: "[]" }, { it: 1000, pl: 6 }); ENC_KEYS.forEach(x => localStorage.removeItem(x)); });
  const entrar = async x => { await x.evaluate(async () => { pinBuffer = "482916"; await checkPin(); }); await x.waitForTimeout(700); await x.evaluate(() => document.querySelectorAll(".modal-overlay.open").forEach(o => o.classList.remove("open"))); };
  await p.reload(); await p.waitForTimeout(900); await entrar(p);
  const q = await otraVentana(p); await entrar(q);
  await q.evaluate(() => { ponerseAlDia = async () => false; });
  const cifrados = x => x.evaluate(async () => { const s = leerSobre(), d = await decryptBlob(await deriveKey("482916", s.salt, s.it), s); return JSON.parse(d.fmovs3 || "[]").map(m => m.nota).sort(); });
  await altaDirecta(p, "A"); await p.waitForTimeout(800);
  await altaDirecta(q, "B"); await q.waitForTimeout(800);
  igual(await cifrados(p), ["A", "B"], "en el disco están los dos");
  igual([await p.evaluate(() => movs.length), await q.evaluate(() => movs.length)], [2, 2], "y las dos ventanas los ven");
  await abrirCargar(p, "Gasto"); await escribir(p, "#inp-importe", "3210"); await p.waitForTimeout(1800);
  cierto(await p.evaluate(() => localStorage.getItem("fborrador") === null && !Object.values(localStorage).some(v => /3\.210/.test(v))), "el borrador no queda legible en el disco");
  await p.reload(); await p.waitForTimeout(900); await entrar(p);
  cierto(/3\.210/.test(await texto(p, "#mov-borrador-aviso")), "y vuelve al ingresar el PIN");
});

escenario("Carga rápida: doble toque en «Cargar» no tapa el «Revisá y tocá Guardar»", async ({ p }) => {
  await abrirCargar(p, "Gasto");
  await escribir(p, "#carga-rapida", "super 15000");
  const h = await p.locator('.carga-rapida button:has-text("Cargar")').boundingBox(), t = () => p.touchscreen.tap(h.x + h.width / 2, h.y + h.height / 2);
  await t(); await p.waitForTimeout(150); await t(); await p.waitForTimeout(500);
  cierto(/Entendí/.test(await texto(p, "#carga-rapida-res")), "sigue diciendo lo que entendió");
  await tocar(p, ".carga-rapida-guardar"); await p.waitForTimeout(700);
  igual(await cuenta(p), 1, "«Guardar ahora» guarda");
  await tocar(p, '.carga-rapida button:last-of-type'); await p.waitForTimeout(300);
  cierto(/Escribí algo/.test(await texto(p, "#carga-rapida-res")), "con todo vacío vuelve a pedir que escribas");
});

// ── Comparar con el resumen, aviso de repetido y etiquetas ──
const gastoBase = { tipo: "Gasto", cat: "Supermercado", subcat: "", moneda: "ARS", importeOrig: null, tags: [], esAhorro: false, usaAhorro: false, traspaso: false, recuperable: 0, nota: "" };
const abrirResumen = async (p, origen) => { await p.evaluate(o => { abrirComparar(o); }, origen); await p.waitForTimeout(400); };
const resumenListo = p => p.waitForFunction(() => document.querySelector("#comp-body .comp-res") || /No |Ese PDF/.test((document.getElementById("comp-estado") || {}).textContent || ""), null, { timeout: 15000 });
const secciones = p => p.evaluate(() => { const r = resultadoComparar(); return { faltan: r.faltan.map(x => x.f.desc + " " + x.f.monto), distintos: r.distintos.map(x => x.f.desc), sobran: r.sobran.map(c => c.titulo), coinciden: r.coinciden.length }; });

escenario("Comparar con el resumen (Excel): encuentra la compra que faltaba, la carga ya completa y vuelve a la lista", async ({ p, sembrar }) => {
  const [cta, ym] = await p.evaluate(() => [getCuentas()[0], addMonths(currentYM(), -1)]), dmy = d => `${d}/${ym.slice(5)}/${ym.slice(0, 4)}`;
  await sembrar({ movs: [{ ...gastoBase, id: 1, importe: 19675.31, fecha: ym + "-05", cuenta: cta, nota: "Peaje" }, { ...gastoBase, id: 2, importe: 8200, fecha: ym + "-10", cuenta: cta, nota: "Farmacia Sol" }, { ...gastoBase, id: 3, importe: 777, fecha: ym + "-08", cuenta: cta, nota: "Solo en la app" }] });
  await abrirResumen(p, "c:" + cta);
  const xlsx = await p.evaluate(filas => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filas), "Mov"); return XLSX.write(wb, { type: "base64", bookType: "xlsx" }); },
    [["Banco de prueba"], [], ["Fecha", "Descripción", "Débitos", "Créditos", "Saldo"], [dmy("06"), "PEAJE AUTOPISTA", "19.675,31", "", "1.000,00"], [dmy("10"), "FARMACIA SOL", "8.250,00", "", "2.000,00"], [dmy("19"), "VERDULERIA DON LUIS", "4.500,00", "", "3.000,00"], [dmy("20"), "TRANSFERENCIA RECIBIDA", "", "50.000,00", "4.000,00"]]);
  await p.setInputFiles("#comp-file", { name: "movimientos.xlsx", mimeType: "application/vnd.ms-excel", buffer: Buffer.from(xlsx, "base64") }); await resumenListo(p);
  igual(await secciones(p), { faltan: ["Verduleria don luis 4500", "Transferencia recibida 50000"], distintos: ["Farmacia sol"], sobran: ["Solo en la app"], coinciden: 1 }, "qué falta, qué difiere y qué sobra");
  await tocar(p, "#comp-body .comp-si"); await p.waitForTimeout(700);
  igual(await p.evaluate(() => [tipo, document.getElementById("inp-importe").value, document.getElementById("inp-nota").value, document.getElementById("inp-cuenta").value, document.getElementById("inp-fecha").value, movs.length]), ["Gasto", "4.500", "Verduleria don luis", cta, ym + "-19", 3], "el formulario queda completo y no guardó nada todavía");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(1200);
  cierto(await p.evaluate(() => document.getElementById("modal-comparar").classList.contains("open")), "al guardar vuelve a la comparación");
  igual((await secciones(p)).faltan, ["Transferencia recibida 50000"], "y ya no falta");
  await tocar(p, "#comp-body .comp-fila .cierre-x"); await p.waitForTimeout(300);
  cierto(/No te falta cargar nada/.test(await texto(p, "#comp-body .comp-res")), "descartar un renglón lo saca de la lista");
});

escenario("Comparar con el resumen (CSV de Windows y texto pegado): acentos bien, y se cargan varias juntas", async ({ p }) => {
  const [cta, ym] = await p.evaluate(() => [getCuentas()[0], addMonths(currentYM(), -1)]), dmy = d => `${d}/${ym.slice(5)}/${ym.slice(0, 4)}`;
  await abrirResumen(p, "c:" + cta);
  await p.setInputFiles("#comp-file", { name: "mov.csv", mimeType: "text/csv", buffer: Buffer.from(`Fecha;Descripción;Importe;Saldo\n${dmy("03")};Panadería Ñandú;-1.200,50;10,00\n${dmy("04")};Kiosco;-900,00;20,00\n`, "latin1") }); await resumenListo(p);
  igual((await secciones(p)).faltan, ["Panadería Ñandú 1200.5", "Kiosco 900"], "lee el CSV con punto y coma");
  await tocar(p, ".comp-todas"); await p.waitForTimeout(500);
  await p.evaluate(() => confirmarImport()); await p.waitForTimeout(1100);
  igual(await p.evaluate(() => [movs.length, movs.reduce((s, m) => s + m.importe, 0), movs.every(m => m.tipo === "Gasto"), document.getElementById("modal-comparar").classList.contains("open")]), [2, 2100.5, true, true], "las dos cargadas y de vuelta en la lista");
  await p.evaluate(() => otroResumen()); await p.fill("#comp-texto", `Kiosco\n${dmy("04")}\n-$ 900,00\nRemis\n${dmy("09")}\n-$ 3.000,00`); await tocar(p, ".comp-btn"); await p.waitForTimeout(400);
  igual(await secciones(p), { faltan: ["Remis 3000"], distintos: [], sobran: [], coinciden: 1 }, "lo pegado desde la app del banco");
  await p.evaluate(() => otroResumen()); await p.fill("#comp-texto", "esto no es un resumen"); await tocar(p, ".comp-btn"); await p.waitForTimeout(300);
  cierto(/No encontré movimientos/.test(await texto(p, "#comp-estado")), "si no entiende, lo dice");
});

escenario("Comparar con el resumen: la extracción va como retiro de efectivo y el pago de la tarjeta no se ofrece como gasto", async ({ p, sembrar }) => {
  const [cta, ym] = await p.evaluate(() => ["Galicia", addMonths(currentYM(), -1)]), d = x => `${x}/${ym.slice(5)}/${ym.slice(0, 4)}`;
  await sembrar({ movs: [{ ...gastoBase, id: 1, importe: 500, fecha: ym + "-02", cuenta: cta, nota: "x" }] });
  await abrirResumen(p, undefined);
  igual(await p.evaluate(() => document.getElementById("comp-origen").value), "c:Galicia", "arranca en el banco que más usás");
  await p.fill("#comp-texto", `${d("03")} EXTRACCION CAJERO -$ 50.000,00\n${d("04")} PAGO TARJETA VISA -$ 300.000,00\n${d("05")} SUSCRIPCION FIMA -$ 80.000,00\n${d("06")} KIOSCO -$ 900,00`); await tocar(p, ".comp-btn"); await p.waitForTimeout(400);
  igual(await p.evaluate(() => [...document.querySelectorAll("#comp-body .comp-si")].map(b => b.textContent)), ["Cargar retiro", "Ir a Tarjetas", "Cargar", "Cargar"], "cada uno a su lugar");
  igual(await p.evaluate(() => document.querySelectorAll(".comp-todas").length), 0, "y no se cargan en bloque");
  await tocar(p, "#comp-body .comp-si"); await p.waitForTimeout(500);
  igual(await p.evaluate(() => ["monto", "origen", "fecha"].map(x => document.getElementById("efectivo-" + x).value)), ["50.000", cta, ym + "-03"], "el retiro queda completo");
  await tocar(p, "#modal-efectivo .btn-primary"); await p.waitForTimeout(1100);
  igual(await p.evaluate(() => { const m = movs.find(x => x.importe === 50000); return [m.traspaso, m.cuentaDestino, document.getElementById("modal-comparar").classList.contains("open"), resultadoComparar().faltan.length]; }), [true, "Efectivo", true, 3], "guardado como traspaso, y vuelve a la lista");
  await p.evaluate(() => compCargar(2)); await p.waitForTimeout(700);
  igual(await p.evaluate(() => [tipo, document.getElementById("inv-cat").value, document.getElementById("inv-subcat").value, document.getElementById("inv-importe").value]), ["Inversion", "FCI", "Suscripción", "80.000"], "la suscripción va a Inversiones");
});

escenario("Comparar con el resumen (PDF de tarjeta): cuotas, dólares y la compra que falta va a Tarjeta", async ({ p, sembrar }) => {
  const [tj, ym] = await p.evaluate(() => [getTarjetas()[0], addMonths(currentYM(), -1)]), dma = (d, y = ym) => `${d}/${y.slice(5)}/${y.slice(2, 4)}`;
  const vieja = await p.evaluate(y => addMonths(y, -2), ym);
  await sembrar({ tcs: [{ id: 1, desc: "Tienda Hogar", tarjeta: tj, cat: "Casa", moneda: "ARS", total: 60000, cuotasTotal: 6, mesInicio: await p.evaluate(y => addMonths(y, 1), vieja), mesFin: null, frecuente: false, cambios: [], fecha: vieja + "-12", nota: "" },
    { id: 2, desc: "Netflix", tarjeta: tj, cat: "Casa", moneda: "USD", total: 9.99, cuotasTotal: 1, mesInicio: await p.evaluate(() => currentYM()), mesFin: null, frecuente: false, cambios: [], fecha: ym + "-11", nota: "" }] });
  // Un PDF de verdad, hecho con el navegador.
  const q = await p.context().newPage(), td = (c, a = "left") => `<td style="padding:3px 14px;text-align:${a}">${c}</td>`, tr = (a, b, c, d) => `<tr>${td(a)}${td(b)}${td(c, "right")}${td(d, "right")}</tr>`;
  await q.setContent(`<h2>Resumen de tarjeta</h2><p>Vencimiento ${dma("28")}</p><table style="font:13px Arial">${tr("FECHA", "DETALLE", "PESOS", "DÓLARES")}${tr(dma("12", vieja), "TIENDA HOGAR 02/06", "10.000,00", "")}${tr(dma("11"), "NETFLIX.COM", "", "9,99")}${tr(dma("15"), "ZAPATERIA SUR 01/03", "20.000,00", "")}${tr(dma("16"), "SU PAGO EN PESOS", "-90.000,00", "")}</table><p>TOTAL A PAGAR 30.000,00</p>`);
  const pdf = await q.pdf({ format: "A4" }); await q.close();
  await abrirResumen(p, "t:" + tj);
  await p.setInputFiles("#comp-file", { name: "visa.pdf", mimeType: "application/pdf", buffer: pdf }); await resumenListo(p);
  igual(await secciones(p), { faltan: ["Zapateria sur 20000"], distintos: [], sobran: [], coinciden: 2 }, "reconoce la cuota vieja y los dólares; falta una");
  await tocar(p, "#comp-body .comp-si"); await p.waitForTimeout(700);
  igual(await p.evaluate(() => [tipo, document.getElementById("tc-desc").value, document.getElementById("tc-total").value, document.getElementById("tc-cuotas").value, document.getElementById("tc-tarjeta").value]), ["Tarjeta", "Zapateria sur", "60.000", "3", tj], "va como compra de tarjeta, con el total y las cuotas");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(1200);
  igual([await p.evaluate(() => tcs.length), (await secciones(p)).faltan], [3, []], "guardada, ya no falta");
});

escenario("¿Ya lo cargaste?: pregunta, «Es el mismo» no guarda ni borra lo escrito, «Es otro» guarda; repetir a propósito no pregunta", async ({ p, sembrar }) => {
  const hoy = await p.evaluate(() => currentYMD());
  await sembrar({ movs: [{ ...gastoBase, id: 1, importe: 19675.31, fecha: hoy, cuenta: "", nota: "Peaje Chascomus" }] });
  await abrirCargar(p, "Gasto"); await escribir(p, "#inp-importe", "19675,30"); await escribir(p, "#inp-nota", "peaje");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(400);
  cierto(/casi igual/.test(await texto(p, "#modal-dialogo")), "pregunta antes de guardar");
  await tocar(p, "#dialogo-btn-cancelar"); await p.waitForTimeout(400);
  igual(await p.evaluate(() => [movs.length, document.getElementById("inp-nota").value]), [1, "peaje"], "no guardó y lo escrito sigue ahí");
  await tocar(p, "#btn-guardar"); await tocar(p, "#dialogo-btn-ok"); await p.waitForTimeout(700);
  igual(await cuenta(p), 2, "«Es otro» lo guarda");
  await p.evaluate(() => { movs.pop(); save(); repetirMovimiento(movs[0].id, false); }); await p.waitForTimeout(500);
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(700);
  igual(await cuenta(p), 2, "«Repetir» guarda sin preguntar");
});

escenario("Etiquetas: desde Más y tocando la pastilla, con el total que cruza categorías", async ({ p, sembrar }) => {
  const ym = await hoyYM(p);
  await sembrar({ movs: [{ ...gastoBase, id: 1, importe: 1000, fecha: ym + "-01", cuenta: "", nota: "nafta #vacaciones" }, { ...gastoBase, id: 2, cat: "Comida", importe: 500, fecha: ym + "-01", cuenta: "", nota: "cena #Vacaciones" }] });
  await tocar(p, '.tab[data-tab="mas"]'); await p.waitForTimeout(400); await tocar(p, '.mas-item[data-mas="etiquetas"]'); await p.waitForTimeout(400);
  cierto(/#vacaciones[\s\S]*2 movimientos[\s\S]*1\.500/i.test(await texto(p, "#etiquetas-body")), "la lista muestra el total");
  await tocar(p, "#etiquetas-body .etq-fila"); await p.waitForTimeout(300);
  cierto(/En qué[\s\S]*1\.000[\s\S]*500/i.test(await texto(p, "#etiquetas-body")), "y el detalle por categoría");
  await p.evaluate(() => cerrarEtiquetas()); await p.waitForTimeout(500);
  await tocar(p, "tx-item .tag-chip"); await p.waitForTimeout(400);
  igual(await p.evaluate(() => [document.getElementById("modal-etiquetas").classList.contains("open"), document.getElementById("etiquetas-title").textContent.toLowerCase(), document.querySelectorAll(".modal-overlay.open").length]), [true, "#vacaciones", 1], "la pastilla abre su etiqueta y no el editor");
});

escenario("Los avisos que salen solos al abrir no interrumpen una carga: esperan a que termines", async ({ p, sembrar }) => {
  const ym = await hoyYM(p);
  await p.evaluate(() => localStorage.setItem("__e2eNovedades", "300"));   // hay novedades sin ver
  await sembrar({ movs: [{ ...gastoBase, id: 1, importe: 1000, fecha: ym + "-01", cuenta: "" }] });
  await abrirCargar(p, "Gasto"); await escribir(p, "#inp-importe", "777"); await p.waitForTimeout(6500);
  igual(await p.evaluate(() => document.querySelectorAll(".modal-overlay.open").length), 0, "mientras cargás no aparece nada encima");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(700);
  igual(await cuenta(p), 2, "el toque en Guardar guarda");
  await p.evaluate(() => { document.activeElement.blur(); showPage("mov"); });
  await p.waitForFunction(() => document.getElementById("modal-novedades").classList.contains("open"), null, { timeout: 12000 });
});

// ── Beneficios de la tarjeta ──
const compraTc = (o) => ({ id: 1, desc: "Supermercado Coto", tarjeta: "", cat: "Supermercado", moneda: "ARS", total: 40000, cuotasTotal: 1, mesInicio: "", mesFin: null, frecuente: false, cambios: [], fecha: "", nota: "", ...o });

escenario("Beneficio en el resumen: se carga en la tarjeta, resta y no suma como ingreso; tu pago no se ofrece", async ({ p, sembrar }) => {
  const [tj, ym] = await p.evaluate(() => [getTarjetas()[0], addMonths(currentYM(), -1)]), d = x => `${x}/${ym.slice(5)}/${ym.slice(0, 4)}`;
  const mes = await p.evaluate(f => mesPrimeraCuota(f), ym + "-05");
  await sembrar({ tcs: [compraTc({ tarjeta: tj, mesInicio: mes, fecha: ym + "-05" })] });
  await abrirResumen(p, "t:" + tj);
  await p.fill("#comp-texto", `${d("05")} SUPERMERCADO COTO 40.000,00\n${d("06")} BONIF PROMO COTO -8.000,00\n${d("07")} PAGO EN PESOS -90.000,00`); await tocar(p, ".comp-btn"); await p.waitForTimeout(400);
  const t = await texto(p, "#comp-body");
  cierto(/−\$8\.000/.test(t) && /resta de lo que pagás/.test(t) && !/\+\$/.test(t), "el beneficio se muestra restando");
  cierto(/tu pago de un resumen anterior/.test(t), "el pago se reconoce");
  igual(await p.evaluate(() => document.querySelectorAll("#comp-body .comp-si").length), 1, "solo el beneficio se puede cargar");
  await tocar(p, "#comp-body .comp-si"); await p.waitForTimeout(700);
  igual(await p.evaluate(() => [tipo, document.getElementById("tc-beneficio").checked, document.getElementById("tc-total").value, document.getElementById("tc-tarjeta").value]), ["Tarjeta", true, "8.000", tj], "va al formulario de tarjeta, marcado");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(1200);
  igual(await p.evaluate(([ym, tj]) => [movs.length, tcs.length, resumenTarjetaMes(ym, tj, "ARS", movs).total, resultadoComparar().faltan.length, document.getElementById("modal-comparar").classList.contains("open")], [mes, tj]), [0, 2, 32000, 1, true], "el resumen baja a 32.000, sin ingresos, y vuelve a la lista");
  await p.evaluate(ym => { cerrarComparar(); mesTc = ym; showPage("tc"); renderTarjetas(); }, mes); await p.waitForTimeout(900);
  cierto(/32\.000/.test(await texto(p, "#tc-balance")) && /ya descontados \$8\.000/.test(await texto(p, "#tc-balance")), "la pantalla Tarjetas muestra el neto");
  cierto(/−\$8\.000/.test(await texto(p, "#tc-pendientes")), "y la fila resta");
});

escenario("Beneficio ya cargado como ingreso: se pasa a la tarjeta y el ingreso se borra (con deshacer)", async ({ p, sembrar }) => {
  const [tj, ym] = await p.evaluate(() => [getTarjetas()[0], addMonths(currentYM(), -1)]), d = x => `${x}/${ym.slice(5)}/${ym.slice(0, 4)}`;
  await sembrar({ movs: [{ ...gastoBase, id: 7, tipo: "Ingreso", cat: "Dinero extra", importe: 8000, fecha: ym + "-06", cuenta: "", nota: "Bonif promo coto" }] });
  await abrirResumen(p, "t:" + tj);
  await p.fill("#comp-texto", `${d("06")} BONIF PROMO COTO -8.000,00\n${d("08")} COTO 9.000,00`); await tocar(p, ".comp-btn"); await p.waitForTimeout(400);
  igual(await texto(p, "#comp-body .comp-si"), "Pasar a la tarjeta", "avisa que ya está como ingreso");
  await tocar(p, "#comp-body .comp-si"); await tocar(p, "#dialogo-btn-ok"); await p.waitForTimeout(800);
  igual(await p.evaluate(() => movs.length), 1, "hasta guardar no se borra nada");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(1200);
  igual(await p.evaluate(() => [movs.length, tcs.length, tcs[0].beneficio, tcs[0].total, papelera.length, document.getElementById("modal-comparar").classList.contains("open")]), [0, 1, true, 8000, 1, true], "quedó solo en la tarjeta, y el ingreso en la papelera");
});

escenario("Beneficio a mano en Cargar › Tarjeta: se guarda, se edita y sobrevive a una recarga a medio cargar", async ({ p }) => {
  await abrirCargar(p, "Tarjeta");
  await tocar(p, "#tc-beneficio"); await p.waitForTimeout(200);
  igual(await p.evaluate(() => [document.getElementById("tc-cat").value, document.getElementById("tc-frecuente-opt").offsetParent === null, document.getElementById("tc-cuota-label").textContent]), ["Beneficios", true, "Resta del resumen"], "la opción acomoda el formulario");
  await escribir(p, "#tc-total", "2500"); await escribir(p, "#tc-desc", "Reintegro"); await p.waitForTimeout(1100);
  await p.reload(); await p.waitForTimeout(1500);
  igual(await p.evaluate(() => [tipo, document.getElementById("tc-beneficio").checked, document.getElementById("tc-total").value]), ["Tarjeta", true, "2.500"], "el borrador recuerda que es un beneficio");
  await p.evaluate(() => showPage("cargar")); await tocar(p, "#btn-guardar"); await p.waitForTimeout(800);
  igual(await p.evaluate(() => [tcs[0].beneficio, tcs[0].total, getMontoEnMes(tcs[0], tcs[0].mesInicio), document.getElementById("tc-beneficio").checked, document.getElementById("tc-cat").value !== "Beneficios"]), [true, 2500, -2500, false, true], "guardado; el formulario vuelve a compra normal");
  await p.evaluate(() => { openEditTcModal(tcs[0].id); setVistaEdit("monto"); }); await p.waitForTimeout(500);
  await tocar(p, "#edit-tc-beneficio"); await p.evaluate(() => guardarEditTc()); await p.waitForTimeout(400);
  igual(await p.evaluate(() => [!!tcs[0].beneficio, getMontoEnMes(tcs[0], tcs[0].mesInicio)]), [false, 2500], "destildarlo lo vuelve compra");
});

// ── Fechas, total e impuestos del resumen ──
escenario("Resumen de tarjeta en PDF: lee fechas, total e impuestos, cierra con la app y los impuestos se suman una sola vez al pagar", async ({ p, sembrar }) => {
  const d = await p.evaluate(() => { const y = currentYM(), a = addMonths(y, -1), f = (ym, dia) => `${dia}/${ym.slice(5)}/${ym.slice(2, 4)}`; return { tj: getTarjetas()[0], ym: y, a, cierre: a + "-24", vto: y + "-05", fc: f(a, "24"), fv: f(y, "05"), viejo: f(addMonths(y, -2), "28"), viejoISO: addMonths(y, -2) + "-28", nuevo: f(a, "10") }; });
  await sembrar({ tcs: [compraTc({ tarjeta: d.tj, total: 40000, mesInicio: d.a, fecha: d.viejoISO })] });
  const q = await p.context().newPage(), td = (c, a = "left") => `<td style="padding:4px 14px;text-align:${a}">${c}</td>`, tr = (a, b, c) => `<tr>${td(a)}${td(b)}${td(c, "right")}</tr>`;
  await q.setContent(`<div style="font:12px Arial"><table><tr>${["CIERRE ACTUAL", "VENCIMIENTO ACTUAL", "SALDO ACTUAL $", "PAGO MÍNIMO $"].map(x => td(x)).join("")}</tr><tr>${[d.fc, d.fv, "$ 48.480,50", "$ 5.000,00"].map(x => td(x)).join("")}</tr></table>
    <table>${tr("FECHA", "DETALLE", "PESOS")}${tr(d.viejo, "SUPERMERCADO COTO", "40.000,00")}${tr(d.nuevo, "FARMACIA SOL", "3.000,00")}${tr(d.fc, "DB.RG 5617 30% ( 16500,00 )", "4.950,00")}</table><table>${tr("", "IMPUESTO DE SELLOS", "$ 530,50")}</table><p>El presente resumen se considera aceptado. Comisión por renovación: $ 45.000,00 más IVA.</p></div>`);
  const pdf = await q.pdf({ format: "A4" }); await q.close();
  await abrirResumen(p, "t:" + d.tj);
  await p.setInputFiles("#comp-file", { name: "visa.pdf", mimeType: "application/pdf", buffer: pdf }); await resumenListo(p);
  igual(await p.evaluate(() => { const r = resultadoComparar(); return [comp.meta.cierre, comp.meta.vto, r.ym, r.banco[0].total, r.banco[0].cargos, r.banco[0].completa, r.faltan.map(x => x.f.desc).join(), r.otroMes.length]; }), [d.cierre, d.vto, d.ym, 48480.5, 5480.5, true, "Farmacia sol", 1], "leyó todo el papel");
  await tocar(p, ".comp-guardar"); await p.waitForTimeout(500);
  igual(await p.evaluate(([t, y]) => [datosResumenTc(leerVencTc(), t, y).cierre, datosResumenTc(leerVencTc(), t, y).vto, bancoDelResumen(t, y, "ARS").cargos, tcs.length, movs.length, /Guardado en Tarjetas/.test(document.getElementById("comp-body").textContent), localStorage.getItem("fvenctc").includes("48480")], [d.tj, d.ym]), [d.cierre, d.vto, 5480.5, 1, 0, true, false], "guarda fechas e impuestos sin cargar nada; la plata no va con las fechas");
  await p.evaluate(() => document.querySelector("[onclick='compPasarDeMes()']").click()); await p.waitForTimeout(400);
  igual(await p.evaluate(() => [tcs[0].mesInicio, resultadoComparar().otroMes.length]), [d.ym, 0], "la compra de después del cierre pasa a este resumen");
  await tocar(p, "#comp-body .comp-si"); await p.waitForTimeout(700);
  igual(await p.evaluate(() => document.getElementById("tc-mes-inicio").value), d.ym, "la que falta entra en el mes del resumen");
  await tocar(p, "#btn-guardar"); await p.waitForTimeout(1300);
  cierto(/Coincide con el banco/.test(await texto(p, "#comp-body")), "con lo que faltaba, cierra");
  await p.evaluate(() => { cerrarComparar(); showPage("tc"); renderTarjetas(); }); await p.waitForTimeout(500);
  const fila = await texto(p, ".tc-res-row"); cierto(/El banco dice \$48\.480,50, con \$5\.480,50 de impuestos/.test(fila) && /Vence 5/.test(fila), "Tarjetas lo muestra: " + fila);
  await p.evaluate(([t, y]) => abrirPagoTc(t, y, "ARS"), [d.tj, d.ym]); await p.waitForTimeout(400);
  igual(await p.evaluate(() => [document.getElementById("pago-tc-monto").value, document.getElementById("pago-tc-adm").value, document.getElementById("pago-tc-guardar").textContent]), ["43000", "5480.5", "Pagar $48.480,50"], "al pagar, los impuestos ya están puestos");
  await tocar(p, "#pago-tc-guardar"); await p.waitForTimeout(600);
  igual(await p.evaluate(([t, y]) => [movs.length, movs[0].importe, movs[0].pagoTarjeta.gastosAdmin, cargosDeTarjetaMes(y, movs, leerVencTc())[0].cargo, tcs.length], [d.tj, d.ym]), [1, 48480.5, 5480.5, 5480.5, 2], "un solo pago por el total del banco");
  igual(await p.evaluate(([t, y]) => { abrirPagoTc(t, y, "ARS"); return document.getElementById("pago-tc-adm-chk").checked; }, [d.tj, d.ym]), false, "y no se vuelven a proponer");
});

escenario("Resumen con impuestos sin fecha: van aparte, «Es una compra» los devuelve, y avisa si elegiste una cuenta para una tarjeta", async ({ p, sembrar }) => {
  const [tj, cta, a, y] = await p.evaluate(() => [getTarjetas()[0], getCuentas()[0], addMonths(currentYM(), -1), currentYM()]), f = (ym, dia) => `${dia}/${ym.slice(5)}/${ym.slice(2, 4)}`;
  await sembrar({});
  await abrirResumen(p, "c:" + cta);
  await p.fill("#comp-texto", `Total en pesos  Cierre  Vencimiento  Pago mínimo\n$ 11.330,00  ${f(a, "24")}  ${f(y, "05")}  $ 1.000,00\n${f(a, "10")} KIOSCO $ 10.000,00\nImpuesto de sellos $ 1.000,00\nIIBB percepción CABA 2,00%( 16500,00) $ 330,00`); await tocar(p, ".comp-btn"); await p.waitForTimeout(400);
  cierto(/Parece el resumen de una tarjeta/.test(await texto(p, "#comp-body")) && await p.evaluate(() => resultadoComparar().total) === 1, "avisa, y en una cuenta no inventa renglones");
  await p.selectOption("#comp-origen", "t:" + tj); await p.waitForTimeout(400);
  igual(await p.evaluate(() => { const r = resultadoComparar(); return [r.faltan.length, r.cargos.length, r.banco[0].cargos, document.querySelectorAll("#comp-body .comp-si").length]; }), [1, 2, 1330, 1], "los impuestos no se ofrecen para cargar");
  await p.evaluate(() => { document.querySelector(".comp-cargos").open = true; }); await tocar(p, ".comp-cargos .btn-sm"); await p.waitForTimeout(300);
  igual(await p.evaluate(() => { const r = resultadoComparar(); return [r.faltan.length, r.cargos.length]; }), [2, 1], "si no era un impuesto, vuelve a la lista");
});

// ── Ejecución ──
(async () => {
  const { chromium, devices } = cargarPlaywright();
  const servidor = await servirEstatico();
  const base = `http://127.0.0.1:${servidor.address().port}/index.html`;
  const local = "/opt/pw-browsers/chromium";
  const executablePath = process.env.CHROMIUM_PATH || (fs.existsSync(local) ? local : undefined);
  const navegador = await chromium.launch({ executablePath });
  let fallos = 0;
  const [parte, partes] = /^\d+\/\d+$/.test(process.argv[2] || "") ? process.argv[2].split("/").map(Number) : [1, 1];
  const elegidos = ESCENARIOS.filter((_, i) => i % partes === parte - 1);
  for (const { nombre, fn } of elegidos) {
    const ctx = await navegador.newContext({ ...devices["Pixel 7"] });
    const p = await ctx.newPage();
    p.setDefaultTimeout(TIMEOUT_MS);
    const errores = [];
    p.on("pageerror", e => errores.push(e.message));
    // Sin red externa: los CDN y las APIs (inflación, cotizaciones) se cortan para que corra igual en cualquier lado.
    await p.route(u => !u.href.startsWith("http://127.0.0.1"), r => r.abort());
    await p.addInitScript(() => { localStorage.setItem("fonboarded", "1"); localStorage.setItem("fultimobackup", new Date().toISOString()); localStorage.setItem("fnovedadesvista", localStorage.getItem("__e2eNovedades") || "9999"); });
    const cargar = async () => { await p.goto(base); await p.waitForTimeout(1200); };
    // Recarga con datos propios: se escriben en el almacenamiento como los guardaría la app y se vuelve a arrancar.
    const sembrar = async ({ movs: m = [], tcs: t = [] }) => {
      await p.evaluate(([mm, tt]) => { localStorage.setItem("fmovs3", JSON.stringify(mm)); localStorage.setItem("ftcs3", JSON.stringify(tt)); }, [m, t]);
      await p.reload(); await p.waitForTimeout(1200);
    };
    try {
      await cargar();
      await fn({ p, sembrar });
      if (errores.length) throw new Error("errores de JavaScript en la página: " + errores.join(" | "));
      console.log(`✓ ${nombre}`);
    } catch (e) {
      fallos++;
      console.error(`✕ ${nombre}\n    ${String(e.message).split("\n")[0]}`);
    } finally { await ctx.close(); }
  }
  await navegador.close();
  servidor.close();
  console.log(fallos ? `\n${fallos} de ${elegidos.length} escenarios fallaron` : `\n✓ ${elegidos.length} escenarios pasaron`);
  process.exit(fallos ? 1 : 0);
})();
