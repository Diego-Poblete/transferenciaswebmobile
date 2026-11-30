import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const backend = read("Code.gs");
const frontend = read("app.js");
const auth = read("auth.js");
const schema = read("supabase_schema.sql");
const html = read("index.html");
const apiRelease = backend.match(/const API_RELEASE = "([^"]+)"/)?.[1];
const webRelease = frontend.match(/const WEB_RELEASE = "([^"]+)"/)?.[1];
const releaseFormat = /^20\d{2}\.\d{2}\.\d{2}\.\d{1,3}$/;
assert.match(apiRelease, releaseFormat);
assert.match(webRelease, releaseFormat);
assert.ok(html.includes(`src="app.js?v=${webRelease}"`));
assert.ok(html.indexOf(`src="auth.js?v=${webRelease}"`) >= 0 &&
  html.indexOf(`src="auth.js?v=${webRelease}"`) < html.indexOf(`src="app.js?v=${webRelease}"`));
assert.ok(html.includes(`href="styles.css?v=${webRelease}"`));
assert.ok(html.includes(`Versión web ${webRelease}</footer>`));
assert.doesNotMatch(backend, /\|\|=|&&=|\?\?=/);
new vm.Script(frontend);
new vm.Script(auth);
for (const table of ["profiles", "saved_recipients", "user_transfers"]) {
  const select = new RegExp('^ *' + table + ': "([^"]+)"', "m").exec(auth)?.[1];
  const declaration = new RegExp("create table if not exists public\\." + table + " \\(([\\s\\S]*?)\\n\\);").exec(schema)?.[1];
  assert.ok(select && declaration, "Falta el contrato de " + table);
  for (const column of select.split(",")) assert.match(declaration, new RegExp("^  " + column + " ", "m"));
}
const authWithConfig = (url, key) => {
  const source = auth.replace(/(SUPABASE_URL:\s*)"[^"]*"/, "$1" + JSON.stringify(url))
    .replace(/(SUPABASE_ANON_KEY:\s*)"[^"]*"/, "$1" + JSON.stringify(key));
  const window = { location: new URL("http://localhost:8000/") };
  vm.runInNewContext(source, { window, URL, URLSearchParams, atob, document: { addEventListener() {} } });
  return window;
};
const projectUrl = "https://demo.supabase.co";
assert.equal(authWithConfig(projectUrl + "/rest/v1", "sb_publishable_test").transferAuth.status(), "ready");
const fakeJwt = (role) => "eyJ." + Buffer.from(JSON.stringify({ role })).toString("base64url") + ".fake";
assert.equal(authWithConfig(projectUrl, fakeJwt("anon")).transferAuth.status(), "ready");
assert.equal(authWithConfig(projectUrl, fakeJwt("service_role")).transferAuth.status(), "config");
assert.equal(authWithConfig(projectUrl, "sb_secret_test").transferAuth.status(), "config");
assert.equal(authWithConfig(projectUrl + "/rest/v1?not=allowed", "sb_publishable_test").transferAuth.status(), "config");
assert.equal(typeof authWithConfig("", "").runIntegrationAudit, "function");

