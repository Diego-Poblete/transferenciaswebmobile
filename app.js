"use strict";

const WEB_RELEASE = "2026.11.29.7";
const CONFIG = Object.freeze({
  GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbwwUuyh3W1oryo8MGmNLtBhSjjQXbU8twZYCT6eiBGrwu1i8ncnK8f_EQ0EcrV8qNZMuQ/exec",
  GA_MEASUREMENT_ID: "",
  OPERATOR_WHATSAPP: "56956546097",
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
const testPreview = previewMode ? readTestPreview() : null;
const PREVIEW_SCREENS = {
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
const DEFAULT_PAYMENT_METHOD = "Transferencia bancaria";
const PAYMENT_MOBILE_VE = "Pago Móvil";
const LAST_TRACKING_KEY = "transferencias-express:saved-tracking:v1";
const PHONE_COUNTRY_KEY = "transferencias-express:phone-country:v1";
const WIZARD_DRAFT_KEY = "transferencias-express:wizard-draft:v1";
const SAVED_PROFILE_KEY = "transferencias-express:saved-profile:v1";
const PROFILE_TTL = 30 * 86400000;
const PROFILE_TEXT_FIELDS = [
  "sender-name", "sender-nationality", "sender-email", "sender-phone", "recipient-name"
];
const DRAFT_FIELDS = [
  "sender-name", "sender-document", "sender-nationality", "sender-email", "sender-phone",
  "phone-country", "origin", "destination", "amount", "origin-bank", "payer-name", "payer-email",
  "reference", "recipient-name", "recipient-document", "recipient-bank", "recipient-bank-ve",
  "recipient-account", "recipient-email"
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

function populateSelectors() {
  for (const [code, country] of Object.entries(COUNTRIES)) {
    const countryText = `${country.flag} ${country.name} · ${country.currency}`;
    originSelect.add(new Option(countryText, code));
    destinationSelect.add(new Option(countryText, code));
    const phoneOption = new Option(`${country.flag} ${country.prefix}`, code);
    phoneOption.setAttribute("aria-label", `${country.name} ${country.prefix}`);
    phoneCountrySelect.add(phoneOption);
  }
  originSelect.value = "CL";
  destinationSelect.value = "VE";
  phoneCountrySelect.value = suggestedPhoneCountry;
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
    const url = new URL(CONFIG.GOOGLE_SCRIPT_URL);
    url.searchParams.set("config", "1");
    settingsRequest = fetchJson(url, { cache: "no-store", credentials: "omit" }, 6000).then((result) => {
      if (result?.ok && result.paymentMethods && result.manualRates) {
        siteSettings = {
          paymentMethods: result.paymentMethods, manualRates: result.manualRates,
          rateSources: result.rateSources || {}, commissionPercent: result.commissionPercent ?? 0
        };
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
  $("receive-amount").textContent = current ? amountFormats[destination].format(receive) : "—";
  $("quote-payment").hidden = !current || !(amount > 0);
  if (!$("quote-payment").hidden) {
    const { fee, total } = paymentTotals(amount, origin, current.commissionPercent);
    $("quote-fee-percent").textContent = `(${current.commissionPercent.toLocaleString("es-CL")} %)`;
    $("quote-fee").textContent = formatMoney(fee, origin);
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

function readPhone() {
  const country = COUNTRIES[phoneCountrySelect.value];
  const value = $("sender-phone").value.trim();
  if (!/^(?:\+|00)?[\d().\s-]+$/.test(value)) return null;
  const prefix = country.prefix.slice(1);
  let digits = value.replace(/\D/g, "");
  if (value.startsWith("+") || value.startsWith("00")) {
    if (value.startsWith("00")) digits = digits.slice(2);
    if (!digits.startsWith(prefix)) return null;
    digits = digits.slice(prefix.length);
  } else if (!country.phoneLengths.includes(digits.length) && digits.startsWith(prefix)) {
    digits = digits.slice(prefix.length);
  } else if (phoneCountrySelect.value === "VE" && digits.length === 11 && digits.startsWith("0")) {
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
    input.removeAttribute("aria-describedby");
  }
  showWizardMessage();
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
    if (!ve && selectedAccountType() !== WALLET_TYPE && !/^\d[\d -]*$/.test(value)) {
      showWizardMessage("Ingresa un número de cuenta válido.", account);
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
  clearFieldErrors();
  panels.forEach((panel, position) => {
    panel.hidden = position !== step;
    panel.classList.toggle("is-entering", position === step && focus && !reducedMotion.matches);
  });
  stepMarkers.forEach((marker, position) => {
    marker.classList.toggle("is-complete", position < step);
    if (position === step) marker.setAttribute("aria-current", "step");
    else marker.removeAttribute("aria-current");
    marker.querySelector(".step-dot").textContent = position < step ? "✓" : String(position + 1);
  });
  $("progress-fill").style.width = `${(step + 1) / panels.length * 100}%`;
  $("back").hidden = step === 0;
  $("next").textContent = step === panels.length - 1 ? "Revisar solicitud" : "Continuar";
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
}

function focusHeading(heading) {
  window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
}

function openReview() {
  if (!quote) return;
  const value = (id) => $(id).value.trim();
  const amount = readAmount();
  const { fee, total } = paymentTotals(amount, quote.origin, quote.commissionPercent);
  const sections = [
    ["Tus datos personales", [
      ["Nombre", value("sender-name")], ["Nacionalidad", value("sender-nationality")], ["Documento", value("sender-document")],
      ["Correo", value("sender-email")], ["WhatsApp", readPhone()]
    ]],
    ["Transferencia y pago", [
      ["Monto solicitado", formatMoney(amount, quote.origin)],
      ["Comisión", formatMoney(fee, quote.origin)],
      ["Total a depositar", formatMoney(total, quote.origin)],
      ["Recibe", formatMoney(roundCurrency(amount * quote.rate, quote.destination), quote.destination)],
      ["Medio de pago", value("origin-bank")], ["Titular del pago", value("payer-name")], ["Correo del pago", value("payer-email")],
      ["Referencia", value("reference")]
    ]],
    ["Destinatario", [
      ["Nombre", value("recipient-name")], ["Documento", value("recipient-document")], ["Banco", selectedRecipientBank()],
      ["Método de recepción", selectedAccountType()], [$("account-label").textContent, value("recipient-account")],
      ["Correo", value("recipient-email")]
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
      showStep(index);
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
    recipientEmail: value("recipient-email")
  };
}

function setSubmitting(value) {
  submitting = value;
  $("next").disabled = value;
  $("back").disabled = value || Boolean(pendingAttempt);
  $("lookup-toggle").disabled = value;
  $("home-link").setAttribute("aria-disabled", String(value));
  wizard.setAttribute("aria-busy", String(value));
  panels[2].inert = value || Boolean(pendingAttempt);
  $("next").textContent = value ? "Registrando…"
    : step < panels.length - 1 ? "Continuar"
      : pendingAttempt ? "Verificar registro" : "Revisar solicitud";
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

function postTrackingAction(payload, timeout, controller) {
  return fetchJson(CONFIG.GOOGLE_SCRIPT_URL, {
    method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload), credentials: "omit", redirect: "follow", cache: "no-store"
  }, timeout, controller);
}

function confirmedRegistration(result, attempt) {
  return result?.ok === true && result.id === attempt.id && validTracking(result);
}

async function lookupRegistration(attempt) {
  try {
    const result = await postTrackingAction({ action: "lookupTracking", id: attempt.id, receiptToken: attempt.receiptToken }, 8000);
    return confirmedRegistration(result, attempt) ? result : null;
  } catch {
    return null;
  }
}

function postRegistration(attempt, timeout) {
  return fetchJson(CONFIG.GOOGLE_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(attempt),
    credentials: "omit",
    redirect: "follow"
  }, timeout).catch(() => null);
}

function isDefinitiveRegistration(result, attempt) {
  return confirmedRegistration(result, attempt) || ["ID_CONFLICT", "INVALID_REQUEST", "TRACKING_ACCESS_REQUIRED"].includes(result?.code) ||
    (result?.code === "QUOTE_CHANGED" && validServerQuote(result.quote));
}

async function submitRegistration(attempt, verifyFirst) {
  if (verifyFirst) {
    const existing = await lookupRegistration(attempt);
    if (existing) return existing;
  }
  const result = await postRegistration(attempt);
  if (isDefinitiveRegistration(result, attempt)) return result;

  showWizardMessage(`Estamos verificando si se guardó la solicitud ${attempt.id}…`);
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
    if (!pendingAttempt) {
      await updateQuote();
      if (!sameQuote(quote, acceptedQuote)) {
        showQuoteReview("La cotización cambió. Revisa la tasa, la comisión y el total antes de continuar.");
        return;
      }
      const usdRate = quote.origin === "USD" ? 1 : (await getRates(quote.origin, quote.day)).rates.USD;
      pendingAttempt = buildPayload(buildAttempt(quote.day), usdRate);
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
        trackEvent("generate_lead");
        resetWizard();
        openTracking(result.id, result, result.comprobanteHabilitado ? receiptToken : "");
        return;
      }
      if (result?.code === "ID_CONFLICT") {
        Object.assign(pendingAttempt, buildAttempt(pendingAttempt.quoteDay));
        verifyFirst = false;
        continue;
      }
      if (result?.code === "QUOTE_CHANGED" && validServerQuote(result.quote)) {
        pendingAttempt = null;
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
        showQuoteReview("La cotización cambió. Revisa la tasa, la comisión y el total antes de continuar.");
        return;
      }
      if (result?.code === "INVALID_REQUEST") {
        pendingAttempt = null;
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
      throw new Error("Registro sin confirmación");
    }
    pendingAttempt = null;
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

function triggerFinalCelebration() {
  if (reducedMotion.matches) return;
  const destinations = [timelineNodes[2].querySelector(".node-icon"), successBanner];
  successBanner.classList.add("is-celebrating");
  destinations.forEach((target, index) => {
    const particles = document.createElement("span");
    particles.className = "celebration-particles";
    particles.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 9; i++) {
      const spark = document.createElement("span");
      const angle = (i / 9 + index / 18) * 2 * Math.PI;
      const radius = 32 + (i % 3) * 9 + index * 14;
      spark.className = "celebration-spark";
      spark.style.setProperty("--spark-x", `${Math.cos(angle) * radius}px`);
      spark.style.setProperty("--spark-y", `${Math.sin(angle) * radius}px`);
      particles.append(spark);
    }
    target.append(particles);
  });
  celebrationTimer = setTimeout(endFinalCelebration, 800);
}

function clearTrackingMotion() {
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
  completedStages = 0;
  clearTrackingMotion();
}

function renderTimeline(completed, receiptReceived, replayChecks) {
  const wasCompleted = completedStages;
  const finished = completed === STAGES.length;
  const reachedFinal = finished && wasCompleted < completed;
  completedStages = completed;
  timelineStatus.hidden = false;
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

function renderTracking(result, replayChecks = false) {
  const completed = stageIndex(result.status) + 1;
  const hasFee = Number.isFinite(result.totalDepositar) && result.totalDepositar > result.montoOrigen;
  const finalAmount = completed === STAGES.length && Number.isFinite(result.montoFinal) && result.montoFinal > 0;
  $("tracking-origin-label").textContent = hasFee ? "Total con comisión" : "Monto enviado";
  $("tracking-origin").textContent = formatMoney(hasFee ? result.totalDepositar : result.montoOrigen, result.monedaOrigen);
  $("tracking-destination-label").textContent = finalAmount ? "Monto transferido" : "Monto a recibir";
  $("tracking-destination").textContent = formatMoney(finalAmount ? result.montoFinal : result.montoDestino, result.monedaDestino);
  $("tracking-amounts").hidden = false;
  $("tracking-details").hidden = false;
  renderTimeline(completed, result.comprobanteRecibido, replayChecks);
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
    $("deposit-pending").textContent = "El operador te indicará por WhatsApp dónde realizar el pago.";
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
  $("deposit-description").textContent = result.comprobanteRecibido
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
    if (copyable) {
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
  depositCopy = { amount: String(total), all: lines.join("\n") };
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
  clearTimeout(depositFeedbackTimer);
  if (copied) depositFeedbackTimer = setTimeout(() => { feedback.textContent = ""; }, 2000);
}

function renderPayment(result, completed) {
  const received = Boolean(result.comprobanteRecibido);
  receiptFormat = result.comprobanteFormato === 2 ? 2 : 1;
  $("payment-card").hidden = completed !== 1;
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
    const result = await fetchJson(CONFIG.GOOGLE_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "uploadReceipt", id, receiptToken, ...attachment }),
      credentials: "omit",
      redirect: "follow"
    }, 30000, controller);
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
    const result = await fetchJson(CONFIG.GOOGLE_SCRIPT_URL, {
      method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, credentials: "omit", redirect: "follow",
      body: JSON.stringify({ action: "downloadVoucher", id, receiptToken: trackingReceiptToken })
    }, 30000, controller);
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
  resetReceiptForm();
  resetDeposit();
  resetTrackingTimeline();
  cancelVoucherDownload();
  $("tracking-amounts").hidden = true;
  $("tracking-origin").textContent = "";
  $("tracking-destination").textContent = "";
  $("tracking-details").hidden = true;
  $("download-voucher").hidden = true;
  $("contact").hidden = true;
  $("save-tracking").hidden = true;
  $("copy-link").disabled = true;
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
    const result = await postTrackingAction({ action: "recoverTracking", id: trackingId, email }, 15000, controller);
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
  wizard.hidden = true;
  $("tracking").hidden = false;
  $("saved-tracking").hidden = true;
  $("tracking-actions").hidden = false;
  $("refresh").removeAttribute("aria-busy");
  $("refresh").disabled = !ID_PATTERN.test(id);
  $("tracking-id").textContent = testPreview?.code ?? id;
  $("tracking-id-label").textContent = testPreview ? "Código de prueba" : "ID Solicitud";
  $("tracking-title").textContent = testPreview ? "Prueba de transferencia" : "Sigue tu transferencia";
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
    const result = await postTrackingAction({ action: "lookupTracking", id, receiptToken: trackingReceiptToken }, 20000, controller);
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
  $("saved-profile").hidden = !readSavedProfile();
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
  originSelect.value = "CL";
  destinationSelect.value = "VE";
  phonePrefixEdited = false;
  phoneCountrySelect.value = suggestedPhoneCountry;
  pendingAttempt = null;
  draftPaymentMethod = "";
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
      step, fields, accounts, acceptedQuote, pendingAttempt, formSubmitted, phonePrefixEdited,
      reviewOpen: $("review-dialog").open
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
  for (const id of DRAFT_FIELDS) {
    const field = $(id);
    const value = draft.fields[id];
    if (typeof value !== "string") continue;
    if (id === "origin-bank") draftPaymentMethod = value.slice(0, 120);
    else if (field.tagName === "SELECT") {
      if (Array.from(field.options).some((option) => option.value === value)) field.value = value;
    } else if (field.maxLength < 0 || value.length <= field.maxLength) field.value = value;
  }
  for (const name of DRAFT_ACCOUNT_GROUPS) {
    const match = Array.from(wizard.querySelectorAll(`input[name="${name}"]`))
      .find((radio) => radio.value === draft.accounts?.[name]);
    if (match) match.checked = true;
  }

  const attempt = draft.pendingAttempt;
  if (draft.step === 2 && attempt?.formVersion === 2 && ID_PATTERN.test(attempt.id) &&
      RECEIPT_TOKEN_PATTERN.test(attempt.requestKey) && RECEIPT_TOKEN_PATTERN.test(attempt.receiptToken)) {
    pendingAttempt = attempt;
  }
  acceptedQuote = validServerQuote(draft.acceptedQuote) ? draft.acceptedQuote : null;
  formStarted = true;
  formSubmitted = draft.formSubmitted === true;
  phonePrefixEdited = draft.phonePrefixEdited === true || Boolean($("sender-phone").value);
  updateCountryLabels();
  updateAccountField(true);
  showStep(draft.step, false);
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
    showQuoteReview("La cotización cambió. Revisa la tasa, la comisión y el total antes de continuar.");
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

function openWizard(reset = false, targetStep = reset ? 0 : step) {
  const resumeFromTracking = !previewMode && !reset && wizard.hidden && !formStarted;
  trackingRequest?.abort();
  trackingRequest = null;
  resetTrackingRecovery();
  cancelVoucherDownload();
  resetReceiptForm();
  resetDeposit();
  resetTrackingTimeline();
  trackingId = "";
  trackingReceiptToken = "";
  updateLocation();
  setLookupOpen(false);
  if (reset) resetWizard();
  $("tracking").hidden = true;
  wizard.hidden = false;
  if (resumeFromTracking && restoreWizardDraft()) {
    const heading = panels[step].querySelector("h1");
    focusHeading(heading);
    trackView(WIZARD_VIEWS[step], heading.textContent);
    showSavedTracking();
    return;
  }
  showStep(targetStep);
  setSubmitting(false);
  showSavedTracking();
  if (pendingAttempt) showWizardMessage("Verifica el registro para confirmar el estado de la misma solicitud.");
}

populateSelectors();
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
  if (event.target === originSelect || event.target.id === "origin-bank") draftPaymentMethod = "";
  if (event.target === originSelect || event.target === destinationSelect) {
    if (event.target === originSelect) {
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
  draftPaymentMethod = "";
  originSelect.value = destinationSelect.value;
  destinationSelect.value = oldOrigin;
  if (COUNTRIES[originSelect.value].decimals === 0) amountInput.value = amountInput.value.split(",")[0];
  formatAmountInput();
  updateCountryLabels();
  updateAccountField();
  void updateQuote();
  trackQuotePair();
  saveWizardDraft();
});

wizard.addEventListener("submit", (event) => {
  event.preventDefault();
  if (submitting) return;
  if (step === 2 && pendingAttempt) {
    void registerTransfer();
    return;
  }
  if (!validateFields(step)) return;
  if (step === 1) acceptedQuote = quote;
  if (step < panels.length - 1) showStep(step + 1);
  else openReview();
});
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
$("review-confirm").addEventListener("click", () => {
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
$("back").addEventListener("click", () => { if (step > 0 && !submitting) showStep(step - 1); });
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
  if (!submitting) openWizard();
});
$("refresh").addEventListener("click", () => void refreshTracking(true));
$("tracking-recovery-form").addEventListener("submit", (event) => void recoverTracking(event));
$("receipt-form").addEventListener("submit", (event) => void submitReceipt(event));
$("copy-link").addEventListener("click", () => void copyTrackingLink());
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
  if (document.visibilityState === "visible") {
    updateSavedProfile();
    refreshVisibleQuote();
  }
  else saveWizardDraft();
});
setInterval(refreshVisibleQuote, 30000);

if (previewMode) {
  const picker = $("preview-screen");
  for (const [id, scene] of Object.entries(PREVIEW_SCREENS)) picker.add(new Option(scene.label, id));
  $("preview-open").addEventListener("click", () => showPreview(picker.value));
  $("preview-controls").hidden = false;
  if (testPreview) $("preview-help").textContent = "Cambia la pantalla simulada. El resultado de esta prueba se conserva.";
  fillPreviewWizard();
  showPreview(pageParams.get("preview"));
} else {
  window.addEventListener("error", () => reportDiagnostic("JS_ERROR", activeDiagnosticScreen()));
  window.addEventListener("unhandledrejection", () => reportDiagnostic("JS_ERROR", activeDiagnosticScreen()));
  startAnalytics();
  const directId = pageParams.get("id");
  window.addEventListener("hashchange", () => {
    const id = new URLSearchParams(window.location.search).get("id")?.trim().toUpperCase();
    const token = trackingTokenFromLocation();
    if (id && !submitting && (id !== trackingId || token !== trackingReceiptToken)) openTracking(id, null, token);
  });
  if (directId !== null) openTracking(directId.trim().toUpperCase(), null, trackingTokenFromLocation());
  else {
    restoreWizardDraft();
    void getSiteSettings();
    showSavedTracking();
    trackView(WIZARD_VIEWS[step], panels[step].querySelector("h1").textContent);
  }
  void suggestPhonePrefix();
}
