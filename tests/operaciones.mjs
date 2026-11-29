import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const backend = read("Code.gs");
const frontend = read("app.js");
const html = read("index.html");
const apiRelease = backend.match(/const API_RELEASE = "([^"]+)"/)?.[1];
const webRelease = frontend.match(/const WEB_RELEASE = "([^"]+)"/)?.[1];
const releaseFormat = /^20\d{2}\.\d{2}\.\d{2}\.\d{1,3}$/;
assert.match(apiRelease, releaseFormat);
assert.match(webRelease, releaseFormat);
assert.ok(html.includes(`src="app.js?v=${webRelease}"`));
assert.ok(html.includes(`href="styles.css?v=${webRelease}"`));
assert.ok(html.includes(`Versión web ${webRelease}</footer>`));
assert.doesNotMatch(backend, /\|\|=|&&=|\?\?=/);
new vm.Script(frontend);

const context = vm.createContext({ assert, URL, webRelease, console: { warn() {} } });
new vm.Script(backend + `
  const cacheData = new Map();
  const events = [];
  const sheets = new Map();
  const qaRows = [
    ["USD debajo", true, "US", "VE", 99.99, "Transferencia bancaria", "", "", "", "BAJO"],
    ["USD al límite", true, "US", "VE", 100, "Transferencia bancaria", "", "", "", "ALTO"],
    ["Venezuela inválida", true, "US", "VE", 100, "Transferencia bancaria", "", "0102", "123", "INVALID_REQUEST"],
    ["Medio apagado", true, "US", "VE", 100, "Zelle", "", "", "", "MEDIO_NO_OFRECIDO"],
    ["No marcada", false, "US", "VE", 100, "Transferencia bancaria"],
    ["Medio demo", true, "US", "VE", 100, "Zelle", "", "", "", "DEMO-ZELLE"]
  ];
  const outputs = [];
  const book = {
    getId: () => "test",
    getSheetByName: (name) => sheets.get(name),
    getActiveSheet: () => sheets.get(QA_SHEET_NAME),
    toast() {}
  };
  sheets.set(QA_SHEET_NAME, {
    getName: () => QA_SHEET_NAME,
    getLastRow: () => qaRows.length + 1,
    getMaxColumns: () => QA_ENV_COLUMN,
    getRange(row, column) {
      if (column === QA_ENV_COLUMN) return { getValue: () => "Entorno", getValues: () => [[""],[""],[""],[""],[""],["DEMO"]] };
      if (column === 1) return { getValues: () => qaRows };
      return { setValues: ([data]) => outputs.push({ row, data }) };
    }
  });
  const ruleRows = [
    [...PAYMENT_ACCOUNT_HEADERS, "Medio de pago"],
    ["DEMO-COPIADA", "SI", 1, "USD", "MONEDA_ORIGEN", 0, "", "Ejemplo", "Banco", "", "FICTICIO-X", "Titular", "", "", "", DEFAULT_PAYMENT_METHOD],
    ["BAJO", "SI", 10, "USD", "MONEDA_ORIGEN", 0, 99.99, "Alias bajo", "Banco", "", "MOCK-A", "Titular", "", "", "", DEFAULT_PAYMENT_METHOD],
    ["ALTO", "SI", 10, "USD", "MONEDA_ORIGEN", 100, "", "Alias alto", "Banco", "", "MOCK-B", "Titular", "", "", "", DEFAULT_PAYMENT_METHOD]
  ];
  const makeSheet = (rows, notes = []) => ({
    getMaxColumns: () => 16,
    getLastRow: () => rows.length,
    getRange(row, column, height = 1, width = 1) {
      const values = rows.slice(row - 1, row - 1 + height).map((r) => r.slice(column - 1, column - 1 + width));
      return { getValue: () => values[0][0], getValues: () => values, getDisplayValues: () => values.map((r) => r.map(String)),
        getNotes: () => values.map((_, i) => [notes[row + i - 1] || ""]) };
    }
  });
  sheets.set(CONFIG.PAYMENT_ACCOUNTS_SHEET_NAME, makeSheet(ruleRows));
  sheets.set(QA_ACCOUNTS_SHEET_NAME, makeSheet([ruleRows[0],
    ["DEMO-ZELLE", "SI", 1, "USD", "USD_EQUIV", 0, "", "Zelle", "Banco", "", "FICTICIO-Z", "Titular", "", "", "", "Zelle"]
  ]));
  sheets.set(INCIDENT_SHEET_NAME, { getLastRow: () => events.length + 1, appendRow: (row) => events.push(row) });
  sheets.set(CONFIG.SHEET_NAME, { getLastRow: () => 1, getParent: () => book });
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, makeSheet([SETTINGS_HEADERS, ["MEDIO_PAGO", "TODOS", "", DEFAULT_PAYMENT_METHOD, "SI"]]));
  sheets.set(QA_SETTINGS_SHEET_NAME, makeSheet([SETTINGS_HEADERS,
    ["MEDIO_PAGO", "US", "", "Zelle", "SI"], ["TASA", "USD", "VES", 4, "SI"]
  ]));
  const LockService = {
    getDocumentLock: () => ({ tryLock: () => true, releaseLock() {} }),
    getScriptLock: () => ({ tryLock: () => true, releaseLock() {} })
  };
  const SpreadsheetApp = { getActiveSpreadsheet: () => book, openById: () => book, flush() {} };
  const PropertiesService = { getScriptProperties: () => ({ getProperty: () => "test" }) };
  const CacheService = { getScriptCache: () => ({ get: (key) => cacheData.get(key), put: (key, value) => cacheData.set(key, value) }) };
  const Utilities = { getUuid: () => "aabbccdd-1234-1234-1234-123456789012", formatDate: () => "2026-11-28" };
  const ContentService = { MimeType: { JSON: "json" }, createTextOutput: (text) => ({ setMimeType: () => JSON.parse(text) }) };
  const quote = getQuote_;
  getQuote_ = (origin, destination, manual, demo) => demo
    ? quote(origin, destination, manual, demo)
    : { day: "2026-11-28", rate: 2, usdRate: 1 };

  ejecutarPruebasSolicitudes();
  assert.equal(outputs.length, 5);
  assert.equal(outputs.map(({ data }) => data[1]).join(","), "OK,OK,OK,OK,OK");
  assert.equal(outputs[1].data[2], "ALTO");
  assert.equal(outputs[1].data[4], 200);
  const preview = (index) => new URL(outputs[index].data[6].split('"')[1]);
  assert.equal(preview(1).searchParams.get("preview"), "cuenta-pago");
  assert.equal(preview(1).searchParams.get("envia"), "100");
  assert.equal(preview(1).searchParams.get("recibe"), "200");
  assert.equal(preview(1).searchParams.has("regla"), false);
  assert.ok(!outputs[1].data[6].includes("MOCK-B"));
  assert.equal(outputs[3].data[2], "MEDIO_NO_OFRECIDO");
  assert.equal(preview(3).searchParams.get("res"), "MEDIO_NO_OFRECIDO");
  assert.equal(outputs[4].data[2], "DEMO-ZELLE");
  assert.equal(outputs[4].data[4], 400);
  assert.equal(preview(4).searchParams.get("regla"), "DEMO-ZELLE");
  assert.equal(preview(4).searchParams.get("base"), "USD_EQUIV");
  assert.equal(preview(4).searchParams.get("min"), "0");
  assert.equal(preview(4).searchParams.has("max"), false);
  assert.equal(preview(4).searchParams.get("prioridad"), "1");
  assert.equal(preview(4).searchParams.get("estado"), "OK");
  assert.ok(!outputs[4].data[6].includes("FICTICIO-Z"));
  assert.equal(events.length, 0);
  assert.equal(doGet({ parameter: { health: "1" } }).ok, true);
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, makeSheet([SETTINGS_HEADERS,
    ["TASA", "CLP", "VES", 1.05, "SI"],
    ["TASA", "USD", "VES", 999, "NO"],
    ["TASA", "USD", "VES", 1000, "SI"]
  ], ["", BINANCE_RATE_NOTE + String.fromCharCode(10) + "Información privada", BINANCE_RATE_NOTE, ""]));
  const settings = doGet({ parameter: { config: "1" } });
  assert.equal(settings.manualRates["CLP:VES"], 1.05);
  assert.equal(settings.manualRates["USD:VES"], 1000);
  assert.equal(JSON.stringify(settings.rateSources), '{"CLP:VES":"binance-p2p"}');
  assert.ok(!JSON.stringify(settings).includes("Información privada"));

  const diagnostic = { action: "diagnostic", version: webRelease, screen: "seguimiento", code: "TRACKING_SLOW", ms: 3100 };
  const post = (payload) => doPost({ postData: { contents: JSON.stringify(payload) } });
  assert.equal(post({ ...diagnostic, email: "private@example.test" }).code, "INVALID_DIAGNOSTIC");
  assert.equal(post({ ...diagnostic, screen: "TRF-20261128-1234" }).code, "INVALID_DIAGNOSTIC");
  assert.equal(post(diagnostic).recorded, true);
  assert.equal(post(diagnostic).recorded, false);
  assert.equal(events.length, 1);
  assert.equal(events[0].slice(1, 8).join("|"), "Web|" + webRelease + "|" + API_RELEASE + "|seguimiento|TRACKING_SLOW|3100|NUEVO");

  const feeRows = [SETTINGS_HEADERS, ["COMISION", "TODOS", "", 2, ""]];
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, makeSheet(feeRows));
  assert.equal(readOperationalSettings_(book).commissionPercent, 0);
  feeRows[1][4] = "OK";
  const percent = readOperationalSettings_(book).commissionPercent;
  assert.equal(percent, 2);
  const order = {
    id: "TRF-20261128-2026", status: STATUSES[2], date: new Date("2026-11-28T12:00:00Z"),
    originAmount: 100000, originCurrency: "CLP", destinationCurrency: "VES", destinationCountry: "Venezuela",
    finalAmount: 98000, senderName: "Remitente de prueba <demo>", recipientName: "Destinatario de prueba",
    recipientBank: "Banco de prueba", originBank: "Transferencia bancaria", finalReference: "ENV-DEMO-45",
    recipientDocument: "DOC-PRIVADO", accountNumber: "000010001"
  };
  const usd = priceOrder_(order, { rate: 1, commissionPercent: percent, usdRate: 0.001 });
  assert.equal(usd, 102);
  assert.equal(order.originAmount, 100000);
  assert.equal(order.totalDue, 102000);
  assert.equal(order.commissionAmount, 2000);
  assert.equal(order.destinationAmount, 100000);
  const token = "a".repeat(32);
  Utilities.DigestAlgorithm = { SHA_256: "sha" };
  Utilities.computeDigest = (_, value) => [value === token ? 1 : 2];
  const note = {
    requireFinalAmount: true, receiptTokenHash: receiptTokenHash_(token),
    paymentConfirmedAt: "2026-11-28T12:01:00Z", completedAt: "2026-11-28T12:10:00Z"
  };
  assert.equal(publicOrder_(order, note).voucherDisponible, undefined);
  assert.equal(publicOrder_(order, note, true).montoFinal, 98000);
  assert.equal(publicOrder_({ ...order, finalAmount: "" }, note, true).status, STATUSES[1]);
  findRow_ = () => 2;
  readNote_ = () => note;
  readOrder_ = () => order;
  let voucherHtml = "";
  Utilities.newBlob = (html, mime) => {
    assert.equal(mime, "text/html");
    voucherHtml = html;
    return { getAs: (type) => ({ getBytes: () => type === "application/pdf" ? [37, 80, 68, 70, 45] : [] }) };
  };
  Utilities.base64Encode = (bytes) => bytes.join(",");
  const download = { action: "downloadVoucher", id: order.id };
  assert.equal(post(download).code, "INVALID_VOUCHER_LINK");
  assert.equal(post({ ...download, receiptToken: "b".repeat(32) }).code, "INVALID_VOUCHER_LINK");
  const pdf = post({ ...download, receiptToken: token });
  assert.equal(pdf.ok, true);
  assert.equal(pdf.fileName, "Voucher-" + order.id + ".pdf");
  assert.equal(pdf.data, "37,80,68,70,45");
  assert.ok(voucherHtml.includes("100.000,00 VES") && voucherHtml.includes("98.000,00 VES"));
  assert.ok(voucherHtml.includes("&lt;demo&gt;") && !voucherHtml.includes(order.recipientDocument) && !voucherHtml.includes(order.accountNumber));
  assert.ok(voucherHtml.includes("page-break-before: always"));

  const settlementEvents = [];
  const closingSheet = {
    getName: () => CONFIG.SHEET_NAME, getParent: () => book, getLastRow: () => 2,
    getRange: (row, col) => ({
      setValue: (value) => settlementEvents.push([col, value]),
      setFormula: (formula) => settlementEvents.push([col, decodeURIComponent(formula)])
    })
  };
  const closing = { range: { getColumn: () => 3, getLastColumn: () => 3, getRow: () => 2, getLastRow: () => 2, getSheet: () => closingSheet } };
  withLock_ = (action) => action();
  saveNote_ = () => settlementEvents.push(["note"]);
  sendPendingEmails_ = () => settlementEvents.push(["mail"]);
  order.senderPhone = "+56900000000";
  order.finalAmount = "";
  delete note.completedAt;
  onEditInstallable(closing);
  assert.equal(JSON.stringify(settlementEvents), JSON.stringify([[COLUMN.STATUS, STATUSES[1]]]));
  order.finalAmount = 98000;
  onEditInstallable(closing);
  assert.ok(note.completedAt);
  assert.equal(settlementEvents[2][0], COLUMN.FINAL_WHATSAPP);
  assert.ok(settlementEvents[2][1].includes("98.000,00 VES"));
  assert.equal(settlementEvents[3][0], "mail");
`, { filename: "Code.gs" }).runInContext(context);
console.log("Versión, pruebas de solicitud, salud, privacidad y deduplicación correctas.");