const sha256 = (value) => [...createHash("sha256").update(value).digest()];
const hmac = (message, secret) => [...createHmac("sha256", secret).update(message).digest()];
const localDateParts = (date, timeZone) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  timeZoneName: "longOffset"
}).formatToParts(date).map(({ type, value }) => [type, value]));
const formatPilotDate = (date, timeZone, pattern) => {
  if (pattern !== "yyyy-MM-dd HH" && pattern !== "dd/MM/yyyy HH:mm Z") return "2026-11-28";
  const { year, month, day, hour, minute, timeZoneName } = localDateParts(date, timeZone);
  return pattern === "yyyy-MM-dd HH" ? `${year}-${month}-${day} ${hour}` :
    `${day}/${month}/${year} ${hour}:${minute} ${timeZoneName.slice(3).replace(":", "")}`;
};
const parsePilotDate = (date, timeZone) => {
  const [day, time] = date.split(" ");
  const midday = new Date(`${day}T12:00:00Z`);
  const offset = localDateParts(midday, timeZone).timeZoneName.slice(3);
  return new Date(`${day}T${time.padStart(5, "0")}:00${offset}`);
};
const context = vm.createContext({ assert, URL, webRelease, sha256, hmac, formatPilotDate, parsePilotDate, console: { warn() {} } });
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
    getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} })
  };
  const SpreadsheetApp = { getActiveSpreadsheet: () => book, openById: () => book, flush() {} };
  const properties = new Map([[CONFIG.SPREADSHEET_PROPERTY, "test"]]);
  const props = {
    getProperty: (key) => properties.get(key) ?? null,
    setProperty: (key, value) => properties.set(key, value),
    deleteProperty: (key) => properties.delete(key)
  };
  const PropertiesService = { getScriptProperties: () => props };
  const CacheService = { getScriptCache: () => ({ get: (key) => cacheData.get(key), put: (key, value) => cacheData.set(key, value) }) };
  const Utilities = { getUuid: () => "aabbccdd-1234-1234-1234-123456789012", formatDate: formatPilotDate, parseDate: parsePilotDate,
    computeHmacSha256Signature: hmac, Charset: { UTF_8: "UTF-8" } };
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
  const pilotPost = (payload) => doPost({ postData: { contents: JSON.stringify(payload) } });
  assert.equal(pilotPost({ action: "pilotSession" }).active, false);
  const originalNow = Date.now;
  const fixedNow = Date.parse("2026-11-30T06:59:59.000Z");
  Date.now = () => fixedNow;
  props.setProperty(PILOT.ACTIVE, "SI");
  assert.equal(pilotPost({ action: "pilotSession" }).code, "PILOT_UNAVAILABLE");
  const pilotSecret = "ab".repeat(32);
  props.setProperty(PILOT.SECRET, pilotSecret);
  const currentPilot = pilotForTime_(pilotSecret, fixedNow);
  assert.equal(currentPilot.period, "20261129");
  assert.equal(currentPilot.expiresAt - currentPilot.startsAt, 24 * 3600000);
  assert.equal(pilotForTime_(pilotSecret, Date.parse("2026-04-05T06:00:00Z")).expiresAt - Date.parse("2026-04-04T07:00:00Z"), 25 * 3600000);
  assert.equal(pilotForTime_(pilotSecret, Date.parse("2026-09-06T05:00:00Z")).expiresAt - Date.parse("2026-09-05T08:00:00Z"), 23 * 3600000);
  const pass = pilotCode_(currentPilot);
  let publishedPilotRow;
  let pilotWriteCount = 0;
  sheets.set(PILOT.SHEET, {
    getLastRow: () => 2,
    getRange: () => ({ getValues: () => [PILOT.HEADERS], setNumberFormat() {},
      setValues: ([row]) => { publishedPilotRow = row; pilotWriteCount += 1; } })
  });
  rotarClavePiloto();
  assert.equal(publishedPilotRow[0], "SI");
  assert.equal(publishedPilotRow[1].replaceAll("-", ""), pass);
  assert.equal(publishedPilotRow[2], "29/11/2026 04:00 -0300");
  assert.equal(publishedPilotRow[3], "30/11/2026 04:00 -0300");
  assert.equal(props.getProperty(PILOT.PUBLISHED_PERIOD), currentPilot.period);
  rotarClavePiloto();
  assert.equal(pilotWriteCount, 1);
  assert.equal(doGet({ parameter: { health: "1" } }).pilotActive, true);
  assert.equal(doGet({ parameter: { config: "1" } }).code, "PILOT_ACCESS_REQUIRED");
  assert.equal(pilotPost({ action: "config" }).code, "PILOT_ACCESS_REQUIRED");
  assert.equal(pilotPost({ id: "TRF-20261130-4821" }).code, "PILOT_ACCESS_REQUIRED");
  assert.equal(pilotPost({ action: "lookupTracking", id: "TRF-20261130-4821" }).code, "PILOT_ACCESS_REQUIRED");
  assert.equal(pilotPost({ action: "uploadReceipt", id: "TRF-20261130-4821" }).code, "PILOT_ACCESS_REQUIRED");
  assert.equal(pilotPost({ action: "downloadVoucher", id: "TRF-20261130-4821" }).code, "PILOT_ACCESS_REQUIRED");
  assert.equal(pilotPost({ action: "pilotUnlock", code: "incorrecta" }).code, "PILOT_BAD_KEY");
  const unlocked = pilotPost({ action: "pilotUnlock", code: pass.toLowerCase().match(/.{5}/g).join("-") });
  assert.equal(unlocked.authorized, true);
  assert.equal(unlocked.expiresAt, fixedNow + 1000);
  assert.equal(JSON.stringify(unlocked).includes(pass), false);
  const pilotSession = unlocked.pilotSession;
  assert.equal(pilotPost({ action: "config", pilotSession }).ok, true);
  assert.equal(pilotPost({ action: "lookupTracking", id: "TRF-20261130-4821", pilotSession }).code, "TRACKING_ACCESS_REQUIRED");
  assert.equal(pilotPost({ action: "pilotSession", pilotSession: pilotSession + "0" }).authorized, false);
  const signUp = pilotPost({ action: "pilotSignup", email: " QA@EXAMPLE.TEST ", pilotSession });
  assert.equal(signUp.proof, "ps2." + currentPilot.period + "." + pilotSign_(currentPilot, "signup-day:" + currentPilot.period + ":qa@example.test"));
  Date.now = () => fixedNow + 1000;
  assert.equal(pilotPost({ action: "pilotSession", pilotSession }).authorized, false);
  assert.equal(pilotPost({ action: "pilotUnlock", code: pass }).code, "PILOT_BAD_KEY");
  rotarClavePiloto();
  assert.equal(pilotWriteCount, 2);
  assert.equal(publishedPilotRow[2], "30/11/2026 04:00 -0300");
  assert.equal(publishedPilotRow[3], "01/12/2026 04:00 -0300");
  const nextCode = publishedPilotRow[1];
  assert.equal(pilotPost({ action: "pilotUnlock", code: nextCode }).authorized, true);
  Date.now = () => fixedNow + 1000 + 3600000;
  assert.equal(pilotPost({ action: "pilotUnlock", code: nextCode }).authorized, true);
  props.deleteProperty(PILOT.ACTIVE);
  props.deleteProperty(PILOT.SECRET);
  props.deleteProperty(PILOT.PUBLISHED_PERIOD);
  Date.now = originalNow;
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

  const activeRows = [
    SETTINGS_HEADERS, ["MEDIO_PAGO", "TODOS", "", DEFAULT_PAYMENT_METHOD, "SI"], ["MEDIO_PAGO", "US", "", "Zelle", "SI"]
  ];
  const seedSheet = {
    getLastRow: () => activeRows.length,
    getMaxRows: () => 100,
    getRange(row, column, height, width) {
      return {
        getValues: () => activeRows.slice(row - 1, row - 1 + height).map((cells) => cells.slice(column - 1, column - 1 + width)),
        setValues: (rows) => activeRows.push(...rows)
      };
    }
  };
  preparePaymentMethodExamples_(seedSheet);
  const seeded = activeRows.length;
  preparePaymentMethodExamples_(seedSheet);
  assert.equal(activeRows.length, seeded);
  assert.equal(activeRows[2][4], "SI");
  assert.equal(activeRows.slice(3).every((row) => row[4] === "NO"), true);
  const oldSettings = sheets.get(CONFIG.SETTINGS_SHEET_NAME);
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, seedSheet);
  assert.equal(readOperationalSettings_(book).paymentMethods.BR, undefined);
  activeRows.find((row) => row[1] === "BR" && row[3] === "Pix")[4] = "SI";
  assert.equal(readOperationalSettings_(book).paymentMethods.BR.join(","), "Pix");
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, oldSettings);
  const pixPreview = new URL(testPreviewUrl_({
    originCurrency: "BRL", destinationCurrency: "CLP", method: "Pix"
  }, "SIN_CUENTA"));
  assert.equal(pixPreview.searchParams.get("medio"), "pix");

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
    finalAmount: 98000, senderName: "Remitente de prueba <demo>", senderEmail: "remitente@example.test",
    recipientName: "Destinatario de prueba",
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
  Utilities.Charset = { UTF_8: "UTF-8" };
  Utilities.computeDigest = (_, value) => sha256(value);
  const note = {
    requireFinalAmount: true, receiptTokenHash: sha256Hex_(token),
    paymentConfirmedAt: "2026-11-28T12:01:00Z", completedAt: "2026-11-28T12:10:00Z"
  };
  assert.equal(publicOrder_(order, note).voucherDisponible, undefined);
  assert.equal(publicOrder_(order, note, true).montoFinal, 98000);
  assert.equal(publicOrder_({ ...order, finalAmount: "" }, note, true).status, STATUSES[1]);
  const otherId = "TRF-20261128-2030";
  const legacyId = "TRF-20261127-9001";
  const otherNote = { receiptTokenHash: sha256Hex_("b".repeat(32)) };
  const legacyNote = {};
  findRow_ = (_, id) => id === order.id ? 2 : id === otherId ? 3 : id === legacyId ? 4 : 0;
  getSheet_ = () => ({ getParent: () => book });
  orderContact_ = () => "56999999999";
  readNote_ = (_, index) => index === 2 ? note : index === 3 ? otherNote : legacyNote;
  readOrder_ = (_, index) => index === 2 ? order :
    { ...order, id: index === 3 ? otherId : legacyId, senderEmail: "otro@example.test" };
  saveNote_ = () => {};
  const masked = doGet({ parameter: { id: order.id } });
  assert.equal(masked.code, "TRACKING_ACCESS_REQUIRED");
  assert.equal(JSON.stringify(masked), JSON.stringify(doGet({ parameter: { id: "TRF-20261128-7890" } })));
  assert.equal(JSON.stringify(masked), JSON.stringify(post({ action: "lookupTracking", id: order.id, receiptToken: "b".repeat(32) })));
  assert.equal(JSON.stringify(masked), JSON.stringify(post({ action: "lookupTracking", id: otherId, receiptToken: token })));
  assert.equal(JSON.stringify(masked), JSON.stringify(post({ action: "lookupTracking", id: order.id })));
  assert.ok(!JSON.stringify(masked).includes("Destinatario") && !("montoOrigen" in masked) && !("status" in masked));
  const lookup = { action: "lookupTracking", id: order.id, receiptToken: token };
  assert.equal(post(lookup).destinatarioNombre, order.recipientName);
  assert.equal(doGet({ parameter: { id: order.id, depositToken: token } }).destinatarioBanco, order.recipientBank);

  const mail = [];
  const GmailApp = { sendEmail: (...message) => mail.push(message) };
  sendInitialTracking_(getSheet_(), 2, order, note, token);
  sendInitialTracking_(getSheet_(), 2, order, note, token);
  assert.equal(mail.length, 1);
  assert.equal(mail[0][0], order.senderEmail);
  assert.ok(mail[0][2].includes("#comprobante=" + token) && !mail[0][3].cc);
  mail.length = 0;
  const recover = { action: "recoverTracking", id: order.id, email: "Remitente@Example.Test" };
  const accepted = JSON.stringify(post(recover));
  assert.equal(accepted, '{"ok":true}');
  assert.equal(accepted, JSON.stringify(post({ ...recover, email: "wrong@example.test" })));
  assert.equal(accepted, JSON.stringify(post({ ...recover, id: "TRF-20261128-7890" })));
  assert.equal(accepted, JSON.stringify(post(recover)));
  const queueRaw = props.getProperty(TRACKING_RECOVERY.QUEUE_KEY);
  assert.equal(JSON.parse(queueRaw).length, 3);
  assert.ok(!queueRaw.includes("@") && !queueRaw.includes(recover.email));
  assert.equal(mail.length, 0);
  procesarRecuperacionesSeguimiento();
  assert.equal(mail.length, 1);
  assert.equal(props.getProperty(TRACKING_RECOVERY.QUEUE_KEY), null);
  assert.equal(mail[0][0], order.senderEmail);
  assert.ok(!mail[0][3].cc && !mail[0][2].includes(order.recipientName) && mail[0][2].includes("24 horas"));
  const recovered = mail[0][2].match(/#comprobante=([a-f0-9]{32})/)[1];
  assert.equal(post({ ...lookup, receiptToken: recovered }).ok, true);
  assert.equal(post({ ...lookup, id: otherId, receiptToken: recovered }).code, "TRACKING_ACCESS_REQUIRED");
  assert.ok(!JSON.stringify(note).includes(recovered));
  post(recover);
  procesarRecuperacionesSeguimiento();
  assert.equal(mail.length, 1);

  note.trackingRecovery.lastSentAt -= TRACKING_RECOVERY.ORDER_COOLDOWN + 1;
  Utilities.getUuid = () => "bbccddaa-1234-4234-9234-123456789012";
  post(recover);
  procesarRecuperacionesSeguimiento();
  assert.equal(mail.length, 2);
  const newer = mail[1][2].match(/#comprobante=([a-f0-9]{32})/)[1];
  assert.equal(post({ ...lookup, receiptToken: recovered }).code, "TRACKING_ACCESS_REQUIRED");
  assert.equal(post({ ...lookup, receiptToken: newer }).ok, true);
  assert.equal(post(lookup).ok, true);
  note.trackingRecovery.expiresAt = Date.now() - 1;
  assert.equal(post({ ...lookup, receiptToken: newer }).code, "TRACKING_ACCESS_REQUIRED");
  assert.equal(post({ action: "uploadReceipt", id: order.id, receiptToken: newer }).code, "TRACKING_ACCESS_REQUIRED");

  const legacy = { action: "recoverTracking", id: legacyId, email: "otro@example.test" };
  post(legacy);
  procesarRecuperacionesSeguimiento();
  const legacyAccess = mail[2][2].match(/#comprobante=([a-f0-9]{32})/)[1];
  assert.equal(post({ action: "lookupTracking", id: legacyId, receiptToken: legacyAccess }).ok, true);
  assert.equal(post({ action: "uploadReceipt", id: legacyId, receiptToken: legacyAccess }).code, "INVALID_RECEIPT_LINK");
  assert.equal(legacyNote.receiptTokenHash, undefined);

  const cappedDay = Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, "yyyy-MM-dd");
  props.setProperty(TRACKING_RECOVERY.LIMIT_KEY, JSON.stringify({ day: cappedDay, total: TRACKING_RECOVERY.MAX_PER_DAY }));
  post({ action: "recoverTracking", id: otherId, email: "otro@example.test" });
  procesarRecuperacionesSeguimiento();
  assert.equal(mail.length, 3);
  assert.equal(otherNote.trackingRecovery, undefined);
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

  // Las notificaciones operativas se concentran en un correo sin datos de clientes.
  const mailBeforeDigest = mail.length;
  const digestRows = [
    [order.id, new Date(), STATUSES[0]],
    [otherId, new Date(), STATUSES[0]],
    [legacyId, new Date(), STATUSES[1]]
  ];
  const digestSheet = {
    getParent: () => ({ ...book, getUrl: () => "https://docs.google.com/spreadsheets/d/qa/edit" }),
    getLastRow: () => 4, getSheetId: () => 42,
    getRange: (_, column) => ({ getValues: () => column === COLUMN.ID ? digestRows : [[""], ["archivo"], [""]] })
  };
  getSheet_ = () => digestSheet;
  enviarResumenOperativo();
  enviarResumenOperativo();
  assert.equal(mail.length, mailBeforeDigest + 1);
  const digest = mail.at(-1);
  assert.equal(digest[0], OPERATIONS_DIGEST_EMAIL);
  assert.ok(digest[2].includes("Comprobantes por revisar: 1") && digest[2].includes("Pagos confirmados pendientes de envío: 1"));
  assert.ok(!digest[2].includes(order.id) && !digest[2].includes(order.senderEmail));
  const ccOrder = { ...order, recipientEmail: "destinatario@example.test" };
  sendPendingEmails_(digestSheet, 2, ccOrder, note);
  assert.equal(mail.at(-1)[0], order.senderEmail);
  assert.equal(mail.at(-1)[3].cc, undefined);
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, makeSheet([SETTINGS_HEADERS, ["CORREO_OPERACIONES", "", "", "operaciones@example.test", "NO"],
    ["COPIA_DESTINATARIO", "", "", "", "SI"]]));
  assert.equal(readNotificationSettings_(book).operatorEmail, "");
  sendPendingEmails_(digestSheet, 2, ccOrder, {});
  assert.equal(mail.at(-1)[3].cc, ccOrder.recipientEmail);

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
console.log("Versión, operación, seguimiento, recuperación y resumen de correo correctos.");
