"use strict";

const WEB_RELEASE = "2026.12.18.1";
const CONFIG = Object.freeze({
  GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbwwUuyh3W1oryo8MGmNLtBhSjjQXbU8twZYCT6eiBGrwu1i8ncnK8f_EQ0EcrV8qNZMuQ/exec",
  GA_MEASUREMENT_ID: "",
  OPERATOR_WHATSAPP: "584147735640",
  SPREAD_PERCENT: 0,
  TIME_ZONE: "America/Santiago",
  RATE_URL: "https://open.er-api.com/v6/latest/",
  PHONE_COUNTRY_URL: "https://api.country.is/",
  FALLBACK_RATES_USD: Object.freeze({ USD: 1, CLP: 1039, VES: 926, COP: 3577, PEN: 3.47, BRL: 5.77 }),
  MAX_AMOUNT: 1e12
});

const COUNTRIES = Object.freeze({
  CL: { name: "Chile", flag: "🇨🇱", currency: "CLP", prefix: "+56", decimals: 0, phoneLengths: [9] },
  US: { name: "Estados Unidos", flag: "🇺🇸", currency: "USD", prefix: "+1", decimals: 2, phoneLengths: [10] },
  VE: { name: "Venezuela", flag: "🇻🇪", currency: "VES", prefix: "+58", decimals: 2, phoneLengths: [10] },
  CO: { name: "Colombia", flag: "🇨🇴", currency: "COP", prefix: "+57", decimals: 2, phoneLengths: [10] },
  PE: { name: "Perú", flag: "🇵🇪", currency: "PEN", prefix: "+51", decimals: 2, phoneLengths: [9] },
  BR: { name: "Brasil", flag: "🇧🇷", currency: "BRL", prefix: "+55", decimals: 2, phoneLengths: [10, 11] }
});

const STAGES = [
  {
    status: "1 - Solicitud recibida",
    legacy: "1 - Solicitud OK",
    complete: "Tus datos fueron registrados. Nuestro operador te escribirá por WhatsApp en unos minutos para confirmar los datos y coordinar el pago."
  },
  {
    status: "2 - Pago confirmado",
    legacy: "2 - Pago OK",
    complete: "Verificamos tu transferencia de origen y preparamos el envío hacia la cuenta de destino.",
    current: "Estamos a la espera de confirmar el pago de origen.",
    pending: "Se activará cuando se registre la solicitud."
  },
  {
    status: "3 - Transferencia enviada",
    legacy: "3 - Transferencia OK",
    complete: "¡Listo! El dinero fue transferido al destinatario y te enviamos la confirmación a tu correo electrónico.",
    current: "Estamos preparando el envío hacia la cuenta de destino.",
    pending: "Se activará después de confirmar el pago."
  }
];

const TEST_RESULTS = Object.freeze({
  ASIGNADA: "Cuenta asignada",
  SIN_CUENTA: "Ninguna cuenta cumple",
  MEDIO_NO_OFRECIDO: "Medio no ofrecido para este origen",
  INVALID_REQUEST: "Solicitud rechazada por validación",
  ERROR_PRUEBA: "Error al evaluar el caso"
});
const PAYMENT_METHOD_EXAMPLES = Object.freeze({
  CL: [["cuentarut", "Transferencia desde CuentaRUT"]],
  US: [["zelle", "Zelle"], ["bofa", "Transferencia BofA"], ["ach", "ACH"], ["wire", "Wire doméstico"]],
  VE: [["pagomovil", "Pago Móvil"]],
  CO: [["breb", "Bre-B"], ["nequi", "Nequi"], ["daviplata", "DaviPlata"]],
  PE: [["cci", "Transferencia interbancaria (CCI)"], ["yape", "Yape"], ["plin", "Plin"]],
  BR: [["pix", "Pix"], ["ted", "Transferencia TED"]]
});
const TEST_METHODS = Object.freeze(Object.fromEntries([
  ["banco", "Transferencia bancaria"], ["otro", "Otro medio de pago"], ...Object.values(PAYMENT_METHOD_EXAMPLES).flat()
]));
const TEST_VALIDATION = Object.freeze({
  CUENTA_VE: "La cuenta debe tener 20 dígitos y comenzar con el código del banco.",
  PAGO_MOVIL_VE: "El teléfono asociado a Pago Móvil debe tener formato venezolano."
});
const pageParams = new URLSearchParams(window.location.search);
const previewMode = pageParams.has("preview");
const samplePaymentMode = !previewMode && pageParams.get("prueba_pago") === "1";
const testPreview = previewMode ? readTestPreview() : null;
const PREVIEW_SCREENS = {
  acceso: { label: "Inicio de sesión y modo invitado", access: true },
  remitente: { label: "Datos del remitente", step: 0 },
  cotizacion: { label: "Cotización", step: 1 },
  destinatario: { label: "Datos del destinatario", step: 2 },
  revision: { label: "Revisión de la solicitud", step: 2, review: true },
  "cuenta-pago": { label: "Datos para pagar", stage: 0 },
  "sin-cuenta": { label: "Pago sin cuenta asignada", stage: 0 },
  "enlace-publico": { label: "Recuperar enlace privado" },
  "comprobante-recibido": { label: "Comprobante en revisión", stage: 0 },
  "pago-confirmado": { label: "Pago confirmado", stage: 1 },
  "transferencia-enviada": { label: "Transferencia lista", stage: 2 },
  "resena-destinatario": { label: "Reseña de quien recibe", recipientReview: true },
  "error-seguimiento": { label: "Solicitud no encontrada" }
};
const PREVIEW_ID = "TRF-20000101-0000";
const PREVIEW_TOKEN = "0".repeat(32);
const PREVIEW_ACCOUNT = Object.freeze({
  id: "DEMO", alias: "Cuenta ficticia · Ejemplo de pantalla", bank: "Banco de ejemplo",
  accountType: "Cuenta corriente", accountNumber: "FICTICIO-GENERICO", holder: "Titular de ejemplo",
  document: "DOC-DEMO", email: "comprobantes@example.test",
  instructions: "La cuenta es ficticia. Úsala para verificar cómo se muestran y copian los datos."
});
const WIZARD_VIEWS = ["remitente", "cotizacion", "destinatario"];
const TRACKING_VIEWS = ["payment_pending", "payment_confirmed", "transfer_completed"];
const BANKS_VE = [
  ["0102", "Banco de Venezuela"], ["0104", "Venezolano de Crédito"], ["0105", "Mercantil"],
  ["0108", "Provincial"], ["0114", "Bancaribe"], ["0115", "Banco Exterior"], ["0128", "Banco Caroní"],
  ["0134", "Banesco"], ["0137", "Sofitasa"], ["0138", "Banco Plaza"], ["0146", "Bangente"],
  ["0151", "Banco Fondo Común"], ["0156", "100% Banco"], ["0157", "DelSur"], ["0163", "Banco del Tesoro"],
  ["0166", "Banco Agrícola de Venezuela"], ["0168", "Bancrecer"], ["0169", "R4"], ["0171", "Banco Activo"],
  ["0172", "Bancamiga"], ["0173", "Banco Internacional de Desarrollo"], ["0174", "Banplus"],
  ["0175", "Banco Digital de los Trabajadores"], ["0177", "BANFANB"], ["0178", "N58"],
  ["0191", "Banco Nacional de Crédito"], ["0601", "Instituto Municipal de Crédito Popular"]
];
const RECIPIENT_BANKS = Object.freeze({
  CL: ["BancoEstado", "Banco de Chile", "Banco Santander Chile", "Bci", "Scotiabank Chile", "Banco Itaú Chile", "Banco Falabella", "Banco BICE", "Banco Internacional", "Banco Ripley"],
  US: ["JPMorgan Chase", "Bank of America", "Wells Fargo", "Citibank", "U.S. Bank", "PNC Bank", "Capital One"],
  CO: ["Bancolombia", "Banco de Bogotá", "Davivienda", "BBVA Colombia", "Banco Caja Social", "Nu Colombia", "MOVii"],
  PE: ["BCP · Banco de Crédito del Perú", "BBVA Perú", "Interbank", "Scotiabank Perú", "Banco de la Nación", "BanBif", "Banco Falabella", "Mibanco"],
  BR: ["Banco do Brasil", "Caixa Econômica Federal", "Itaú Unibanco", "Bradesco", "Santander Brasil", "Banco Inter", "Nubank (Nu Pagamentos)"]
});
const CUSTOM_BANK = "custom";
const DEFAULT_ORIGIN_COUNTRY = "US";
const SERVICE_CHARGE_NOTE = "Incluye el cargo por servicio de transferencia.";
const DEFAULT_PAYMENT_METHOD = "Transferencia bancaria";
const PAYMENT_MOBILE_VE = "Pago Móvil";
const LAST_TRACKING_KEY = "transferencias-express:saved-tracking:v1";
const PHONE_COUNTRY_KEY = "transferencias-express:phone-country:v1";
const WIZARD_DRAFT_KEY = "transferencias-express:wizard-draft:v1";
const GUEST_SESSION_KEY = "guestMode";
const SAVED_PROFILE_KEY = "transferencias-express:saved-profile:v1";
const PROFILE_TTL = 30 * 86400000;
const PROFILE_TEXT_FIELDS = [
  "sender-name", "sender-nationality", "sender-email", "sender-phone", "recipient-name"
];
const DRAFT_FIELDS = [
  "sender-name", "sender-document", "sender-nationality", "sender-email", "sender-phone",
  "phone-country", "origin", "destination", "amount", "origin-bank", "payer-name", "payer-email",
  "reference", "recipient-name", "recipient-document", "recipient-bank", "recipient-bank-ve",
  "recipient-account", "recipient-email", "recipient-phone-country", "recipient-phone"
];
const DRAFT_ACCOUNT_GROUPS = ["account-type", "account-type-ve"];
const ID_PATTERN = /^TRF-\d{8}-\d{4}$/;
const RECEIPT_TOKEN_PATTERN = /^[a-f0-9]{32}$/;
const RECEIPT_MAX_BYTES = 3 * 1024 * 1024;
const RECEIPT_MIME_TYPES = Object.freeze({ jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", pdf: "application/pdf" });
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const reducedTransparency = window.matchMedia("(prefers-reduced-transparency: reduce)");
const EMAIL_PATTERN = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const WALLET_TYPE = "Pago Móvil / PIX / Billetera";
const $ = (id) => document.getElementById(id);
const integrationListeners = new Set();

function bindIntegration(id, event, listener) {
  $(id).addEventListener(event, listener);
  integrationListeners.add(id + ":" + event);
}

window.transferAuditBridge = Object.freeze({
  appsScriptUrl: CONFIG.GOOGLE_SCRIPT_URL,
  pilotToken: currentPilotToken,
  hasListener: (id, event) => integrationListeners.has(id + ":" + event)
});
const PILOT_SESSION_KEY = "transferencias-express:pilot-session:v1";
const PILOT_SESSION_PATTERN = /^(?:pm1\.\d{1,9}|pm2\.\d{8})\.[a-f0-9]{32}\.[a-f0-9]{64}$/;
const MAX_PILOT_SESSION_MS = 25 * 60 * 60 * 1000;
let pilotActive = false;
let pilotToken = "";
let pilotDeadline = 0;
let pilotTimer;
let pilotBusy = false;
let appStarted = false;
const wizard = $("wizard");
const panels = [...document.querySelectorAll(".wizard-panel")];
const stepMarkers = [...document.querySelectorAll(".step-marker")];
const timelineStatus = document.querySelector(".timeline-status");
const timeline = document.querySelector(".timeline-horizontal");
const timelineNodes = [...document.querySelectorAll(".timeline-step")];
const timelineConnectors = [...document.querySelectorAll(".timeline-connector")];
const nodeDetail = $("node-detail-popover");
const successBanner = $("success-banner");
const NODE_STATES = {
  complete: { text: "Completado OK ✓", badge: "badge-emerald" },
  current: { text: "En curso • Esperando avance", badge: "badge-amber is-waiting" },
  pending: { text: "Pendiente", badge: "badge-pending" }
};
const SVG_NS = "http://www.w3.org/2000/svg";
const FALLBACK_CHECK = `<svg xmlns="${SVG_NS}" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>`;
const currencyByCode = Object.fromEntries(Object.values(COUNTRIES).map((country) => [country.currency, country]));
const amountInput = $("amount");
const originSelect = $("origin");
const destinationSelect = $("destination");
const phoneCountrySelect = $("phone-country");
const dateParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: CONFIG.TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"
});
const rateFormat = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 15 });
const amountFormats = Object.fromEntries(Object.values(COUNTRIES).map(({ currency, decimals }) => [
  currency,
  new Intl.NumberFormat("es-CL", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
]));
const rateMemory = new Map();
const rateRequests = new Map();
const serverQuotes = new Map();

let step = 0;
let quote = null;
let acceptedQuote = null;
let quoteRevision = 0;
let submitting = false;
let pendingAttempt = null;
let draftPaymentMethod = "";
let restoringReview = false;
let trackingId = "";
let trackingRequest = null;
let trackingRecoveryRequest = null;
let voucherRequest = null;
let trackingReceiptToken = "";
let receiptRequest = null;
let receiptFormat = 1;
let depositCopy = null;
let depositFeedbackTimer = 0;
let previewScreen = "remitente";
let analyticsTag = null;
let analyticsPage = "";
let analyticsReferrer = "";
let formStarted = false;
let formSubmitted = false;
let trackedStatus = "";
let completedStages = 0;
let nodeDetailTrigger = null;
let celebrationTimer = 0;
let checkSvgTemplate = parseCheckSvg(FALLBACK_CHECK);
let siteSettings = { paymentMethods: {}, manualRates: {}, rateSources: {}, commissionPercent: 0 };
let suggestedPhoneCountry = previewMode ? "CL" : "US";
let phonePrefixEdited = false;
let settingsUntil = 0;
let settingsRequest = null;
let profileMode = "";
let previewProfile = null;
const transferAuth = window.transferAuth ?? { status: () => "config" };
let accountUser = null;
let accountProfile = null;
let accountGeneration = 0;
let senderEditReturnStep = null;
let savedRecipients = [];
let recipientsHasMore = false;
let accountTransfers = [];
let recentTransfersRequest = 0;
let pendingAccountContext = null;
let accountSyncJob = null;
let authBusy = false;
let authMailAction = null;
const AUTH_LINK_KEY = "te-pending-auth-link";
const AUTH_LINK_WINDOW = 10 * 60000;
let passwordRecovery = false;
let recoveryUser = null;
const sentDiagnostics = new Map();

function readTestPreview() {
  const number = (key, max = CONFIG.MAX_AMOUNT) => {
    const raw = pageParams.get(key);
    const value = Number(raw);
    return raw?.trim() && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
  };
  const known = (options, key) => Object.prototype.hasOwnProperty.call(options, key);
  const demoId = /^DEMO-[A-Z0-9_-]{1,40}$/;
  const code = pageParams.get("prueba") || "";
  const origin = pageParams.get("origen");
  const destination = pageParams.get("destino");
  const amount = number("envia");
  const receive = number("recibe");
  const usd = number("usd", CONFIG.MAX_AMOUNT * CONFIG.MAX_AMOUNT);
  const result = pageParams.get("res");
  const outcome = known(TEST_RESULTS, result) ? result : "";
  const needsAmounts = !outcome || outcome === "ASIGNADA" || outcome === "SIN_CUENTA";
  const currencies = Object.values(COUNTRIES).map((country) => country.currency);
  if (!/^PRB-[A-F0-9]{12}$/.test(code) || !currencies.includes(origin) || !currencies.includes(destination) ||
      (needsAmounts && !(amount > 0 && receive > 0))) return null;

  const environment = pageParams.get("entorno") === "DEMO" ? "DEMO" : "OPERATIVO";
  const method = pageParams.get("medio");
  const status = pageParams.get("estado");
  const reason = pageParams.get("motivo");
  const expected = pageParams.get("esperado") || "";
  const ruleId = pageParams.get("regla") || "";
  const basis = pageParams.get("base");
  const min = number("min", Number.MAX_VALUE);
  const max = number("max", Number.MAX_VALUE);
  const priority = number("prioridad", Number.MAX_SAFE_INTEGER);
  const rule = environment === "DEMO" && outcome === "ASIGNADA" && demoId.test(ruleId) &&
    ["USD_EQUIV", "MONEDA_ORIGEN"].includes(basis) && min !== null && Number.isInteger(priority) && priority > 0 &&
    (basis !== "USD_EQUIV" || usd !== null) &&
    (!pageParams.has("max") || (max !== null && max >= min))
    ? { id: ruleId, basis, min, max, priority } : null;
  return {
    code, origin, destination, amount, receive, usd, outcome, environment, rule,
    commissionPercent: number("comision", 100) ?? 0,
    method: known(TEST_METHODS, method) ? method : "",
    reason: environment === "DEMO" && outcome === "INVALID_REQUEST" && known(TEST_VALIDATION, reason) ? reason : "",
    status: ["OK", "REVISAR", "OBSERVAR"].includes(status) ? status : "OBSERVAR",
    expected: environment === "DEMO" && (demoId.test(expected) || known(TEST_RESULTS, expected)) ? expected : ""
  };
}

function reportDiagnostic(code, screen, elapsed) {
  if (previewMode || !isConfigured() || navigator.onLine === false) return;
  const key = `${screen}:${code}`;
  const now = Date.now();
  if (now - (sentDiagnostics.get(key) || 0) < 120000) return;
  sentDiagnostics.set(key, now);
  const payload = { action: "diagnostic", code, screen, version: WEB_RELEASE };
  const token = currentPilotToken();
  if (token) payload.pilotSession = token;
  if (Number.isFinite(elapsed)) payload.ms = Math.max(0, Math.min(120000, Math.round(elapsed)));
  fetch(CONFIG.GOOGLE_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
    credentials: "omit",
    keepalive: true
  }).catch(() => {});
}

function activeDiagnosticScreen() {
  if (wizard.hidden) return "seguimiento";
  return $("review-dialog").open ? "revision" : WIZARD_VIEWS[step];
}

function analyticsUrl(view) {
  const url = new URL(window.location.pathname, window.location.origin);
  if (view) url.searchParams.set("pantalla", view);
  return url.href;
}

function startAnalytics() {
  const id = CONFIG.GA_MEASUREMENT_ID.trim();
  if (previewMode || !/^G-[A-Z0-9]+$/.test(id) || window.location.protocol !== "https:") return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  analyticsTag = window.gtag;
  analyticsTag("js", new Date());
  analyticsTag("config", id, {
    send_page_view: false,
    page_location: analyticsUrl(),
    page_referrer: "",
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ...(pageParams.get("analytics_debug") === "1" ? { debug_mode: true } : {})
  });
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.append(script);
}

// Solo pasa aquí parámetros controlados por la aplicación. Excluye valores de formularios y solicitudes.
function trackEvent(name, params = {}) {
  analyticsTag?.("event", name, {
    ...params,
    page_location: analyticsPage || analyticsUrl(),
    page_referrer: analyticsReferrer
  });
}

function trackView(view, title) {
  if (!analyticsTag) return;
  const url = analyticsUrl(view);
  if (url === analyticsPage) return;
  analyticsReferrer = analyticsPage;
  analyticsPage = url;
  trackEvent("page_view", { page_title: title });
}

function trackQuotePair() {
  trackEvent("quote_pair_changed", {
    origin_currency: COUNTRIES[originSelect.value].currency,
    destination_currency: COUNTRIES[destinationSelect.value].currency
  });
}

function setPreviewScreen(screen) {
  previewScreen = screen;
  $("preview-screen").value = screen;
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("preview", screen);
  if (testPreview) {
    const { rule } = testPreview;
    const params = {
      prueba: testPreview.code, origen: testPreview.origin, destino: testPreview.destination,
      envia: testPreview.amount, recibe: testPreview.receive, usd: testPreview.usd,
      res: testPreview.outcome, entorno: testPreview.environment, medio: testPreview.method,
      estado: testPreview.status, esperado: testPreview.expected, motivo: testPreview.reason, regla: rule?.id, base: rule?.basis,
      min: rule?.min, max: rule?.max, prioridad: rule?.priority
    };
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined && value !== "") url.searchParams.set(key, value);
    }
  }
  history.replaceState(null, "", url);
}

function previewRecord() {
  const stage = PREVIEW_SCREENS[previewScreen].stage;
  if (stage === undefined || (testPreview?.outcome && !["ASIGNADA", "SIN_CUENTA"].includes(testPreview.outcome))) return null;
  const showAccount = stage === 0 && testPreview?.outcome !== "SIN_CUENTA" && previewScreen !== "sin-cuenta";
  const accountId = testPreview?.rule?.id ?? testPreview?.code;
  const account = accountId ? {
    ...PREVIEW_ACCOUNT, id: accountId, alias: `Cuenta ficticia · ${accountId}`,
    bank: testPreview.method ? `${TEST_METHODS[testPreview.method]} (ficticio)` : PREVIEW_ACCOUNT.bank,
    accountNumber: `FICTICIO-${accountId}`
  } : PREVIEW_ACCOUNT;
  const origin = testPreview?.origin ?? "CLP";
  const amount = testPreview?.amount ?? 300000;
  const commissionPercent = previewCommission();
  return {
    ok: true, id: PREVIEW_ID, status: STAGES[stage].status,
    montoOrigen: amount, monedaOrigen: origin, totalDepositar: paymentTotals(amount, origin, commissionPercent).total,
    montoDestino: testPreview?.receive ?? 250000, monedaDestino: testPreview?.destination ?? "VES",
    ...(stage === STAGES.length - 1 ? { voucherDisponible: true, montoFinal: testPreview?.receive ?? 249500 } : {}),
    comprobanteHabilitado: true, comprobanteFormato: 2,
    comprobanteRecibido: previewScreen === "comprobante-recibido" || stage > 0,
    depositAccount: showAccount ? account : null
  };
}

function renderTestSummary() {
  const panel = $("test-summary");
  panel.hidden = !testPreview;
  if (!testPreview) return;
  const { rule, outcome, expected, status, method, reason, amount, origin, usd } = testPreview;
  const badge = $("test-summary-badge");
  badge.className = status === "OK" ? "badge-emerald" : "badge-amber";
  badge.textContent = outcome ? status : "Enlace anterior";
  $("test-summary-result").textContent = rule?.id || TEST_RESULTS[outcome] || "Vista de una prueba anterior";
  $("test-summary-note").textContent = outcome
    ? "Resultado guardado al ejecutar la prueba. Si cambias las condiciones, ejecuta nuevamente la fila en Sheets."
    : "Vuelve a ejecutar la fila en Sheets para ver el resultado y las condiciones en un enlace nuevo.";

  const fields = [
    ["Entorno", outcome ? testPreview.environment : ""],
    ["Medio probado", TEST_METHODS[method]],
    ["Motivo", TEST_VALIDATION[reason]],
    ["Esperado", TEST_RESULTS[expected] || expected],
    ["Monto origen", amount !== null ? formatMoney(amount, origin) : ""]
  ];
  if (rule) {
    const byUsd = rule.basis === "USD_EQUIV";
    const currency = byUsd ? "USD" : origin;
    fields.push(
      ["Condición", byUsd ? "Equivalente en USD" : "Monto en moneda de origen"],
      ["Monto evaluado", formatMoney(byUsd ? usd : amount, currency)],
      ["Tramo aplicado", rule.max === null
        ? `Desde ${formatMoney(rule.min, currency)}, sin máximo`
        : `${formatMoney(rule.min, currency)} a ${formatMoney(rule.max, currency)}`],
      ["Prioridad", String(rule.priority)]
    );
  } else {
    if (usd !== null) fields.push(["Equivalente USD", formatMoney(usd, "USD")]);
    if (outcome === "ASIGNADA" && testPreview.environment === "OPERATIVO") {
      fields.push(["Regla ganadora", "Consulta Resultado en Sheets"]);
    }
  }

  $("test-summary-fields").replaceChildren(...fields.filter(([, value]) => Boolean(value)).map(([label, value]) => {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    return row;
  }));
}

