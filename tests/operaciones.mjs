import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const backend = read("Code.gs");
const frontend = read("app.js");
const html = read("index.html");
const release = backend.match(/const API_RELEASE = "([^"]+)"/)?.[1];
assert.ok(release);
assert.ok(frontend.includes(`const WEB_RELEASE = "${release}"`));
assert.ok(html.includes(`src="app.js?v=${release}"`));
assert.doesNotMatch(backend, /\|\|=|&&=|\?\?=/);
new vm.Script(frontend);

const context = vm.createContext({ assert, console: { warn() {} } });
new vm.Script(backend + `
  const cacheData = new Map();
  const events = [];
  const sheets = new Map();
  const qaRows = [
    ["USD debajo", true, "US", "VE", 99.99, "Transferencia bancaria", "", "", "", "BAJO"],
    ["USD al límite", true, "US", "VE", 100, "Transferencia bancaria", "", "", "", "ALTO"],
    ["Venezuela inválida", true, "US", "VE", 100, "Transferencia bancaria", "", "0102", "123", "INVALID_REQUEST"],
    ["Medio apagado", true, "US", "VE", 100, "Zelle", "", "", "", "MEDIO_NO_OFRECIDO"],
    ["No marcada", false, "US", "VE", 100, "Transferencia bancaria"]
  ];
  const outputs = [];
  const settings = { paymentMethods: { TODOS: [DEFAULT_PAYMENT_METHOD] }, manualRates: {} };
  const book = {
    getId: () => "test",
    getSheetByName: (name) => sheets.get(name),
    getActiveSheet: () => sheets.get(QA_SHEET_NAME),
    toast() {}
  };
  sheets.set(QA_SHEET_NAME, {
    getName: () => QA_SHEET_NAME,
    getLastRow: () => qaRows.length + 1,
    getRange: (row, column) => column === 1 ? { getValues: () => qaRows } :
      { setValues: ([data]) => outputs.push({ row, data }) }
  });
  const ruleRows = [
    [...PAYMENT_ACCOUNT_HEADERS, "Medio de pago"],
    ["BAJO", "SI", 10, "USD", "MONEDA_ORIGEN", 0, 99.99, "Alias bajo", "Banco", "", "FICTICIO-A", "Titular", "", "", "", DEFAULT_PAYMENT_METHOD],
    ["ALTO", "SI", 10, "USD", "MONEDA_ORIGEN", 100, "", "Alias alto", "Banco", "", "FICTICIO-B", "Titular", "", "", "", DEFAULT_PAYMENT_METHOD]
  ];
  sheets.set(CONFIG.PAYMENT_ACCOUNTS_SHEET_NAME, {
    getMaxColumns: () => 16,
    getLastRow: () => ruleRows.length,
    getRange(row, column, height = 1, width = 1) {
      const values = ruleRows.slice(row - 1, row - 1 + height).map((r) => r.slice(column - 1, column - 1 + width));
      return { getValue: () => values[0][0], getValues: () => values, getDisplayValues: () => values.map((r) => r.map(String)) };
    }
  });
  sheets.set(INCIDENT_SHEET_NAME, { getLastRow: () => events.length + 1, appendRow: (row) => events.push(row) });
  sheets.set(CONFIG.SHEET_NAME, {});
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, {});
  const LockService = {
    getDocumentLock: () => ({ tryLock: () => true, releaseLock() {} }),
    getScriptLock: () => ({ tryLock: () => true, releaseLock() {} })
  };
  const SpreadsheetApp = { getActiveSpreadsheet: () => book, openById: () => book, flush() {} };
  const PropertiesService = { getScriptProperties: () => ({ getProperty: () => "test" }) };
  const CacheService = { getScriptCache: () => ({ get: (key) => cacheData.get(key), put: (key, value) => cacheData.set(key, value) }) };
  const Utilities = { getUuid: () => "aabbccdd-1234-1234-1234-123456789012" };
  const ContentService = { MimeType: { JSON: "json" }, createTextOutput: (text) => ({ setMimeType: () => JSON.parse(text) }) };
  getQuote_ = () => ({ day: "2026-11-28", rate: 2, usdRate: 1 });
  readOperationalSettings_ = () => settings;

  ejecutarPruebasSolicitudes();
  assert.equal(outputs.length, 4);
  assert.equal(outputs.map(({ data }) => data[1]).join(","), "OK,OK,OK,OK");
  assert.equal(outputs[1].data[2], "ALTO");
  assert.equal(outputs[1].data[4], 200);
  assert.match(outputs[1].data[6], /preview=cuenta-pago&prueba=PRB-AABBCCDD1234&origen=USD&destino=VES&envia=100&recibe=200/);
  assert.ok(!outputs[1].data[6].includes("FICTICIO-B"));
  assert.equal(outputs[3].data[2], "MEDIO_NO_OFRECIDO");
  assert.equal(events.length, 0);
  assert.equal(doGet({ parameter: { health: "1" } }).ok, true);

  const diagnostic = { action: "diagnostic", version: API_RELEASE, screen: "seguimiento", code: "TRACKING_SLOW", ms: 3100 };
  const post = (payload) => doPost({ postData: { contents: JSON.stringify(payload) } });
  assert.equal(post({ ...diagnostic, email: "private@example.test" }).code, "INVALID_DIAGNOSTIC");
  assert.equal(post({ ...diagnostic, screen: "TRF-20261128-1234" }).code, "INVALID_DIAGNOSTIC");
  assert.equal(post(diagnostic).recorded, true);
  assert.equal(post(diagnostic).recorded, false);
  assert.equal(events.length, 1);
  assert.equal(events[0].slice(1, 8).join("|"), "Web|" + API_RELEASE + "|" + API_RELEASE + "|seguimiento|TRACKING_SLOW|3100|NUEVO");
`, { filename: "Code.gs" }).runInContext(context);
console.log("Versión, pruebas de solicitud, salud, privacidad y deduplicación correctas.");
