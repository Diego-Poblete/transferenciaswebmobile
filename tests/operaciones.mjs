import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const backend = read("Code.gs");
const frontend = read("app.js");
const auth = read("auth.js");
{
  const prepareAvisos = new Function("$input", read("scripts/n8n-avisos-operador.js"));
  const body = {
    event: "SOLICITUD_CREADA", id: "TRF-20261211-0001",
    cliente: { whatsapp: "15550001000", nombre: "No incluir este dato" },
    operador: { whatsapp: "15550001001", avisos: ["15550001002", "15550001002", "15550001001", "15550001000", "invalid"] },
    operacion: { trackingUrl: "privado" }
  };
  const execute = (payload) => prepareAvisos({ first: () => ({ json: { body: payload } }) });
  assert.deepEqual(execute(body), ["15550001002", "15550001000"].map((number) => ({
    json: { number, text: "Transferencias Express · Nueva solicitud TRF-20261211-0001" }
  })));
  assert.deepEqual(execute({ ...body, operador: { whatsapp: body.operador.whatsapp } }), []);
}
{
  const flow = JSON.parse(read("scripts/n8n-resenas.json"));
  const [trigger, prepare, send, confirm] = flow.nodes;
  assert.equal(trigger.parameters.authentication, "headerAuth");
  assert.equal(send.parameters.genericAuthType, "httpHeaderAuth");
  assert.equal(flow.settings.saveDataSuccessExecution, "none");
  const render = new Function("$input", prepare.parameters.jsCode);
  const body = { event: "INVITACION_RESENA", whatsapp: "15550001000", invitation: "a".repeat(32) };
  const execute = (role) => render({ first: () => ({ json: { body: { ...body, role } } }) })[0].json;
  assert.throws(() => execute("operator"));
  for (const role of ["sender", "recipient"]) {
    const { text, number } = execute(role);
    assert.equal(number, body.whatsapp);
    assert.ok(text.includes(role === "sender" ? "enviar dinero" : "recibir dinero"));
    assert.ok(text.includes("anónima") && text.includes("#resena=" + body.invitation));
    assert.ok(!text.includes(number));
  }
  const ack = new Function("$input", confirm.parameters.jsCode);
  assert.throws(() => ack({ first: () => ({ json: {} }) }));
  assert.equal(ack({ first: () => ({ json: { key: { id: "test" } } }) })[0].json.accepted, true);
}
// El correo puede abrirse en otra pestaña del mismo navegador.
{
  const createStorage = () => {
    const values = new Map();
    return {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key)
    };
  };
  const localStorage = createStorage();
  const adapter = auth.slice(auth.indexOf("  const RECOVERY_PKCE_KEY"), auth.indexOf("  async function connect()"));
  const makeTab = () => vm.runInNewContext(adapter + "\ntabStorage()", {
    localStorage, window: { sessionStorage: createStorage() }
  });
  const first = makeTab();
  const second = makeTab();
  const verifierKey = "sb-test-code-verifier";
  const flowKey = "sb-test-flow-0123456789abcdef0123456789abcdef-code-verifier";
  const recoveryVerifier = JSON.stringify("verifier-qa/recovery");
  first.setItem("sb-test-auth-token", JSON.stringify("test-session"));
  first.setItem(verifierKey, JSON.stringify("oauth-verifier"));
  assert.equal(second.getItem(verifierKey), null);
  first.setItem(flowKey, recoveryVerifier);
  first.setItem(verifierKey, recoveryVerifier);
  assert.equal(second.getItem(flowKey), recoveryVerifier);
  assert.equal(second.getItem(verifierKey), recoveryVerifier);
  assert.equal(second.getItem("sb-test-auth-token"), null);
  second.removeItem(flowKey);
  assert.equal(second.getItem(verifierKey), null);
}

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
  if (!["yyyy-MM-dd HH", "yyyy-MM-dd HH:mm", "dd/MM/yyyy HH:mm Z"].includes(pattern)) return "2026-11-28";
  const { year, month, day, hour, minute, timeZoneName } = localDateParts(date, timeZone);
  if (pattern === "yyyy-MM-dd HH:mm") return `${year}-${month}-${day} ${hour}:${minute}`;
  return pattern === "yyyy-MM-dd HH" ? `${year}-${month}-${day} ${hour}` :
    `${day}/${month}/${year} ${hour}:${minute} ${timeZoneName.slice(3).replace(":", "")}`;
};
const parsePilotDate = (date, timeZone) => {
  const [day, time] = date.split(" ");
  const midday = new Date(`${day}T12:00:00Z`);
  const offset = localDateParts(midday, timeZone).timeZoneName.slice(3);
  return new Date(`${day}T${time.padStart(5, "0")}:00${offset}`);
};
const context = vm.createContext({ assert, URL, webRelease, sha256, hmac, formatPilotDate, parsePilotDate,
  console: { warn() {}, info() {} } });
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
  const seededRows = [ruleRows[0], ...PAYMENT_ACCOUNT_EXAMPLES.map((row) =>
    row.map((value, index) => index === 1 ? "SI" : value).concat(""))];
  for (const total of [99.99, 100, 100.01, 226]) {
    assert.equal(selectPaymentAccount_(makeSheet(seededRows), "USD", total, total, DEFAULT_PAYMENT_METHOD), null);
    const match = selectPaymentAccount_(makeSheet(ruleRows), "USD", total, total, DEFAULT_PAYMENT_METHOD);
    assert.equal(match.account.id, total < 100 ? "BAJO" : "ALTO");
    assert.equal(selectPaymentAccount_(makeSheet(ruleRows), "USD", total, total, "Zelle"), null);
  }
  const sampleSheet = makeSheet([ruleRows[0], ...PAYMENT_ACCOUNT_EXAMPLES.map((row, index) => [
    row[0], index < 2 ? "SI" : "NO", ...row.slice(2), ""
  ])]);
  for (const [total, expected] of [[0, "CTA-01"], [99.99, "CTA-01"], [100, "CTA-02"], [100.01, "CTA-02"], [200, "CTA-02"]]) {
    assert.equal(selectPaymentAccount_(sampleSheet, "USD", total, total, DEFAULT_PAYMENT_METHOD), null);
    const { account } = selectPaymentAccount_(sampleSheet, "USD", total, total, DEFAULT_PAYMENT_METHOD, "muestra");
    assert.equal(account.id, expected);
    assert.match(account.alias, /^PRUEBA/);
    assert.match(account.instructions, /No realices pagos/);
    assert.equal(account.email, "");
  }
  assert.equal(selectPaymentAccount_(sampleSheet, "USD", 100, 100, "Zelle", "muestra"), null);
  assert.equal(selectPaymentAccount_(makeSheet(ruleRows), "USD", 100, 100, DEFAULT_PAYMENT_METHOD, "muestra"), null);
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
  SpreadsheetApp.DataValidationCriteria = { VALUE_IN_RANGE: "VALUE_IN_RANGE" };
  const operatorRange = { getSheet: () => ({ getName: () => CONFIG.OPERATORS_SHEET_NAME }), getColumn: () => 3 };
  const badOperatorRule = { getCriteriaType: () => "VALUE_IN_RANGE", getCriteriaValues: () => [operatorRange] };
  const preservedRule = { getCriteriaType: () => "NUMBER_GREATER", getCriteriaValues: () => [0] };
  const operatorRules = [[badOperatorRule, preservedRule, null, null, null, null, null, null],
    [null, null, badOperatorRule, null, null, null, null, null]];
  let assignedDropdown = null;
  let repairedRules = null;
  SpreadsheetApp.newDataValidation = () => ({ requireValueInRange() { return this; },
    setAllowInvalid() { return this; }, build: () => badOperatorRule });
  const assignmentSheet = { getMaxRows: () => 3, getRange: (_, column) => column === ORDER_RECEIPT_COLUMN + 1
    ? { setDataValidation: (rule) => { assignedDropdown = rule; } }
    : { getDataValidations: () => operatorRules, setDataValidations: (rules) => { repairedRules = rules; } } };
  prepareOperatorAssignment_(assignmentSheet, { getRange: () => operatorRange });
  assert.equal(assignedDropdown, badOperatorRule);
  assert.equal(repairedRules[0][0], null);
  assert.equal(repairedRules[0][1], preservedRule);
  assert.equal(repairedRules[1][2], null);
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
    recipientDocument: "DOC-PRIVADO", accountNumber: "000010001", senderPhone: "+56900000000",
    originCountry: "Chile", accountType: "Cuenta Corriente"
  };
  const inputOrder = { ...order, originCountry: "CL", destinationCountry: "VE",
    quoteDay: "2026-12-12", rate: 1, senderDocument: "DOC-DEMO" };
  assert.equal(validateOrder_(inputOrder).recipientPhone, "");
  const contact = { ...inputOrder, recipientPhone: "+15550001000" };
  assert.throws(() => validateOrder_(contact));
  assert.throws(() => validateOrder_({ ...contact, recipientReviewConsent: "true" }));
  assert.throws(() => validateOrder_({ ...contact, recipientReviewConsent: true, recipientPhone: "123" }));
  assert.equal(validateOrder_({ ...contact, recipientReviewConsent: true }).recipientPhone, contact.recipientPhone);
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
  assert.equal(publicOrder_({ ...order, finalAmount: "" }, note, true).status, STATUSES[2]);
  assert.equal(publicOrder_({ ...order, finalAmount: "" }, note, true).voucherDisponible, undefined);
  assert.equal(rateText_({ ...order, rate: 1078.269999999999982 }), "1 CLP = 1.078,27 VES");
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

  // El permiso del destinatario solo autoriza opinar, nunca consultar el envío.
  {
    const rows = [REVIEWS.HEADERS];
    const reviews = makeSheet(rows);
    const range = reviews.getRange;
    reviews.getMaxRows = () => 1000;
    reviews.getRange = (row, column, height = 1, width = 1) => ({
      ...range(row, column, height, width),
      getFormulas: () => rows.slice(row - 1, row - 1 + height).map(() => Array(width).fill("")),
      setValues: ([data]) => { rows[row - 1] = data; }
    });
    sheets.set(REVIEWS.SHEET, reviews);
    const list = () => post({ action: "listReviews" }).reviews;
    const invite = { ...lookup, action: "inviteReview" };
    const sender = { ...lookup, action: "submitReview", comment: "Todo claro.", stars: 4, consent: false };
    assert.equal(list().length, 0);
    assert.equal(post({ ...sender, receiptToken: "" }).ok, false);
    assert.equal(post({ ...sender, receiptToken: "b".repeat(32) }).ok, false);
    order.status = STATUSES[1];
    assert.equal(post(invite).ok, false);
    assert.equal(post(sender).ok, false);
    order.status = STATUSES[2];
    note.samplePayment = true;
    assert.equal(post(sender).ok, false);
    delete note.samplePayment;
    for (const comment of [" ", "x".repeat(241), "=FORMULA()", order.id, "www.example.test", "+56 9 1234 5678", "a@example.test"]) {
      assert.equal(post({ ...sender, comment }).code, "INVALID_REVIEW");
    }
    assert.equal(post({ ...sender, consent: "SI" }).ok, false);
    assert.equal(post({ ...sender, stars: 0 }).ok, false);
    assert.equal(post({ ...sender, stars: 4.5 }).ok, false);
    assert.equal(post(sender).submitted, true);
    assert.equal(post(lookup).senderReviewed, true);
    assert.ok(!JSON.stringify(rows[1]).includes(order.id));
    assert.ok(!JSON.stringify(note).includes(rows[1][1]));
    // Simular corte después del append y antes de la última escritura de la nota.
    delete note.senderReviewed;
    note.senderReviewedPending = rows[1][1];
    assert.equal(post({ ...sender, consent: true }).submitted, true);
    assert.equal(rows.length, 2);
    assert.equal(rows[1][5], "NO");
    assert.equal(rows[1][6], "OCULTA");
    rows[1][6] = "PUBLICADA";
    assert.equal(list().length, 0);
    const { invitation } = post(invite);
    const recipient = { id: order.id, invitation, action: "checkReview" };
    assert.equal(post(recipient).submitted, false);
    assert.equal(post({ ...recipient, receiptToken: token }).ok, false);
    assert.equal(post({ ...recipient, action: "inviteReview" }).ok, false);
    assert.equal(post({ ...lookup, receiptToken: invitation }).ok, false);
    assert.equal(post({ ...recipient, id: otherId }).ok, false);
    const until = note.recipientInvite.expiresAt;
    note.recipientInvite.expiresAt = Date.now() - 1;
    assert.equal(post(recipient).ok, false);
    note.recipientInvite.expiresAt = until;
    const rating = { ...recipient, action: "submitReview", comment: "Me atendieron bien.", consent: true, stars: 3 };
    assert.equal(post(rating).submitted, true);
    assert.equal(post(rating).submitted, true);
    assert.equal(post(invite).ok, false);
    assert.equal(post(lookup).recipientReviewed, true);
    assert.equal(rows.length, 3);
    assert.equal(rows[2][6], "PENDIENTE");
    assert.equal(list().length, 0);
    rows[2][6] = "PUBLICADA";
    assert.deepEqual(list(), [{ role: "Destinatario", stars: 3, comment: rating.comment }]);
    rows[2][6] = "OCULTA";
    assert.equal(list().length, 0);
    const savedSheet = getSheet_;
    otherNote.reviewInvites = {};
    getSheet_ = () => ({ getParent: () => book, getLastRow: () => 3,
      getRange: () => ({ getNotes: () => [[JSON.stringify(note)], [JSON.stringify(otherNote)]] }) });
    for (const role of ["sender", "recipient"]) {
      const key = (role === "sender" ? "c" : "d").repeat(32);
      otherNote.reviewInvites[role] = { tokenHash: sha256Hex_(key), expiresAt: Date.now() + 60000 };
      const entry = { action: "submitReview", invitation: key, comment: "Muy claro.", stars: 5, consent: false };
      assert.equal(post(entry).submitted, true);
      assert.equal(post(entry).submitted, true);
      assert.equal(rows[rows.length - 1][2], role === "sender" ? "Remitente" : "Destinatario");
    }
    assert.equal(rows.length, 5);
    assert.ok(!JSON.stringify(rows).includes(otherId));
    getSheet_ = savedSheet;
    delete otherNote.reviewInvites;
    delete otherNote.senderReviewed;
    delete otherNote.recipientReviewed;
    sheets.delete(REVIEWS.SHEET);
  }

  const mail = [];
  const GmailApp = { sendEmail: (...message) => mail.push(message) };
  sendInitialTracking_(getSheet_(), 2, order, note, token);
  sendInitialTracking_(getSheet_(), 2, order, note, token);
  assert.equal(mail.length, 1);
  assert.equal(mail[0][0], order.senderEmail);
  assert.ok(mail[0][2].includes("#comprobante=" + token) && !mail[0][3].cc);
  assert.ok(mail[0][1].includes("Recibimos tu solicitud"));
  assert.ok(mail[0][2].includes("Hola, Remitente."));
  assert.ok(mail[0][2].includes("Total a pagar"));
  assert.ok(mail[0][2].includes("El destinatario recibe"));
  mail.length = 0;
  const operatorSheet = {
    getParent: () => ({ ...book, getUrl: () => "https://docs.google.com/spreadsheets/d/qa/edit" }),
    getSheetId: () => 42
  };
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, makeSheet([...feeRows,
    ["CORREO_OPERACIONES", "", "", "avisos@example.test", "SI"]]));
  const getSheetBeforeMailTest = getSheet_;
  getSheet_ = () => operatorSheet;
  probarCorreoOperativo();
  getSheet_ = getSheetBeforeMailTest;
  assert.equal(mail.length, 1);
  assert.equal(mail[0][0], "avisos@example.test");
  assert.ok(mail[0][1].includes("Prueba de avisos"));
  mail.length = 0;
  sendOperatorRegistration_(operatorSheet, 2, order, note);
  sendOperatorRegistration_(operatorSheet, 2, order, note);
  assert.equal(mail.length, 1);
  assert.equal(mail[0][0], "avisos@example.test");
  assert.ok(mail[0][1].includes(order.id));
  assert.ok(mail[0][2].includes("range=A2") && mail[0][2].includes("wa.me/56900000000"));
  assert.ok(!mail[0][2].includes("#comprobante=" + token));
  assert.ok(note.operatorRegistrationSent);
  mail.length = 0;
  sendEmail_("pruebas@example.test", "Solicitud recibida", "Solicitud", "Mensaje de prueba", [],
    { label: "Ver solicitud", url: trackingUrl_(order.id), color: "#4338ca" });
  assert.ok(mail[0][1].startsWith("[PRUEBA · NO REAL]"));
  assert.ok(mail[0][2].includes("NO ES UNA TRANSFERENCIA REAL"));
  assert.ok(mail[0][3].htmlBody.includes("NO ES UNA TRANSFERENCIA REAL"));
  const pilotWhatsapp = whatsAppLinks_(order).map((link) => new URL(link).searchParams.get("text"));
  assert.ok(pilotWhatsapp.every((message) => message.startsWith("🧪 *PRUEBA · NO ES UNA TRANSFERENCIA REAL*")));
  assert.ok(pilotWhatsapp[0].includes("Hola Remitente, recibimos tu solicitud."));
  assert.ok(pilotWhatsapp[1].includes("¡Hola Remitente!"));
  props.setProperty(CONFIG.OFFICIAL_FROM_PROPERTY, "2026-12-11T00:00:00Z");
  mail.length = 0;
  sendInitialTracking_(getSheet_(), 2, order, {}, token);
  assert.match(mail[0][1], /^Recibimos tu solicitud/);
  assert.ok(!mail[0][2].includes("NO ES UNA TRANSFERENCIA REAL") && !mail[0][3].htmlBody.includes("NO ES UNA TRANSFERENCIA REAL"));
  assert.ok(mail[0][2].includes("Total a pagar") && mail[0][2].includes("#comprobante=" + token));
  props.deleteProperty(CONFIG.OFFICIAL_FROM_PROPERTY);
  mail.length = 0;
  const failedNote = {};
  const originalSend = GmailApp.sendEmail;
  GmailApp.sendEmail = () => { throw new Error("Cuota de prueba"); };
  sendOperatorRegistration_(operatorSheet, 3, { ...order, id: otherId }, failedNote);
  assert.equal(failedNote.operatorRegistrationSent, undefined);
  assert.ok(events.some((row) => row[5] === "MAIL_OPERATOR_ERROR"));
  GmailApp.sendEmail = originalSend;
  sendOperatorRegistration_(operatorSheet, 3, { ...order, id: otherId }, failedNote);
  assert.equal(mail.length, 1);
  assert.ok(failedNote.operatorRegistrationSent);
  mail.length = 0;
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, makeSheet(feeRows));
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
    getRange: (_, column) => ({ getValues: () => column === COLUMN.ID ? digestRows : [["", ""], ["", "archivo"], ["", ""]] })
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
  const noFinalNote = {};
  const mailCountBeforeNoFinal = mail.length;
  sendPendingEmails_(digestSheet, 2, { ...ccOrder, finalAmount: "" }, noFinalNote);
  assert.equal(mail.length, mailCountBeforeNoFinal + 1);
  assert.ok(mail.at(-1)[2].includes("El voucher quedará disponible"));
  assert.ok(noFinalNote.clientCompleted);
  sheets.set(CONFIG.SETTINGS_SHEET_NAME, makeSheet([SETTINGS_HEADERS, ["CORREO_OPERACIONES", "", "", "operaciones@example.test", "NO"],
    ["COPIA_DESTINATARIO", "", "", "", "SI"]]));
  assert.equal(readNotificationSettings_(book).operatorEmail, "");
  assert.equal(readNotificationSettings_(book).operatorMailEnabled, false);
  const mailBeforeDisabled = mail.length;
  sendOperatorRegistration_(operatorSheet, 3, { ...order, id: otherId }, {});
  assert.equal(mail.length, mailBeforeDisabled);
  sendPendingEmails_(digestSheet, 2, ccOrder, { completedAt: note.completedAt });
  assert.equal(mail.at(-2)[3].cc, ccOrder.recipientEmail);
  assert.ok(!mail.at(-2)[2].includes("#comprobante="));
  assert.equal(mail.at(-1)[3].cc, undefined);
  assert.ok(mail.at(-1)[2].includes("#comprobante="));
  const readyNote = { completedAt: note.completedAt, clientCompleted: noFinalNote.clientCompleted };
  const beforeVoucher = mail.length;
  sendPendingEmails_(digestSheet, 2, ccOrder, readyNote);
  sendPendingEmails_(digestSheet, 2, ccOrder, readyNote);
  assert.equal(mail.length, beforeVoucher + 1);
  assert.ok(readyNote.clientVoucherReady);
  const voucherToken = /#comprobante=([a-f0-9]{32})/.exec(mail.at(-1)[2])[1];
  assert.equal(hasTrackingAccess_(readyNote, voucherToken), true);
  readyNote.completedTracking.expiresAt = Date.now() - 1;
  assert.equal(hasTrackingAccess_(readyNote, voucherToken), false);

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
  delete note.paymentConfirmedAt;
  onEditInstallable(closing);
  assert.ok(note.completedAt);
  assert.deepEqual(settlementEvents.map(([column]) => column), ["note", COLUMN.FINAL_WHATSAPP, "mail"]);
  assert.equal(publicOrder_(order, note, true).status, STATUSES[2]);
  assert.equal(voucherReady_(order, note), false);
  order.finalAmount = 98000;
  onEditInstallable(closing);
  assert.equal(voucherReady_(order, note), true);
  assert.equal(settlementEvents[3][0], COLUMN.FINAL_WHATSAPP);
  assert.ok(settlementEvents[3][1].includes("98.000,00 VES"));
  assert.equal(settlementEvents[4][0], "mail");
  const amountEdit = { range: { ...closing.range, getColumn: () => COLUMN.FINAL_AMOUNT,
    getLastColumn: () => COLUMN.FINAL_AMOUNT } };
  onEditInstallable(amountEdit);
  assert.equal(settlementEvents[5][0], COLUMN.FINAL_WHATSAPP);
  assert.deepEqual(settlementEvents.slice(5).map(([column]) => column), [COLUMN.FINAL_WHATSAPP, "mail"]);

  // El aviso se encola tras guardar y el activador lo entrega sin bloquear el registro.
  const webhookId = "TRF-20261128-4567";
  const webhookOrder = { ...order, id: webhookId, status: STATUSES[0], senderPhone: "+56912345678",
    senderName: "Cliente de prueba", originAmount: 100000, totalDue: 102000, destinationAmount: 95.5,
    destinationCurrency: "USD" };
  let webhookNote = { whatsappNotification: { status: "pending", token, attempts: 0, retryAt: 0 },
    depositAccount: { id: "CTA-REAL", alias: "Cuenta de prueba", bank: "Banco de prueba",
      accountType: "Cuenta corriente", accountNumber: "12345", holder: "Titular de prueba",
      document: "DOC-PRUEBA", email: "prueba@example.test", instructions: "Indicar TRF" } };
  const webhookPayload = buildN8nNotification_(webhookOrder, webhookNote);
  assert.equal(JSON.stringify(Object.keys(webhookPayload)), JSON.stringify(["event", "id", "cliente", "operador", "operacion"]));
  assert.equal(webhookPayload.event, "SOLICITUD_CREADA");
  assert.equal(webhookPayload.cliente.whatsapp, "56912345678");
  assert.equal(webhookPayload.operador.whatsapp, "584147735640");
  assert.equal(webhookPayload.operacion.montoEnvio, "100.000 CLP");
  assert.equal(webhookPayload.operacion.montoRecibe, "95,50 USD");
  assert.equal(webhookPayload.operacion.totalDepositar, "102.000 CLP");
  assert.ok(webhookPayload.operacion.cuentaPago.includes("Número de cuenta o dato: 12345"));
  assert.equal(webhookPayload.operacion.trackingUrl,
    "https://transferenciaswebmobile.pages.dev/?id=" + webhookId + "#comprobante=" + token);
  assert.equal(buildN8nNotification_(webhookOrder, { whatsappNotification: { token } }).operacion.cuentaPago, "");

  const alertOrder = { ...webhookOrder, originCurrency: "USD", destinationCurrency: "VES", originBank: "Zelle", totalDue: 100 };
  sheets.set(WHATSAPP_ALERT_SHEET, makeSheet([WHATSAPP_ALERT_HEADERS,
    ["SI", 99, "General", "15550001003", "TODAS", "", "", "MONEDA_ORIGEN", "", ""],
    ["SI", 1, "Operador", N8N_NOTIFICATION.OPERATOR_WHATSAPP, "", "", "", "", "", ""],
    ["SI", 2, "Cliente también recibe el aviso", alertOrder.senderPhone, "USD", "VES", "Zelle", "USD_EQUIV", 100, 200],
    ["NO", 1, "Inactivo", "15550001004", "", "", "", "", "", ""],
    ["SI", 2, "Turno A", "+1 (555) 000-1001", "USD", "VES", "Zelle", "USD_EQUIV", 100, 200],
    ["SI", 2, "Turno B", "15550001002", "USD", "VES", "Zelle", "MONEDA_ORIGEN", 100, 100],
    ["SI", 2, "Duplicado", "15550001001", "USD", "VES", "", "USD_EQUIV", 100, ""]
  ]));
  const alerts = selectWhatsAppAlertDestinations_(book, alertOrder, 100);
  assert.deepEqual(alerts, ["56912345678", "15550001001", "15550001002"]);
  assert.deepEqual(selectWhatsAppAlertDestinations_(book, { ...alertOrder, totalDue: 99.99 }, 99.99), ["15550001003"]);
  assert.deepEqual(selectWhatsAppAlertDestinations_(book, { ...alertOrder, destinationCurrency: "CLP" }, 100), ["15550001003"]);
  assert.deepEqual(buildN8nNotification_(alertOrder, { whatsappNotification: { token, alertDestinations: alerts } }).operador.avisos,
    alerts);
  sheets.set(WHATSAPP_ALERT_SHEET, makeSheet([[...WHATSAPP_ALERT_HEADERS, ...WHATSAPP_SHIFT_HEADERS],
    ["SI", 1, "Oficina", "15550001001", "", "", "", "", "", "", "LUN,MAR,MIÉ,JUE,VIE", "09:00", "18:00"],
    ["SI", 2, "Noche viernes", "15550001002", "", "", "", "", "", "", "VIE", "22:00", "06:00"],
    ["SI", 99, "Respaldo", "15550001003", "", "", "", "", "", "", "", "", ""]
  ]));
  const destinationsAt = (date) => selectWhatsAppAlertDestinations_(book, { ...alertOrder, date: new Date(date) }, 100);
  assert.deepEqual(destinationsAt("2026-12-11T12:59:00Z"), ["15550001003"]);
  assert.deepEqual(destinationsAt("2026-12-11T13:00:00Z"), ["15550001001"]);
  assert.deepEqual(destinationsAt("2026-12-11T21:59:00Z"), ["15550001001"]);
  assert.deepEqual(destinationsAt("2026-12-11T22:00:00Z"), ["15550001003"]);
  assert.deepEqual(destinationsAt("2026-12-12T09:59:00Z"), ["15550001002"]);
  assert.deepEqual(destinationsAt("2026-12-12T10:00:00Z"), ["15550001003"]);
  assert.deepEqual(destinationsAt("2026-12-13T15:00:00Z"), ["15550001003"]);
  assert.equal(matchesWhatsAppShift_(["VIE", "09:00", ""], "2026-12-11 10:00"), false);
  assert.equal(matchesWhatsAppShift_(["VIE", "12:00", "12:00"], "2026-12-11 12:00"), false);

  const sampleAccount = selectPaymentAccount_(sampleSheet, "USD", 100, 100, DEFAULT_PAYMENT_METHOD, "muestra").account;
  const sampleNote = { ...webhookNote, samplePayment: true, depositAccount: sampleAccount };
  assert.equal(publicOrder_(webhookOrder, sampleNote, true).pruebaPago, true);
  const sampleMessage = buildN8nNotification_(webhookOrder, sampleNote).operacion.cuentaPago;
  assert.ok(sampleMessage.startsWith(SAMPLE_PAYMENT_WARNING));
  assert.ok(sampleMessage.includes("ID de regla: CTA-02"));
  assert.ok(sampleMessage.includes(sampleAccount.accountNumber));
  assert.equal(voucherReady_({ ...webhookOrder, status: STATUSES[2], finalAmount: 100 },
    { ...sampleNote, completedAt: new Date().toISOString() }), false);

  const webhookCalls = [];
  let webhookStatus = 200;
  const UrlFetchApp = { fetch: (url, options) => {
    webhookCalls.push({ url, options });
    return { getResponseCode: () => webhookStatus };
  } };
  const webhookIncidents = [];
  saveServerIncident_ = (_, code) => webhookIncidents.push(code);
  props.setProperty("N8N_WEBHOOK_URL", "https://n8n.example.test/webhook/transferencias-solicitud");
  props.setProperty("N8N_WEBHOOK_SECRET", "secreto-solo-en-propiedades");
  const ScriptApp = { getProjectTriggers: () => [{ getHandlerFunction: () => "procesarNotificacionesWhatsapp" }] };
  assert.equal(diagnosticarWhatsApp().listoParaEnviar, true);
  props.setProperty("N8N_WEBHOOK_URL", "https://n8n.example.test/webhook/transferencias-solicitud/");
  assert.equal(n8nConfiguration_().url, "https://n8n.example.test/webhook/transferencias-solicitud");
  props.setProperty("N8N_WEBHOOK_URL", "[https://n8n.example.test/webhook/transferencias-solicitud](https://n8n.example.test/webhook/transferencias-solicitud)");
  assert.equal(diagnosticarWhatsApp().urlPareceCopiadaComoEnlace, true);
  assert.equal(diagnosticarWhatsApp().listoParaEnviar, false);
  props.setProperty("N8N_WEBHOOK_URL", "https://n8n.example.test/webhook/transferencias-solicitud");
  let webhookDate = new Date("2026-12-03T20:00:00Z");
  const notificationSheet = {
    getLastRow: () => 2, getParent: () => book,
    getRange: (_, column) => ({ getValues: () => column === COLUMN.DATE ? [[webhookDate]] : [[webhookId]],
      getNotes: () => [[JSON.stringify(webhookNote)]] })
  };
  getSheet_ = () => notificationSheet;
  readOrder_ = () => webhookOrder;
  saveNote_ = (_, __, saved) => { webhookNote = saved; };
  procesarNotificacionesWhatsapp();
  assert.equal(webhookCalls.length, 0);
  assert.equal(webhookNote.whatsappNotification.status, "skipped");
  assert.equal(webhookNote.whatsappNotification.reason, "PRE_CUTOVER");
  assert.equal(webhookNote.whatsappNotification.token, undefined);
  webhookDate = new Date("2026-12-04T12:00:00Z");
  webhookNote = { ...webhookNote,
    whatsappNotification: { status: "pending", token, attempts: 0, retryAt: 0 } };
  procesarNotificacionesWhatsapp();
  assert.equal(webhookCalls.length, 1);
  assert.equal(webhookCalls[0].options.method, "post");
  assert.equal(webhookCalls[0].options.headers["Content-Type"], "application/json");
  assert.equal(webhookCalls[0].options.headers["x-webhook-secret"], "secreto-solo-en-propiedades");
  assert.equal(webhookCalls[0].options.timeoutSeconds, 8);
  assert.equal(webhookCalls[0].options.followRedirects, false);
  assert.equal(webhookCalls[0].options.payload, JSON.stringify(webhookPayload));
  assert.equal(webhookNote.whatsappNotification.status, "accepted");
  assert.equal(webhookNote.whatsappNotification.token, undefined);
  procesarNotificacionesWhatsapp();
  assert.equal(webhookCalls.length, 1);

  webhookNote = { whatsappNotification: { status: "pending", token, attempts: 0, retryAt: 0 } };
  webhookStatus = 503;
  procesarNotificacionesWhatsapp();
  assert.equal(webhookNote.whatsappNotification.status, "pending");
  assert.equal(webhookNote.whatsappNotification.attempts, 1);
  assert.ok(webhookNote.whatsappNotification.retryAt > Date.now());
  assert.ok(webhookIncidents.includes("N8N_WEBHOOK_HTTP_ERROR"));
  procesarNotificacionesWhatsapp();
  assert.equal(webhookCalls.length, 2);
  webhookNote.whatsappNotification.retryAt = 0;
  UrlFetchApp.fetch = (url, options) => {
    webhookCalls.push({ url, options });
    throw new Error("Request timed out");
  };
  procesarNotificacionesWhatsapp();
  assert.equal(webhookNote.whatsappNotification.attempts, 2);
  assert.ok(webhookIncidents.includes("N8N_WEBHOOK_TIMEOUT"));
  props.deleteProperty("N8N_WEBHOOK_SECRET");
  webhookNote.whatsappNotification.retryAt = 0;
  procesarNotificacionesWhatsapp();
  assert.equal(webhookCalls.length, 3);
  assert.ok(webhookIncidents.includes("N8N_CONFIG_ERROR"));

  // La invitación solo se genera en el cierre de operaciones nuevas y oficiales.
  props.setProperty("N8N_WEBHOOK_SECRET", "clave-simulada");
  props.setProperty("N8N_REVIEWS_WEBHOOK_URL", "https://otro.example.test/webhook/transferencias-resenas");
  props.setProperty(CONFIG.OFFICIAL_FROM_PROPERTY, "2026-01-01T00:00:00Z");
  assert.equal(reviewWebhook_(), null);
  props.setProperty("N8N_REVIEWS_WEBHOOK_URL", "https://n8n.example.test/webhook/transferencias-resenas");
  assert.equal(diagnosticarWhatsApp().resenasConfiguradas, true);
  let serial = 0;
  Utilities.getUuid = () => String(++serial).padStart(32, "0");
  webhookNote = { reviewOutreach: { recipientPhone: "+15550001000" } };
  findRow_ = (_, id) => id === webhookId ? 2 : 0;
  readNote_ = () => webhookNote;
  const invitations = [];
  UrlFetchApp.fetch = (url, options) => {
    assert.equal(url, props.getProperty("N8N_REVIEWS_WEBHOOK_URL"));
    assert.equal(options.headers["x-webhook-secret"], "clave-simulada");
    const body = JSON.parse(options.payload);
    invitations.push(body);
    assert.deepEqual(Object.keys(body).sort(), ["event", "invitation", "role", "whatsapp"]);
    if (body.role === "recipient") throw new Error("timeout");
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ accepted: true }) };
  };
  webhookOrder.status = STATUSES[1];
  onEditInstallable(closing);
  procesarNotificacionesWhatsapp();
  assert.equal(invitations.length, 0);
  webhookOrder.status = STATUSES[2];
  onEditInstallable(closing);
  procesarNotificacionesWhatsapp();
  onEditInstallable(closing);
  procesarNotificacionesWhatsapp();
  assert.equal(invitations.length, 2);
  assert.equal(invitations[0].whatsapp, "56912345678");
  assert.equal(invitations[1].whatsapp, "15550001000");
  assert.equal(webhookNote.reviewOutreach.sender, "accepted");
  assert.equal(webhookNote.reviewOutreach.recipient, "check");
  assert.equal(webhookNote.reviewOutreach.recipientPhone, undefined);
  for (const { role, invitation } of invitations) {
    const req = { action: "checkReview", invitation };
    assert.equal(post(req).role, role === "sender" ? "Remitente" : "Destinatario");
    assert.equal(post({ ...req, action: "inviteReview" }).ok, false);
    assert.equal(post({ ...req, receiptToken: invitation }).ok, false);
    assert.equal(hasTrackingAccess_(webhookNote, invitation), false);
    webhookNote.reviewInvites[role].expiresAt = Date.now() - 1;
    assert.equal(post(req).ok, false);
  }
  webhookOrder.status = STATUSES[1];
  onEditInstallable(closing);
  assert.equal(webhookNote.reviewInvites, undefined);
  webhookOrder.status = STATUSES[2];
  onEditInstallable(closing);
  procesarNotificacionesWhatsapp();
  assert.equal(invitations.length, 2);

`, { filename: "Code.gs" }).runInContext(context);
console.log("Versión, operación, seguimiento, recuperación, correo y webhook n8n correctos.");