async function showPreview(screen) {
  const scene = Object.prototype.hasOwnProperty.call(PREVIEW_SCREENS, screen) ? PREVIEW_SCREENS[screen] : PREVIEW_SCREENS.remitente;
  if (scene.access || scene.recipientReview) {
    showAccess();
    setPreviewScreen(screen);
    if (scene.recipientReview) void openFeedback({ id: PREVIEW_ID, invitation: PREVIEW_TOKEN });
    return;
  }
  if (scene.step !== undefined) {
    openWizard(false, scene.step);
    if (scene.review) {
      await updateQuote();
      if (previewScreen === "destinatario" && !wizard.hidden) openReview();
    }
    return;
  }
  setPreviewScreen(screen);
  openTracking(PREVIEW_ID, previewRecord(), screen === "enlace-publico" ? "" : PREVIEW_TOKEN);
}

function fillPreviewWizard() {
  const fields = {
    "sender-name": "Remitente de ejemplo", "sender-document": "DOC-DEMO", "sender-email": "remitente@example.test",
    "sender-nationality": "Venezolana", "sender-phone": "900000000", amount: "300.000",
    "payer-name": "Remitente de ejemplo", "payer-email": "remitente@example.test", reference: "Prueba de pantalla",
    "recipient-name": "Destinatario de ejemplo", "recipient-document": "DOC-DESTINO", "recipient-bank": "Banco de ejemplo",
    "recipient-bank-ve": "0102", "recipient-account": "01020000000000000123", "recipient-email": "destinatario@example.test"
  };
  for (const [id, value] of Object.entries(fields)) $(id).value = value;
  $("origin-bank").value = DEFAULT_PAYMENT_METHOD;
  if (testPreview) {
    originSelect.value = Object.keys(COUNTRIES).find((code) => COUNTRIES[code].currency === testPreview.origin);
    destinationSelect.value = Object.keys(COUNTRIES).find((code) => COUNTRIES[code].currency === testPreview.destination);
    if (testPreview.amount > 0) amountInput.value = amountFormats[testPreview.origin].format(testPreview.amount);
    updateCountryLabels();
  }
  updateAccountField(true);
}

function installGlassMotion() {
  const selector = ".card, .glass-surface, .glass-surface-elevated, .calculator-side, .rate-card, .app-header, .action-bar, .glass-modal, .glass-toast";
  let surface = null;
  let point = null;
  let frame = 0;

  function clearReflection() {
    surface?.removeAttribute("data-reflecting");
    surface = null;
    point = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function paint() {
    frame = 0;
    if (!surface || !point || !surface.isConnected) return;
    const bounds = surface.getBoundingClientRect();
    surface.style.setProperty("--glow-x", `${point.x - bounds.left}px`);
    surface.style.setProperty("--glow-y", `${point.y - bounds.top}px`);
    surface.setAttribute("data-reflecting", "");
  }

  function reflect(event) {
    if (reducedMotion.matches || reducedTransparency.matches || !(event.target instanceof Element)) return;
    const next = event.target.closest(selector);
    if (next !== surface) {
      clearReflection();
      surface = next;
    }
    if (!surface) return;
    point = { x: event.clientX, y: event.clientY };
    if (!frame) frame = requestAnimationFrame(paint);
  }

  document.addEventListener("pointermove", reflect, { passive: true });
  document.addEventListener("pointerdown", reflect, { passive: true });
  document.addEventListener("pointerout", (event) => {
    if (!surface || !(event.relatedTarget instanceof Element) || event.relatedTarget.closest(selector) !== surface) {
      clearReflection();
    }
  }, { passive: true });
  document.addEventListener("pointercancel", clearReflection, { passive: true });
  document.addEventListener("pointerup", (event) => {
    if (event.pointerType !== "mouse") clearReflection();
  }, { passive: true });
  reducedMotion.addEventListener?.("change", clearReflection);
  reducedTransparency.addEventListener?.("change", clearReflection);
}

function today() {
  const parts = Object.fromEntries(dateParts.formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join("-");
}

function initHolidayGarland() {
  const garland = $("holiday-garland");
  const update = () => {
    const date = today();
    garland.hidden = date < "2026-12-18" || date >= "2027-01-02";
  };
  update();
  document.addEventListener("visibilitychange", update);
  window.addEventListener("pageshow", update);
}

function populateSelectors() {
  for (const [code, country] of Object.entries(COUNTRIES)) {
    const countryText = `${country.flag} ${country.name} · ${country.currency}`;
    originSelect.add(new Option(countryText, code));
    destinationSelect.add(new Option(countryText, code));
    const phoneOption = new Option(`${country.flag} ${country.prefix}`, code);
    phoneOption.setAttribute("aria-label", `${country.name} ${country.prefix}`);
    phoneCountrySelect.add(phoneOption);
    $("recipient-phone-country").add(phoneOption.cloneNode(true));
  }
  originSelect.value = DEFAULT_ORIGIN_COUNTRY;
  destinationSelect.value = "VE";
  phoneCountrySelect.value = suggestedPhoneCountry;
  resetReviewContact();
  updateCountryLabels();
}

async function suggestPhonePrefix() {
  let country;
  try {
    country = sessionStorage.getItem(PHONE_COUNTRY_KEY);
  } catch {
    // The lookup also works when the browser blocks session storage.
  }
  if (!Object.prototype.hasOwnProperty.call(COUNTRIES, country)) {
    try {
      const result = await fetchJson(CONFIG.PHONE_COUNTRY_URL, { credentials: "omit", referrerPolicy: "no-referrer" }, 2500);
      country = typeof result?.country === "string" ? result.country.toUpperCase() : "";
      country = Object.prototype.hasOwnProperty.call(COUNTRIES, country) ? country : "US";
      try {
        sessionStorage.setItem(PHONE_COUNTRY_KEY, country);
      } catch {
        // The suggestion remains available on this page.
      }
    } catch {
      country = "US";
    }
  }
  suggestedPhoneCountry = country;
  if (!phonePrefixEdited && !$("sender-phone").value && document.activeElement !== phoneCountrySelect) {
    phoneCountrySelect.value = country;
  }
}

function updatePaymentMethods() {
  const select = $("origin-bank");
  const origin = originSelect.value;
  const methods = previewMode ? [DEFAULT_PAYMENT_METHOD, ...(PAYMENT_METHOD_EXAMPLES[origin] || []).map(([, name]) => name)] :
    [...new Set([...(siteSettings.paymentMethods.TODOS || [DEFAULT_PAYMENT_METHOD]), ...(siteSettings.paymentMethods[origin] || [])])];
  if (origin === "US" && methods.includes("Zelle")) {
    methods.splice(methods.indexOf("Zelle"), 1);
    methods.unshift("Zelle");
  }
  const selected = select.value || draftPaymentMethod;
  if (Array.from(select.options).slice(1).map((option) => option.value).join("\n") !== methods.join("\n")) {
    select.replaceChildren(new Option("Selecciona tu medio de pago", ""), ...methods.map((method) => new Option(method, method)));
  }
  const available = methods.includes(selected) ? selected : "";
  if (select.value !== available) select.value = available;
  if (select.value || Object.prototype.hasOwnProperty.call(siteSettings.paymentMethods, "TODOS")) draftPaymentMethod = "";
}

async function getSiteSettings() {
  if (previewMode || !isConfigured() || Date.now() < settingsUntil) return siteSettings;
  if (!settingsRequest) {
    settingsRequest = postAppsScript({ action: "config" }, 8000).then((result) => {
      if (result?.ok && result.paymentMethods && result.manualRates) {
        siteSettings = {
          paymentMethods: result.paymentMethods, manualRates: result.manualRates,
          rateSources: result.rateSources || {}, commissionPercent: result.commissionPercent ?? 0,
          samplePaymentSupported: result.samplePaymentSupported === true,
          reviewWhatsApp: result.reviewWhatsApp === true
        };
        syncReviewContact();
      } else {
        reportDiagnostic("CONFIG_ERROR", "cotizacion");
      }
    }).catch(() => reportDiagnostic("CONFIG_ERROR", "cotizacion")).finally(() => {
      settingsUntil = Date.now() + 30000;
      settingsRequest = null;
    });
  }
  await settingsRequest;
  return siteSettings;
}

function updateCountryLabels() {
  for (const [select, label] of [[originSelect, $("origin-label")], [destinationSelect, $("destination-label")]]) {
    const country = COUNTRIES[select.value];
    label.textContent = `${country.flag} ${country.currency}`;
  }
}

function roundCurrency(value, currency) {
  const unit = 10 ** currencyByCode[currency].decimals;
  return Math.round((value + Number.EPSILON * value) * unit) / unit;
}

function formatMoney(amount, currency) {
  return `${amountFormats[currency].format(amount)} ${currency}`;
}

function formatAmountInput(event) {
  const raw = amountInput.value;
  const caret = amountInput.selectionStart ?? raw.length;
  const decimals = COUNTRIES[originSelect.value].decimals;
  const normalized = raw.replace(/[^\d.,]/g, "");
  const comma = normalized.lastIndexOf(",");
  const dot = normalized.lastIndexOf(".");
  const isGrouped = /^\d{1,3}(\.\d{3})+$/.test(normalized);
  const insertedDecimalDot = event?.inputType === "insertText" && event.data === "." && raw[caret - 1] === ".";
  const pasted = event?.inputType === "insertFromPaste" || event?.inputType === "insertFromDrop";
  const pastedCommaGrouping = pasted && /^\d{1,3}(,\d{3})+$/.test(normalized);
  const decimalIndex = pasted && dot >= 0 && !isGrouped ? Math.max(comma, dot)
    : insertedDecimalDot ? dot : pastedCommaGrouping ? -1 : comma;

  let integer = (decimalIndex < 0 ? normalized : normalized.slice(0, decimalIndex)).replace(/\D/g, "");
  const fraction = decimalIndex < 0 ? "" : normalized.slice(decimalIndex + 1).replace(/\D/g, "").slice(0, decimals);
  if (integer || decimalIndex >= 0) integer = (integer || "0").replace(/^0+(?=\d)/, "");
  const display = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".") +
    (decimals > 0 && decimalIndex >= 0 ? "," + fraction : "");
  if (raw === display) return;

  const tokensRight = raw.slice(caret).replace(/[^\d,]/g, "").length;
  amountInput.value = display;
  let newCaret = display.length;
  let remaining = tokensRight;
  while (newCaret > 0 && remaining > 0) {
    if (display[--newCaret] !== ".") remaining -= 1;
  }
  if (event?.inputType === "deleteContentBackward" && display[newCaret - 1] === ".") newCaret -= 1;
  amountInput.setSelectionRange(newCaret, newCaret);
}

function readAmount() {
  const amount = amountInput.value;
  return amount ? Number(amount.replace(/\./g, "").replace(",", ".")) : NaN;
}

function validRates(rates) {
  return rates && Object.keys(currencyByCode).every((code) => Number.isFinite(rates[code]) && rates[code] > 0);
}

function readRateCache(currency, day) {
  const inMemory = rateMemory.get(currency);
  if (inMemory?.day === day && (inMemory.source === "live" || Date.now() < inMemory.retryAt)) {
    return inMemory;
  }
  try {
    const stored = JSON.parse(localStorage.getItem(`transferencias-express:rates:v1:${currency}`));
    if (stored?.day === day && validRates(stored.rates)) {
      const entry = { ...stored, source: "live" };
      rateMemory.set(currency, entry);
      return entry;
    }
  } catch {
    // Safari puede bloquear el almacenamiento. La cotización sigue funcionando en memoria.
  }
  return null;
}

async function fetchJson(url, options = {}, timeout = 24000, controller = new AbortController()) {
  if (previewMode) throw new Error("La vista de prueba usa datos locales.");
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function fallbackRates(currency) {
  const usdRates = CONFIG.FALLBACK_RATES_USD;
  return Object.fromEntries(Object.entries(usdRates).map(([code, value]) => [code, value / usdRates[currency]]));
}

async function downloadRates(currency, day) {
  let entry;
  try {
    const data = await fetchJson(CONFIG.RATE_URL + currency, {}, 6500);
    if (data.result !== "success" || data.base_code !== currency || !validRates(data.rates)) {
      throw new Error("Respuesta de tasas inválida");
    }
    const rates = Object.fromEntries(Object.keys(currencyByCode).map((code) => [code, data.rates[code]]));
    entry = { day, rates, source: "live" };
    try {
      localStorage.setItem(`transferencias-express:rates:v1:${currency}`, JSON.stringify({ day, rates }));
    } catch {
      // La caché en memoria sigue disponible.
    }
  } catch {
    entry = { day, rates: fallbackRates(currency), source: "fallback", retryAt: Date.now() + 60000 };
    reportDiagnostic("RATE_FALLBACK", "cotizacion");
  }

  if (day === today()) rateMemory.set(currency, entry);
  return entry;
}

function getRates(currency, day) {
  if (previewMode) {
    return Promise.resolve({ day, rates: fallbackRates(currency), source: "preview" });
  }
  const cached = readRateCache(currency, day);
  if (cached) return Promise.resolve(cached);

  const key = `${currency}:${day}`;
  if (!rateRequests.has(key)) {
    const request = downloadRates(currency, day).finally(() => rateRequests.delete(key));
    rateRequests.set(key, request);
  }
  return rateRequests.get(key);
}

function updateRateCredit(source, origin, destination) {
  const credit = $("rate-credit");
  const first = $("rate-credit-primary");
  const second = $("rate-credit-secondary");
  credit.hidden = source !== "binance-p2p" && source !== "live";
  second.hidden = source !== "binance-p2p";
  if (source === "binance-p2p") {
    for (const [link, currency] of [[first, origin], [second, destination]]) {
      link.href = `https://c2c.binance.com/es/trade/buy/USDT?fiat=${currency}`;
      link.textContent = `${currency} en Binance P2P`;
    }
  } else if (source === "live") {
    first.href = "https://www.exchangerate-api.com";
    first.textContent = "Rates By Exchange Rate API";
  }
}

function validCommission(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

function previewCommission() {
  if (testPreview) return testPreview.commissionPercent;
  const configured = pageParams.get("comision");
  const parsed = Number(configured);
  return configured?.trim() && validCommission(parsed) ? parsed : 2;
}

function paymentTotals(amount, currency, percent) {
  const fee = roundCurrency(amount * percent / 100, currency);
  return { fee, total: roundCurrency(amount + fee, currency) };
}

function updateCalculator() {
  const origin = COUNTRIES[originSelect.value].currency;
  const destination = COUNTRIES[destinationSelect.value].currency;
  const current = quote && quote.origin === origin && quote.destination === destination && quote.day === today() ? quote : null;
  const source = current?.source === "manual" && current.provider === "binance-p2p" ? current.provider : current?.source;
  $("rate-card").dataset.source = current?.source || "loading";
  $("rate-badge").textContent = ({
    live: "Tasa actualizada hoy",
    "binance-p2p": "Referencia Binance P2P",
    manual: "Tasa de Transferencias Express",
    fallback: "Tasa de respaldo · estimada",
    local: "Transferencia local",
    preview: "Tasa de prueba"
  })[source] || "Consultando tasa";
  updateRateCredit(source, origin, destination);
  $("rate-value").textContent = current ? `1 ${origin} = ${rateFormat.format(current.rate)} ${destination}` : "—";
  const amount = readAmount();
  const receive = current && amount > 0 ? roundCurrency(amount * current.rate, destination) : 0;
  const output = $("receive-amount");
  const display = current ? amountFormats[destination].format(receive) : "—";
  if (output.textContent !== display) {
    output.textContent = display;
    if (current && amount > 0 && !wizard.hidden && step === 1) acknowledge(output);
  }
  $("quote-payment").hidden = !current || !(amount > 0);
  $("quote-service-note").hidden = $("quote-payment").hidden || current?.commissionPercent === 0;
  if (!$("quote-payment").hidden) {
    const { total } = paymentTotals(amount, origin, current.commissionPercent);
    $("quote-total").textContent = formatMoney(total, origin);
  }
}

async function updateQuote() {
  const revision = ++quoteRevision;
  const day = today();
  const origin = COUNTRIES[originSelect.value].currency;
  const destination = COUNTRIES[destinationSelect.value].currency;
  updateCalculator();

  const settings = await getSiteSettings();
  if (revision !== quoteRevision) return;
  updatePaymentMethods();
  const pair = `${origin}:${destination}`;
  const serverQuote = serverQuotes.get(pair);
  const manualRate = settings.manualRates[pair];
  let next;
  if (testPreview?.amount > 0 && testPreview.receive > 0 &&
      origin === testPreview.origin && destination === testPreview.destination) {
    next = { origin, destination, day, rate: testPreview.receive / testPreview.amount, source: "preview" };
  } else if (origin === destination) {
    next = { origin, destination, day, rate: 1, source: "local" };
  } else if (Number.isFinite(manualRate) && manualRate > 0) {
    next = { origin, destination, day, rate: manualRate, source: "manual", provider: settings.rateSources[pair] };
  } else if (serverQuote?.day === day && serverQuote.source !== "manual") {
    next = serverQuote;
  } else {
    const entry = await getRates(origin, day);
    const rate = Number((entry.rates[destination] * (1 - CONFIG.SPREAD_PERCENT / 100)).toPrecision(12));
    next = { origin, destination, day, rate, source: entry.source };
  }
  if (revision !== quoteRevision) return;
  if (day !== today()) return updateQuote();
  const percent = previewMode ? previewCommission() : settings.commissionPercent;
  quote = { ...next, commissionPercent: validCommission(percent) ? percent : 0 };
  updateCalculator();
}

function refreshVisibleQuote() {
  if (!wizard.hidden && step > 0 && !submitting && !restoringReview) void updateQuote();
}

function emailIsValid(input) {
  const value = input.value.trim();
  return !value ? !input.required : input.validity.valid && EMAIL_PATTERN.test(value);
}

function syncReviewContact() {
  $("review-contact").hidden = samplePaymentMode || !(previewMode || siteSettings.reviewWhatsApp);
}

function resetReviewContact() {
  syncReviewContact();
  $("recipient-phone-country").value = destinationSelect.value;
  $("recipient-phone").value = "";
  updateReviewPermission();
}

function updateReviewPermission() {
  $("recipient-permission").hidden = !$("recipient-phone").value.trim();
  $("recipient-review-consent").checked = false;
}

function readRecipientPhone() {
  if ($("review-contact").hidden || !$("recipient-phone").value.trim()) return "";
  return readPhone($("recipient-phone"), $("recipient-phone-country"));
}

function readPhone(input = $("sender-phone"), selector = phoneCountrySelect) {
  const country = COUNTRIES[selector.value];
  const value = input.value.trim();
  if (!/^(?:\+|00)?[\d().\s-]+$/.test(value)) return null;
  const prefix = country.prefix.slice(1);
  let digits = value.replace(/\D/g, "");
  if (value.startsWith("+") || value.startsWith("00")) {
    if (value.startsWith("00")) digits = digits.slice(2);
    if (!digits.startsWith(prefix)) return null;
    digits = digits.slice(prefix.length);
  } else if (!country.phoneLengths.includes(digits.length) && digits.startsWith(prefix)) {
    digits = digits.slice(prefix.length);
  } else if (selector.value === "VE" && digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return country.phoneLengths.includes(digits.length) ? `+${prefix}${digits}` : null;
}

function showWizardMessage(message = "", target) {
  const notice = $("wizard-message");
  notice.textContent = message;
  notice.hidden = !message;
  if (target) {
    target.setAttribute("aria-invalid", "true");
    target.setAttribute("aria-describedby", notice.id);
    target.focus();
  }
}

function clearFieldErrors() {
  for (const input of wizard.querySelectorAll('[aria-invalid="true"]')) {
    input.removeAttribute("aria-invalid");
    if (input.id === "recipient-phone") input.setAttribute("aria-describedby", "review-contact-help");
    else input.removeAttribute("aria-describedby");
  }
  showWizardMessage();
}

function bankBelongsElsewhere(value, country) {
  const normalize = (name) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const name = normalize(value);
  const matches = (banks) => banks.some((bank) => normalize(bank) === name);
  const venezuelanBanks = BANKS_VE.map(([, bank]) => bank);
  const own = country === "VE" ? venezuelanBanks : RECIPIENT_BANKS[country] || [];
  if (matches(own)) return false;
  return Object.entries(RECIPIENT_BANKS).some(([code, banks]) => code !== country && matches(banks)) ||
    (country !== "VE" && matches(venezuelanBanks));
}

function validateFields(index) {
  clearFieldErrors();
  for (const input of panels[index].querySelectorAll("input[required]:enabled, select[required]:enabled")) {
    if (!input.value.trim()) {
      showWizardMessage("Completa este campo para continuar.", input);
      return false;
    }
  }
  if (index === 0 && !emailIsValid($("sender-email"))) {
    showWizardMessage("Ingresa un correo electrónico válido.", $("sender-email"));
    return false;
  }
  if (index === 0 && !readPhone()) {
    showWizardMessage("Revisa el número de WhatsApp y el prefijo del país seleccionado.", $("sender-phone"));
    return false;
  }
  if (index === 1) {
    if (!emailIsValid($("payer-email"))) {
      showWizardMessage("Ingresa el correo asociado al medio de pago.", $("payer-email"));
      return false;
    }
    if (!quote || quote.origin !== COUNTRIES[originSelect.value].currency ||
        quote.destination !== COUNTRIES[destinationSelect.value].currency || quote.day !== today()) {
      showWizardMessage("Estamos consultando la tasa. Vuelve a intentarlo en unos segundos.");
      return false;
    }
    const amount = readAmount();
    const receive = roundCurrency(amount * quote.rate, quote.destination);
    const { total } = paymentTotals(amount, quote.origin, quote.commissionPercent);
    if (!(amount > 0 && total <= CONFIG.MAX_AMOUNT && receive > 0 && receive <= CONFIG.MAX_AMOUNT)) {
      showWizardMessage("Ingresa un monto válido para ambas monedas.", amountInput);
      return false;
    }
  }
  if (index === 2) {
    const account = $("recipient-account");
    const value = account.value.trim();
    const digits = value.replace(/[\s-]/g, "");
    const ve = destinationSelect.value === "VE";
    const isMobile = selectedAccountType() === PAYMENT_MOBILE_VE;
    if (ve && (isMobile ? !/^(?:0|\+?58)?4\d{9}$/.test(digits) : !/^\d{20}$/.test(digits) || !digits.startsWith($("recipient-bank-ve").value))) {
      showWizardMessage(isMobile ? "Ingresa el teléfono venezolano asociado a Pago Móvil." :
        "Ingresa los 20 dígitos de la cuenta. Los primeros cuatro deben coincidir con el banco.", account);
      return false;
    }
    if (!ve && bankBelongsElsewhere(selectedRecipientBank(), destinationSelect.value)) {
      showWizardMessage("El banco no corresponde al país de destino seleccionado.", $("recipient-bank"));
      return false;
    }
    if (!ve && selectedAccountType() !== WALLET_TYPE && !/^\d[\d -]*$/.test(value)) {
      showWizardMessage("Ingresa un número de cuenta válido.", account);
      return false;
    }
    const phone = readRecipientPhone();
    if (phone === null) {
      showWizardMessage("Revisa el WhatsApp del destinatario y su prefijo, o déjalo vacío.", $("recipient-phone"));
      return false;
    }
    if (phone && !$("recipient-review-consent").checked) {
      $("recipient-permission").hidden = false;
      showWizardMessage("Confirma que tienes permiso o borra el WhatsApp del destinatario.", $("recipient-review-consent"));
      return false;
    }
    if (!emailIsValid($("recipient-email"))) {
      showWizardMessage("Ingresa un correo electrónico válido o deja el campo vacío.", $("recipient-email"));
      return false;
    }
  }
  return true;
}

function selectedAccountType() {
  const group = destinationSelect.value === "VE" ? "account-type-ve" : "account-type";
  return wizard.querySelector(`input[name="${group}"]:checked`).value;
}

function updateRecipientBankPicker(restore = false) {
  const country = destinationSelect.value;
  const picker = $("recipient-bank-picker");
  const bank = $("recipient-bank");
  const banks = RECIPIENT_BANKS[country] || [];
  if (picker.dataset.country !== country) {
    picker.replaceChildren(new Option("Selecciona el banco o entidad", ""),
      ...banks.map((name) => new Option(name, name)), new Option("Otro banco o entidad", CUSTOM_BANK));
    picker.dataset.country = country;
    if (!restore) bank.value = "";
  }
  if (restore) {
    const saved = bank.value.trim();
    picker.value = banks.includes(saved) ? saved : saved ? CUSTOM_BANK : "";
  }
  const ve = country === "VE";
  const custom = !ve && picker.value === CUSTOM_BANK;
  $("recipient-bank-picker-field").hidden = picker.disabled = ve;
  $("recipient-bank-other-field").hidden = bank.disabled = !custom;
  $("recipient-bank-ve-field").hidden = $("recipient-bank-ve").disabled = !ve;
}

function updateAccountField(restoreBank = false) {
  const ve = destinationSelect.value === "VE";
  const type = selectedAccountType();
  const isWallet = type === WALLET_TYPE;
  const isMobile = type === PAYMENT_MOBILE_VE;
  updateRecipientBankPicker(restoreBank);
  $("account-options-global").hidden = ve;
  $("account-options-ve").hidden = !ve;
  $("recipient-document-label").textContent = ve ? "Cédula o RIF del titular" : "Documento de identidad del titular";
  $("account-type-legend").textContent = ve ? "Cómo recibirá en Venezuela" : "Tipo de cuenta";
  $("account-label").textContent = isMobile ? "Teléfono asociado a Pago Móvil" :
    ve ? "Número de cuenta (20 dígitos)" : isWallet ? "Teléfono, llave PIX o billetera" : "Número de cuenta";
  $("recipient-account").inputMode = isWallet ? "text" : isMobile ? "tel" : "numeric";
}

function selectedRecipientBank() {
  const select = $("recipient-bank-ve");
  return destinationSelect.value === "VE" ? select.selectedOptions[0]?.textContent || "" : $("recipient-bank").value.trim();
}

function showStep(index, focus = true) {
  step = index;
  if (step !== 0) senderEditReturnStep = null;
  clearFieldErrors();
  panels.forEach((panel, position) => {
    panel.hidden = position !== step;
    panel.classList.toggle("is-entering", position === step && focus && !reducedMotion.matches);
  });
  updateWizardProgress();
  $("next").textContent = step === panels.length - 1 ? "Revisar solicitud" : step === 0 && accountUser ? "Confirmar mis datos" : "Continuar";
  const heading = panels[step].querySelector("h1");
  if (step === 0) updateSavedProfile();
  if (focus) focusHeading(heading);
  if (!wizard.hidden && focus) {
    if (previewMode) setPreviewScreen(WIZARD_VIEWS[step]);
    else {
      trackView(WIZARD_VIEWS[step], heading.textContent);
      saveWizardDraft();
    }
  }
  if (step === 1) void updateQuote();
  if (step === 2) updateAccountField();
  scheduleWizardReviewToast();
}

function updateWizardProgress() {
  const first = accountUser ? 1 : 0;
  wizard.querySelector(".wizard-nav").hidden = step < first;
  wizard.querySelector(".stepper").dataset.account = String(first === 1);
  stepMarkers.forEach((marker, position) => {
    marker.hidden = position < first;
    marker.classList.toggle("is-complete", position < step);
    if (position === step) marker.setAttribute("aria-current", "step");
    else marker.removeAttribute("aria-current");
    marker.querySelector(".step-dot").textContent = position < step ? "✓" : String(position + 1 - first);
  });
  const progress = (step + 1 - first) / (panels.length - first);
  $("progress-fill").style.transform = `scaleX(${progress})`;
  wizard.style.setProperty("--flow-offset", `${(step - 1) * 25}%`);
  $("back").hidden = step === first;
}

function editSender(returnStep) {
  if (accountUser) senderEditReturnStep = returnStep;
  showStep(0);
}

function focusHeading(heading) {
  window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
}

function openReview() {
  if (!quote) return;
  const value = (id) => $(id).value.trim();
  const amount = readAmount();
  const { total } = paymentTotals(amount, quote.origin, quote.commissionPercent);
  const sections = [
    ["Tus datos personales", [
      ["Nombre", value("sender-name")], ["Nacionalidad", value("sender-nationality")], ["Documento", value("sender-document")],
      ["Correo", value("sender-email")], ["WhatsApp", readPhone()]
    ]],
    ["Transferencia y pago", [
      ["Total a pagar", formatMoney(total, quote.origin)],
      ["Detalle del pago", quote.commissionPercent > 0 ? SERVICE_CHARGE_NOTE : ""],
      ["Recibe", formatMoney(roundCurrency(amount * quote.rate, quote.destination), quote.destination)],
      ["Medio de pago", value("origin-bank")], ["Titular del pago", value("payer-name")], ["Correo del pago", value("payer-email")],
      ["Referencia", value("reference")]
    ]],
    ["Destinatario", [
      ["Nombre", value("recipient-name")], ["Documento", value("recipient-document")], ["Banco", selectedRecipientBank()],
      ["Método de recepción", selectedAccountType()], [$("account-label").textContent, value("recipient-account")],
      ["Correo", value("recipient-email")], ["WhatsApp para la reseña", readRecipientPhone()]
    ]]
  ];
  $("review-sections").replaceChildren(...sections.map(([title, fields], index) => {
    const section = document.createElement("section");
    const header = document.createElement("div");
    header.className = "review-section-header";
    const heading = document.createElement("h3");
    heading.textContent = title;
    const edit = document.createElement("button");
    edit.className = "button btn-glass-secondary";
    edit.type = "button";
    edit.textContent = "Editar";
    edit.setAttribute("aria-label", "Editar " + title.toLowerCase());
    edit.addEventListener("click", () => {
      $("review-dialog").close("edit");
      if (index === 0) editSender(2);
      else showStep(index);
    });
    header.append(heading, edit);
    const list = document.createElement("dl");
    for (const [label, data] of fields) {
      if (!data) continue;
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      term.textContent = label;
      detail.textContent = data;
      list.append(term, detail);
    }
    section.append(header, list);
    return section;
  }));
  const dialog = $("review-dialog");
  showProfileStatus("review-profile-status", "");
  dialog.returnValue = "";
  dialog.showModal();
  $("review-title").focus();
  if (previewMode) setPreviewScreen("revision");
  else {
    trackView("revision", $("review-title").textContent);
    saveWizardDraft();
  }
}

function isConfigured() {
  return /^https:\/\/script\.google\.com\/(?:macros|a\/macros\/[^/?#]+)\/s\/[^/?#]+\/exec$/.test(CONFIG.GOOGLE_SCRIPT_URL);
}

function randomKey() {
  return Array.from(window.crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")).join("");
}

function buildAttempt(day) {
  const randomNumber = window.crypto.getRandomValues(new Uint32Array(1))[0] % 10000;
  return {
    id: `TRF-${day.replace(/-/g, "")}-${String(randomNumber).padStart(4, "0")}`,
    requestKey: randomKey(),
    receiptToken: randomKey()
  };
}

function buildPayload(attempt, usdRate) {
  const value = (id) => $(id).value.trim();
  const amount = readAmount();
  const { total } = paymentTotals(amount, quote.origin, quote.commissionPercent);
  const ve = destinationSelect.value === "VE";
  const accountType = selectedAccountType();
  return {
    ...attempt,
    formVersion: 2,
    ...(samplePaymentMode ? { pruebaPago: true } : {}),
    senderName: value("sender-name"),
    senderNationality: value("sender-nationality"),
    senderDocument: value("sender-document"),
    senderEmail: value("sender-email"),
    senderPhone: readPhone(),
    originCountry: originSelect.value,
    destinationCountry: destinationSelect.value,
    originAmount: amount,
    montoUsdEquiv: roundCurrency(total * usdRate, "USD"),
    rate: quote.rate,
    commissionPercent: quote.commissionPercent,
    quoteDay: quote.day,
    originBank: value("origin-bank"),
    payerName: value("payer-name"),
    payerEmail: value("payer-email"),
    reference: value("reference"),
    recipientName: value("recipient-name"),
    recipientDocument: value("recipient-document"),
    recipientBank: selectedRecipientBank(),
    recipientBankCode: ve ? value("recipient-bank-ve") : "",
    deliveryMethod: ve ? accountType : "",
    accountType: ve ? (accountType === PAYMENT_MOBILE_VE ? WALLET_TYPE : "Cuenta Corriente") : accountType,
    accountNumber: value("recipient-account"),
    recipientEmail: value("recipient-email"),
    ...(readRecipientPhone() && $("recipient-review-consent").checked
      ? { recipientPhone: readRecipientPhone(), recipientReviewConsent: true } : {})
  };
}

function showWizardProgress(message = "") {
  if (message) showWizardMessage();
  $("wizard-progress").textContent = message;
  $("wizard-progress").hidden = !message;
}

function setSubmitting(value) {
  showWizardProgress(value ? (pendingAttempt ? "Verificando el registro de tu solicitud…" : "Estamos registrando tu solicitud…") : "");
  submitting = value;
  $("logout-btn").disabled = value || Boolean(pendingAttempt);
  $("next").disabled = value;
  $("back").disabled = value || Boolean(pendingAttempt);
  $("clear-draft").disabled = value || Boolean(pendingAttempt);
  $("lookup-toggle").disabled = value;
  $("home-link").setAttribute("aria-disabled", String(value));
  wizard.setAttribute("aria-busy", String(value));
  panels[2].inert = value || Boolean(pendingAttempt);
  $("next").textContent = value ? (pendingAttempt ? "Verificando…" : "Registrando…")
    : step === 0 && accountUser ? "Confirmar mis datos"
      : step < panels.length - 1 ? "Continuar"
      : pendingAttempt ? "Verificar registro" : "Revisar solicitud";
  scheduleWizardReviewToast();
}

function showQuoteReview(message) {
  acceptedQuote = null;
  showStep(1);
  showWizardMessage(message);
}

function sameQuote(current, accepted) {
  return Boolean(current && accepted && current.origin === accepted.origin && current.destination === accepted.destination &&
    current.day === accepted.day && current.rate === accepted.rate && current.commissionPercent === (accepted.commissionPercent ?? 0));
}

function sendAppsScript(payload, timeout, controller) {
  return fetchJson(CONFIG.GOOGLE_SCRIPT_URL, {
    method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload), credentials: "omit", redirect: "follow", cache: "no-store"
  }, timeout, controller);
}

async function postAppsScript(payload, timeout, controller) {
  const token = currentPilotToken();
  const result = await sendAppsScript(token ? { ...payload, pilotSession: token } : payload, timeout, controller);
  if (result?.code === "PILOT_ACCESS_REQUIRED" && (!currentPilotToken() || token === currentPilotToken())) {
    pilotActive = true;
    savePilotToken("");
    showPilotGate("Ingresa la clave vigente para continuar.");
  }
  return result;
}

function confirmedRegistration(result, attempt) {
  return result?.ok === true && result.id === attempt.id && Boolean(result.pruebaPago) === Boolean(attempt.pruebaPago) &&
    validTracking(result);
}

async function lookupRegistration(attempt) {
  try {
    const result = await postAppsScript({ action: "lookupTracking", id: attempt.id, receiptToken: attempt.receiptToken }, 8000);
    return confirmedRegistration(result, attempt) ? result : null;
  } catch {
    return null;
  }
}

function postRegistration(attempt, timeout) {
  return postAppsScript(attempt, timeout).catch(() => null);
}

function isDefinitiveRegistration(result, attempt) {
  return confirmedRegistration(result, attempt) || ["ID_CONFLICT", "INVALID_REQUEST", "TRACKING_ACCESS_REQUIRED", "PILOT_ACCESS_REQUIRED"].includes(result?.code) ||
    (result?.code === "QUOTE_CHANGED" && validServerQuote(result.quote));
}

async function submitRegistration(attempt, verifyFirst) {
  if (verifyFirst) {
    const existing = await lookupRegistration(attempt);
    if (existing) return existing;
  }
  const result = await postRegistration(attempt);
  if (isDefinitiveRegistration(result, attempt)) return result;

  showWizardProgress("Estamos verificando el registro de tu solicitud…");
  $("next").textContent = "Verificando…";
  if (!verifyFirst && result?.code === "SERVER_ERROR") {
    // Replay also lets Apps Script finish any notifications left pending after saving.
    const replay = await postRegistration(attempt, 12000);
    if (isDefinitiveRegistration(replay, attempt)) return replay;
    return await lookupRegistration(attempt) || replay;
  }
  const existing = await lookupRegistration(attempt);
  if (existing) return existing;
  // The API deduplicates this exact ID and request key, even after a timeout.
  return verifyFirst ? result : postRegistration(attempt, 12000);
}

async function registerTransfer() {
  if (previewMode) {
    showPreview("cuenta-pago");
    return;
  }
  if (!isConfigured()) {
    showWizardMessage("El registro todavía no está habilitado. Falta conectar Google Apps Script.");
    return;
  }

  setSubmitting(true);
  const started = performance.now();
  try {
    let verifyFirst = Boolean(pendingAttempt);
    if (pendingAttempt && Boolean(pendingAttempt.pruebaPago) !== samplePaymentMode) {
      showWizardMessage(pendingAttempt.pruebaPago
        ? "Verifica este intento desde el enlace de prueba de cuentas."
        : "Hay una solicitud anterior por verificar. Ábrela desde la página habitual antes de iniciar otra.");
      return;
    }
    if (samplePaymentMode) {
      const settings = await getSiteSettings();
      if (!settings.samplePaymentSupported) {
        showWizardMessage("Actualiza Apps Script a la versión compatible con las cuentas de muestra.");
        return;
      }
    }
    if (!pendingAttempt) {
      await updateQuote();
      if (!sameQuote(quote, acceptedQuote)) {
        showQuoteReview("La cotización cambió. Revisa la tasa y el total a pagar antes de continuar.");
        return;
      }
      const usdRate = quote.origin === "USD" ? 1 : (await getRates(quote.origin, quote.day)).rates.USD;
      pendingAttempt = buildPayload(buildAttempt(quote.day), usdRate);
      pendingAccountContext = accountUser && !samplePaymentMode ? {
        uid: accountUser.id, saveRecipient: $("save-recipient-toggle").checked,
        prefix: COUNTRIES[phoneCountrySelect.value].prefix
      } : null;
    }

    if (!formSubmitted) {
      formSubmitted = true;
      trackEvent("form_submit", { form_id: "wizard" });
    }
    for (let retry = 0; retry < 5; retry += 1) {
      saveWizardDraft();
      const result = await submitRegistration(pendingAttempt, verifyFirst);
      if (confirmedRegistration(result, pendingAttempt)) {
        if (performance.now() - started >= 4000) reportDiagnostic("REGISTER_SLOW", "revision", performance.now() - started);
        const { receiptToken } = pendingAttempt;
        accountSyncJob = result.pruebaPago ? null : prepareAccountSync(pendingAttempt, result);
        if (!result.pruebaPago) trackEvent("generate_lead");
        resetWizard();
        openTracking(result.id, result, result.comprobanteHabilitado ? receiptToken : "");
        void saveAccountOrder(accountSyncJob);
        return;
      }
      if (result?.code === "ID_CONFLICT") {
        Object.assign(pendingAttempt, buildAttempt(pendingAttempt.quoteDay));
        verifyFirst = false;
        continue;
      }
      if (result?.code === "QUOTE_CHANGED" && validServerQuote(result.quote)) {
        pendingAttempt = null;
        pendingAccountContext = null;
        const updated = { ...result.quote, commissionPercent: result.quote.commissionPercent ?? 0 };
        const pair = `${updated.origin}:${updated.destination}`;
        if (updated.source === "manual") siteSettings.manualRates[pair] = updated.rate;
        else delete siteSettings.manualRates[pair];
        if (updated.source === "manual" && updated.provider === "binance-p2p") siteSettings.rateSources[pair] = updated.provider;
        else delete siteSettings.rateSources[pair];
        siteSettings.commissionPercent = updated.commissionPercent;
        serverQuotes.set(pair, updated);
        settingsUntil = 0;
        quote = updated;
        updateCalculator();
        showQuoteReview("La cotización cambió. Revisa la tasa y el total a pagar antes de continuar.");
        return;
      }
      if (result?.code === "INVALID_REQUEST") {
        pendingAttempt = null;
        pendingAccountContext = null;
        if (!quote) void updateQuote();
        showWizardMessage(result.error || "Revisa los datos e intenta nuevamente.");
        return;
      }
      if (result?.code === "TRACKING_ACCESS_REQUIRED") {
        const id = pendingAttempt.id;
        resetWizard();
        openTracking(id);
        return;
      }
      if (result?.code === "PILOT_ACCESS_REQUIRED") {
        showWizardMessage("Ingresa la clave vigente y pulsa «Verificar registro» para conservar la misma solicitud.");
        return;
      }
      throw new Error("Registro sin confirmación");
    }
    pendingAttempt = null;
    pendingAccountContext = null;
    reportDiagnostic("REGISTER_ERROR", "revision", performance.now() - started);
    showWizardMessage("No encontramos un código libre. Vuelve a intentar el registro.");
  } catch {
    reportDiagnostic("REGISTER_ERROR", "revision", performance.now() - started);
    showWizardMessage(pendingAttempt
      ? `Todavía no pudimos verificar la solicitud ${pendingAttempt.id}. Pulsa «Verificar registro» para comprobar el mismo código. Código REGISTER_ERROR.`
      : "No pudimos preparar el registro. Revisa la conexión y vuelve a intentarlo. Código REGISTER_ERROR.");
  } finally {
    setSubmitting(false);
    saveWizardDraft();
  }
}

function validServerQuote(value) {
  return value && currencyByCode[value.origin] && currencyByCode[value.destination] &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.day) && Number.isFinite(value.rate) && value.rate > 0 &&
    (value.commissionPercent === undefined || validCommission(value.commissionPercent)) &&
    ["live", "fallback", "local", "manual"].includes(value.source);
}

function updateLocation(id = "", receiptToken = "") {
  if (previewMode) return;
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("id", id);
  else url.searchParams.delete("id");
  url.hash = receiptToken ? "comprobante=" + receiptToken : "";
  history.replaceState(null, "", url);
}

function trackingTokenFromLocation() {
  return new URLSearchParams(window.location.hash.slice(1)).get("comprobante") || "";
}

function setLookupOpen(open) {
  $("lookup-toggle").setAttribute("aria-expanded", String(open));
  $("lookup-form").hidden = !open;
  $("lookup-error").hidden = true;
  if (open) $("lookup-id").focus();
}

function stageIndex(status) {
  return STAGES.findIndex((stage) => stage.status === status || stage.legacy === status);
}

function validTracking(result) {
  return stageIndex(result.status) >= 0 &&
    [result.monedaOrigen, result.monedaDestino].every((code) => amountFormats[code]) &&
    [result.montoOrigen, result.montoDestino].every((amount) => typeof amount === "number" && Number.isFinite(amount) && amount > 0);
}

function showTrackingMessage(message = "", error = false) {
  $("tracking-message").textContent = message;
  $("tracking-message").dataset.error = String(error);
  $("tracking-message").hidden = !message;
}

function parseCheckSvg(markup) {
  const source = new DOMParser().parseFromString(markup, "image/svg+xml").documentElement;
  if (source.localName !== "svg" || source.namespaceURI !== SVG_NS || !source.hasAttribute("viewBox")) return null;
  const shapes = [...source.children].filter((shape) => shape.namespaceURI === SVG_NS &&
    (shape.matches("path[d]") || shape.matches("polyline[points]")));
  if (!shapes.length) return null;

  // Rebuild the local artwork from geometry only before inserting it in the page.
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", source.getAttribute("viewBox"));
  svg.setAttribute("focusable", "false");
  svg.setAttribute("stroke-width", "2.5");
  for (const shape of shapes) {
    const path = document.createElementNS(SVG_NS, shape.localName);
    for (const attribute of ["d", "points", "stroke-width"]) {
      if (shape.hasAttribute(attribute)) path.setAttribute(attribute, shape.getAttribute(attribute));
    }
    svg.append(path);
  }
  return svg;
}

async function loadCheckSvg() {
  try {
    const response = await fetch("./check%20(1).svg");
    if (!response.ok) return;
    const check = parseCheckSvg(await response.text());
    if (!check) return;
    checkSvgTemplate = check;
    if (!timelineStatus.hidden) {
      for (const node of timelineNodes.slice(0, completedStages)) setNodeCheck(node);
    }
  } catch {
    // Keep the inline check when the local asset is unavailable.
  }
}

function setNodeCheck(node) {
  const icon = node.querySelector(".node-icon");
  const check = checkSvgTemplate.cloneNode(true);
  const previous = icon.querySelector("svg");
  if (previous) previous.replaceWith(check);
  else icon.replaceChildren(check);
  for (const path of check.querySelectorAll("path, polyline")) {
    const length = path.getTotalLength?.();
    if (length > 0) {
      path.style.setProperty("--check-length", String(length));
      path.dataset.checkTrace = "";
    }
  }
}

function updateNodeDetail(node) {
  const state = NODE_STATES[node.dataset.state];
  $("node-detail-badge").className = state.badge;
  $("node-detail-badge").textContent = state.text;
  $("node-detail-title").textContent = node.querySelector(".node-title").textContent;
  $("node-detail-description").textContent = node.querySelector(".node-description").textContent;
}

function positionNodeDetail() {
  if (!nodeDetailTrigger) return;
  const bar = timelineStatus.parentElement.getBoundingClientRect();
  const bottom = Math.max(0, window.innerHeight - bar.top) + 10;
  nodeDetail.style.setProperty("--node-panel-bottom", `min(${bottom}px, 50dvh)`);
}

function openNodeDetail(node) {
  if (timelineStatus.hidden || nodeDetail.open) return;
  nodeDetailTrigger = node;
  node.setAttribute("aria-expanded", "true");
  updateNodeDetail(node);
  positionNodeDetail();
  nodeDetail.showModal();
}

function endFinalCelebration() {
  clearTimeout(celebrationTimer);
  successBanner.classList.remove("is-celebrating");
  for (const layer of $("tracking").querySelectorAll(".celebration-particles")) layer.remove();
}

function emitSparks(target, count, radius, offset = 0, verticalScale = 1) {
  const particles = document.createElement("span");
  particles.className = "celebration-particles";
  particles.setAttribute("aria-hidden", "true");
  for (let i = 0; i < count; i++) {
    const spark = document.createElement("span");
    const angle = (i / count + offset) * 2 * Math.PI;
    const distance = radius + (i % 3) * 9;
    spark.className = "celebration-spark";
    spark.style.setProperty("--spark-x", `${Math.cos(angle) * distance}px`);
    spark.style.setProperty("--spark-y", `${Math.sin(angle) * distance * verticalScale}px`);
    particles.append(spark);
  }
  target.append(particles);
}

function triggerFinalCelebration() {
  if (reducedMotion.matches) return;
  successBanner.classList.add("is-celebrating");
  emitSparks(timelineNodes[2].querySelector(".node-icon"), 9, 32);
  emitSparks(successBanner, 9, 46, 1 / 18);
  celebrationTimer = setTimeout(endFinalCelebration, 800);
}

function acknowledge(element) {
  if (reducedMotion.matches || !element.animate) return;
  element.animate([{ opacity: 0.75, transform: "translateY(2px)" },
    { opacity: 1, transform: "translateY(0)" }], { duration: 180, easing: "ease-out" });
}

let paymentMotionTimer;
function endPaymentMotion() {
  clearTimeout(paymentMotionTimer);
  const banner = $("payment-confirmed");
  banner.classList.remove("is-confirming");
  banner.querySelector(".celebration-particles")?.remove();
}

function clearRegistrationMark() {
  if ($("registration-mark").hidden) return;
  $("registration-mark").hidden = true;
  $("tracking-title").textContent = "Sigue tu transferencia";
  $("tracking").classList.remove("is-registered");
}

function clearTrackingMotion() {
  endPaymentMotion();
  endFinalCelebration();
  for (const node of timelineNodes) node.classList.remove("is-check-animating");
}

function resetTrackingTimeline() {
  if (nodeDetailTrigger) {
    nodeDetailTrigger.setAttribute("aria-expanded", "false");
    nodeDetailTrigger = null;
  }
  if (nodeDetail.open) nodeDetail.close();
  timelineStatus.hidden = true;
  clearRegistrationMark();
  $("payment-confirmed").hidden = true;
  completedStages = 0;
  clearTrackingMotion();
}

function renderTimeline(completed, receiptReceived, replayChecks) {
  const wasCompleted = completedStages;
  const finished = completed === STAGES.length;
  const reachedFinal = finished && wasCompleted < completed;
  completedStages = completed;
  timelineStatus.hidden = false;
  if (completed !== 1 || receiptReceived) clearRegistrationMark();
  const payment = $("payment-confirmed");
  payment.hidden = completed !== 2;
  if (completed !== 2) endPaymentMotion();
  else if (wasCompleted < 2 && !reducedMotion.matches) {
    payment.classList.add("is-confirming");
    // La trayectoria elíptica deja libre el texto debajo del sello.
    emitSparks(payment.querySelector(".motion-seal"), 10, 80, 0.03, 0.55);
    paymentMotionTimer = setTimeout(endPaymentMotion, 1500);
  }
  successBanner.hidden = !finished;
  timeline.classList.toggle("is-finished", finished);
  if (!finished && wasCompleted === STAGES.length) endFinalCelebration();

  timelineNodes.forEach((node, index) => {
    const state = index < completed ? "complete" : index === completed ? "current" : "pending";
    const previous = node.dataset.state;
    node.dataset.state = state;
    node.classList.toggle("is-waiting", state === "current");
    if (state === "current") node.setAttribute("aria-current", "step");
    else node.removeAttribute("aria-current");
    node.setAttribute("aria-label", `${node.querySelector(".node-title").textContent}. ${NODE_STATES[state].text}`);
    if (state === "complete" && (previous !== state || wasCompleted === 0)) setNodeCheck(node);
    if (state !== "complete" && previous !== state) {
      node.classList.remove("is-check-animating");
      node.querySelector(".node-icon").textContent = String(index + 1);
    }
    node.querySelector(".node-description").textContent = index === 1 && state === "current" && receiptReceived
      ? "Comprobante en revisión. El operador debe verificar el abono."
      : STAGES[index][state];
  });
  timelineConnectors.forEach((connector, index) => {
    connector.classList.toggle("is-complete", index + 1 < completed);
    connector.classList.toggle("is-flowing", index + 1 === completed);
  });
  if (nodeDetailTrigger && nodeDetail.open) updateNodeDetail(nodeDetailTrigger);

  if (reducedMotion.matches) {
    clearTrackingMotion();
    return;
  }
  const animate = timelineNodes.slice(replayChecks || reachedFinal ? 0 : wasCompleted, completed);
  if (animate.length) {
    for (const node of animate) node.classList.remove("is-check-animating");
    void timeline.offsetWidth;
    for (const node of animate) node.classList.add("is-check-animating");
  }
  if (reachedFinal) triggerFinalCelebration();
}

function renderTracking(result, replayChecks = false, background = false) {
  const completed = stageIndex(result.status) + 1;
  const hasFee = Number.isFinite(result.totalDepositar) && result.totalDepositar > result.montoOrigen;
  const finalAmount = completed === STAGES.length && Number.isFinite(result.montoFinal) && result.montoFinal > 0;
  $("tracking-origin-label").textContent = "Total a pagar";
  $("tracking-service-note").hidden = !hasFee;
  $("tracking-origin").textContent = formatMoney(hasFee ? result.totalDepositar : result.montoOrigen, result.monedaOrigen);
  $("tracking-destination-label").textContent = finalAmount ? "Monto transferido" : "Monto a recibir";
  $("tracking-destination").textContent = formatMoney(finalAmount ? result.montoFinal : result.montoDestino, result.monedaDestino);
  $("tracking-amounts").hidden = false;
  $("tracking-details").hidden = false;
  renderTimeline(completed, result.comprobanteRecibido, replayChecks);
  if (!background || completed === STAGES.length) watchTransferCompletion(result, completed);
  renderFeedback(result, completed);
  renderPayment(result, completed);
  renderDeposit(result, completed);
  $("download-voucher").hidden = completed !== STAGES.length || result.voucherDisponible !== true ||
    (!trackingReceiptToken && !previewMode);
  if ($("download-voucher").hidden) showVoucherMessage("");
  $("copy-link").disabled = false;
  $("contact").hidden = false;
  $("save-tracking").hidden = previewMode;
  updateOperatorLinks(result.operatorWhatsapp);
  const status = completed === 1 && result.comprobanteRecibido ? "receipt_in_review" : TRACKING_VIEWS[completed - 1];
  if (status !== trackedStatus) {
    trackedStatus = status;
    trackEvent("tracking_status_view", { tracking_status: status });
  }
}

function resetDeposit() {
  depositCopy = null;
  clearTimeout(depositFeedbackTimer);
  $("deposit-card").hidden = true;
  $("deposit-pending").hidden = true;
  $("deposit-pending").textContent = "";
  $("deposit-feedback").textContent = "";
  $("deposit-rule-badge").textContent = "";
  $("deposit-exact-amount").textContent = "";
  $("deposit-instructions").textContent = "";
  $("deposit-fields-list").replaceChildren();
}

function renderDeposit(result, completed) {
  resetDeposit();
  if (completed !== 1 || !Object.prototype.hasOwnProperty.call(result, "depositAccount")) return;
  const account = result.depositAccount;
  if (!account?.accountNumber || !account.bank || !account.holder || !trackingReceiptToken) {
    if (result.comprobanteRecibido) return;
    $("deposit-pending").textContent = "Tu solicitud está registrada. Confirma los datos de pago con el operador antes de transferir.";
    $("deposit-pending").hidden = false;
    return;
  }

  const total = Number.isFinite(result.totalDepositar) && result.totalDepositar >= result.montoOrigen ? result.totalDepositar : result.montoOrigen;
  const exactAmount = formatMoney(total, result.monedaOrigen);
  const fields = [
    ["Banco / Plataforma", account.bank, false],
    ["Tipo de cuenta", account.accountType, false],
    ["Número de cuenta / Email / Llave", account.accountNumber, true],
    ["Titular", account.holder, true],
    ["RUT / Documento del titular", account.document, true],
    ["Correo para comprobante", account.email, true]
  ].filter(([, value]) => typeof value === "string" && value.trim());

  $("deposit-rule-badge").textContent = account.alias || account.id || "Cuenta asignada";
  $("deposit-exact-amount").textContent = exactAmount;
  const sample = result.pruebaPago === true;
  $("copy-deposit-amount").hidden = $("copy-all-deposit").hidden = sample;
  $("deposit-description").textContent = sample ? "Datos bancarios de muestra para verificar el tramo. No realices pagos." :
    result.comprobanteRecibido
    ? "Tu comprobante está en revisión. Conserva estos datos para tu registro."
    : "Transfiere el monto exacto a la siguiente cuenta y luego sube tu comprobante abajo.";
  $("deposit-instructions").textContent = account.instructions || "";
  $("deposit-instructions").hidden = !account.instructions;
  for (const [label, value, copyable] of fields) {
    const row = document.createElement("div");
    row.className = "deposit-field";
    const term = document.createElement("dt");
    term.textContent = label;
    const detail = document.createElement("dd");
    const text = document.createElement("span");
    text.textContent = value;
    detail.append(text);
    if (copyable && !sample) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button btn-glass-secondary deposit-copy";
      button.textContent = "Copiar";
      button.dataset.copyValue = value;
      button.setAttribute("aria-label", "Copiar " + label.toLowerCase());
      detail.append(button);
    }
    row.append(term, detail);
    $("deposit-fields-list").append(row);
  }
  const lines = [
    "Transferencias Express",
    `Solicitud: ${result.id}`,
    `Cuenta: ${$("deposit-rule-badge").textContent}`,
    `Monto exacto: ${exactAmount}`,
    ...fields.map(([label, value]) => `${label}: ${value}`)
  ];
  if (account.instructions) lines.push(`Instrucciones: ${account.instructions}`);
  depositCopy = sample ? null : { amount: String(total), all: lines.join("\n") };
  $("deposit-card").hidden = false;
}

async function copyDeposit(text, button, target) {
  const activeCopy = depositCopy;
  if (!activeCopy || !text) return;
  const copied = await copyText(text, button);
  if (depositCopy !== activeCopy) return;
  if (copied) trackEvent("payment_details_copy", { copy_target: target });
  const feedback = $("deposit-feedback");
  feedback.textContent = copied ? "¡Datos copiados!" : "No pudimos copiar. Selecciona el dato y cópialo manualmente.";
  feedback.dataset.error = String(!copied);
  if (copied) acknowledge(feedback);
  clearTimeout(depositFeedbackTimer);
  if (copied) depositFeedbackTimer = setTimeout(() => { feedback.textContent = ""; }, 2000);
}

function renderPayment(result, completed) {
  const received = Boolean(result.comprobanteRecibido);
  if (received || completed !== 1) $("share-receipt").hidden = true;
  receiptFormat = result.comprobanteFormato === 2 ? 2 : 1;
  $("payment-card").hidden = completed !== 1 || result.pruebaPago === true;
  $("receipt-form").hidden = received || !result.comprobanteHabilitado || !trackingReceiptToken;
  $("receipt-link-hint").hidden = received || Boolean(result.comprobanteHabilitado);
  $("payment-description").textContent = received
    ? "Comprobante recibido. El operador verificará el abono antes de confirmar el pago."
    : "Cuando hayas hecho el pago, envía el comprobante para que el operador verifique el abono.";
}

function showReceiptMessage(message = "", error = false) {
  const notice = $("receipt-message");
  notice.textContent = message;
  notice.dataset.error = String(error);
  notice.hidden = !message;
}

function resetReceiptForm() {
  receiptRequest?.abort();
  receiptRequest = null;
  receiptFormat = 1;
  $("receipt-form").reset();
  $("share-receipt").hidden = true;
  $("receipt-submit").disabled = false;
  $("receipt-file").disabled = false;
  showReceiptMessage();
}

function fileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result).split(",", 2)[1]));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(file);
  });
}

async function submitReceipt(event) {
  event.preventDefault();
  if (receiptRequest || !trackingReceiptToken || $("receipt-form").hidden) return;
  const input = $("receipt-file");
  const file = input.files[0];
  const extension = /\.([a-z0-9]+)$/i.exec(file?.name || "")?.[1]?.toLowerCase();
  const mimeType = Object.prototype.hasOwnProperty.call(RECEIPT_MIME_TYPES, extension) ? RECEIPT_MIME_TYPES[extension] : "";
  if (!file || !mimeType || !file.size || file.size > RECEIPT_MAX_BYTES) {
    trackEvent("receipt_upload", { result: "invalid_file" });
    showReceiptMessage("Selecciona una imagen JPG, PNG o un PDF de hasta 3 MB.", true);
    return;
  }
  if (previewMode) {
    showPreview("comprobante-recibido");
    return;
  }
  trackingRequest?.abort();
  const controller = new AbortController();
  receiptRequest = controller;
  const id = trackingId;
  const receiptToken = trackingReceiptToken;
  $("receipt-submit").disabled = true;
  $("refresh").disabled = true;
  input.disabled = true;
  showReceiptMessage("Subiendo comprobante…");
  const started = performance.now();

  try {
    const base64Data = await fileAsBase64(file);
    if (receiptRequest !== controller) return;
    const attachment = receiptFormat === 2
      ? { fileName: file.name, mimeType, base64Data }
      : { fileBase64: base64Data };
    const result = await postAppsScript({ action: "uploadReceipt", id, receiptToken, ...attachment }, 30000, controller);
    if (receiptRequest !== controller) return;
    if (result?.ok && result.id === id && result.comprobanteRecibido && validTracking(result)) {
      if (performance.now() - started >= 6000) reportDiagnostic("RECEIPT_SLOW", "seguimiento", performance.now() - started);
      trackEvent("receipt_upload", { result: "success" });
      $("receipt-form").reset();
      renderTracking(result);
      showReceiptMessage();
    } else {
      if (result?.code === "TRACKING_ACCESS_REQUIRED") {
        showTrackingAccess();
        return;
      }
      if (!["INVALID_REQUEST", "INVALID_RECEIPT_LINK", "PAYMENT_CLOSED"].includes(result?.code)) {
        reportDiagnostic("RECEIPT_ERROR", "seguimiento", performance.now() - started);
      }
      trackEvent("receipt_upload", { result: "error" });
      showReceiptMessage(result?.error || "No pudimos subir el comprobante. Puedes enviarlo por WhatsApp.", true);
    }
  } catch {
    if (receiptRequest === controller) {
      reportDiagnostic("RECEIPT_ERROR", "seguimiento", performance.now() - started);
      trackEvent("receipt_upload", { result: "error" });
      showReceiptMessage("No pudimos confirmar la carga. Reintenta o envía el comprobante por WhatsApp. Código RECEIPT_ERROR.", true);
    }
  } finally {
    if (receiptRequest === controller) {
      receiptRequest = null;
      $("receipt-submit").disabled = false;
      $("refresh").disabled = false;
      input.disabled = false;
    }
  }
}

function updateOperatorLinks(phone, recovering = false) {
  const digits = /^[1-9]\d{6,14}$/.test(phone) ? phone : CONFIG.OPERATOR_WHATSAPP;
  const message = recovering ? `Hola, necesito ayuda para acceder a la solicitud ${trackingId} en Transferencias Express.` :
    `Hola, acabo de registrar la solicitud ${trackingId} en Transferencias Express.`;
  const receiptMessage = `Hola, adjunto el comprobante de pago de la solicitud ${trackingId} en Transferencias Express.`;
  $("contact").href = previewMode ? "#preview-controls" : `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  $("receipt-whatsapp").href = previewMode ? "#preview-controls" : `https://wa.me/${digits}?text=${encodeURIComponent(receiptMessage)}`;
}

function showVoucherMessage(message) {
  $("voucher-message").textContent = message;
  $("voucher-message").hidden = !message;
}

function cancelVoucherDownload() {
  voucherRequest?.abort();
  voucherRequest = null;
  $("download-voucher").disabled = false;
  showVoucherMessage("");
}

async function downloadVoucher() {
  const button = $("download-voucher");
  if (button.hidden || voucherRequest) return;
  if (previewMode) {
    showVoucherMessage("En una solicitud real, se descarga un PDF con la solicitud y el envío confirmado.");
    return;
  }
  const id = trackingId;
  if (!trackingReceiptToken || !ID_PATTERN.test(id)) return;
  const controller = new AbortController();
  voucherRequest = controller;
  button.disabled = true;
  showVoucherMessage("Preparando el PDF del voucher…");
  try {
    const result = await postAppsScript({ action: "downloadVoucher", id, receiptToken: trackingReceiptToken }, 30000, controller);
    if (voucherRequest !== controller) return;
    if (result?.code === "INVALID_VOUCHER_LINK") {
      showTrackingAccess();
      return;
    }
    if (result?.ok !== true || result.id !== id || typeof result.data !== "string" ||
        !result.data.startsWith("JVBERi0") || result.data.length > 4 * 1024 * 1024) {
      showVoucherMessage(result?.error || "No pudimos preparar el voucher. Vuelve a intentarlo.");
      return;
    }
    const bytes = Uint8Array.from(atob(result.data), (char) => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `Voucher-${id}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    showVoucherMessage("Voucher listo. Revisa las descargas del navegador.");
  } catch {
    if (voucherRequest === controller) showVoucherMessage("No pudimos descargar el voucher. Vuelve a intentarlo.");
  } finally {
    if (voucherRequest === controller) {
      voucherRequest = null;
      button.disabled = false;
    }
  }
}

function hideTrackingDetails() {
  stopWatchingTransfer();
  resetFeedback();
  resetReceiptForm();
  resetDeposit();
  resetTrackingTimeline();
  cancelVoucherDownload();
  $("tracking-amounts").hidden = true;
  $("tracking-service-note").hidden = true;
  $("tracking-origin").textContent = "";
  $("tracking-destination").textContent = "";
  $("tracking-details").hidden = true;
  $("download-voucher").hidden = true;
  $("contact").hidden = true;
  $("save-tracking").hidden = true;
  $("copy-link").disabled = true;
  showProfileStatus("account-sync-status", "");
  $("account-sync-retry").hidden = true;
}

function resetTrackingRecovery() {
  trackingRecoveryRequest?.abort();
  trackingRecoveryRequest = null;
  $("tracking-access").hidden = true;
  $("tracking-recovery-form").reset();
  $("tracking-recovery-submit").disabled = false;
  showTrackingRecoveryStatus();
}

function showTrackingRecoveryStatus(message = "", error = false) {
  const status = $("tracking-recovery-status");
  status.textContent = message;
  status.dataset.error = String(error);
}

function showTrackingAccess() {
  const expiredOrInvalid = Boolean(trackingReceiptToken);
  trackingReceiptToken = "";
  hideTrackingDetails();
  trackedStatus = "";
  updateLocation(trackingId);
  updateOperatorLinks("", true);
  $("tracking-actions").hidden = true;
  $("tracking-access").hidden = false;
  $("contact").hidden = false;
  showTrackingMessage(expiredOrInvalid ? "El acceso de este enlace ya no está disponible." : "");
  if (expiredOrInvalid) $("tracking-access-title").focus({ preventScroll: true });
}

async function recoverTracking(event) {
  event.preventDefault();
  if (trackingRecoveryRequest || $("tracking-access").hidden || !ID_PATTERN.test(trackingId)) return;
  if (previewMode) {
    showTrackingRecoveryStatus("Prueba realizada. En una solicitud real, el enlace se enviaría al correo del remitente.");
    return;
  }
  const email = $("tracking-recovery-email").value.trim();
  if (!EMAIL_PATTERN.test(email)) {
    showTrackingRecoveryStatus("Ingresa el correo electrónico del remitente.", true);
    return;
  }
  const controller = new AbortController();
  trackingRecoveryRequest = controller;
  $("tracking-recovery-submit").disabled = true;
  showTrackingRecoveryStatus("Solicitando enlace…");
  try {
    const result = await postAppsScript({ action: "recoverTracking", id: trackingId, email }, 15000, controller);
    if (trackingRecoveryRequest !== controller) return;
    if (result?.ok === true) {
      $("tracking-recovery-form").reset();
      showTrackingRecoveryStatus("Si los datos coinciden, recibirás un enlace en unos minutos. Revisa también el correo no deseado.");
    } else {
      showTrackingRecoveryStatus(result?.code === "RECOVERY_BUSY" ? "Inténtalo otra vez en unos minutos." :
        "No pudimos solicitar el enlace. Revisa tu conexión o contacta al operador.", true);
    }
  } catch {
    if (trackingRecoveryRequest === controller) {
      showTrackingRecoveryStatus("No pudimos solicitar el enlace. Revisa tu conexión e inténtalo otra vez.", true);
    }
  } finally {
    if (trackingRecoveryRequest === controller) {
      trackingRecoveryRequest = null;
      $("tracking-recovery-submit").disabled = false;
    }
  }
}

function openTracking(id, record = null, receiptToken = "") {
  trackingRequest?.abort();
  trackingRequest = null;
  resetTrackingRecovery();
  hideTrackingDetails();
  if (trackingId !== id) trackedStatus = "";
  trackingId = id;
  trackingReceiptToken = ID_PATTERN.test(id) && RECEIPT_TOKEN_PATTERN.test(receiptToken) ? receiptToken : "";
  $("auth-gate").hidden = true;
  wizard.hidden = true;
  scheduleWizardReviewToast();
  $("tracking").hidden = false;
  $("saved-tracking").hidden = true;
  $("tracking-actions").hidden = false;
  $("refresh").removeAttribute("aria-busy");
  $("refresh").disabled = !ID_PATTERN.test(id);
  $("tracking-id").textContent = testPreview?.code ?? id;
  $("tracking-id-label").textContent = testPreview ? "Código de prueba" : "ID Solicitud";
  $("tracking-title").textContent = testPreview ? "Prueba de transferencia" : "Sigue tu transferencia";
  // Solo el registro confirmado y su vista previa traen la solicitud ya validada.
  if (record && trackingReceiptToken && !testPreview && stageIndex(record.status) === 0 && !record.comprobanteRecibido) {
    $("tracking-title").textContent = "Solicitud registrada";
    $("registration-mark").hidden = false;
    $("tracking").classList.add("is-registered");
  }
  renderTestSummary();
  setLookupOpen(false);
  focusHeading($("tracking-title"));
  trackView("seguimiento", $("tracking-title").textContent);
  if (!ID_PATTERN.test(id)) {
    showTrackingMessage("Revisa el código. El formato es TRF-AAAAMMDD-1234.", true);
    return;
  }
  if (!trackingReceiptToken) {
    showTrackingAccess();
    return;
  }

  updateLocation(id, trackingReceiptToken);
  updateOperatorLinks();
  showTrackingMessage();
  if (record) renderTracking(record);
  else void refreshTracking();
}

async function refreshTracking(manual = false) {
  if (receiptRequest || !trackingReceiptToken) return;
  if (previewMode) {
    const record = previewRecord();
    if (record) {
      renderTracking(record, manual);
      showTrackingMessage(manual ? "Estado de prueba actualizado." : "");
    } else if (testPreview?.outcome) {
      $("copy-link").disabled = false;
      showTrackingMessage("Consulta la columna Detalle en Sheets para revisar este caso.");
    } else {
      showTrackingMessage("No encontramos esa solicitud. Revisa el código e intenta de nuevo.", true);
    }
    return;
  }
  if (!isConfigured()) {
    showTrackingMessage("La consulta todavía no está habilitada. Falta conectar Google Apps Script.", true);
    return;
  }

  trackingRequest?.abort();
  const controller = new AbortController();
  trackingRequest = controller;
  const id = trackingId;
  $("refresh").disabled = true;
  $("refresh").setAttribute("aria-busy", "true");
  showTrackingMessage("Consultando estado…");
  const started = performance.now();

  try {
    const result = await postAppsScript({ action: "lookupTracking", id, receiptToken: trackingReceiptToken }, 20000, controller);
    if (trackingRequest !== controller) return;
    if (result?.ok && result.id === id && validTracking(result)) {
      if (performance.now() - started >= 3000) reportDiagnostic("TRACKING_SLOW", "seguimiento", performance.now() - started);
      if (manual) trackEvent("tracking_refresh", { result: "success" });
      renderTracking(result, manual);
      showTrackingMessage(manual ? "Estado actualizado." : "");
    } else if (result?.code === "TRACKING_ACCESS_REQUIRED") {
      if (manual) trackEvent("tracking_refresh", { result: "access_required" });
      showTrackingAccess();
    } else {
      reportDiagnostic("TRACKING_ERROR", "seguimiento", performance.now() - started);
      if (manual) trackEvent("tracking_refresh", { result: "error" });
      showTrackingMessage("No pudimos consultar el estado. Vuelve a intentarlo.", true);
    }
  } catch {
    if (trackingRequest === controller) {
      reportDiagnostic("TRACKING_ERROR", "seguimiento", performance.now() - started);
      if (manual) trackEvent("tracking_refresh", { result: "error" });
      showTrackingMessage("No pudimos consultar el estado. Revisa tu conexión e intenta de nuevo. Código TRACKING_ERROR.", true);
    }
  } finally {
    if (trackingRequest === controller) {
      trackingRequest = null;
      $("refresh").disabled = Boolean(receiptRequest);
      $("refresh").removeAttribute("aria-busy");
    }
  }
}

async function copyText(value, focusTarget) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Portapapeles no disponible");
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const copyField = document.createElement("textarea");
    copyField.value = value;
    copyField.readOnly = true;
    copyField.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    document.body.append(copyField);
    copyField.select();
    copyField.setSelectionRange(0, value.length);
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      // El navegador puede bloquear el acceso al portapapeles.
    } finally {
      copyField.remove();
      focusTarget?.focus({ preventScroll: true });
    }
    return copied;
  }
}

async function copyTrackingLink() {
  const id = trackingId;
  const copied = await copyText(window.location.href, $("copy-link"));
  if (trackingId === id) {
    if (copied) trackEvent("tracking_link_copy");
    showTrackingMessage(copied ? "Enlace copiado." : "Copia el enlace desde la barra de direcciones.", !copied);
  }
}

function showSavedTracking() {
  if (previewMode) return;
  $("saved-tracking").hidden = true;
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_TRACKING_KEY));
    if (!saved) return;
    if (!ID_PATTERN.test(saved.id) || !Number.isFinite(saved.until) || saved.until <= Date.now()) {
      localStorage.removeItem(LAST_TRACKING_KEY);
      return;
    }
    const url = new URL("./", window.location.href);
    url.searchParams.set("id", saved.id);
    if (RECEIPT_TOKEN_PATTERN.test(saved.token)) url.hash = "comprobante=" + saved.token;
    $("resume-tracking").href = url;
    $("saved-tracking").hidden = false;
  } catch {
    // El navegador puede bloquear el almacenamiento.
  }
}

function rememberTracking() {
  if (previewMode || !trackingReceiptToken || !ID_PATTERN.test(trackingId)) return;
  try {
    localStorage.setItem(LAST_TRACKING_KEY, JSON.stringify({
      id: trackingId, token: trackingReceiptToken, until: Date.now() + 86400000
    }));
    showTrackingMessage("Solicitud guardada por 24 horas en este dispositivo.");
  } catch {
    showTrackingMessage("No pudimos guardarla aquí. Puedes copiar el enlace.", true);
  }
}

function writeSavedProfile(record) {
  if (previewMode) previewProfile = record;
  else if (record) localStorage.setItem(SAVED_PROFILE_KEY, JSON.stringify(record));
  else localStorage.removeItem(SAVED_PROFILE_KEY);
}

function readSavedProfile() {
  try {
    const record = previewMode ? previewProfile : JSON.parse(localStorage.getItem(SAVED_PROFILE_KEY));
    if (!record || !Number.isSafeInteger(record.until)) return null;
    if (record.until <= Date.now()) {
      writeSavedProfile(null);
      return null;
    }
    return /^[A-Za-z0-9+/]{22}==$/.test(record.salt) && /^[A-Za-z0-9+/]{16}$/.test(record.iv) &&
      typeof record.ciphertext === "string" && record.ciphertext.length <= 8192 ? record : null;
  } catch {
    return null;
  }
}

function updateSavedProfile() {
  $("saved-profile").hidden = Boolean(accountUser) || !readSavedProfile();
}

function showProfileStatus(id, message, error = false) {
  const status = $(id);
  status.dataset.error = String(error);
  status.textContent = message;
}

function openProfile(mode) {
  const saving = mode === "save";
  const status = saving ? "review-profile-status" : "saved-profile-status";
  showProfileStatus(status, "");
  if (!window.crypto?.subtle) {
    showProfileStatus(status, "Abre la web con HTTPS para usar datos guardados.", true);
    return;
  }
  const saved = readSavedProfile();
  if (!saving && !saved) {
    updateSavedProfile();
    showProfileStatus(status, "Los datos guardados ya no están disponibles.", true);
    return;
  }
  profileMode = mode;
  $("profile-dialog-title").textContent = saving ? "Guardar datos para otra solicitud" : "Usar datos guardados";
  $("profile-dialog-description").textContent = saving ?
    (previewMode ? "Prueba con datos ficticios. Se borran al recargar la vista de prueba. " :
      "Los datos se cifran en este navegador por 30 días para autocompletar otra solicitud. Puedes eliminarlos cuando quieras. ") +
    (saved ? "Esto reemplazará los datos guardados. " : "") +
    "Usa una frase única de al menos 12 caracteres. Si la olvidas, tendrás que guardar los datos de nuevo." :
    "Ingresa la clave que creaste para cargar los datos." +
    (formStarted ? " Esto reemplazará el borrador abierto." : "");
  $("profile-form").reset();
  $("profile-save-details").hidden = !saving;
  $("profile-repeat-label").hidden = !saving;
  $("profile-repeat").disabled = !saving;
  $("profile-repeat").required = saving;
  $("profile-passphrase").autocomplete = saving ? "new-password" : "off";
  $("profile-submit").textContent = saving ? "Guardar en este navegador" : "Cargar datos";
  showProfileStatus("profile-dialog-status", "");
  $("profile-dialog").showModal();
  $("profile-dialog-title").focus();
}

function closeProfile() {
  const mode = profileMode;
  profileMode = "";
  $("profile-form").reset();
  $("profile-dialog").close();
  if (mode === "save" && $("review-dialog").open) $("remember-profile").focus({ preventScroll: true });
  if (mode === "reuse" && !wizard.hidden) {
    $($("saved-profile").hidden ? "sender-title" : "reuse-profile").focus({ preventScroll: true });
  }
}

function captureProfile() {
  return {
    ...Object.fromEntries(PROFILE_TEXT_FIELDS.map((id) => [id, $(id).value.trim()])),
    prefix: phoneCountrySelect.value,
    origin: originSelect.value,
    destination: destinationSelect.value,
    paymentMethod: $("origin-bank").value,
    bank: destinationSelect.value === "VE" ? $("recipient-bank-ve").value :
      (RECIPIENT_BANKS[destinationSelect.value] || []).find((name) => name === $("recipient-bank").value) || "",
    accountType: selectedAccountType()
  };
}

function applyProfile(profile) {
  resetWizard(false);
  for (const id of PROFILE_TEXT_FIELDS) {
    const value = profile[id];
    const field = $(id);
    if (typeof value === "string" && value.length <= field.maxLength) field.value = value;
  }
  for (const [select, value] of [[originSelect, profile.origin], [destinationSelect, profile.destination],
    [phoneCountrySelect, profile.prefix]]) {
    if (Array.from(select.options).some((option) => option.value === value)) select.value = value;
  }
  resetReviewContact();
  const destination = destinationSelect.value;
  if (destination === "VE") {
    if (BANKS_VE.some(([code]) => code === profile.bank)) $("recipient-bank-ve").value = profile.bank;
  } else if ((RECIPIENT_BANKS[destination] || []).includes(profile.bank)) $("recipient-bank").value = profile.bank;
  const group = destination === "VE" ? "account-type-ve" : "account-type";
  const radio = Array.from(wizard.elements.namedItem(group)).find((option) => option.value === profile.accountType);
  if (radio) radio.checked = true;
  draftPaymentMethod = typeof profile.paymentMethod === "string" ? profile.paymentMethod.slice(0, 120) : "";
  $("origin-bank").value = "";
  updatePaymentMethods();
  updateCountryLabels();
  updateAccountField(true);
  phonePrefixEdited = true;
  formStarted = true;
  saveWizardDraft();
}

async function profileCipher(passphrase, record, usage) {
  const encoder = new TextEncoder();
  const decode = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  const subtle = window.crypto.subtle;
  const secret = await subtle.importKey("raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle.deriveKey({
    name: "PBKDF2", hash: "SHA-256", salt: decode(record.salt), iterations: 600000
  }, secret, { name: "AES-GCM", length: 256 }, false, [usage]);
  return [key, {
    name: "AES-GCM", iv: decode(record.iv), additionalData: encoder.encode(SAVED_PROFILE_KEY + ":" + record.until)
  }];
}

async function submitProfile(event) {
  event.preventDefault();
  const passphrase = $("profile-passphrase").value;
  const saving = profileMode === "save";
  const status = "profile-dialog-status";
  if (passphrase.trim().length < 12) {
    showProfileStatus(status, "Ingresa una clave de al menos 12 caracteres.", true);
    return;
  }
  if (saving && passphrase !== $("profile-repeat").value) {
    showProfileStatus(status, "Las dos claves deben coincidir.", true);
    $("profile-repeat").focus();
    return;
  }
  const submit = $("profile-submit");
  if (submit.disabled) return;
  submit.disabled = $("profile-cancel").disabled = true;
  showProfileStatus(status, saving ? "Guardando datos…" : "Abriendo datos guardados…");
  try {
    if (saving) {
      const encode = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
      const record = {
        until: Date.now() + PROFILE_TTL,
        salt: encode(window.crypto.getRandomValues(new Uint8Array(16))),
        iv: encode(window.crypto.getRandomValues(new Uint8Array(12)))
      };
      const data = new TextEncoder().encode(JSON.stringify(captureProfile()));
      const [key, algorithm] = await profileCipher(passphrase, record, "encrypt");
      record.ciphertext = encode(await window.crypto.subtle.encrypt(algorithm, key, data));
      writeSavedProfile(record);
      updateSavedProfile();
      showProfileStatus("review-profile-status", previewMode ?
        "Datos de prueba guardados en esta vista." : "Datos guardados por 30 días en este navegador.");
    } else {
      const record = readSavedProfile();
      if (!record) {
        showProfileStatus(status, "Los datos guardados ya no están disponibles.", true);
        return;
      }
      const [key, algorithm] = await profileCipher(passphrase, record, "decrypt");
      const bytes = Uint8Array.from(atob(record.ciphertext), (char) => char.charCodeAt(0));
      const data = await window.crypto.subtle.decrypt(algorithm, key, bytes);
      const profile = JSON.parse(new TextDecoder().decode(data));
      if (readSavedProfile()?.ciphertext !== record.ciphertext) {
        showProfileStatus(status, "Los datos guardados cambiaron o ya no están disponibles.", true);
        return;
      }
      applyProfile(profile);
      showProfileStatus("saved-profile-status", "Datos cargados. Revisa la información y completa los documentos, el monto y la cuenta de destino.");
    }
    closeProfile();
  } catch {
    showProfileStatus(status, saving ? "No pudimos guardar los datos en este navegador." :
      "No pudimos abrir los datos. Comprueba la clave del perfil.", true);
  } finally {
    submit.disabled = $("profile-cancel").disabled = false;
  }
}

function resetWizard(withPreviewData = previewMode) {
  clearWizardDraft();
  wizard.reset();
  originSelect.value = DEFAULT_ORIGIN_COUNTRY;
  destinationSelect.value = "VE";
  resetReviewContact();
  setRecentExpanded(false);
  phonePrefixEdited = false;
  phoneCountrySelect.value = suggestedPhoneCountry;
  pendingAttempt = null;
  pendingAccountContext = null;
  draftPaymentMethod = "";
  senderEditReturnStep = null;
  acceptedQuote = null;
  formStarted = false;
  formSubmitted = false;
  if (withPreviewData) fillPreviewWizard();
  updateAccountField();
  updateCountryLabels();
  updatePaymentMethods();
  if (previewMode) $("origin-bank").value = DEFAULT_PAYMENT_METHOD;
  updateCalculator();
  showStep(0, false);
}

function clearWizardDraft() {
  if (previewMode) return;
  try {
    sessionStorage.removeItem(WIZARD_DRAFT_KEY);
  } catch {
    // The form also works without session storage.
  }
}

function saveWizardDraft() {
  if (previewMode || wizard.hidden) return;
  const fields = Object.fromEntries(DRAFT_FIELDS.map((id) => [id, $(id).value]));
  fields["origin-bank"] = fields["origin-bank"] || draftPaymentMethod;
  const accounts = Object.fromEntries(DRAFT_ACCOUNT_GROUPS.map((name) =>
    [name, wizard.querySelector(`input[name="${name}"]:checked`)?.value]));
  if (!formStarted && !step && !pendingAttempt &&
      !DRAFT_FIELDS.some((id) => $(id).tagName === "INPUT" && fields[id])) return;
  try {
    sessionStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify({
      step, fields, accounts, acceptedQuote, pendingAttempt, pendingAccountContext, formSubmitted, phonePrefixEdited,
      owner: accountUser?.id || null, senderEditReturnStep, saveRecipient: $("save-recipient-toggle").checked,
      reviewConsent: $("recipient-review-consent").checked, reviewOpen: $("review-dialog").open
    }));
  } catch {
    // A blocked storage area must not interrupt an application.
  }
}

function restoreWizardDraft() {
  let draft;
  try {
    draft = JSON.parse(sessionStorage.getItem(WIZARD_DRAFT_KEY));
  } catch {
    clearWizardDraft();
    return;
  }
  if (!draft?.fields || !Number.isInteger(draft.step) || draft.step < 0 || draft.step >= panels.length) return;
  if (draft.owner && draft.owner !== accountUser?.id) return;
  for (const id of DRAFT_FIELDS) {
    const field = $(id);
    const value = draft.fields[id];
    if (typeof value !== "string") continue;
    if (id === "origin-bank") draftPaymentMethod = value.slice(0, 120);
    else if (field.tagName === "SELECT") {
      if (Array.from(field.options).some((option) => option.value === value)) field.value = value;
    } else if (field.maxLength < 0 || value.length <= field.maxLength) field.value = value;
  }
  if (!draft.fields["recipient-phone-country"]) $("recipient-phone-country").value = destinationSelect.value;
  updateReviewPermission();
  $("recipient-review-consent").checked = draft.reviewConsent === true && !$("recipient-permission").hidden;
  for (const name of DRAFT_ACCOUNT_GROUPS) {
    const match = Array.from(wizard.querySelectorAll(`input[name="${name}"]`))
      .find((radio) => radio.value === draft.accounts?.[name]);
    if (match) match.checked = true;
  }

  const attempt = draft.pendingAttempt;
  if (draft.step === 2 && attempt?.formVersion === 2 && ID_PATTERN.test(attempt.id) &&
      RECEIPT_TOKEN_PATTERN.test(attempt.requestKey) && RECEIPT_TOKEN_PATTERN.test(attempt.receiptToken)) {
    pendingAttempt = attempt;
    const context = draft.pendingAccountContext;
    if (context?.uid === accountUser?.id && context &&
        Object.values(COUNTRIES).some(({ prefix }) => prefix === context.prefix)) pendingAccountContext = context;
  }
  $("save-recipient-toggle").checked = draft.saveRecipient !== false;
  acceptedQuote = validServerQuote(draft.acceptedQuote) ? draft.acceptedQuote : null;
  formStarted = true;
  formSubmitted = draft.formSubmitted === true;
  phonePrefixEdited = draft.phonePrefixEdited === true || Boolean($("sender-phone").value);
  updateCountryLabels();
  updateAccountField(true);
  senderEditReturnStep = accountUser && [1, 2].includes(draft.senderEditReturnStep) ? draft.senderEditReturnStep : null;
  showStep(draft.step === 0 && accountUser && senderEditReturnStep === null ? 1 : draft.step, false);
  setSubmitting(false);
  if (pendingAttempt) {
    showWizardMessage(`Pulsa «Verificar registro» para comprobar la solicitud ${pendingAttempt.id}.`);
  } else if (draft.step === 2) {
    void restoreDraftReview(draft.reviewOpen === true);
  }
  return true;
}

async function restoreDraftReview(reopen) {
  restoringReview = true;
  try {
    await updateQuote();
  } finally {
    restoringReview = false;
  }
  if (wizard.hidden || step !== 2 || pendingAttempt) return;
  if (!sameQuote(quote, acceptedQuote)) {
    showQuoteReview("La cotización cambió. Revisa la tasa y el total a pagar antes de continuar.");
    return;
  }
  if (!$("origin-bank").value) {
    if (draftPaymentMethod) showWizardMessage("Estamos comprobando el medio de pago guardado. Revisa la conexión e intenta nuevamente.");
    else {
      showStep(1);
      showWizardMessage("Elige un medio de pago disponible para continuar.");
    }
    return;
  }
  if (reopen && !$("review-dialog").open && !panels[2].contains(document.activeElement)) openReview();
}

function leaveTracking() {
  trackingRequest?.abort();
  trackingRequest = null;
  resetTrackingRecovery();
  hideTrackingDetails();
  trackingId = "";
  trackingReceiptToken = "";
  $("tracking").hidden = true;
  updateLocation();
  setLookupOpen(false);
}

function openWizard(reset = false, targetStep = reset ? (accountUser ? 1 : 0) : Math.max(step, accountUser ? 1 : 0)) {
  const resume = !previewMode && !reset && wizard.hidden && !formStarted;
  leaveTracking();
  if (reset) {
    reviewToastShown = false;
    reviewToastReadyAt = 0;
    hideWizardReviewToast();
    resetWizard();
  }
  $("auth-gate").hidden = true;
  wizard.hidden = false;
  if (resume && restoreWizardDraft()) {
    const heading = panels[step].querySelector("h1");
    focusHeading(heading);
    trackView(WIZARD_VIEWS[step], heading.textContent);
    showSavedTracking();
    return;
  }
  showStep(targetStep);
  if (reset) autofillSender();
  setSubmitting(false);
  showSavedTracking();
  if (pendingAttempt) showWizardMessage("Verifica el registro para confirmar el estado de la misma solicitud.");
}

function rememberGuest(active) {
  if (previewMode) return;
  try {
    if (active) sessionStorage.setItem(GUEST_SESSION_KEY, "true");
    else sessionStorage.removeItem(GUEST_SESSION_KEY);
    sessionStorage.removeItem("transferencias-express:guest-session:v1");
  } catch { /* El modo invitado también funciona en memoria. */ }
}

function guestWasSelected() {
  if (previewMode) return false;
  try {
    return sessionStorage.getItem(GUEST_SESSION_KEY) === "true" ||
      sessionStorage.getItem("transferencias-express:guest-session:v1") === "1";
  } catch { return false; }
}

function showAccess(focus = true) {
  if (!wizard.hidden) saveWizardDraft();
  leaveTracking();
  wizard.hidden = true;
  scheduleWizardReviewToast();
  $("saved-tracking").hidden = true;
  $("auth-gate").hidden = false;
  showProfileStatus("access-status", "");
  if (focus) focusHeading($("access-title"));
  trackView("acceso", $("access-title").textContent);
  void loadCustomerReviews();
}

// La portada solo recibe las opiniones públicas. El carrusel duplica tarjetas visuales,
// nunca el número de reseñas ni los elementos accesibles de la lista de lectura.
const reviewRail = $("reviews-rail");
let reviewFrame = 0;
let reviewResumeTimer;
let reviewResumeAt = 0;
let reviewScrollPosition = 0;
let reviewPointer = null;
let reviewVisible = false;
let reviewLoading = false;
let reviewLoadAttempted = false;
let reviewItems = [];
const TEAM_REVIEW_PREFIXES = ["Prueba interna ·", "Ejemplo del equipo ·"];
const TEAM_REVIEW_FILL_TARGET = 5;
const REVIEW_ROLE_ICONS = {
  Remitente: "M3 11.5 21 3l-8.5 18-2.1-7.4L3 11.5Zm7.4 2.1L21 3",
  Destinatario: "M12 3v10m-4-4 4 4 4-4M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"
};

function reviewCard({ role, stars, comment, example }) {
  const card = document.createElement("figure");
  card.className = "card glass-surface review-card";
  const byline = document.createElement("figcaption");
  byline.className = "review-byline";
  const participant = document.createElement("span");
  participant.className = "review-participant";
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("focusable", "false");
  const path = document.createElementNS(icon.namespaceURI, "path");
  path.setAttribute("d", REVIEW_ROLE_ICONS[role]);
  icon.append(path);
  participant.append(icon, role);
  byline.append(participant);
  if (example) {
    const source = document.createElement("span");
    source.className = "review-source";
    source.textContent = "Prueba interna";
    byline.append(source);
  } else {
    const rating = document.createElement("span");
    rating.className = "review-stars";
    rating.setAttribute("role", "img");
    rating.setAttribute("aria-label", stars + " de 5 estrellas");
    rating.textContent = "★".repeat(stars) + "☆".repeat(5 - stars);
    byline.append(rating);
  }
  const quote = document.createElement("blockquote");
  quote.textContent = "“" + comment + "”";
  card.append(byline, quote);
  return card;
}

function syncReviewMotion() {
  cancelAnimationFrame(reviewFrame);
  clearTimeout(reviewResumeTimer);
  const firstCopy = reviewRail.children[reviewItems.length];
  if (reducedMotion.matches || !firstCopy || !reviewVisible || document.hidden || reviewPointer !== null ||
      $("reviews-list").open || $("auth-gate").hidden || reviewRail.matches(":focus-visible")) return;
  const wait = reviewResumeAt - performance.now();
  if (wait > 0) {
    reviewResumeTimer = setTimeout(syncReviewMotion, wait);
    return;
  }
  const cycle = firstCopy.getBoundingClientRect().left - reviewRail.firstElementChild.getBoundingClientRect().left;
  if (cycle <= 0) return;
  const started = performance.now();
  let last = started;
  let distance = reviewRail.scrollLeft % cycle;
  const frame = (now) => {
    const ramp = Math.min(1, Math.max(0, now - started) / 1400);
    distance = (distance + Math.max(0, Math.min(now - last, 80)) * 0.024 * ramp ** 2) % cycle;
    last = now;
    reviewRail.scrollLeft = distance;
    reviewScrollPosition = reviewRail.scrollLeft;
    reviewFrame = requestAnimationFrame(frame);
  };
  reviewFrame = requestAnimationFrame(frame);
}

function pauseReviewMotion() {
  reviewResumeAt = performance.now() + 5000;
  syncReviewMotion();
}

function drawReviews() {
  const count = reviewItems.length;
  const summary = $("reviews-summary");
  $("customer-reviews").hidden = false;
  $("reviews-empty").hidden = count > 0;
  $("reviews-read").hidden = reviewRail.hidden = !count;
  reviewRail.replaceChildren(...reviewItems.map(reviewCard));
  reviewScrollPosition = reviewRail.scrollLeft = 0;
  if (count > 1 && !reducedMotion.matches) {
    for (const card of Array.from(reviewRail.children)) {
      const copy = card.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      reviewRail.append(copy);
    }
  }
  const customerItems = reviewItems.filter(item => !item.example);
  const customerCount = customerItems.length;
  const hasExamples = customerCount < count;
  const title = hasExamples ? "Reseñas y pruebas" : "Reseñas de clientes";
  $("reviews-heading").textContent = $("reviews-list-title").textContent = title;
  reviewRail.setAttribute("aria-label", title + ". Desliza para leer más");
  const average = customerCount
    ? (customerItems.reduce((sum, item) => sum + item.stars, 0) / customerCount).toFixed(1).replace(".", ",") : "";
  summary.textContent = customerCount
    ? average + " de 5 · " + (customerCount === 1 ? "1 reseña publicada" : customerCount + " reseñas recientes") : "";
  if (previewMode) summary.textContent = "Ejemplos ficticios · Solo vista previa";
  syncReviewMotion();
}

async function loadCustomerReviews() {
  if (reviewLoading || samplePaymentMode || authMailAction) return;
  reviewLoading = true;
  reviewLoadAttempted = true;
  try {
    const result = previewMode ? { ok: true, reviews: [
      { role: "Remitente", stars: 5, comment: "Ejemplo de envío. Pude seguir cada etapa desde el celular." },
      { role: "Destinatario", stars: 4, comment: "Ejemplo de recepción. Me gustó recibir la confirmación del envío." },
      { role: "Remitente", stars: 4, comment: "Ejemplo de atención. Me ayudaron a encontrar el comprobante." }
    ] } : await postAppsScript({ action: "listReviews" }, 12000);
    if (!result?.ok || !Array.isArray(result.reviews)) throw new Error();
    const publicItems = result.reviews.filter(({ role, stars, comment }) =>
      ["Remitente", "Destinatario"].includes(role) && Number.isInteger(stars) && stars >= 1 && stars <= 5 &&
      typeof comment === "string" && comment.length <= 240);
    const examples = [];
    const customerItems = [];
    for (const item of publicItems) {
      const comment = item.comment.trim();
      if (!comment) continue;
      const prefix = TEAM_REVIEW_PREFIXES.find(value => comment.startsWith(value));
      if (prefix) {
        const exampleText = comment.slice(prefix.length).trim();
        if (exampleText) examples.push({ ...item, comment: exampleText, example: true });
      } else {
        customerItems.push(item);
      }
    }
    const remaining = Math.max(0, TEAM_REVIEW_FILL_TARGET - customerItems.length);
    reviewItems = [...customerItems, ...examples.slice(0, remaining)];
    drawReviews();
  } catch {
    // Las reseñas no condicionan el inicio de sesión ni las transferencias.
    reviewItems = [];
    $("customer-reviews").hidden = true;
  } finally {
    reviewLoading = false;
    if (!wizard.hidden) scheduleWizardReviewToast();
  }
}

const wizardReviewToast = $("wizard-review-toast");
let reviewToastShown = false;
let reviewToastReadyAt = 0;
let reviewToastTimer;
let reviewToastHideTimer;

function hideWizardReviewToast() {
  clearTimeout(reviewToastHideTimer);
  wizardReviewToast.hidden = true;
  wizardReviewToast.classList.remove("is-leaving");
  wizardReviewToast.replaceChildren();
}

function canShowWizardReviewToast() {
  const viewport = window.visualViewport;
  const keyboardOpen = viewport?.scale === 1 && viewport.height < window.innerHeight * 0.8;
  return !wizard.hidden && !document.hidden && !keyboardOpen && !submitting &&
    !pendingAttempt && !samplePaymentMode && !authMailAction && $("wizard-message").hidden &&
    $("lookup-form").hidden && !document.querySelector("dialog[open]");
}

function scheduleWizardReviewToast() {
  clearTimeout(reviewToastTimer);
  if (wizard.hidden) reviewToastReadyAt = 0;
  if (!canShowWizardReviewToast()) {
    if (!wizardReviewToast.hidden) hideWizardReviewToast();
    return;
  }
  if (reviewToastShown) return;
  if (!reviewToastReadyAt) reviewToastReadyAt = Date.now() + (previewMode ? 2000 : 4000);
  if (!reviewLoadAttempted) {
    void loadCustomerReviews();
    return;
  }
  if (reviewLoading || !reviewItems.length) return;
  reviewToastTimer = setTimeout(showWizardReviewToast, Math.max(0, reviewToastReadyAt - Date.now()));
}

function showWizardReviewToast() {
  if (reviewToastShown || !canShowWizardReviewToast() || !reviewItems.length) return;
  const item = reviewItems[Math.floor(Math.random() * reviewItems.length)];
  const card = reviewCard(previewMode ? { ...item, example: true } : item);
  if (previewMode) card.querySelector(".review-source").textContent = "Vista previa";
  card.classList.add("glass-surface-elevated");
  wizardReviewToast.replaceChildren(card);
  wizardReviewToast.hidden = false;
  reviewToastShown = true;
  reviewToastHideTimer = setTimeout(() => {
    if (reducedMotion.matches) hideWizardReviewToast();
    else {
      wizardReviewToast.classList.add("is-leaving");
      reviewToastHideTimer = setTimeout(hideWizardReviewToast, 250);
    }
  }, 7000);
}

for (const event of ["focusin", "focusout", "close", "visibilitychange"]) {
  document.addEventListener(event, scheduleWizardReviewToast, true);
}
window.visualViewport?.addEventListener("resize", scheduleWizardReviewToast);

if ("IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    reviewVisible = entry.isIntersecting;
    syncReviewMotion();
  }).observe(reviewRail);
} else reviewVisible = true;
reviewRail.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary) return;
  reviewPointer = event.pointerId;
  pauseReviewMotion();
});
for (const event of ["pointerup", "pointercancel"]) {
  window.addEventListener(event, ({ pointerId }) => {
    if (reviewPointer !== pointerId) return;
    reviewPointer = null;
    pauseReviewMotion();
  });
}
window.addEventListener("blur", () => {
  if (reviewPointer === null) return;
  reviewPointer = null;
  pauseReviewMotion();
});
for (const event of ["wheel", "focus", "blur", "click"]) {
  reviewRail.addEventListener(event, pauseReviewMotion, { passive: true });
}
reviewRail.addEventListener("scroll", () => {
  if (reviewScrollPosition === reviewRail.scrollLeft) return;
  reviewScrollPosition = reviewRail.scrollLeft;
  pauseReviewMotion();
}, { passive: true });
document.addEventListener("visibilitychange", syncReviewMotion);
window.addEventListener("resize", syncReviewMotion);
reducedMotion.addEventListener?.("change", () => {
  if (reviewItems.length) drawReviews();
});
$("reviews-read").addEventListener("click", () => {
  $("reviews-cards").replaceChildren(...reviewItems.map(reviewCard));
  $("reviews-list").showModal();
  syncReviewMotion();
});
$("reviews-list").addEventListener("close", syncReviewMotion);

const feedbackDialog = $("feedback-dialog");
const feedbackForm = $("feedback-form");
const promptedReviews = new Set();
let feedbackContext = null;
let feedbackTimer = 0;
let inviteRequest = null;
let completionTimer = 0;
let completionCheck = null;

function stopWatchingTransfer() {
  clearInterval(completionTimer);
  completionCheck?.abort();
  completionCheck = null;
}

// Solo redibuja si avanza de etapa. Conserva el límite de 15 consultas y los archivos seleccionados.
function watchTransferCompletion(result, stage) {
  stopWatchingTransfer();
  if (stage === STAGES.length || previewMode || samplePaymentMode || result.pruebaPago || !trackingReceiptToken) return;
  let checks = 0;
  completionTimer = setInterval(async () => {
    if (document.hidden || trackingRequest || completionCheck || receiptRequest ||
        document.querySelector("dialog[open]") || $("receipt-file").files.length) return;
    if (++checks >= 15) clearInterval(completionTimer);
    const controller = new AbortController();
    completionCheck = controller;
    try {
      const next = await postAppsScript({ action: "lookupTracking", id: trackingId, receiptToken: trackingReceiptToken }, 16000, controller);
      if (completionCheck !== controller || trackingRequest || receiptRequest || document.hidden ||
          $("receipt-file").files.length || document.querySelector("dialog[open]")) return;
      if (next?.ok && next.id === trackingId && validTracking(next) && stageIndex(next.status) + 1 > completedStages) {
        renderTracking(next, false, true);
        showTrackingMessage("");
      }
    } catch { /* El botón Actualizar estado sigue disponible aunque falle la consulta de fondo. */ }
    finally { if (completionCheck === controller) completionCheck = null; }
  }, 60000);
}

function resetFeedback() {
  clearTimeout(feedbackTimer);
  inviteRequest?.abort();
  inviteRequest = null;
  if (feedbackContext?.receiptToken) feedbackDialog.close();
  $("feedback-actions").hidden = true;
  $("feedback-invite").disabled = false;
  $("feedback-invite").hidden = false;
  $("feedback-sharing").hidden = true;
  $("feedback-link").value = "";
  showProfileStatus("feedback-invite-status", "");
}

function renderFeedback(result, stage) {
  if (stage !== STAGES.length || result.pruebaPago || samplePaymentMode || !trackingReceiptToken ||
      (!previewMode && typeof result.senderReviewed !== "boolean")) {
    resetFeedback();
    return;
  }
  const id = trackingId;
  $("feedback-actions").hidden = false;
  $("feedback-open").hidden = Boolean(result.senderReviewed);
  $("feedback-thanks").hidden = !result.senderReviewed;
  $("feedback-invite-panel").hidden = Boolean(result.recipientReviewed);
  clearTimeout(feedbackTimer);
  if (!result.senderReviewed && !promptedReviews.has(id)) {
    feedbackTimer = setTimeout(() => {
      if (id === trackingId && !document.hidden && !$("feedback-open").hidden && !document.querySelector("dialog[open]")) {
        $("feedback-open").click();
      }
    }, reducedMotion.matches ? 0 : 1350);
  }
}

function feedbackMessage(message, error = false) {
  showProfileStatus("feedback-status", message, error);
}

function finishFeedback(context) {
  feedbackForm.hidden = true;
  $("feedback-retry").hidden = true;
  $("feedback-dismiss").textContent = "Cerrar";
  $("feedback-title").textContent = "¡Gracias por tu opinión!";
  $("feedback-intro").textContent = previewMode ? "Vista previa. No se guardó ningún dato." :
    "Ya recibimos tu comentario. Solo se publica con tu permiso y después de revisarlo.";
  feedbackMessage("");
  if (context.receiptToken && context.id === trackingId) {
    $("feedback-open").hidden = true;
    $("feedback-thanks").hidden = false;
  }
  $("feedback-dismiss").focus();
}

function updateFeedbackControls() {
  for (const input of feedbackForm.querySelectorAll('[name="rating"]')) {
    input.parentElement.classList.toggle("is-rated", Number(input.value) <= Number(feedbackForm.elements.rating.value));
  }
  $("feedback-submit").textContent = previewMode ? "Simular envío" :
    $("feedback-consent").checked ? "Enviar para revisión" : "Enviar comentario privado";
}

async function openFeedback(context) {
  feedbackContext = context;
  feedbackForm.reset();
  updateFeedbackControls();
  $("feedback-submit").disabled = false;
  $("feedback-dismiss").textContent = "Ahora no";
  $("feedback-retry").hidden = true;
  $("feedback-title").textContent = context.invitation ? (previewMode ? "¿Cómo fue recibir el dinero?" : "¿Cómo fue tu experiencia?") : "¿Cómo fue tu envío?";
  $("feedback-intro").textContent = previewMode ? "Vista previa. Tu opinión no se guardará." :
    "Tu opinión es opcional y nos ayuda a mejorar. Solo se publica si lo autorizas.";
  feedbackForm.hidden = !previewMode && Boolean(context.invitation);
  feedbackForm.inert = false;
  feedbackMessage("");
  if (!feedbackDialog.open) feedbackDialog.showModal();
  if (!context.invitation || previewMode) return;
  feedbackMessage("Verificando invitación…");
  try {
    const result = await postAppsScript({ action: "checkReview", ...context }, 15000);
    if (feedbackContext !== context) return;
    if (result?.code === "REVIEW_UNAVAILABLE") {
      feedbackMessage("La invitación venció o ya no está disponible.", true);
    } else if (result?.ok && result.submitted === true) finishFeedback(context);
    else if (result?.ok && result.submitted === false) {
      $("feedback-title").textContent = result.role === "Remitente" ? "¿Cómo fue tu envío?" : "¿Cómo fue recibir el dinero?";
      feedbackMessage("");
      feedbackForm.hidden = false;
    } else throw new Error();
  } catch {
    if (feedbackContext !== context) return;
    feedbackMessage("No pudimos verificar la invitación. Comprueba tu conexión.", true);
    $("feedback-retry").hidden = false;
  }
}

$("feedback-open").addEventListener("click", () => {
  clearTimeout(feedbackTimer);
  promptedReviews.add(trackingId);
  void openFeedback({ id: trackingId, receiptToken: trackingReceiptToken });
});
$("feedback-retry").addEventListener("click", () => void openFeedback(feedbackContext));
feedbackDialog.addEventListener("close", () => {
  feedbackContext = null;
  feedbackForm.reset();
  feedbackMessage("");
});
feedbackForm.addEventListener("change", updateFeedbackControls);
feedbackForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const context = feedbackContext;
  if (!context || $("feedback-submit").disabled) return;
  const comment = $("feedback-text").value.trim();
  if (!comment) {
    feedbackMessage("Escribe un comentario breve.", true);
    $("feedback-text").focus();
    return;
  }
  if (previewMode) return finishFeedback(context);
  $("feedback-submit").disabled = true;
  feedbackForm.inert = true;
  feedbackMessage("Guardando tu opinión…");
  try {
    const result = await postAppsScript({ action: "submitReview", ...context, comment,
      stars: Number(feedbackForm.elements.rating.value), consent: $("feedback-consent").checked }, 24000);
    if (feedbackContext !== context) return;
    if (result?.ok && result.submitted === true) finishFeedback(context);
    else if (["INVALID_REVIEW", "REVIEW_UNAVAILABLE"].includes(result?.code)) feedbackMessage(result.error, true);
    else throw new Error();
  } catch {
    if (feedbackContext === context) feedbackMessage("No pudimos confirmar el envío. Vuelve a intentarlo con este comentario.", true);
  } finally {
    if (feedbackContext === context) {
      feedbackForm.inert = false;
      $("feedback-submit").disabled = false;
    }
  }
});

$("feedback-invite").addEventListener("click", async () => {
  if (previewMode) {
    showProfileStatus("feedback-invite-status", "Vista previa. Solo los envíos reales generan invitaciones.");
    return;
  }
  const controller = new AbortController();
  inviteRequest = controller;
  $("feedback-invite").disabled = true;
  showProfileStatus("feedback-invite-status", "Creando enlace…");
  try {
    const result = await postAppsScript({ action: "inviteReview", id: trackingId, receiptToken: trackingReceiptToken }, 20000, controller);
    if (inviteRequest !== controller) return;
    if (!result?.ok || !RECEIPT_TOKEN_PATTERN.test(result.invitation)) throw new Error();
    const url = new URL(window.location.pathname, window.location.origin);
    url.hash = "resena=" + trackingId + "." + result.invitation;
    $("feedback-link").value = url.href;
    $("feedback-sharing").hidden = false;
    $("feedback-invite").hidden = true;
    $("feedback-share").hidden = !navigator.share;
    showProfileStatus("feedback-invite-status", "Comparte este enlace solo con el destinatario.");
    $("feedback-link").focus({ preventScroll: true });
    $("feedback-sharing").scrollIntoView({ block: "center" });
  } catch {
    if (inviteRequest === controller) showProfileStatus("feedback-invite-status", "No pudimos crear el enlace. Actualiza el estado y vuelve a intentarlo.", true);
  } finally {
    if (inviteRequest === controller) {
      inviteRequest = null;
      $("feedback-invite").disabled = false;
    }
  }
});
$("feedback-copy").addEventListener("click", async () => {
  const copied = await copyText($("feedback-link").value, $("feedback-copy"));
  showProfileStatus("feedback-invite-status", copied ? "Invitación copiada." : "Selecciona y copia el enlace de arriba.", !copied);
});
$("feedback-share").addEventListener("click", async () => {
  try {
    await navigator.share({ text: "¿Cómo fue recibir tu transferencia? ¿Qué podríamos mejorar? Solo publicaremos tu reseña de forma anónima y con tu permiso.", url: $("feedback-link").value });
  } catch (error) {
    if (error.name !== "AbortError") showProfileStatus("feedback-invite-status", "Copia el enlace para compartirlo.", true);
  }
});

function openReviewInvitation(invitation) {
  if (RECEIPT_TOKEN_PATTERN.test(invitation)) return void openFeedback({ invitation });
  const [id, token, extra] = invitation.split(".");
  if (ID_PATTERN.test(id) && RECEIPT_TOKEN_PATTERN.test(token) && extra === undefined) {
    void openFeedback({ id, invitation: token });
  } else {
    $("feedback-title").textContent = "Invitación incompleta";
    $("feedback-intro").textContent = "Abre el enlace completo que recibiste para dejar tu opinión.";
    feedbackForm.hidden = $("feedback-retry").hidden = true;
    feedbackDialog.showModal();
  }
}

function syncAccountControls() {
  const signedIn = Boolean(accountUser);
  const firstName = String(accountProfile?.full_name || accountUser?.user_metadata?.full_name || "").trim().split(/\s+/)[0];
  $("user-menu-btn").textContent = signedIn ? firstName.slice(0, 22) || "Mi cuenta" : "Entrar";
  $("user-menu-btn").setAttribute("aria-label", signedIn ? "Abrir menú de cuenta" : "Entrar");
  $("user-menu-btn").classList.toggle("is-signed-in", signedIn);
  $("wizard-access").hidden = previewMode || signedIn;
  $("save-recipient-option").hidden = !signedIn;
  $("confirm-sender-data").hidden = !signedIn;
  $("recent-transfers").hidden = !signedIn || samplePaymentMode;
  $("account-review-notice").hidden = !signedIn;
  $("remember-profile").hidden = signedIn;
  $("saved-profile").hidden = signedIn || !readSavedProfile();
  renderSavedRecipientPicker();
}

function openAuthDialog(id, input) {
  const state = transferAuth.status();
  if (!["ready", "preview"].includes(state)) {
    showProfileStatus("access-status", state === "hosting"
      ? "El acceso con cuenta estará disponible en el nuevo alojamiento. Puedes continuar como invitado."
      : "El acceso con cuenta está pendiente de configuración. Puedes continuar como invitado.");
    return;
  }
  showProfileStatus("access-status", "");
  $(id).showModal();
  $(input).focus();
}

function authError(error) {
  if (error?.status === 429 || error?.code === "over_email_send_rate_limit") return "Espera unos minutos antes de volver a intentar.";
  if (error?.code === "email_not_confirmed") return "Revisa tu correo y confirma tu cuenta para ingresar.";
  if (error?.code === "invalid_credentials") return "Revisa el correo y la contraseña o usa la recuperación.";
  if (error?.code === "weak_password") return "Elige una contraseña que cumpla la política de seguridad de la cuenta.";
  return "No pudimos completar la acción. Revisa tu conexión e inténtalo otra vez.";
}

async function runAuthAction(button, status, busyLabel, action) {
  if (authBusy) return;
  const label = button.textContent;
  authBusy = true;
  button.disabled = true;
  button.textContent = busyLabel;
  showProfileStatus(status, "");
  try {
    await action();
  } catch (error) {
    showProfileStatus(status, authError(error), true);
  } finally {
    authBusy = false;
    button.disabled = false;
    button.textContent = label;
  }
}

function clearLoginSecrets(dialog) {
  for (const input of dialog.querySelectorAll('input[autocomplete="current-password"], input[autocomplete="new-password"]')) {
    input.type = "password";
    input.value = "";
  }
  for (const button of dialog.querySelectorAll("[data-password]")) {
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", "Mostrar contraseña");
  }
}

function enterAccount(user) {
  if (passwordRecovery || !user) return;
  const changed = accountUser?.id !== user.id;
  accountUser = user;
  rememberGuest(false);
  if (changed) {
    accountProfile = null;
    savedRecipients = [];
    accountTransfers = [];
    ++accountGeneration;
    syncAccountControls();
    if (!wizard.hidden) autofillSender();
    void refreshAccountData();
    setRecentExpanded(false);
  }
  $("login-modal").close();
  $("register-modal").close();
  if (!$("auth-gate").hidden) {
    openWizard();
    autofillSender();
    void getSiteSettings();
  }
}

function closeAccountSession(focus = true) {
  accountUser = accountProfile = accountSyncJob = null;
  savedRecipients = [];
  accountTransfers = [];
  ++accountGeneration;
  rememberGuest(false);
  // Si se perdió la sesión mientras Google respondía al registro, conserva el mismo intento.
  if (!pendingAttempt && !submitting) resetWizard();
  $("account-hub-modal").close();
  $("reset-password-modal").close();
  $("account-data-form").reset();
  $("account-recipients-list").replaceChildren();
  $("account-history-list").replaceChildren();
  setRecentExpanded(false);
  try { localStorage.removeItem(LAST_TRACKING_KEY); } catch { /* El almacenamiento puede estar bloqueado. */ }
  syncAccountControls();
  if (!pendingAttempt && !submitting) showAccess(focus);
}

function setPasswordRecovery(user) {
  if (!user || passwordRecovery && recoveryUser?.id === user.id) return;
  passwordRecovery = true;
  recoveryUser = user;
  if (accountUser && accountUser.id !== user.id) closeAccountSession(false);
  showAccess(false);
  $("reset-password-title").textContent = "Nueva contraseña";
  $("reset-password-actions").hidden = true;
  $("reset-password-form").hidden = false;
  $("reset-password-form").reset();
  showProfileStatus("reset-password-status", "");
  if (!$("reset-password-modal").open) $("reset-password-modal").showModal();
  $("reset-password").focus();
}

async function initCustomerAuth() {
  if (transferAuth.status() !== "ready") return;
  try {
    await transferAuth.watch((event, user) => {
      if (authMailAction) return;
      if (event === "PASSWORD_RECOVERY" && user) {
        setPasswordRecovery(user);
        return;
      }
      if (!user) {
        if (accountUser) closeAccountSession();
        return;
      }
      if (guestWasSelected() && !authBusy) {
        void transferAuth.logout().catch(() => {});
        return;
      }
      if (!passwordRecovery && !authBusy && !guestWasSelected()) enterAccount(user);
    });
  } catch {
    if (!$("auth-gate").hidden) showProfileStatus("access-status", "Puedes continuar como invitado mientras se restablece el acceso.");
  }
}

const accountProfileFields = [
  ["full_name", "account-name", "sender-name"], ["nationality", "account-nationality", "sender-nationality"],
  ["document_id", "account-document", "sender-document"], ["phone", "account-phone", "sender-phone"],
  ["default_payment_method", "account-payment", "origin-bank"]
];

function autofillSender() {
  if (!accountUser || pendingAttempt || wizard.hidden) return;
  for (const [column, , id] of accountProfileFields) {
    if (id !== "origin-bank" && !$(id).value && accountProfile?.[column]) $(id).value = accountProfile[column];
  }
  if (!$("sender-email").value) $("sender-email").value = accountUser.email || "";
  const pref = Object.keys(COUNTRIES).find((code) => COUNTRIES[code].prefix === accountProfile?.phone_country);
  if (pref && !phonePrefixEdited) {
    phoneCountrySelect.value = pref;
    phonePrefixEdited = true;
  }
  if (!draftPaymentMethod && !$("origin-bank").value && accountProfile?.default_payment_method) {
    draftPaymentMethod = accountProfile.default_payment_method;
    updatePaymentMethods();
  }
  saveWizardDraft();
}

async function refreshAccountData() {
  const uid = accountUser?.id;
  const generation = accountGeneration;
  if (!uid) return;
  const [profile, recipients] = await Promise.allSettled([transferAuth.profile(uid), transferAuth.recipients(uid)]);
  if (generation !== accountGeneration || uid !== accountUser?.id) return;
  if (profile.status === "fulfilled") {
    accountProfile = profile.value;
    autofillSender();
  }
  if (recipients.status === "fulfilled") {
    savedRecipients = recipients.value;
    recipientsHasMore = savedRecipients.length === 50;
  }
  syncAccountControls();
  if ($("account-hub-modal").open) {
    if (!$("account-data-form").contains(document.activeElement)) populateAccountFields();
    renderAccountRecipients();
    if ([profile, recipients].some((result) => result.status === "rejected")) {
      showProfileStatus("account-hub-status", "No pudimos cargar todos los datos de la cuenta.", true);
    }
  }
}

function populateAccountFields() {
  for (const [column, id] of accountProfileFields) $(id).value = accountProfile?.[column] || "";
  $("account-prefix").value = accountProfile?.phone_country || "+56";
  const methods = new Set(Object.values(siteSettings.paymentMethods).flat());
  $("account-payment-options").replaceChildren(...Array.from(methods, (name) => new Option(name)));
}

function renderSavedRecipientPicker() {
  $("saved-recipient-field").hidden = !accountUser || !savedRecipients.length;
  $("saved-recipient-picker").replaceChildren(new Option("Selecciona un destinatario", ""),
    ...savedRecipients.map((item) => new Option(item.alias || item.recipient_name, item.id)));
}

function confirmWizardAction(title, message, label, action) {
  const dialog = $("wizard-confirmation");
  $("wizard-confirmation-title").textContent = title;
  $("wizard-confirmation-text").textContent = message;
  $("wizard-confirmation-accept").textContent = label;
  dialog.returnValue = "";
  dialog.addEventListener("close", () => { if (dialog.returnValue === "accept") action(); }, { once: true });
  dialog.showModal();
}

function useSavedRecipient(recipient, confirmedCountry = false) {
  if (!recipient || !Object.prototype.hasOwnProperty.call(COUNTRIES, recipient.destination_country)
      || submitting || pendingAttempt) return;
  const changedCountry = destinationSelect.value !== recipient.destination_country;
  if (changedCountry && !confirmedCountry) {
    confirmWizardAction("Cambiar el país de destino",
      "Este destinatario recibe en " + COUNTRIES[recipient.destination_country].name +
      ". Confirma el cambio de moneda y revisa la nueva cotización.",
      "Cambiar destino", () => useSavedRecipient(recipient, true));
    return;
  }
  $("account-hub-modal").close();
  if (wizard.hidden) openWizard();
  if (changedCountry) {
    destinationSelect.value = recipient.destination_country;
    destinationSelect.dispatchEvent(new Event("change", { bubbles: true }));
  }
  const ve = destinationSelect.value === "VE";
  if (ve) $("recipient-bank-ve").value = /^\d{4}/.exec(recipient.bank)?.[0] || "";
  else $("recipient-bank").value = recipient.bank;
  const group = ve ? "account-type-ve" : "account-type";
  const type = ve && recipient.account_type === WALLET_TYPE ? PAYMENT_MOBILE_VE : recipient.account_type;
  const radio = Array.from(wizard.elements.namedItem(group)).find((option) => option.value === type);
  if (radio) radio.checked = true;
  else if (ve) wizard.elements.namedItem(group)[0].checked = true;
  $("recipient-name").value = recipient.recipient_name;
  $("recipient-document").value = recipient.recipient_document;
  $("recipient-account").value = recipient.account_number;
  resetReviewContact();
  $("recipient-email").value = recipient.recipient_email || "";
  updateAccountField(true);
  showStep(changedCountry ? 1 : 2);
  if (changedCountry) showWizardMessage("Cambió el país de destino. Revisa la cotización antes de continuar.");
  saveWizardDraft();
}

function accountCard(title, description, buttons) {
  const card = document.createElement("article");
  card.className = "card glass-surface account-card";
  const heading = document.createElement("h3");
  const detail = document.createElement("p");
  const row = document.createElement("div");
  heading.textContent = title;
  detail.textContent = description;
  row.className = "review-actions";
  for (const [label, action] of buttons) {
    const button = document.createElement("button");
    button.className = "button btn-glass-secondary";
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => action(button));
    row.append(button);
  }
  card.append(heading, detail, row);
  return card;
}

function renderAccountRecipients() {
  const list = $("account-recipients-list");
  list.replaceChildren(...savedRecipients.map((item) => accountCard(item.alias || item.recipient_name,
    [item.recipient_name, item.bank, COUNTRIES[item.destination_country]?.name].filter(Boolean).join(" · "), [
      ["Usar ahora", () => useSavedRecipient(item)],
      ["Eliminar", (button) => void removeSavedRecipient(item, button)]
    ])));
  if (!savedRecipients.length) list.textContent = "Todavía no tienes destinatarios guardados.";
  $("account-recipients-more").hidden = !recipientsHasMore;
}

async function removeSavedRecipient(item, button) {
  const uid = accountUser?.id;
  if (!uid) return;
  if (!button.dataset.confirm) {
    button.dataset.confirm = "true";
    button.textContent = "Confirmar eliminación";
    showProfileStatus("account-hub-status", "Pulsa Confirmar eliminación para quitar este destinatario de tu agenda.");
    return;
  }
  button.disabled = true;
  try {
    await transferAuth.deleteRecipient(uid, item.id);
    if (uid === accountUser?.id) {
      savedRecipients = savedRecipients.filter(({ id }) => id !== item.id);
      syncAccountControls();
      renderAccountRecipients();
      $("account-tab-recipients").focus();
      showProfileStatus("account-hub-status", "Destinatario eliminado.");
    }
  } catch {
    delete button.dataset.confirm;
    button.textContent = "Eliminar";
    showProfileStatus("account-hub-status", "No pudimos eliminar el destinatario.", true);
  } finally {
    button.disabled = false;
  }
}

function transferCards(transfers) {
  return transfers.map((item) => {
    const date = new Date(item.created_at);
    const when = Number.isFinite(date.valueOf()) ? date.toLocaleDateString("es-CL") : "";
    const origin = [item.origin_amount, item.origin_currency].filter(Boolean).join(" ");
    const destination = [item.dest_amount, item.dest_currency].filter(Boolean).join(" ");
    return accountCard(item.request_id, [when, [origin, destination].filter(Boolean).join(" → "),
      item.recipient_name].filter(Boolean).join(" · "), [["Ver seguimiento", (button) => void openAccountTransfer(item, button)]]);
  });
}

function renderAccountTransfers() {
  const list = $("account-history-list");
  list.replaceChildren(...transferCards(accountTransfers));
  if (!accountTransfers.length) list.textContent = "Todavía no hay envíos guardados en esta cuenta.";
}

function setRecentExpanded(expanded) {
  $("recent-transfers-toggle").setAttribute("aria-expanded", String(expanded));
  $("recent-transfers-panel").hidden = !expanded;
  ++recentTransfersRequest;
  $("recent-transfers-list").replaceChildren();
  $("recent-transfers-status").textContent = "";
  if (expanded) void refreshRecentTransfers();
}

$("recent-transfers-toggle").addEventListener("click", () => setRecentExpanded($("recent-transfers-panel").hidden));

async function refreshRecentTransfers() {
  if ($("recent-transfers-panel").hidden) return;
  const uid = accountUser?.id;
  if (!uid || samplePaymentMode || previewMode) return;
  const request = ++recentTransfersRequest;
  const status = $("recent-transfers-status");
  status.textContent = "Cargando tus últimos envíos…";
  try {
    const transfers = await transferAuth.transfers(uid, 0, 5);
    if (request !== recentTransfersRequest || uid !== accountUser?.id) return;
    $("recent-transfers-list").replaceChildren(...transferCards(transfers));
    status.textContent = transfers.length ? "" : "Todavía no hay envíos guardados en esta cuenta.";
  } catch {
    if (request === recentTransfersRequest && uid === accountUser?.id) {
      status.textContent = "No pudimos cargar tus últimos envíos. Puedes consultarlos desde Mis envíos.";
    }
  }
}

async function openAccountTransfer(item, button) {
  const uid = accountUser?.id;
  if (!uid || submitting || pendingAttempt) return;
  button.disabled = true;
  try {
    const access = await transferAuth.transferAccess(uid, item.id);
    if (uid !== accountUser?.id || !ID_PATTERN.test(access?.request_id ?? "")) return;
    if (!wizard.hidden) saveWizardDraft();
    $("account-hub-modal").close();
    openTracking(access.request_id, null, access.tracking_token || "");
  } catch {
    showProfileStatus("account-hub-status", "No pudimos abrir este envío.", true);
  } finally {
    button.disabled = false;
  }
}

async function loadAccountPage(kind, more = false) {
  const uid = accountUser?.id;
  if (!uid) return;
  const button = $(kind === "recipients" ? "account-recipients-more" : "account-history-more");
  const rows = kind === "recipients" ? savedRecipients : accountTransfers;
  button.disabled = true;
  try {
    const page = await transferAuth[kind](uid, more ? rows.length : 0);
    if (uid !== accountUser?.id) return;
    const entries = more ? [...rows, ...page.filter((item) => !rows.some(({ id }) => id === item.id))] : page;
    if (kind === "recipients") {
      savedRecipients = entries;
      recipientsHasMore = page.length === 50;
      renderSavedRecipientPicker();
      renderAccountRecipients();
    } else {
      accountTransfers = entries;
      renderAccountTransfers();
      button.hidden = page.length < 50;
    }
  } catch {
    showProfileStatus("account-hub-status", "No pudimos cargar esta lista. Inténtalo otra vez.", true);
  } finally {
    button.disabled = false;
  }
}

const accountTabs = [...$("account-hub-modal").querySelectorAll('[role="tab"]')];
function showAccountTab(tab, focus = false) {
  for (const button of accountTabs) {
    const active = tab === button;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
    $(button.getAttribute("aria-controls")).hidden = !active;
  }
  showProfileStatus("account-hub-status", "");
  if (focus) tab.focus();
  if (tab.id === "account-tab-recipients") {
    renderAccountRecipients();
    void loadAccountPage("recipients");
  }
  if (tab.id === "account-tab-history") {
    renderAccountTransfers();
    void loadAccountPage("transfers");
  }
}

const previewAuthNotice = "Vista de prueba. En el sitio configurado continuarías con tu cuenta.";
for (const [button, modal, input] of [
  ["open-login-btn", "login-modal", "login-email"],
  ["open-register-btn", "register-modal", "reg-name"]
]) bindIntegration(button, "click", () => openAuthDialog(modal, input));
for (const [button, from, to, input] of [
  ["login-to-register", "login-modal", "register-modal", "reg-name"],
  ["register-to-login", "register-modal", "login-modal", "login-email"]
]) $(button).addEventListener("click", () => {
  $(from).close();
  openAuthDialog(to, input);
});
for (const button of document.querySelectorAll("[data-close-dialog]")) {
  button.addEventListener("click", () => button.closest("dialog").close());
}
for (const dialog of document.querySelectorAll(".account-modal")) {
  dialog.addEventListener("close", () => clearLoginSecrets(dialog));
}
for (const button of document.querySelectorAll("[data-password]")) {
  button.addEventListener("click", () => {
    const input = $(button.dataset.password);
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    button.setAttribute("aria-pressed", String(visible));
    button.setAttribute("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña");
  });
}
bindIntegration("login-form", "submit", (event) => {
  event.preventDefault();
  const password = $("login-password").value;
  if (previewMode) {
    clearLoginSecrets($("login-modal"));
    showProfileStatus("login-status", previewAuthNotice);
    return;
  }
  void runAuthAction($("login-submit"), "login-status", "Ingresando…", async () => {
    try { enterAccount((await transferAuth.signIn($("login-email").value.trim(), password)).user); }
    finally { clearLoginSecrets($("login-modal")); }
  });
});
bindIntegration("register-form", "submit", (event) => {
  event.preventDefault();
  const name = $("reg-name").value.trim();
  const password = $("reg-password").value;
  if (!name || password !== $("reg-password-confirm").value) {
    showProfileStatus("register-status", "Revisa el nombre y que las contraseñas coincidan.", true);
    return;
  }
  if (previewMode) {
    clearLoginSecrets($("register-modal"));
    showProfileStatus("register-status", previewAuthNotice);
    return;
  }
  void runAuthAction($("register-submit"), "register-status", "Creando cuenta…", async () => {
    try {
      const email = $("reg-email").value.trim().toLowerCase();
      const signup = pilotActive ? await postAppsScript({ action: "pilotSignup", email }, 12000) : null;
      if (pilotActive && !signup?.proof) throw new Error(signup?.error || "Vuelve a comprobar la clave de prueba.");
      const result = await transferAuth.signUp(name, email, password, signup?.proof);
      if (result.session) enterAccount(result.user);
      else showProfileStatus("register-status", "Revisa tu correo para confirmar tu cuenta.");
    } finally { clearLoginSecrets($("register-modal")); }
  });
});
$("forgot-password-btn").addEventListener("click", () => {
  const email = $("login-email");
  if (!email.reportValidity()) return;
  if (previewMode) {
    showProfileStatus("login-status", previewAuthNotice);
    return;
  }
  void runAuthAction($("forgot-password-btn"), "login-status", "Enviando…", async () => {
    await transferAuth.sendReset(email.value.trim());
    showProfileStatus("login-status", "Si el correo corresponde a una cuenta, recibirás un enlace. Ábrelo en este mismo navegador.");
  });
});
for (const [id, status] of [["google-login-btn", "login-status"], ["google-register-btn", "register-status"]]) {
  $(id).addEventListener("click", () => {
    if (previewMode) showProfileStatus(status, previewAuthNotice);
    else if (!pilotActive) void runAuthAction($(id), status, "Conectando con Google…", () => transferAuth.google());
  });
}
$("reset-password-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!passwordRecovery || !recoveryUser) return;
  const password = $("reset-password").value;
  if (password !== $("reset-password-repeat").value) {
    showProfileStatus("reset-password-status", "Las contraseñas deben coincidir.", true);
    return;
  }
  void runAuthAction($("reset-password-submit"), "reset-password-status", "Guardando…", async () => {
    const { user } = await transferAuth.updatePassword(password);
    passwordRecovery = false;
    recoveryUser = null;
    $("reset-password-modal").close();
    enterAccount(user);
    showWizardMessage("Contraseña actualizada.");
  });
});
function cancelRecovery() {
  if (authBusy || $("close-password-reset").disabled) return;
  if (!passwordRecovery) {
    clearPendingAuthLink();
    $("reset-password-modal").close();
    focusHeading($("access-title"));
    return;
  }
  void runAuthAction($("close-password-reset"), "reset-password-status", "Cerrando…", async () => {
    await transferAuth.logout();
    passwordRecovery = false;
    recoveryUser = null;
    closeAccountSession();
  });
}
$("close-password-reset").addEventListener("click", cancelRecovery);
$("reset-password-modal").addEventListener("cancel", (event) => { event.preventDefault(); cancelRecovery(); });
$("confirm-account-email").addEventListener("click", () => {
  if (!authMailAction) return;
  void runAuthAction($("confirm-account-email"), "access-status", "Verificando…", async () => {
    const { user } = await transferAuth.verifyEmailLink(authMailAction.hash, authMailAction.type);
    clearPendingAuthLink();
    $("confirm-account-email").hidden = true;
    enterAccount(user);
  });
});
bindIntegration("continue-guest-btn", "click", () => {
  if (authBusy || passwordRecovery) return;
  clearPendingAuthLink();
  $("confirm-account-email").hidden = true;
  rememberGuest(true);
  openWizard(!previewMode && !pendingAttempt, pendingAttempt ? 2 : 0);
  void getSiteSettings();
});
for (const id of ["user-menu-btn", "wizard-access"]) {
  bindIntegration(id, "click", () => {
    if (submitting || pendingAttempt) return;
    if (!accountUser) {
      rememberGuest(false);
      showAccess();
      return;
    }
    populateAccountFields();
    showAccountTab(accountTabs[0]);
    $("account-hub-modal").showModal();
    accountTabs[0].focus();
    void getSiteSettings().then(() => {
      if ($("account-hub-modal").open) {
        const methods = new Set(Object.values(siteSettings.paymentMethods).flat());
        $("account-payment-options").replaceChildren(...Array.from(methods, (name) => new Option(name)));
      }
    });
    if (!accountProfile) void refreshAccountData();
  });
}
for (const tab of accountTabs) {
  tab.addEventListener("click", () => showAccountTab(tab));
  tab.addEventListener("keydown", (event) => {
    const index = accountTabs.indexOf(tab);
    const next = { ArrowRight: (index + 1) % accountTabs.length, ArrowLeft: (index + accountTabs.length - 1) % accountTabs.length, Home: 0, End: accountTabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    showAccountTab(accountTabs[next], true);
  });
}
$("account-recipients-more").addEventListener("click", () => void loadAccountPage("recipients", true));
$("account-history-more").addEventListener("click", () => void loadAccountPage("transfers", true));
bindIntegration("saved-recipient-picker", "change", () => {
  useSavedRecipient(savedRecipients.find(({ id }) => id === $("saved-recipient-picker").value));
});
$("account-data-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const uid = accountUser?.id;
  if (!uid) return;
  const profile = Object.fromEntries(accountProfileFields.map(([column, id]) => [column, $(id).value.trim()]));
  profile.phone_country = $("account-prefix").value;
  void runAuthAction($("account-data-submit"), "account-hub-status", "Guardando…", async () => {
    const saved = await transferAuth.saveProfile(uid, profile);
    if (uid !== accountUser?.id) return;
    accountProfile = saved;
    syncAccountControls();
    autofillSender();
    showProfileStatus("account-hub-status", "Cambios guardados.");
  });
});
bindIntegration("logout-btn", "click", () => {
  if (submitting || pendingAttempt) return;
  void runAuthAction($("logout-btn"), "account-hub-status", "Cerrando…", async () => {
    await transferAuth.logout();
    closeAccountSession();
  });
});

function prepareAccountSync(attempt, result) {
  const options = pendingAccountContext;
  if (!options || options.uid !== accountUser?.id) return null;
  const { uid, saveRecipient, prefix } = options;
  return {
    uid,
    profile: {
      full_name: attempt.senderName, nationality: attempt.senderNationality, document_id: attempt.senderDocument,
      phone_country: prefix, phone: attempt.senderPhone.slice(prefix.length), default_payment_method: attempt.originBank
    },
    recipient: saveRecipient ? {
      alias: [attempt.recipientName, attempt.recipientBank].join(" · ").slice(0, 120),
      destination_country: attempt.destinationCountry, recipient_name: attempt.recipientName,
      recipient_document: attempt.recipientDocument, bank: attempt.recipientBank,
      account_type: attempt.deliveryMethod || attempt.accountType, account_number: attempt.accountNumber,
      recipient_email: attempt.recipientEmail || null
    } : null,
    transfer: {
      request_id: result.id, origin_amount: String(result.montoOrigen), origin_currency: result.monedaOrigen,
      dest_amount: String(result.montoDestino), dest_currency: result.monedaDestino,
      recipient_name: attempt.recipientName, tracking_token: attempt.receiptToken
    }
  };
}

async function saveAccountOrder(job) {
  if (!job || job.uid !== accountUser?.id || job.busy) return;
  job.busy = true;
  const id = job.transfer.request_id;
  const showStatus = (message = "", error = false) => {
    if (trackingId === id && job === accountSyncJob) {
      showProfileStatus("account-sync-status", message, error);
      $("account-sync-retry").hidden = !error;
    }
  };
  showStatus();
  const operations = [
    ["profile", transferAuth.saveProfile], ["recipient", transferAuth.saveRecipient], ["transfer", transferAuth.saveTransfer]
  ].filter(([field]) => job[field] && !job[field + "Saved"]);
  const results = await Promise.allSettled(operations.map(([field, save]) => save(job.uid, job[field])));
  job.busy = false;
  if (job.uid !== accountUser?.id || job !== accountSyncJob) return;
  for (const [index, result] of results.entries()) {
    if (result.status === "fulfilled") {
      const [field] = operations[index];
      job[field + "Saved"] = true;
      if (field === "profile") accountProfile = result.value;
      if (field === "recipient") void loadAccountPage("recipients");
      if (field === "transfer") {
        void refreshRecentTransfers();
        if ($("account-hub-modal").open) void loadAccountPage("transfers");
      }
    }
  }
  syncAccountControls();
  const failed = results.some((result) => result.status === "rejected");
  if (failed) showStatus("La solicitud está registrada. Quedaron datos pendientes de guardar en tu cuenta.", true);
  else accountSyncJob = null;
}
$("account-sync-retry").addEventListener("click", () => void saveAccountOrder(accountSyncJob));


populateSelectors();
initHolidayGarland();
for (const country of Object.values(COUNTRIES)) $("account-prefix").add(new Option(country.flag + " " + country.prefix, country.prefix));
phoneCountrySelect.addEventListener("change", () => { phonePrefixEdited = true; });
$("sender-phone").addEventListener("input", () => { phonePrefixEdited = true; });
for (const [code, bank] of BANKS_VE) $("recipient-bank-ve").add(new Option(`${code} · ${bank}`, code));
updatePaymentMethods();
updateAccountField();
showStep(0, false);
installGlassMotion();
void loadCheckSvg();

for (const node of timelineNodes) {
  node.addEventListener("click", () => openNodeDetail(node));
  node.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    openNodeDetail(node);
  });
  node.addEventListener("animationend", (event) => {
    if (event.animationName === "nodePop") node.classList.remove("is-check-animating");
  });
}
nodeDetail.addEventListener("close", () => {
  if (nodeDetail.open || !nodeDetailTrigger) return;
  nodeDetailTrigger.setAttribute("aria-expanded", "false");
  nodeDetailTrigger.focus({ preventScroll: true });
  nodeDetailTrigger = null;
});
nodeDetail.addEventListener("click", (event) => {
  if (event.target !== nodeDetail) return;
  const rect = nodeDetail.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
    nodeDetail.close();
  }
});
window.addEventListener("resize", positionNodeDetail);
window.addEventListener("scroll", positionNodeDetail, { passive: true });
reducedMotion.addEventListener?.("change", () => {
  if (reducedMotion.matches) clearTrackingMotion();
});

function trackFormStart(event) {
  if (!formStarted && event.target.matches("input, select")) {
    formStarted = true;
    trackEvent("form_start", { form_id: "wizard" });
  }
}

wizard.addEventListener("animationend", (event) => {
  if (event.animationName === "panel-in") event.target.classList.remove("is-entering");
});

wizard.addEventListener("input", (event) => {
  trackFormStart(event);
  if (["recipient-phone", "recipient-phone-country", "recipient-name", "recipient-document"].includes(event.target.id)) {
    updateReviewPermission();
  }
  if (event.target === amountInput && !event.isComposing) {
    formatAmountInput(event);
    updateCalculator();
  }
  if (event.target.hasAttribute("aria-invalid")) clearFieldErrors();
  saveWizardDraft();
});
amountInput.addEventListener("compositionend", () => {
  formatAmountInput();
  updateCalculator();
  saveWizardDraft();
});
wizard.addEventListener("change", (event) => {
  trackFormStart(event);
  if (event.target.id === "recipient-bank-picker") {
    const choice = event.target.value;
    $("recipient-bank").value = choice === CUSTOM_BANK ? "" : choice;
    clearFieldErrors();
    updateRecipientBankPicker();
    if (choice === CUSTOM_BANK) $("recipient-bank").focus();
  }
  if (event.target.id === "origin-bank") draftPaymentMethod = "";
  if (event.target === destinationSelect) resetReviewContact();
  if (event.target === originSelect || event.target === destinationSelect) {
    if (event.target === originSelect) {
      if (accountProfile?.default_payment_method) {
        $("origin-bank").value = "";
        draftPaymentMethod = accountProfile.default_payment_method;
      } else draftPaymentMethod = "";
      // Mantiene la parte entera al cambiar a una moneda sin centavos.
      if (COUNTRIES[originSelect.value].decimals === 0) amountInput.value = amountInput.value.split(",")[0];
      formatAmountInput();
    }
    updateCountryLabels();
    void updateQuote();
    trackQuotePair();
  }
  if (event.target === destinationSelect || ["account-type", "account-type-ve"].includes(event.target.name)) updateAccountField();
  saveWizardDraft();
});

let swapAngle = 0;
$("swap").addEventListener("click", () => {
  if (!reducedMotion.matches) {
    swapAngle += 180;
    $("swap").querySelector(".swap-icon").style.transform = `rotate(${swapAngle}deg)`;
  }
  const oldOrigin = originSelect.value;
  draftPaymentMethod = accountProfile?.default_payment_method || "";
  if (draftPaymentMethod) $("origin-bank").value = "";
  originSelect.value = destinationSelect.value;
  destinationSelect.value = oldOrigin;
  resetReviewContact();
  if (COUNTRIES[originSelect.value].decimals === 0) amountInput.value = amountInput.value.split(",")[0];
  formatAmountInput();
  updateCountryLabels();
  updateAccountField();
  void updateQuote();
  trackQuotePair();
  saveWizardDraft();
});

bindIntegration("wizard", "submit", (event) => {
  event.preventDefault();
  if (submitting) return;
  if (step === 2 && pendingAttempt) {
    void registerTransfer();
    return;
  }
  if (!validateFields(step)) return;
  if (!previewMode && step === 2) {
    if (!validateFields(0)) {
      editSender(2);
      validateFields(0);
      return;
    }
    if (!sameQuote(quote, acceptedQuote)) {
      showStep(1);
      showWizardMessage("Confirma el monto y la cotización del envío para continuar.");
      return;
    }
  }
  if (step === 1) acceptedQuote = quote;
  if (step === 0 && accountUser) showStep(senderEditReturnStep ?? 1);
  else if (step < panels.length - 1) showStep(step + 1);
  else openReview();
});
$("confirm-sender-data").addEventListener("click", () => editSender(1));
$("use-sender-data").addEventListener("click", () => {
  $("payer-name").value = $("sender-name").value.trim();
  $("payer-email").value = $("sender-email").value.trim();
  clearFieldErrors();
  saveWizardDraft();
});
$("review-cancel").addEventListener("click", () => $("review-dialog").close());
$("remember-profile").addEventListener("click", () => openProfile("save"));
$("reuse-profile").addEventListener("click", () => openProfile("reuse"));
$("forget-profile").addEventListener("click", () => {
  try {
    writeSavedProfile(null);
    updateSavedProfile();
    $("sender-title").focus({ preventScroll: true });
    showProfileStatus("saved-profile-status", "Perfil eliminado de este navegador.");
  } catch {
    showProfileStatus("saved-profile-status", "No pudimos eliminar los datos guardados.", true);
  }
});
$("profile-form").addEventListener("submit", (event) => void submitProfile(event));
$("profile-cancel").addEventListener("click", closeProfile);
$("profile-dialog").addEventListener("cancel", (event) => {
  if ($("profile-submit").disabled) event.preventDefault();
});
$("profile-dialog").addEventListener("close", () => {
  if (!$("profile-dialog").open && profileMode) closeProfile();
});
bindIntegration("review-confirm", "click", () => {
  $("review-dialog").close("confirm");
  void registerTransfer();
});
$("review-dialog").addEventListener("close", (event) => {
  if (!event.target.open) $("review-sections").replaceChildren();
  saveWizardDraft();
  if (event.target.returnValue !== "" || wizard.hidden) return;
  if (previewMode) setPreviewScreen(WIZARD_VIEWS[step]);
  else trackView(WIZARD_VIEWS[step], panels[step].querySelector("h1").textContent);
});
$("back").addEventListener("click", () => {
  if (submitting || pendingAttempt) return;
  if (step === 0 && accountUser) showStep(senderEditReturnStep ?? 1);
  else if (step > (accountUser ? 1 : 0)) showStep(step - 1);
});
$("lookup-toggle").addEventListener("click", () => setLookupOpen($("lookup-form").hidden));
$("lookup-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (submitting) return;
  const id = $("lookup-id").value.trim().toUpperCase();
  if (!ID_PATTERN.test(id)) {
    $("lookup-error").textContent = "Ingresa un código con el formato TRF-AAAAMMDD-1234.";
    $("lookup-error").hidden = false;
    $("lookup-id").focus();
    return;
  }
  if (previewMode) {
    showPreview(id === PREVIEW_ID ? "enlace-publico" : "error-seguimiento");
    return;
  }
  if (!wizard.hidden) saveWizardDraft();
  trackEvent("search", { search_term: "tracking_code" });
  openTracking(id, null, id === trackingId ? trackingReceiptToken : "");
});
$("home-link").addEventListener("click", (event) => {
  event.preventDefault();
  if (submitting) return;
  if (previewMode || guestWasSelected() || accountUser || formStarted) openWizard();
  else showAccess();
});
bindIntegration("refresh", "click", () => void refreshTracking(true));
bindIntegration("tracking-recovery-form", "submit", (event) => void recoverTracking(event));
$("receipt-file").addEventListener("change", () => {
  const file = $("receipt-file").files[0];
  const files = file ? [file] : [];
  $("share-receipt").hidden = previewMode || !file?.size || file.size > RECEIPT_MAX_BYTES ||
    !navigator.canShare?.({ files });
});
$("share-receipt").addEventListener("click", async () => {
  const file = $("receipt-file").files[0];
  if (previewMode || !file?.size || file.size > RECEIPT_MAX_BYTES || !navigator.canShare?.({ files: [file] })) return;
  try {
    await navigator.share({ files: [file], text: "Comprobante de la solicitud " + trackingId });
    showReceiptMessage("El comprobante se abrió para compartir. Si lo enviaste, espera la validación del operador.");
  } catch (error) {
    if (error.name !== "AbortError") showReceiptMessage("Abre el chat de WhatsApp y adjunta el archivo desde el teléfono.", true);
  }
});
$("receipt-form").addEventListener("submit", (event) => void submitReceipt(event));
$("copy-link").addEventListener("click", () => void copyTrackingLink());
$("copy-code").addEventListener("click", async () => {
  if (!ID_PATTERN.test(trackingId)) return;
  const copied = await copyText(trackingId, $("copy-code"));
  showTrackingMessage(copied ? "Código copiado." : "Selecciona y copia el código visible.", !copied);
});
$("clear-draft").addEventListener("click", () => {
  if (submitting || pendingAttempt) return;
  confirmWizardAction("Limpiar borrador", "Se vaciará el formulario que estás completando.",
    "Limpiar borrador", () => {
      resetWizard(false);
      focusHeading($("sender-title"));
      showWizardMessage("Borrador eliminado.");
    });
});
$("download-voucher").addEventListener("click", () => void downloadVoucher());
$("save-tracking").addEventListener("click", rememberTracking);
$("forget-tracking").addEventListener("click", () => {
  try { localStorage.removeItem(LAST_TRACKING_KEY); } catch { /* Almacenamiento no disponible. */ }
  $("saved-tracking").hidden = true;
  $("home-link").focus();
});
$("copy-deposit-amount").addEventListener("click", (event) => void copyDeposit(depositCopy?.amount, event.currentTarget, "amount"));
$("copy-all-deposit").addEventListener("click", (event) => void copyDeposit(depositCopy?.all, event.currentTarget, "all"));
$("deposit-fields-list").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-copy-value]");
  if (button) void copyDeposit(button.dataset.copyValue, button, "field");
});
for (const id of ["contact", "receipt-whatsapp"]) {
  $(id).addEventListener("click", (event) => {
    if (previewMode) {
      event.preventDefault();
      const notice = id === "contact" ? showTrackingMessage : showReceiptMessage;
      notice("Aquí se abriría WhatsApp en una solicitud real.");
      return;
    }
    trackEvent("select_content", { content_type: "operator_contact", item_id: id });
  });
}
$("new-request").addEventListener("click", () => openWizard(true));
window.addEventListener("pagehide", saveWizardDraft);
window.addEventListener("focus", refreshVisibleQuote);
window.addEventListener("storage", (event) => {
  if (!previewMode && (event.key === SAVED_PROFILE_KEY || event.key === null)) updateSavedProfile();
});
document.addEventListener("visibilitychange", () => {
  wizard.classList.toggle("motion-paused", document.hidden);
  $("tracking").classList.toggle("motion-paused", document.hidden);
  if (document.visibilityState === "visible") {
    updateSavedProfile();
    refreshVisibleQuote();
  }
  else saveWizardDraft();
});
setInterval(refreshVisibleQuote, 30000);

function currentPilotToken() {
  return pilotActive && pilotDeadline > Date.now() ? pilotToken : "";
}

function savePilotToken(token) {
  pilotToken = token;
  try {
    if (token) sessionStorage.setItem(PILOT_SESSION_KEY, token);
    else sessionStorage.removeItem(PILOT_SESSION_KEY);
  } catch { /* La sesión de prueba también funciona en memoria. */ }
}

function showPilotGate(message, checking = false, retry = false) {
  $("welcome-motion").hidden = true;
  const gate = $("pilot-gate");
  const hostAllowsCredentials = window.isSecureContext && !location.hostname.endsWith(".github.io");
  if (!appStarted) {
    $("auth-gate").hidden = true;
    $("startup-status").hidden = true;
  }
  $("pilot-title").textContent = pilotActive ? "Acceso de prueba" : "No pudimos conectar";
  $("pilot-description").hidden = !pilotActive;
  $("pilot-form").hidden = checking || !pilotActive || !hostAllowsCredentials;
  $("pilot-retry").hidden = !retry;
  if (pilotActive && !hostAllowsCredentials) message = "Abre la dirección de pruebas HTTPS que te compartió operaciones. Aquí puedes consultar la guía y usar la vista simulada.";
  $("pilot-message").textContent = message;
  if (!gate.open) {
    gate.showModal();
    $("pilot-title").focus();
  }
}

function checkPilotExpiration() {
  if (!pilotActive || !pilotToken || currentPilotToken()) return;
  savePilotToken("");
  showPilotGate("La clave venció. Pide a operaciones la nueva clave.");
}

async function checkPilotAccess(code) {
  if (pilotBusy) return;
  pilotBusy = true;
  $("pilot-submit").disabled = true;
  $("pilot-retry").disabled = true;
  // Al abrir la web, verifica el estado del piloto sin mostrar una pantalla intermedia.
  if (code !== undefined || $("pilot-gate").open) {
    showPilotGate(code === undefined ? "Comprobando acceso…" : "Verificando clave…", code === undefined);
  }
  try {
    let stored = pilotToken;
    try { stored = stored || sessionStorage.getItem(PILOT_SESSION_KEY) || ""; } catch { /* Sesión en memoria. */ }
    const requestStarted = Date.now();
    const result = await sendAppsScript(code === undefined
      ? { action: "pilotSession", pilotSession: PILOT_SESSION_PATTERN.test(stored) ? stored : "" }
      : { action: "pilotUnlock", code }, 12000);
    if (result?.active !== true && !(result?.ok === true && result.active === false)) throw new Error("Configuración del piloto sin respuesta.");
    pilotActive = result.active;
    if (pilotActive && result.authorized !== true) {
      savePilotToken("");
      showPilotGate(result.code === "PILOT_BAD_KEY" ? result.error : "");
      if (code !== undefined) $("pilot-code").focus();
      return;
    }
    const accepted = result.pilotSession || stored;
    const remaining = result.expiresAt - result.serverTime;
    if (pilotActive && (!PILOT_SESSION_PATTERN.test(accepted) || !Number.isFinite(remaining) ||
        remaining < 1 || remaining > MAX_PILOT_SESSION_MS)) throw new Error("Sesión inválida.");
    clearTimeout(pilotTimer);
    savePilotToken(pilotActive ? accepted : "");
    if (pilotActive) {
      pilotDeadline = requestStarted + remaining;
      if (!currentPilotToken()) {
        checkPilotExpiration();
        return;
      }
      pilotTimer = setTimeout(checkPilotExpiration, pilotDeadline - Date.now() + 10);
    }
    for (const id of ["google-login-btn", "google-register-btn", "google-login-divider"]) $(id).hidden = pilotActive;
    if ($("pilot-gate").open) $("pilot-gate").close();
    startApp();
  } catch {
    showPilotGate("No pudimos comprobar el acceso. Vuelve a intentar.", true, true);
  } finally {
    $("pilot-form").reset();
    $("pilot-submit").disabled = false;
    $("pilot-retry").disabled = false;
    pilotBusy = false;
  }
}

$("pilot-gate").addEventListener("cancel", (event) => event.preventDefault());
$("pilot-retry").addEventListener("click", () => void checkPilotAccess());
$("pilot-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void checkPilotAccess($("pilot-code").value);
});
window.addEventListener("pageshow", checkPilotExpiration);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkPilotExpiration();
});

const welcomeMotion = $("welcome-motion");
welcomeMotion.addEventListener("animationend", (event) => {
  if (event.target === welcomeMotion) welcomeMotion.hidden = true;
});
function showInitialAccess() {
  const header = $("app-header");
  header.inert = true;
  header.hidden = false;
  $("startup-status").hidden = false;

  // Los enlaces directos conservan su destino y el borrador se restaura tras el control de acceso.
  if (pageParams.has("id") || pageParams.has("token_hash") || pageParams.has("code") ||
      window.location.hash || guestWasSelected()) return;
  try {
    if (sessionStorage.getItem(WIZARD_DRAFT_KEY)) return;
  } catch { /* No hay un borrador accesible para restaurar. */ }
  const access = $("auth-gate");
  access.inert = true;
  access.hidden = false;
  return true;
}

if (previewMode) {
  welcomeMotion.hidden = true;
  $("app-header").hidden = false;
  const picker = $("preview-screen");
  for (const [id, scene] of Object.entries(PREVIEW_SCREENS)) picker.add(new Option(scene.label, id));
  $("preview-open").addEventListener("click", () => showPreview(picker.value));
  $("preview-controls").hidden = false;
  if (testPreview) $("preview-help").textContent = "Cambia la pantalla simulada. El resultado de esta prueba se conserva.";
  fillPreviewWizard();
  showPreview(pageParams.get("preview"));
} else {
  if (!showInitialAccess() || reducedMotion.matches) welcomeMotion.hidden = true;
  void checkPilotAccess();
}

function clearPendingAuthLink() {
  authMailAction = null;
  try { sessionStorage.removeItem(AUTH_LINK_KEY); } catch { /* El enlace también funciona en memoria. */ }
}

function validAuthLink(hash, type) {
  return /^[A-Za-z0-9_-]{16,256}$/.test(hash || "") && ["email", "signup", "recovery"].includes(type);
}

function pendingAuthLink(hash, type) {
  if (validAuthLink(hash, type)) {
    const entry = { hash, type, createdAt: Date.now() };
    try { sessionStorage.setItem(AUTH_LINK_KEY, JSON.stringify(entry)); } catch { /* El enlace también funciona en memoria. */ }
    return entry;
  }
  try {
    const entry = JSON.parse(sessionStorage.getItem(AUTH_LINK_KEY));
    const age = Date.now() - entry?.createdAt;
    if (age >= 0 && age < AUTH_LINK_WINDOW && validAuthLink(entry.hash, entry.type)) return entry;
  } catch { /* No hay enlace disponible en esta pestaña. */ }
  clearPendingAuthLink();
  return null;
}

function showPasswordLink(message, { verify = false, retry = true, error = false } = {}) {
  $("reset-password-title").textContent = "Recuperar contraseña";
  $("reset-password-actions").hidden = !(verify || retry);
  $("verify-password-link").hidden = !verify;
  $("retry-password-link").hidden = !retry;
  $("reset-password-form").hidden = true;
  const dialog = $("reset-password-modal");
  if (!dialog.open) dialog.showModal();
  showProfileStatus("reset-password-status", message, error);
  (verify ? $("verify-password-link") : retry ? $("retry-password-link") : $("close-password-reset")).focus();
}

$("verify-password-link").addEventListener("click", () => {
  if (authMailAction?.type !== "recovery") return;
  void runAuthAction($("verify-password-link"), "reset-password-status", "Verificando…", async () => {
    const { user } = await transferAuth.verifyEmailLink(authMailAction.hash, "recovery");
    if (!user) throw new Error("Sesión de recuperación no disponible.");
    clearPendingAuthLink();
    setPasswordRecovery(user);
  });
});
$("retry-password-link").addEventListener("click", () => {
  clearPendingAuthLink();
  $("reset-password-modal").close();
  openAuthDialog("login-modal", "login-email");
  if ($("login-modal").open) showProfileStatus("login-status", "Escribe tu correo y pulsa ¿Olvidaste tu contraseña?");
});

async function finishAuthCallback({ code, flowId, recovery, failed }) {
  if (recovery) {
    showPasswordLink("Verificando el enlace de recuperación…", { retry: false });
    $("close-password-reset").disabled = true;
  }
  try {
    if (failed || !code) throw new Error("Enlace inválido o vencido.");
    const { user, redirectType } = await transferAuth.exchangeCallback(code, flowId);
    if (!user || (recovery && redirectType !== "recovery")) throw new Error("Sesión de recuperación no disponible.");
    if (redirectType === "recovery") setPasswordRecovery(user);
    else enterAccount(user);
  } catch {
    const message = "El enlace venció o se abrió en otro navegador. Solicita otro y ábrelo en el mismo navegador donde lo pediste.";
    if (recovery) showPasswordLink(message, { error: true });
    else showProfileStatus("access-status", "No pudimos verificar este enlace. Solicita otro o vuelve a iniciar sesión.", true);
  } finally {
    $("close-password-reset").disabled = false;
  }
}

function startApp() {
  if (appStarted) return;
  appStarted = true;
  if (!welcomeMotion.hidden) welcomeMotion.classList.add("is-ready");
  $("startup-status").hidden = true;
  $("sample-payment-notice").hidden = !samplePaymentMode;
  $("app-header").inert = false;
  $("auth-gate").inert = false;
  $("app-header").hidden = false;
  window.addEventListener("error", () => reportDiagnostic("JS_ERROR", activeDiagnosticScreen()));
  window.addEventListener("unhandledrejection", () => reportDiagnostic("JS_ERROR", activeDiagnosticScreen()));
  const directId = pageParams.get("id");
  const hash = pageParams.get("token_hash");
  const type = pageParams.get("type");
  if (directId === null) authMailAction = pendingAuthLink(hash, type);
  const authLink = directId === null && validAuthLink(hash, type);
  const location = new URL(window.location.href);
  const fragment = new URLSearchParams(location.hash.slice(1));
  const invitation = fragment.get("resena");
  if (invitation !== null) {
    location.hash = "";
    history.replaceState(null, "", location);
  }
  const recovery = pageParams.get("auth") === "recovery" || type === "recovery" || fragment.get("type") === "recovery";
  const failed = pageParams.has("error") || pageParams.has("error_code") ||
    fragment.has("error") || fragment.has("error_code") || fragment.has("access_token");
  const code = pageParams.get("code");
  const flowId = pageParams.get("sb_flow_id");
  const callback = directId === null && !authMailAction && (code !== null || recovery || failed);
  if (authLink || callback) {
    for (const key of ["token_hash", "type", "auth", "code", "sb_flow_id", "error", "error_code", "error_description"]) {
      location.searchParams.delete(key);
    }
    if (callback && failed) location.hash = "";
    history.replaceState(null, "", location);
  }
  startAnalytics();
  window.addEventListener("hashchange", () => {
    const id = new URLSearchParams(window.location.search).get("id")?.trim().toUpperCase();
    const invitation = new URLSearchParams(window.location.hash.slice(1)).get("resena");
    if (!id && invitation !== null) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
      openReviewInvitation(invitation);
      return;
    }
    const token = trackingTokenFromLocation();
    if (id && !submitting && (id !== trackingId || token !== trackingReceiptToken)) openTracking(id, null, token);
  });
  if (directId !== null) openTracking(directId.trim().toUpperCase(), null, trackingTokenFromLocation());
  else {
    wizard.hidden = false;
    if (!authMailAction && !callback && (restoreWizardDraft() || guestWasSelected())) {
      void getSiteSettings();
      showSavedTracking();
      trackView(WIZARD_VIEWS[step], panels[step].querySelector("h1").textContent);
    } else {
      showAccess(false);
      const confirm = $("confirm-account-email");
      const canVerify = transferAuth.status() === "ready";
      const recoveryMail = authMailAction?.type === "recovery";
      confirm.hidden = !authMailAction || !canVerify || recoveryMail;
      if (recoveryMail) showPasswordLink("Verifica el enlace para elegir una nueva contraseña.", { verify: canVerify });
    }
  }
  syncAccountControls();
  scheduleWizardReviewToast();
  if (callback) {
    void finishAuthCallback({ code, flowId, recovery, failed }).then(initCustomerAuth);
  } else void initCustomerAuth();
  if (invitation !== null && !directId && !callback && !authMailAction) openReviewInvitation(invitation);
  void suggestPhonePrefix();
}
