"use strict";

const API_RELEASE = "2026.12.12.3";
const REVIEWS = Object.freeze({
  SHEET: "Reseñas",
  HEADERS: ["Fecha y hora", "ID Solicitud", "Participante", "Estrellas", "Comentario", "Autoriza publicación", "Estado"],
  STATES: ["PENDIENTE", "PUBLICADA", "OCULTA"],
  INVITATION_MS: 7 * 24 * 60 * 60 * 1000,
  MAX_PUBLIC: 30
});
const CONFIG = Object.freeze({
  SHEET_NAME: "Solicitudes",
  PAYMENT_ACCOUNTS_SHEET_NAME: "Cuentas_Pago",
  SETTINGS_SHEET_NAME: "Configuracion",
  OPERATORS_SHEET_NAME: "Operadores",
  RECEIPTS_SHEET_NAME: "Comprobantes",
  RECEIPTS_FOLDER_NAME: "Comprobantes Transferencias Express",
  RECEIPTS_FOLDER_PROPERTY: "TRANSFERENCIAS_RECEIPTS_FOLDER_ID",
  RECEIPT_MAX_BYTES: 3 * 1024 * 1024,
  SPREADSHEET_PROPERTY: "TRANSFERENCIAS_SPREADSHEET_ID",
  PUBLIC_URL: "https://transferenciaswebmobile.pages.dev/",
  OFFICIAL_FROM_PROPERTY: "TRANSFERENCIAS_OFFICIAL_FROM_UTC",
  DEFAULT_OPERATOR: Object.freeze({ email: "angel.gago.ag@gmail.com", phone: "+584147735640" }),
  TIME_ZONE: "America/Santiago",
  SPREAD_PERCENT: 0,
  RATE_URL: "https://open.er-api.com/v6/latest/",
  FALLBACK_RATES_USD: Object.freeze({ USD: 1, CLP: 1039, VES: 926, COP: 3577, PEN: 3.47, BRL: 5.77 }),
  MAX_AMOUNT: 1e12
});

const QA_SHEET_NAME = "Pruebas_Solicitudes";
const QA_SETTINGS_SHEET_NAME = "Configuracion_Pruebas";
const QA_ACCOUNTS_SHEET_NAME = "Cuentas_Pago_Pruebas";
const QA_ENV_COLUMN = 19;
const QA_HEADERS = [
  "Caso", "Ejecutar", "Origen", "Destino", "Monto", "Medio de pago", "Recepción VE", "Banco VE",
  "Cuenta o teléfono de prueba", "Esperado", "Código de prueba", "Validación", "Resultado",
  "USD equivalente", "Monto destino", "Detalle", "Vista previa", "Ejecutada"
];
const INCIDENT_SHEET_NAME = "Incidentes_WEB";
const INCIDENT_HEADERS = [
  "Fecha", "Origen", "Versión web", "Versión API", "Pantalla", "Código", "Latencia ms",
  "Estado", "Responsable", "Notas"
];
const DIAGNOSTIC_SCREENS = ["remitente", "cotizacion", "destinatario", "revision", "seguimiento"];
const WEB_DIAGNOSTIC_CODES = [
  "JS_ERROR", "CONFIG_ERROR", "RATE_FALLBACK", "REGISTER_ERROR", "REGISTER_SLOW",
  "TRACKING_ERROR", "TRACKING_SLOW", "RECEIPT_ERROR", "RECEIPT_SLOW"
];

const HEADERS = [
  "ID Solicitud", "Fecha y Hora", "Estado", "WhatsApp 1 - Confirmar Datos",
  "WhatsApp 2 - Avisar Transferencia Lista", "Remitente Nombre", "Remitente Documento",
  "Remitente Email", "Remitente WhatsApp", "País Origen", "Moneda Origen", "Monto Enviado",
  "Tasa Aplicada", "País Destino", "Moneda Destino", "Monto a Recibir", "Banco Origen",
  "Referencia", "Destinatario Nombre", "Destinatario Documento", "Destinatario Banco",
  "Destinatario Tipo Cuenta", "Destinatario N° Cuenta", "Destinatario Email"
];

const STATUSES = ["1 - Solicitud OK", "2 - Pago OK", "3 - Transferencia OK"];
const LEGACY_STATUSES = ["1 - Solicitud recibida", "2 - Pago confirmado", "3 - Transferencia enviada"];
const OPERATOR_HEADERS = ["Correo electrónico", "WhatsApp"];
const RECEIPT_HEADERS = ["ID Solicitud", "Fecha y Hora", "Comprobante"];
const PAYMENT_ACCOUNT_HEADER = "Cuenta Pago Asignada";
const ORDER_RECEIPT_HEADER = "Comprobante Pago";
const PAYMENT_ACCOUNT_COLUMN = 25;
const ORDER_RECEIPT_COLUMN = 26;
const ORDER_OPERATOR_HEADER = "Operador a cargo";
const ORDER_DETAIL_HEADERS = ["Nacionalidad", "Titular del medio de pago", "Correo del medio de pago"];
const ORDER_FINANCE_COLUMN = ORDER_RECEIPT_COLUMN + 2 + ORDER_DETAIL_HEADERS.length;
const ORDER_FINANCE_HEADERS = [
  "Comisión %", "Monto comisión", "Total a depositar", "Monto final transferido", "Referencia de envío"
];
const SETTINGS_HEADERS = ["Tipo", "Origen", "Destino", "Valor", "Activa"];
const OPERATIONS_DIGEST_EMAIL = "angel.gago.ag@gmail.com";
const OPERATIONS_DIGEST_DAY = "TRANSFERENCIAS_OPERATIONS_DIGEST_DAY";
const N8N_NOTIFICATION = Object.freeze({
  OPERATOR_WHATSAPP: "584147735640",
  // Inicio del envío automático: las solicitudes anteriores no se notifican retroactivamente.
  CUTOVER_AT_UTC: "2026-12-03T20:55:41.000Z",
  MAX_BATCH: 2,
  TIMEOUT_SECONDS: 8,
  RETRY_BASE_MS: 60000,
  RETRY_MAX_MS: 3600000
});
const WHATSAPP_ALERT_SHEET = "Avisos_WhatsApp";
const WHATSAPP_ALERT_HEADERS = [
  "Activa", "Prioridad", "Alias", "WhatsApp destino", "Moneda Origen", "Moneda Destino",
  "Medio de pago", "Evaluar Monto En", "Monto Mínimo", "Monto Máximo"
];
const WHATSAPP_SHIFT_HEADERS = ["Días (VE)", "Desde (VE)", "Hasta (VE)"];
const WHATSAPP_SHIFT_DAYS = ["DOM", "LUN", "MAR", "MIE", "JUE", "VIE", "SAB"];
const WHATSAPP_SHIFT_ZONE = "America/Caracas";
const BINANCE_RATE_NOTE = "Binance P2P · USDT";
const DEFAULT_PAYMENT_METHOD = "Transferencia bancaria";
const PAYMENT_MOBILE_VE = "Pago Móvil";
const PAYMENT_METHOD_EXAMPLES = Object.freeze({
  CL: [["cuentarut", "Transferencia desde CuentaRUT"]],
  US: [["zelle", "Zelle"], ["bofa", "Transferencia BofA"], ["ach", "ACH"], ["wire", "Wire doméstico"]],
  VE: [["pagomovil", PAYMENT_MOBILE_VE]],
  CO: [["breb", "Bre-B"], ["nequi", "Nequi"], ["daviplata", "DaviPlata"]],
  PE: [["cci", "Transferencia interbancaria (CCI)"], ["yape", "Yape"], ["plin", "Plin"]],
  BR: [["pix", "Pix"], ["ted", "Transferencia TED"]]
});
const BANK_CODES_VE = new Set("0102 0104 0105 0108 0114 0115 0128 0134 0137 0138 0146 0151 0156 0157 0163 0166 0168 0169 0171 0172 0173 0174 0175 0177 0178 0191 0601".split(" "));
const PAYMENT_ACCOUNT_HEADERS = [
  "ID Regla", "Activa", "Prioridad", "Moneda Origen", "Evaluar Monto En", "Monto Mínimo", "Monto Máximo",
  "Alias Cuenta", "Banco o Plataforma", "Tipo de Cuenta", "Número de Cuenta / Dato", "Titular",
  "RUT / Documento Titular", "Correo Comprobante", "Instrucciones Extra"
];
const PAYMENT_ACCOUNT_EXAMPLES = [
  ["CTA-01", "NO", 1, "TODAS", "USD_EQUIV", 0, 99.99, "Cuenta 01 (Bajo $100 USD)", "BancoEstado",
    "Cuenta Vista / RUT", "12345678", "Diego Poblete", "12.345.678-9", "dapm18@gmail.com",
    "Válida para envíos equivalentes a menos de $100 USD."],
  ["CTA-02", "NO", 2, "TODAS", "USD_EQUIV", 100, "", "Cuenta 02 ($100 USD o más)", "Banco Santander",
    "Cuenta Corriente", "0-000-9876543-2", "Diego Poblete", "12.345.678-9", "dapm18@gmail.com",
    "Válida para envíos equivalentes a $100 USD o más."],
  ["CTA-03", "NO", 99, "TODAS", "USD_EQUIV", 0, "", "Cuenta Respaldo General", "Banco de Chile",
    "Cuenta Corriente", "00-111-22233-44", "Diego Poblete", "12.345.678-9", "dapm18@gmail.com",
    "Cuenta general de respaldo."]
];
const SAMPLE_PAYMENT_WARNING = "PRUEBA · Cuenta de muestra. No realices pagos ni transferencias.";
const SAMPLE_PAYMENT_NUMBERS = new Set(PAYMENT_ACCOUNT_EXAMPLES.map((row) => row[10].replace(/\D/g, "")));
const RECEIPT_FORMATS = Object.freeze([
  { signature: "137,80,78,71,13,10,26,10", mime: "image/png", extension: "png", names: /\.png$/i },
  { signature: "255,216,255,", mime: "image/jpeg", extension: "jpg", names: /\.jpe?g$/i },
  { signature: "37,80,68,70,45,", mime: "application/pdf", extension: "pdf", names: /\.pdf$/i }
]);
const COLUMN = Object.freeze({ ID: 1, DATE: 2, STATUS: 3, CONFIRM_WHATSAPP: 4,
  FINAL_WHATSAPP: 5, FINAL_AMOUNT: ORDER_FINANCE_COLUMN + 3 });
const COUNTRIES = Object.freeze({
  CL: { name: "Chile", currency: "CLP" },
  US: { name: "Estados Unidos", currency: "USD" },
  VE: { name: "Venezuela", currency: "VES" },
  CO: { name: "Colombia", currency: "COP" },
  PE: { name: "Perú", currency: "PEN" },
  BR: { name: "Brasil", currency: "BRL" }
});
const WALLET_TYPE = "Pago Móvil / PIX / Billetera";
const ACCOUNT_TYPES = ["Cuenta Corriente", "Cuenta Vista / Débito", "Ahorros", WALLET_TYPE];
const ID_PATTERN = /^TRF-\d{8}-\d{4}$/;
const KEY_PATTERN = /^[a-f0-9]{32}$/;
const EMAIL_PATTERN = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const PHONE_PATTERN = /^\+(?:56\d{9}|1\d{10}|(?:58|57)\d{10}|51\d{9}|55\d{10,11})$/;
const PILOT = Object.freeze({
  SHEET: "Acceso_Piloto", ACTIVE: "TRANSFERENCIAS_PILOT_ACTIVE", SECRET: "TRANSFERENCIAS_PILOT_SECRET",
  PUBLISHED_PERIOD: "TRANSFERENCIAS_PILOT_PUBLISHED_PERIOD", ROTATION_HOUR: 4, CALENDAR_DAY_MS: 86400000,
  HEADERS: ["Modo piloto", "Clave vigente", "Válida desde", "Vence a las (hora de Chile)"],
  CONTROL_ACTIONS: ["pilotSession", "pilotUnlock", "pilotSignup", "config", "listReviews"]
});
const TRACKING_RECOVERY = Object.freeze({
  QUEUE_KEY: "TRANSFERENCIAS_TRACKING_RECOVERY_QUEUE",
  LIMIT_KEY: "TRANSFERENCIAS_TRACKING_RECOVERY_LIMIT",
  QUEUE_SIZE: 40,
  QUEUE_TTL: 30 * 60000,
  BATCH_SIZE: 10,
  TOKEN_TTL: 24 * 3600000,
  ORDER_COOLDOWN: 10 * 60000,
  ORDER_MAX_PER_DAY: 3,
  MAX_PER_DAY: 30
});

function instalarTriggers() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Abre Apps Script desde el archivo Base de Datos Transferencias.");

  withLock_(() => {
    const sheet = prepareSheet_(spreadsheet);
    if (sheet.getMaxRows() < 2) sheet.insertRowsAfter(1, 1);
    ensureOrderPaymentColumns_(sheet);
    ensureOrderDetailColumns_(sheet);
    ensureOrderFinanceColumns_(sheet);
    preparePaymentAccountsSheet_(spreadsheet);
    prepareOperationalSettings_(spreadsheet);
    migrateStatuses_(sheet);
    const operatorsSheet = prepareOperatorsSheet_(spreadsheet);
    prepareOperatorAssignment_(sheet, operatorsSheet);
    const receiptsSheet = prepareReceiptsSheet_(spreadsheet);
    prepareTestEnvironment_(prepareOperationsSheet_(spreadsheet, QA_SHEET_NAME, QA_HEADERS));
    const testSettings = prepareOperationsSheet_(spreadsheet, QA_SETTINGS_SHEET_NAME, SETTINGS_HEADERS);
    prepareCommissionSetting_(testSettings);
    preparePaymentMethodExamples_(testSettings);
    prepareOperationsSheet_(spreadsheet, QA_ACCOUNTS_SHEET_NAME, [...PAYMENT_ACCOUNT_HEADERS, "Medio de pago"]);
    prepareOperationsSheet_(spreadsheet, INCIDENT_SHEET_NAME, INCIDENT_HEADERS);
    prepareReviews_(spreadsheet);
    backfillReceiptLinks_(sheet, receiptsSheet, ORDER_RECEIPT_COLUMN);
    const receiptsFolder = getReceiptsFolder_();
    if (receiptsFolder.getName() !== CONFIG.RECEIPTS_FOLDER_NAME) receiptsFolder.setName(CONFIG.RECEIPTS_FOLDER_NAME);
    console.info("Carpeta de comprobantes en Drive: " + receiptsFolder.getUrl());
    PropertiesService.getScriptProperties().setProperty(CONFIG.SPREADSHEET_PROPERTY, spreadsheet.getId());

    const triggers = ScriptApp.getProjectTriggers();
    const installed = triggers.some((trigger) =>
      trigger.getHandlerFunction() === "onEditInstallable" &&
      trigger.getEventType() === ScriptApp.EventType.ON_EDIT &&
      trigger.getTriggerSourceId() === spreadsheet.getId());
    if (!installed) ScriptApp.newTrigger("onEditInstallable").forSpreadsheet(spreadsheet).onEdit().create();
    if (!triggers.some((trigger) => trigger.getHandlerFunction() === "procesarRecuperacionesSeguimiento" &&
        trigger.getEventType() === ScriptApp.EventType.CLOCK)) {
      ScriptApp.newTrigger("procesarRecuperacionesSeguimiento").timeBased().everyMinutes(5).create();
    }
    if (!triggers.some((trigger) => trigger.getHandlerFunction() === "enviarResumenOperativo" &&
        trigger.getEventType() === ScriptApp.EventType.CLOCK)) {
      ScriptApp.newTrigger("enviarResumenOperativo").timeBased().everyDays(1).atHour(9).inTimezone(CONFIG.TIME_ZONE).create();
    }
    if (!triggers.some((trigger) => trigger.getHandlerFunction() === "procesarNotificacionesWhatsapp" &&
        trigger.getEventType() === ScriptApp.EventType.CLOCK)) {
      ScriptApp.newTrigger("procesarNotificacionesWhatsapp").timeBased().everyMinutes(1).create();
    }
  });
}

function doPost(event) {
  let screen = "revision";
  try {
    const { payload, length } = parseRequest_(event);
    const pilot = pilotAccess_();
    if (payload.action === "pilotSession" || payload.action === "pilotUnlock") {
      return json_(length <= 512 ? pilotEntry_(payload, pilot) : failure_("INVALID_REQUEST", "Revisa el acceso de prueba."));
    }
    if (pilot && !validPilotSession_(pilot, payload.pilotSession)) return json_(pilotRequired_());
    if (payload.action === "listReviews") return json_(listReviews_());
    if (["inviteReview", "checkReview", "submitReview"].includes(payload.action)) {
      screen = "seguimiento";
      if (length > 2048) return json_(failure_("INVALID_REQUEST", "Revisa los datos de tu reseña."));
      return json_(handleReview_(payload));
    }
    if (payload.action === "pilotSignup") {
      return json_(pilot && length <= 768 ? pilotSignup_(pilot, payload.email) : failure_("INVALID_REQUEST", "Revisa el registro de prueba."));
    }
    if (payload.action === "config") return json_({ ok: true, samplePaymentSupported: true,
      reviewWhatsApp: Boolean(reviewWebhook_()), ...readOperationalSettings_(getSheet_().getParent()) });
    if (payload.action === "diagnostic") {
      if (pilot) delete payload.pilotSession;
      return json_(receiveDiagnostic_(payload, length));
    }
    if (payload.action === "lookupTracking" || payload.action === "recoverTracking") {
      screen = "seguimiento";
      if (length > 512) return json_(failure_("INVALID_REQUEST", "Revisa los datos ingresados."));
      return json_(payload.action === "lookupTracking" ? lookupTracking_(payload.id, payload.receiptToken) :
        enqueueTrackingRecovery_(payload.id, payload.email));
    }
    if (payload.action === "uploadReceipt") {
      screen = "seguimiento";
      return json_(uploadReceipt_(payload));
    }
    if (payload.action === "downloadVoucher") {
      screen = "seguimiento";
      return json_(length <= 512 ? downloadVoucher_(payload) : failure_("INVALID_REQUEST", "Solicitud de voucher inválida."));
    }
    if (length > 8192 || typeof payload.requestKey !== "string" || !KEY_PATTERN.test(payload.requestKey) ||
        (payload.receiptToken !== undefined &&
          (typeof payload.receiptToken !== "string" || !KEY_PATTERN.test(payload.receiptToken)))) {
      invalid_("El código de solicitud es inválido.");
    }
    const sheet = getSheet_();

    // Verifica los reintentos antes de consultar tasas, incluso si el día ya cambió.
    if (findRow_(sheet, payload.id)) {
      const existing = withLock_(() => replay_(sheet, payload));
      if (existing) return json_(existing);
    }
    if (!payload.receiptToken) invalid_("Actualiza la página antes de registrar la solicitud.");

    const settings = readOperationalSettings_(sheet.getParent());
    const order = validateOrder_(payload, settings);
    const samplePayment = payload.pruebaPago === true;
    if (samplePayment && (order.originCurrency !== "USD" || order.originBank !== DEFAULT_PAYMENT_METHOD)) {
      invalid_("La prueba de cuentas de muestra usa USD y Transferencia bancaria.");
    }
    const quote = { ...getQuote_(order.originCurrency, order.destinationCurrency, settings.manualRates),
      commissionPercent: settings.commissionPercent };
    if (payload.quoteDay !== quote.day || payload.rate !== quote.rate ||
        (payload.commissionPercent ?? 0) !== quote.commissionPercent) {
      const provider = settings.rateSources[`${quote.origin}:${quote.destination}`];
      return json_(failure_("QUOTE_CHANGED", "La cotización cambió. Revisa la tasa, la comisión y el total a depositar.", {
        quote: provider && quote.source === "manual" ? { ...quote, provider } : quote
      }));
    }
    if (payload.id.slice(4, 12) !== quote.day.replace(/-/g, "")) {
      return json_(failure_("INVALID_REQUEST", "El código debe corresponder al día de la cotización."));
    }

    const usdEquivalent = priceOrder_(order, quote);

    return json_(withLock_(() => {
      const existing = replay_(sheet, payload);
      if (existing) return existing;

      const index = sheet.getLastRow() + 1;
      order.id = payload.id;
      order.date = new Date();
      order.status = STATUSES[0];
      const note = { requestKey: payload.requestKey,
        whatsappNotification: { status: "pending", token: payload.receiptToken, attempts: 0, retryAt: 0 } };
      note.receiptTokenHash = sha256Hex_(payload.receiptToken);
      if (samplePayment) note.samplePayment = true;
      else {
        note.whatsappNotification.alertUsd = usdEquivalent;
        if (reviewWebhook_()) note.reviewOutreach = { recipientPhone: order.recipientPhone };
      }
      if (payload.commissionPercent !== undefined) note.requireFinalAmount = true;
      try {
        note.depositAccount = evaluarCuentaPago(order.originCurrency, order.totalDue, usdEquivalent,
          sheet.getParent(), payload.formVersion === 2 ? order.originBank : "", samplePayment);
      } catch {
        saveServerIncident_(sheet.getParent(), "PAYMENT_RULES_ERROR", "revision");
      }
      if (samplePayment && !note.depositAccount) {
        return failure_("INVALID_REQUEST", "No hay una cuenta de muestra activa para este total. Revisa los tramos en Cuentas_Pago.");
      }
      if (!note.depositAccount) saveServerIncident_(sheet.getParent(), "PAYMENT_ACCOUNT_UNASSIGNED", "revision");
      writeOrder_(sheet, index, order, note);
      sendInitialTracking_(sheet, index, order, note, payload.receiptToken);
      sendOperatorRegistration_(sheet, index, order, note);
      return publicOrder_(order, note, true, orderContact_(sheet, index));
    }));
  } catch (error) {
    return json_(apiError_(error, screen));
  }
}

function doGet(event) {
  if (event?.parameter?.health === "1") {
    try {
      const id = PropertiesService.getScriptProperties().getProperty(CONFIG.SPREADSHEET_PROPERTY);
      if (!id) return json_({ ok: false, version: API_RELEASE, code: "NOT_INITIALIZED" });
      const book = SpreadsheetApp.openById(id);
      const checks = {
        solicitudes: Boolean(book.getSheetByName(CONFIG.SHEET_NAME)),
        configuracion: Boolean(book.getSheetByName(CONFIG.SETTINGS_SHEET_NAME)),
        pruebas: Boolean(book.getSheetByName(QA_SHEET_NAME)),
        demo: Boolean(book.getSheetByName(QA_SETTINGS_SHEET_NAME) && book.getSheetByName(QA_ACCOUNTS_SHEET_NAME)),
        incidentes: Boolean(book.getSheetByName(INCIDENT_SHEET_NAME))
      };
      return json_({ ok: Object.values(checks).every(Boolean), version: API_RELEASE, checks,
        pilotActive: isPilotActive_(), officialNotices: officialNotices_() });
    } catch {
      return json_({ ok: false, version: API_RELEASE, code: "HEALTH_ERROR" });
    }
  }
  if (event?.parameter?.config === "1") {
    try {
      if (isPilotActive_()) return json_(pilotRequired_());
      return json_({ ok: true, ...readOperationalSettings_(getSheet_().getParent()) });
    } catch (error) {
      return json_(apiError_(error, "cotizacion"));
    }
  }
  const id = String(event?.parameter?.id || "").trim().toUpperCase();
  if (!ID_PATTERN.test(id)) return json_(failure_("INVALID_REQUEST", "Ingresa un código con el formato TRF-AAAAMMDD-1234."));

  try {
    if (isPilotActive_()) return json_(pilotRequired_());
    // Los clientes web anteriores enviaban la clave como depositToken.
    return json_(lookupTracking_(id, event?.parameter?.depositToken));
  } catch (error) {
    return json_(apiError_(error, "seguimiento"));
  }
}

function onEditInstallable(event) {
  const range = event?.range;
  if (!range || range.getLastRow() < 2) return;
  const statusEdited = range.getColumn() <= COLUMN.STATUS && range.getLastColumn() >= COLUMN.STATUS;
  const finalAmountEdited = range.getColumn() <= COLUMN.FINAL_AMOUNT && range.getLastColumn() >= COLUMN.FINAL_AMOUNT;
  if (!statusEdited && !finalAmountEdited) return;
  const sheet = range.getSheet();
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty(CONFIG.SPREADSHEET_PROPERTY);
  if (sheet.getName() !== CONFIG.SHEET_NAME || sheet.getParent().getId() !== spreadsheetId) return;

  withLock_(() => {
    const first = Math.max(range.getRow(), 2);
    const last = Math.min(range.getLastRow(), sheet.getLastRow());
    for (let index = first; index <= last; index += 1) {
      const order = readOrder_(sheet, index);
      if (!ID_PATTERN.test(order.id)) continue;
      const note = readNote_(sheet, index);
      if (note.samplePayment) {
        if (statusEdited && order.status !== STATUSES[0]) sheet.getRange(index, COLUMN.STATUS).setValue(STATUSES[0]);
        continue;
      }
      if (!statusEdited) {
        if (order.status === STATUSES[2]) {
          sheet.getRange(index, COLUMN.FINAL_WHATSAPP).setFormula(hyperlink_(whatsAppLinks_(order)[1], "Transferencia Lista"));
          if (note.clientCompleted) sendPendingEmails_(sheet, index, order, note);
        }
        continue;
      }
      if (order.status !== STATUSES[2] && note.completedAt) {
        delete note.completedAt;
        delete note.completedTracking;
        delete note.recipientInvite;
        delete note.reviewInvites;
        delete note.reviewOutreach;
        saveNote_(sheet, index, note);
      }
      if (order.status === STATUSES[1] && !note.paymentConfirmedAt) {
        note.paymentConfirmedAt = new Date().toISOString();
        saveNote_(sheet, index, note);
      } else if (order.status === STATUSES[0] && note.paymentConfirmedAt) {
        delete note.paymentConfirmedAt;
        saveNote_(sheet, index, note);
      } else if (order.status === STATUSES[2]) {
        if (!note.completedAt) {
          note.completedAt = new Date().toISOString();
          if (note.reviewOutreach) {
            note.reviewOutreach.sender = "pending";
            if (note.reviewOutreach.recipientPhone) note.reviewOutreach.recipient = "pending";
          }
          saveNote_(sheet, index, note);
        }
        sheet.getRange(index, COLUMN.FINAL_WHATSAPP).setFormula(hyperlink_(whatsAppLinks_(order)[1], "Transferencia Lista"));
        sendPendingEmails_(sheet, index, order, note);
      }
    }
  });
}

// Ejecutar desde el editor con una celda de la solicitud seleccionada en la hoja.
function reintentarCorreosDeFilaActiva() {
  const range = SpreadsheetApp.getActiveRange();
  if (!range || range.getSheet().getName() !== CONFIG.SHEET_NAME || range.getRow() < 2) {
    throw new Error("Selecciona una celda de la solicitud en la pestaña Solicitudes.");
  }
  const sheet = range.getSheet();
  const index = range.getRow();
  withLock_(() => {
    const order = readOrder_(sheet, index);
    if (!ID_PATTERN.test(order.id)) throw new Error("La fila seleccionada no tiene un ID de solicitud.");
    const note = readNote_(sheet, index);
    sendOperatorRegistration_(sheet, index, order, note);
    sendPendingEmails_(sheet, index, order, note);
  });
}

// Prueba el correo configurado sin crear una solicitud ni exponer datos de clientes.
function probarCorreoOperativo() {
  const sheet = getSheet_();
  const { operatorEmail } = readNotificationSettings_(sheet.getParent());
  if (!operatorEmail) throw new Error("Activa CORREO_OPERACIONES y configura un correo válido en Configuracion.");
  sendEmail_(operatorEmail, "Prueba de avisos · Transferencias Express", "Prueba de correo operativo",
    "Si recibes este mensaje, Apps Script puede enviar avisos al correo configurado para operaciones.", [],
    { label: "Abrir Solicitudes", url: sheet.getParent().getUrl() + "#gid=" + sheet.getSheetId(), color: "#4338ca" });
  console.info("Prueba de correo operativo enviada.");
}

function withLock_(operation) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return operation();
  } finally {
    try {
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  }
}

function prepareOperationsSheet_(spreadsheet, name, headers) {
  const sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  const range = sheet.getRange(1, 1, 1, headers.length);
  if (!sheet.getLastRow()) {
    range.setValues([headers]).setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  } else if (!range.getValues()[0].every((value, index) => value === headers[index])) {
    throw new Error("Revisa los encabezados de " + name + ".");
  }
  return sheet;
}

function prepareReviews_(book) {
  const existing = book.getSheetByName(REVIEWS.SHEET);
  if (existing && existing.getLastRow()) return prepareOperationsSheet_(book, REVIEWS.SHEET, REVIEWS.HEADERS);
  const sheet = prepareOperationsSheet_(book, REVIEWS.SHEET, REVIEWS.HEADERS);
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(REVIEWS.STATES, true).setAllowInvalid(false).build();
  sheet.getRange(2, 7, sheet.getMaxRows() - 1, 1).setDataValidation(rule);
  [165, 185, 145, 95, 395, 175, 155].forEach((width, index) => sheet.setColumnWidth(index + 1, width));
  sheet.getRange(2, 5, sheet.getMaxRows() - 1, 1).setWrap(true);
  sheet.getRange("G1").setNote("Publica solo con permiso en F y sin datos personales. OCULTA retira la reseña de la portada.");
  return sheet;
}

function validReview_(stars, comment) {
  return Number.isInteger(stars) && stars >= 1 && stars <= 5 && typeof comment === "string" &&
    comment.trim().length > 0 && comment.length <= 240 &&
    !/(?:^[-=+'@]|@|https?:|www\.|trf[\s-]*\d|(?:\d[\s().+-]*){5}|[\w-]+\.[a-z]{2,}\b|[<>])/i.test(comment.trim());
}

function listReviews_() {
  const book = getSheet_().getParent();
  if (!book.getSheetByName(REVIEWS.SHEET)) return { ok: true, reviews: [] };
  const sheet = prepareOperationsSheet_(book, REVIEWS.SHEET, REVIEWS.HEADERS);
  const reviews = [];
  // Limitar la respuesta a datos públicos, incluso si se editan filas manualmente.
  for (let end = sheet.getLastRow(); end >= 2 && reviews.length < REVIEWS.MAX_PUBLIC; end -= 250) {
    const first = Math.max(2, end - 249);
    const range = sheet.getRange(first, 3, end - first + 1, 5);
    const values = range.getValues();
    const formulas = range.getFormulas();
    for (let i = values.length - 1; i >= 0 && reviews.length < REVIEWS.MAX_PUBLIC; i--) {
      const [role, stars, comment, consent, status] = values[i];
      if (status !== "PUBLICADA" || consent !== "SI" || formulas[i].some(Boolean)) continue;
      if (!["Remitente", "Destinatario"].includes(role) || !validReview_(stars, comment)) continue;
      reviews.push({ role, stars, comment });
    }
  }
  return { ok: true, reviews };
}

function handleReview_(payload) {
  const denied = () => failure_("REVIEW_UNAVAILABLE", "Este enlace no está disponible. Comprueba que la transferencia haya finalizado o pide una nueva invitación.");
  const invited = payload.invitation !== undefined;
  const token = invited ? payload.invitation : payload.receiptToken;
  if (typeof token !== "string" || !KEY_PATTERN.test(token) || (invited && payload.receiptToken !== undefined)) return denied();
  const sheet = getSheet_();
  return withLock_(() => {
    // El enlace automático solo lleva una clave de opinión, sin TRF ni permiso de seguimiento.
    const hash = sha256Hex_(token);
    let index, allowed;
    let recipient = invited;
    if (payload.id === undefined) {
      const count = sheet.getLastRow() - 1;
      if (!invited || count < 1) return denied();
      const match = sheet.getRange(2, COLUMN.ID, count, 1).getNotes()
        .findIndex(([value]) => String(value).includes(hash));
      if (match < 0) return denied();
      index = match + 2;
    } else index = findRow_(sheet, payload.id);
    if (!index) return denied();
    const note = readNote_(sheet, index);
    if (payload.id === undefined) {
      const valid = (entry) => entry?.tokenHash === hash && entry.expiresAt > Date.now();
      recipient = valid(note.reviewInvites?.recipient);
      allowed = recipient || valid(note.reviewInvites?.sender);
    } else {
      allowed = invited ? note.recipientInvite?.expiresAt > Date.now() && note.recipientInvite.tokenHash === hash
        : hasTrackingAccess_(note, token);
    }
    if (!allowed || note.samplePayment) return denied();
    const order = readOrder_(sheet, index);
    if (order.status !== STATUSES[2]) return denied();
    if (payload.action === "inviteReview") {
      if (invited || note.recipientReviewed) return denied();
      const invitation = Utilities.getUuid().replace(/-/g, "");
      note.recipientInvite = { tokenHash: sha256Hex_(invitation), expiresAt: Date.now() + REVIEWS.INVITATION_MS };
      saveNote_(sheet, index, note);
      return { ok: true, invitation };
    }
    const flag = recipient ? "recipientReviewed" : "senderReviewed";
    const role = recipient ? "Destinatario" : "Remitente";
    if (note[flag] || payload.action === "checkReview") return { ok: true, role, submitted: Boolean(note[flag]) };
    const comment = typeof payload.comment === "string" ? payload.comment.replace(/\s+/g, " ").trim() : "";
    if (payload.action !== "submitReview" || typeof payload.consent !== "boolean" || !validReview_(payload.stars, comment)) {
      return failure_("INVALID_REVIEW", "Elige de 1 a 5 estrellas y escribe hasta 240 caracteres sin datos personales, códigos ni enlaces.");
    }
    const book = sheet.getParent();
    const reviews = book.getSheetByName(REVIEWS.SHEET)
      ? prepareOperationsSheet_(book, REVIEWS.SHEET, REVIEWS.HEADERS) : prepareReviews_(book);
    // La referencia aleatoria permite recuperar una escritura interrumpida.
    // Tras el guardado no se conserva en la solicitud ningún vínculo con el comentario.
    const pendingKey = flag + "Pending";
    const last = reviews.getLastRow();
    const duplicate = last > 1 && reviews.getRange(2, 2, last - 1, 2).getValues()
      .some(([ref, participant]) => participant === role && Boolean(ref) &&
        (ref === note[pendingKey] || ref === order.id));
    if (!duplicate) {
      note[pendingKey] = "R-" + Utilities.getUuid();
      saveNote_(sheet, index, note);
      SpreadsheetApp.flush();
      if (last === reviews.getMaxRows()) reviews.insertRowsAfter(last, 1);
      reviews.getRange(last + 1, 1, 1, REVIEWS.HEADERS.length).setValues([[
        Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, "yyyy-MM-dd"), note[pendingKey], role,
        payload.stars, sheetText_(comment), payload.consent ? "SI" : "NO", payload.consent ? "PENDIENTE" : "OCULTA"]]);
      SpreadsheetApp.flush();
    }
    delete note[pendingKey];
    note[flag] = true;
    saveNote_(sheet, index, note);
    return { ok: true, submitted: true };
  });
}

function prepareTestEnvironment_(sheet) {
  const width = sheet.getMaxColumns();
  if (width < QA_ENV_COLUMN) sheet.insertColumnsAfter(width, QA_ENV_COLUMN - width);
  const header = sheet.getRange(1, QA_ENV_COLUMN);
  if (!header.getValue()) header.setValue("Entorno").setFontWeight("bold");
  else if (header.getValue() !== "Entorno") throw new Error("Revisa el encabezado Entorno en S1 de Pruebas_Solicitudes.");
}

function onOpen() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book || !book.getSheetByName(QA_SHEET_NAME)) return;
  SpreadsheetApp.getUi().createMenu("Pruebas Express")
    .addItem("Ejecutar filas marcadas", "ejecutarPruebasSolicitudes")
    .addItem("Actualizar clave del piloto", "publicarClavePiloto")
    .addToUi();
}

function activarAccesoPiloto() {
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty(PILOT.SECRET);
  if (!/^[a-f0-9]{64}$/.test(secret || "")) throw new Error("Configura TRANSFERENCIAS_PILOT_SECRET en las propiedades del script.");
  if (!props.getProperty(CONFIG.SPREADSHEET_PROPERTY)) throw new Error("Ejecuta instalarTriggers primero.");
  withLock_(() => {
    const sheet = prepareOperationsSheet_(pilotBook_(), PILOT.SHEET, PILOT.HEADERS);
    if (!ScriptApp.getProjectTriggers().some((trigger) => trigger.getHandlerFunction() === "rotarClavePiloto")) {
      ScriptApp.newTrigger("rotarClavePiloto").timeBased().everyMinutes(5).create();
    }
    writePilotKey_(sheet, pilotForTime_(secret, Date.now()));
    props.setProperty(PILOT.ACTIVE, "SI");
  });
}

function desactivarAccesoPiloto() {
  withLock_(() => {
    const props = PropertiesService.getScriptProperties();
    const sheet = pilotBook_().getSheetByName(PILOT.SHEET);
    if (sheet) sheet.getRange(2, 1, 1, PILOT.HEADERS.length).setValues([["NO", "", "", ""]]);
    for (const trigger of ScriptApp.getProjectTriggers()) {
      if (trigger.getHandlerFunction() === "rotarClavePiloto") ScriptApp.deleteTrigger(trigger);
    }
    props.deleteProperty(PILOT.PUBLISHED_PERIOD);
    props.deleteProperty(PILOT.ACTIVE);
  });
}

function rotarClavePiloto() {
  const pilot = pilotAccess_();
  if (pilot && PropertiesService.getScriptProperties().getProperty(PILOT.PUBLISHED_PERIOD) !== pilot.period) publicarClavePiloto();
}

function publicarClavePiloto() {
  withLock_(() => {
    const pilot = pilotAccess_();
    if (pilot) writePilotKey_(prepareOperationsSheet_(pilotBook_(), PILOT.SHEET, PILOT.HEADERS), pilot);
  });
}

function pilotBook_() {
  const id = PropertiesService.getScriptProperties().getProperty(CONFIG.SPREADSHEET_PROPERTY);
  if (!id) throw new Error("Ejecuta instalarTriggers primero.");
  return SpreadsheetApp.openById(id);
}

function writePilotKey_(sheet, pilot) {
  sheet.getRange(2, 2).setNumberFormat("@");
  const dateLabel = (time) => Utilities.formatDate(new Date(time), CONFIG.TIME_ZONE, "dd/MM/yyyy HH:mm Z");
  sheet.getRange(2, 1, 1, PILOT.HEADERS.length).setValues([[
    "SI", pilotCode_(pilot).match(/.{5}/g).join("-"), dateLabel(pilot.startsAt), dateLabel(pilot.expiresAt)
  ]]);
  SpreadsheetApp.flush();
  PropertiesService.getScriptProperties().setProperty(PILOT.PUBLISHED_PERIOD, pilot.period);
}

function isPilotActive_() {
  return PropertiesService.getScriptProperties().getProperty(PILOT.ACTIVE) === "SI";
}

function pilotForTime_(secret, now) {
  const [localDate, localHour] = Utilities.formatDate(new Date(now), CONFIG.TIME_ZONE, "yyyy-MM-dd HH").split(" ");
  const calendarToday = Date.parse(localDate + "T00:00:00Z");
  // Use UTC only for calendar arithmetic, then parse each 04:00 separately in Chile.
  const calendarStart = calendarToday - (Number(localHour) < PILOT.ROTATION_HOUR ? PILOT.CALENDAR_DAY_MS : 0);
  const startDate = new Date(calendarStart).toISOString().slice(0, 10);
  const endDate = new Date(calendarStart + PILOT.CALENDAR_DAY_MS).toISOString().slice(0, 10);
  const boundary = (day) => Utilities.parseDate(`${day} ${PILOT.ROTATION_HOUR}:00`, CONFIG.TIME_ZONE, "yyyy-MM-dd H:mm").getTime();
  return { secret, now, period: startDate.replace(/-/g, ""), startsAt: boundary(startDate), expiresAt: boundary(endDate) };
}

function pilotAccess_() {
  if (!isPilotActive_()) return null;
  const secret = PropertiesService.getScriptProperties().getProperty(PILOT.SECRET);
  if (!/^[a-f0-9]{64}$/.test(secret || "")) {
    const error = new Error("El acceso de prueba no está disponible. Avisa a operaciones.");
    error.code = "PILOT_UNAVAILABLE";
    throw error;
  }
  return pilotForTime_(secret, Date.now());
}

function pilotSign_(pilot, message) {
  return Utilities.computeHmacSha256Signature(message, pilot.secret, Utilities.Charset.UTF_8)
    .map((byte) => (byte & 255).toString(16).padStart(2, "0")).join("");
}

function pilotCode_(pilot) {
  return pilotSign_(pilot, "code-day:" + pilot.period).slice(0, 20).toUpperCase();
}

function samePilotValue_(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

function validPilotSession_(pilot, token) {
  if (typeof token !== "string") return false;
  const parts = /^pm2\.(\d{8})\.([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(token);
  return Boolean(parts && parts[1] === pilot.period &&
    samePilotValue_(parts[3], pilotSign_(pilot, `session-day:${parts[1]}:${parts[2]}`)));
}

function pilotEntry_(payload, pilot) {
  if (!pilot) return { ok: true, active: false };
  const state = { active: true, serverTime: pilot.now, expiresAt: pilot.expiresAt };
  if (payload.action === "pilotSession") return { ok: true, ...state, authorized: validPilotSession_(pilot, payload.pilotSession) };
  const code = typeof payload.code === "string" && payload.code.length <= 40 ? payload.code.replace(/[\s-]/g, "").toUpperCase() : "";
  if (!samePilotValue_(code, pilotCode_(pilot))) return failure_("PILOT_BAD_KEY", "La clave es incorrecta o ya venció.", state);
  const nonce = Utilities.getUuid().replace(/-/g, "");
  const token = `pm2.${pilot.period}.${nonce}.${pilotSign_(pilot, `session-day:${pilot.period}:${nonce}`)}`;
  return { ok: true, ...state, authorized: true, pilotSession: token };
}

function pilotSignup_(pilot, value) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return failure_("INVALID_REQUEST", "Revisa el correo de registro.");
  return { ok: true, proof: `ps2.${pilot.period}.${pilotSign_(pilot, `signup-day:${pilot.period}:${email}`)}` };
}

function pilotRequired_() {
  return failure_("PILOT_ACCESS_REQUIRED", "Ingresa la clave vigente para continuar con la prueba.");
}

function ejecutarPruebasSolicitudes() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book?.getActiveSheet();
  if (!sheet || sheet.getName() !== QA_SHEET_NAME) throw new Error("Abre la pestaña Pruebas_Solicitudes.");
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(1000)) throw new Error("Hay una prueba en curso. Vuelve a intentarlo cuando termine.");
  try {
    const count = sheet.getLastRow() - 1;
    const rows = count > 0 ? sheet.getRange(2, 1, count, 10).getValues() : [];
    const queued = rows.map((values, index) => ({ values, row: index + 2 })).filter(({ values }) =>
      values[1] === true || String(values[1]).trim().toUpperCase() === "SI");
    if (queued.length > 25) throw new Error("Marca hasta 25 filas por ejecución.");
    if (!queued.length) {
      book.toast("Marca Ejecutar en al menos una fila.", "Pruebas Express");
      return;
    }

    const hasEnvironment = sheet.getMaxColumns() >= QA_ENV_COLUMN &&
      sheet.getRange(1, QA_ENV_COLUMN).getValue() === "Entorno";
    const environments = hasEnvironment ? sheet.getRange(2, QA_ENV_COLUMN, count, 1).getValues() : [];
    const contexts = new Map();
    for (const { values, row } of queued) {
      const code = "PRB-" + Utilities.getUuid().replace(/-/g, "").slice(0, 12).toUpperCase();
      const expected = String(values[9] ?? "").trim();
      const environment = String(environments[row - 2]?.[0] || "OPERATIVO").trim().toUpperCase();
      let test;
      try {
        if (!contexts.has(environment)) contexts.set(environment, testEnvironment_(book, environment));
        const { settings, accounts } = contexts.get(environment);
        test = simulateOrder_(values, book, settings, code, accounts);
      } catch {
        test = { result: "ERROR_PRUEBA", detail: "Revisa el entorno de la fila y los encabezados de sus hojas." };
      }
      const status = expected ? (expected === test.result ? "OK" : "REVISAR") : "OBSERVAR";
      sheet.getRange(row, 11, 1, 8).setValues([[
        code, status, sheetText_(test.result), test.usd ?? "", test.dest ?? "", sheetText_(test.detail),
        test.url ? hyperlink_(test.url, testPreviewLabel_(test.result, environment)) : "", new Date()
      ]]);
    }
    book.toast(`${queued.length} casos ejecutados. Revisa de K a R.`, "Pruebas Express");
  } finally {
    lock.releaseLock();
  }
}

function testPreviewLabel_(result, environment) {
  if (environment === "DEMO" && /^DEMO-[A-Z0-9_-]{1,40}$/.test(result)) return "Ver " + result;
  const labels = {
    SIN_CUENTA: "Sin cuenta",
    MEDIO_NO_OFRECIDO: "Medio no ofrecido",
    INVALID_REQUEST: "Validación rechazada"
  };
  return Object.prototype.hasOwnProperty.call(labels, result) ? labels[result] : "Abrir vista de prueba";
}

function testEnvironment_(book, environment) {
  if (environment === "OPERATIVO") return { settings: readOperationalSettings_(book), accounts: null };
  if (environment !== "DEMO") throw new Error("Selecciona DEMO u OPERATIVO.");
  const accounts = book.getSheetByName(QA_ACCOUNTS_SHEET_NAME);
  const configuration = book.getSheetByName(QA_SETTINGS_SHEET_NAME);
  if (!accounts || !configuration || !configuration.getLastRow()) throw new Error("Faltan las hojas DEMO.");
  const headers = [...PAYMENT_ACCOUNT_HEADERS, "Medio de pago"];
  if (!accounts.getRange(1, 1, 1, headers.length).getValues()[0].every((cell, i) => cell === headers[i])) {
    throw new Error("Revisa Cuentas_Pago_Pruebas.");
  }
  return { settings: readOperationalSettings_(book, QA_SETTINGS_SHEET_NAME), accounts };
}

function simulateOrder_(values, book, settings, code, demoAccounts = null) {
  const [name, , from, to, amount, payment, veMethod, bank, account, expected] = values;
  const origin = String(from).trim().toUpperCase();
  const destination = String(to).trim().toUpperCase();
  const method = String(payment).trim();
  const originCurrency = COUNTRIES[origin]?.currency;
  const destinationCurrency = COUNTRIES[destination]?.currency;
  const previewInput = {
    code, originCurrency, destinationCurrency, amount, method,
    expected: String(expected ?? "").trim(), demo: Boolean(demoAccounts)
  };
  const bankCode = String(bank || "0102").trim().padStart(4, "0");
  const receiving = String(veMethod || DEFAULT_PAYMENT_METHOD).trim();
  const defaultAccount = destination !== "VE" ? "000123456" :
    receiving === PAYMENT_MOBILE_VE ? "04120000000" : bankCode + "0000000000000000";
  try {
    if (!String(name).trim() || !originCurrency || !destinationCurrency || !method) {
      invalid_("Completa caso, origen, destino y medio de pago.");
    }
    const quote = { ...getQuote_(originCurrency, destinationCurrency, settings.manualRates, Boolean(demoAccounts)),
      commissionPercent: settings.commissionPercent };
    const order = validateOrder_({
      formVersion: 2, senderName: "Remitente de prueba", senderNationality: "Chilena", senderDocument: "DOC-PRUEBA",
      senderEmail: "remitente@example.test", senderPhone: "+56900000000",
      payerName: "Titular de prueba", payerEmail: "pago@example.test",
      originCountry: origin, destinationCountry: destination, originAmount: amount, originBank: method,
      rate: quote.rate, quoteDay: quote.day, recipientName: "Destinatario de prueba", recipientDocument: "DOC-PRUEBA",
      recipientBank: bankCode + " · Banco de prueba", recipientBankCode: bankCode, deliveryMethod: receiving,
      accountType: "Cuenta Corriente", accountNumber: String(account || defaultAccount).trim()
    }, settings);
    const usd = priceOrder_(order, quote);
    const rules = demoAccounts || preparePaymentAccountsSheet_(book);
    const match = selectPaymentAccount_(rules, originCurrency, order.totalDue, usd, method, Boolean(demoAccounts));
    const result = match?.account.id ?? "SIN_CUENTA";
    const unit = match?.mode === "USD_EQUIV" ? "USD" : originCurrency;
    const range = match && (match.max === Infinity ? `desde ${match.min} ${unit}, sin máximo` : `${match.min} a ${match.max} ${unit}`);
    const detail = match
      ? `Regla ${result}. Tramo ${range}. Evaluado ${match.amount} ${unit}. Prioridad ${match.priority}.`
      : `Ninguna regla coincide con ${method} para ${order.totalDue} ${originCurrency} (equivale a ${usd} USD).`;
    return {
      result, usd, dest: order.destinationAmount, detail,
      url: testPreviewUrl_({ ...previewInput, commissionPercent: order.commissionPercent }, result, order.destinationAmount, usd, match)
    };
  } catch (error) {
    const result = error.condition === "MEDIO_NO_OFRECIDO" ? error.condition :
      error.code === "INVALID_REQUEST" ? error.code : "ERROR_PRUEBA";
    const detail = error.code === "INVALID_REQUEST" ? error.message :
      "Revisa los encabezados y la configuración de las cuentas de pago.";
    return { result, detail, url: testPreviewUrl_({ ...previewInput, reason: error.condition }, result) };
  }
}

function testPreviewUrl_(input, result, receive, usd, match) {
  if (!input.originCurrency || !input.destinationCurrency) return "";
  const demoId = /^DEMO-[A-Z0-9_-]{1,40}$/;
  const failures = ["SIN_CUENTA", "MEDIO_NO_OFRECIDO", "INVALID_REQUEST", "ERROR_PRUEBA"];
  const resultCode = match ? "ASIGNADA" : result;
  const view = match ? "cuenta-pago" : result === "SIN_CUENTA" ? "sin-cuenta" : "error-seguimiento";
  const method = [["banco", DEFAULT_PAYMENT_METHOD], ...Object.values(PAYMENT_METHOD_EXAMPLES).flat()]
    .find(([, label]) => label === input.method)?.[0] ?? "otro";
  const params = {
    preview: view, prueba: input.code, origen: input.originCurrency, destino: input.destinationCurrency,
    entorno: input.demo ? "DEMO" : "OPERATIVO", res: resultCode, medio: method,
    estado: input.expected ? (input.expected === result ? "OK" : "REVISAR") : "OBSERVAR"
  };
  if (typeof input.amount === "number" && input.amount > 0 && input.amount <= CONFIG.MAX_AMOUNT) params.envia = input.amount;
  if (receive !== undefined) params.recibe = receive;
  if (usd !== undefined) params.usd = usd;
  if (input.commissionPercent > 0) params.comision = input.commissionPercent;
  if (input.demo && result === "INVALID_REQUEST" && ["CUENTA_VE", "PAGO_MOVIL_VE"].includes(input.reason)) {
    params.motivo = input.reason;
  }
  if (input.demo && (demoId.test(input.expected) || failures.includes(input.expected))) params.esperado = input.expected;
  if (input.demo && match && demoId.test(match.account.id)) {
    params.regla = match.account.id;
    params.base = match.mode;
    params.min = match.min;
    if (Number.isFinite(match.max)) params.max = match.max;
    params.prioridad = match.priority;
  }
  return CONFIG.PUBLIC_URL + "?" + Object.entries(params)
    .map(([key, value]) => key + "=" + encodeURIComponent(value)).join("&");
}

function priceOrder_(order, quote) {
  order.rate = quote.rate;
  order.commissionPercent = quote.commissionPercent ?? 0;
  order.commissionAmount = roundCurrency_(order.originAmount * order.commissionPercent / 100, order.originCurrency);
  order.totalDue = roundCurrency_(order.originAmount + order.commissionAmount, order.originCurrency);
  order.destinationAmount = roundCurrency_(order.originAmount * order.rate, order.destinationCurrency);
  if (!(order.destinationAmount > 0 && order.destinationAmount <= CONFIG.MAX_AMOUNT) || order.totalDue > CONFIG.MAX_AMOUNT) {
    invalid_("El total a depositar o el monto a recibir está fuera del rango permitido.");
  }
  const usdRate = quote.usdRate ?? getQuote_(order.originCurrency, "USD").usdRate;
  return roundCurrency_(order.totalDue * usdRate, "USD");
}

function receiveDiagnostic_(payload, length) {
  if (length > 512 || Object.keys(payload).some((key) => !["action", "code", "screen", "version", "ms"].includes(key)) ||
      !WEB_DIAGNOSTIC_CODES.includes(payload.code) || !DIAGNOSTIC_SCREENS.includes(payload.screen) ||
      typeof payload.version !== "string" || !/^20\d{2}\.\d{2}\.\d{2}\.\d{1,3}$/.test(payload.version) ||
      (payload.ms !== undefined && (!Number.isInteger(payload.ms) || payload.ms < 0 || payload.ms > 120000))) {
    return failure_("INVALID_DIAGNOSTIC", "El diagnóstico no cumple el formato.");
  }
  const recorded = captureIncident_("Web", payload.code, payload.screen, payload.version, payload.ms);
  return { ok: true, recorded };
}

function captureIncident_(source, code, screen, version = "", ms = "") {
  try {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(30)) return false;
    try {
      const id = PropertiesService.getScriptProperties().getProperty(CONFIG.SPREADSHEET_PROPERTY);
      return id ? writeIncident_(SpreadsheetApp.openById(id), source, code, screen, version, ms) : false;
    } finally {
      lock.releaseLock();
    }
  } catch {
    return false;
  }
}

function saveServerIncident_(book, code, screen) {
  try {
    writeIncident_(book, "API", code, screen);
  } catch {
    // Un fallo del registro de incidentes no interrumpe la operación.
  }
}

function writeIncident_(book, source, code, screen, version = "", ms = "") {
  const cache = CacheService.getScriptCache();
  const hourKey = "incident-hour:" + source + ":" + Math.floor(Date.now() / 3600000);
  const seenKey = ["incident", source, code, screen, version].join(":");
  const count = Number(cache.get(hourKey) || 0);
  if (cache.get(seenKey) || count >= (source === "Web" ? 20 : 30)) return false;
  cache.put(seenKey, "1", 60);
  cache.put(hourKey, String(count + 1), 3600);
  const sheet = book.getSheetByName(INCIDENT_SHEET_NAME);
  console.warn(JSON.stringify({ source, code, screen, version, apiRelease: API_RELEASE, ms }));
  if (!sheet || sheet.getLastRow() > 2000) return false;
  sheet.appendRow([new Date(), source, version, API_RELEASE, screen, code, ms, "NUEVO", "", ""]);
  SpreadsheetApp.flush();
  return true;
}

function statusValidation_() {
  return SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUSES, true)
    .setAllowInvalid(false)
    .build();
}

function migrateStatuses_(sheet) {
  const rows = sheet.getMaxRows() - 1;
  const states = sheet.getRange(2, COLUMN.STATUS, rows, 1);
  states.setDataValidation(statusValidation_());
  if (sheet.getLastRow() < 2) return;
  const usedStates = sheet.getRange(2, COLUMN.STATUS, sheet.getLastRow() - 1, 1);
  LEGACY_STATUSES.forEach((status, index) => {
    usedStates.createTextFinder(status).matchEntireCell(true).matchCase(true).replaceAllWith(STATUSES[index]);
  });
}

function normalizeStatus_(status) {
  return STATUSES[LEGACY_STATUSES.indexOf(status)] || status;
}

function prepareSheet_(spreadsheet) {
  const sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME) || spreadsheet.insertSheet(CONFIG.SHEET_NAME);
  const width = sheet.getMaxColumns();
  if (width < HEADERS.length) sheet.insertColumnsAfter(width, HEADERS.length - width);

  const header = sheet.getRange(1, 1, 1, HEADERS.length);
  if (sheet.getLastRow() === 0) {
    header.setValues([HEADERS]).setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  } else if (!header.getValues()[0].every((name, index) => name === HEADERS[index])) {
    throw new Error("Revisa el orden y los nombres de los encabezados A–X de Solicitudes.");
  }
  return sheet;
}

function prepareOperatorsSheet_(spreadsheet) {
  const name = CONFIG.OPERATORS_SHEET_NAME;
  const sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  const header = sheet.getRange(1, 1, 1, OPERATOR_HEADERS.length);
  if (sheet.getLastRow() === 0) {
    const { email, phone } = CONFIG.DEFAULT_OPERATOR;
    sheet.getRange("A:B").setNumberFormat("@");
    header.setValues([OPERATOR_HEADERS]).setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
    sheet.getRange(2, 1, 1, OPERATOR_HEADERS.length).setValues([[email, sheetText_(phone)]]);
    sheet.setFrozenRows(1);
  } else if (!header.getValues()[0].every((label, index) => label === OPERATOR_HEADERS[index])) {
    throw new Error("Los encabezados de Operadores deben ser Correo electrónico y WhatsApp.");
  }
  if (sheet.getRange(1, 3).getValue() === "") sheet.getRange(1, 3).setValue("Nombre");
  if (sheet.getRange(1, 4).getValue() === "") sheet.getRange(1, 4).setValue("Principal");
  return sheet;
}

function prepareOperatorAssignment_(orders, operators) {
  const rows = orders.getMaxRows() - 1;
  if (rows < 1) return;
  const operatorColumn = ORDER_RECEIPT_COLUMN + 1;
  const dropdown = SpreadsheetApp.newDataValidation()
    .requireValueInRange(operators.getRange("C2:C"), true).setAllowInvalid(false).build();
  orders.getRange(2, operatorColumn, rows, 1).setDataValidation(dropdown);

  // Repara hojas antiguas: el desplegable del operador solo corresponde a AA.
  const unrelated = orders.getRange(2, operatorColumn + 1, rows,
    ORDER_DETAIL_HEADERS.length + ORDER_FINANCE_HEADERS.length);
  const rules = unrelated.getDataValidations();
  let changed = false;
  rules.forEach((row) => row.forEach((rule, column) => {
    if (!rule || rule.getCriteriaType() !== SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE) return;
    const source = rule.getCriteriaValues()[0];
    if (!source || typeof source.getSheet !== "function" ||
        source.getSheet().getName() !== CONFIG.OPERATORS_SHEET_NAME || source.getColumn() !== 3) return;
    row[column] = null;
    changed = true;
  }));
  if (changed) unrelated.setDataValidations(rules);
}

function readOperators_(spreadsheet) {
  const sheet = prepareOperatorsSheet_(spreadsheet);
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  const operators = new Map();
  const extra = sheet.getRange(1, 3, 1, 2).getValues()[0];
  const rows = sheet.getRange(2, 1, count, 4).getValues();
  rows.forEach(([rawEmail, rawPhone, name, primary], index) => {
    const email = String(rawEmail).trim().toLowerCase();
    const digits = String(rawPhone).replace(/[\s().-]/g, "").replace(/^\+/, "");
    if (!email && !rawPhone) return;
    if (!EMAIL_PATTERN.test(email) || !/^[1-9]\d{6,14}$/.test(digits)) {
      console.warn(`Revisa el correo y el WhatsApp en la fila ${index + 2} de Operadores.`);
      return;
    }
    if (!operators.has(email)) operators.set(email, { email, phone: "+" + digits,
      name: extra[0] === "Nombre" ? String(name).trim() : "",
      primary: extra[1] === "Principal" && String(primary).trim().toUpperCase() === "SI" });
  });
  return Array.from(operators.values());
}

function orderContact_(sheet, index) {
  try {
    const operators = readOperators_(sheet.getParent());
    const width = sheet.getLastColumn();
    const headers = sheet.getRange(1, 1, 1, width).getValues()[0];
    const operatorColumn = headers.indexOf(ORDER_OPERATOR_HEADER) + 1;
    const assigned = operatorColumn ? String(sheet.getRange(index, operatorColumn).getValue()).trim() : "";
    const normalize = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const match = operators.find((operator) => assigned && [operator.name, operator.email].some((value) =>
      normalize(value) === normalize(assigned)));
    const contact = match || operators.find((operator) => operator.primary);
    return contact ? contact.phone.slice(1) : "";
  } catch {
    console.warn("No fue posible resolver el operador a cargo.");
    return "";
  }
}

function prepareOperationalSettings_(spreadsheet) {
  const sheet = spreadsheet.getSheetByName(CONFIG.SETTINGS_SHEET_NAME) || spreadsheet.insertSheet(CONFIG.SETTINGS_SHEET_NAME);
  if (!sheet.getLastRow()) {
    sheet.getRange(1, 1, 3, SETTINGS_HEADERS.length).setValues([
      SETTINGS_HEADERS,
      ["MEDIO_PAGO", "TODOS", "", DEFAULT_PAYMENT_METHOD, "SI"],
      ["TASA", "CLP", "VES", "", "NO"]
    ]);
    sheet.getRange(1, 1, 1, SETTINGS_HEADERS.length).setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  }
  prepareCommissionSetting_(sheet);
  preparePaymentMethodExamples_(sheet);
  prepareNotificationSettings_(sheet);
}

function prepareNotificationSettings_(sheet) {
  const last = sheet.getLastRow();
  const types = sheet.getRange(1, 1, last, 1).getValues().flat();
  const rows = [
    ["CORREO_OPERACIONES", "", "", OPERATIONS_DIGEST_EMAIL, "SI"],
    ["COPIA_DESTINATARIO", "", "", "", "NO"]
  ].filter(([type]) => !types.includes(type));
  if (!rows.length) return;
  const capacity = sheet.getMaxRows();
  if (last + rows.length > capacity) sheet.insertRowsAfter(capacity, last + rows.length - capacity);
  sheet.getRange(last + 1, 1, rows.length, SETTINGS_HEADERS.length).setValues(rows);
}

function readNotificationSettings_(book) {
  const sheet = book.getSheetByName(CONFIG.SETTINGS_SHEET_NAME);
  const last = sheet?.getLastRow() || 0;
  const rows = last > 1 ? sheet.getRange(2, 1, last - 1, SETTINGS_HEADERS.length).getValues() : [];
  const operatorRow = rows.find(([type]) => type === "CORREO_OPERACIONES");
  const ccRow = rows.find(([type]) => type === "COPIA_DESTINATARIO");
  const isActive = (row) => row?.[4] === true || String(row?.[4] || "").trim().toUpperCase() === "SI";
  const candidate = operatorRow ? String(operatorRow[3]).trim().toLowerCase() : OPERATIONS_DIGEST_EMAIL;
  const operatorMailEnabled = !operatorRow || isActive(operatorRow);
  return {
    operatorEmail: operatorMailEnabled && EMAIL_PATTERN.test(candidate) ? candidate : "",
    operatorMailEnabled,
    copyRecipient: isActive(ccRow)
  };
}

function preparePaymentMethodExamples_(sheet) {
  const last = sheet.getLastRow();
  const current = last > 1 ? sheet.getRange(2, 1, last - 1, SETTINGS_HEADERS.length).getValues() : [];
  const existing = new Set(current.filter(([type]) => type === "MEDIO_PAGO")
    .map(([, origin, , method]) => `${origin}:${String(method).trim()}`));
  const rows = Object.entries(PAYMENT_METHOD_EXAMPLES).flatMap(([country, examples]) => examples
    .filter(([, method]) => !existing.has(`${country}:${method}`))
    .map(([, method]) => ["MEDIO_PAGO", country, "", method, "NO"]));
  if (!rows.length) return;
  const capacity = sheet.getMaxRows();
  if (last + rows.length > capacity) sheet.insertRowsAfter(capacity, last + rows.length - capacity);
  sheet.getRange(last + 1, 1, rows.length, SETTINGS_HEADERS.length).setValues(rows);
}

function prepareCommissionSetting_(sheet) {
  const rows = sheet.getLastRow();
  const values = rows > 1 ? sheet.getRange(2, 1, rows - 1, 1).getValues() : [];
  let row = values.findIndex(([type]) => type === "COMISION") + 2;
  if (row === 1) {
    row = rows + 1;
    if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
    sheet.getRange(row, 1, 1, SETTINGS_HEADERS.length).setValues([["COMISION", "TODOS", "", 0, ""]]);
  }
  sheet.getRange(row, 4).setNumberFormat("0.##").setNote("Escribe 2 para cobrar 2 %. Marca Activa para sumarlo al total a depositar.")
    .setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(0, 100).setAllowInvalid(false).build());
  const checkbox = sheet.getRange(row, 5);
  const value = checkbox.getValue();
  if (value === "SI" || value === true) checkbox.setValue("OK");
  else if (value === "NO" || value === false) checkbox.clearContent();
  checkbox.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox("OK").setAllowInvalid(false).build());
}

function validCommission_(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

function readOperationalSettings_(spreadsheet, name = CONFIG.SETTINGS_SHEET_NAME) {
  const result = { paymentMethods: { TODOS: [] }, manualRates: {}, rateSources: {}, commissionPercent: 0 };
  const sheet = spreadsheet.getSheetByName(name);
  if (!sheet || !sheet.getLastRow()) {
    result.paymentMethods.TODOS = [DEFAULT_PAYMENT_METHOD];
    return result;
  }
  const [headers, ...rows] = sheet.getRange(1, 1, sheet.getLastRow(), SETTINGS_HEADERS.length).getValues();
  if (!headers.every((value, i) => value === SETTINGS_HEADERS[i])) throw new Error("Revisa los encabezados de " + name + ".");
  const rateRows = new Map();
  let commissionActive = false;
  for (const [index, [type, origin, destination, value, active]] of rows.entries()) {
    if (type === "COMISION") {
      if (active !== "OK" && active !== true) continue;
      if (!validCommission_(value) || commissionActive) throw new Error("Deja una sola comisión activa entre 0 y 100 en " + name + ".");
      commissionActive = true;
      result.commissionPercent = value;
      continue;
    }
    if (String(active).trim().toUpperCase() !== "SI") continue;
    if (type === "MEDIO_PAGO" && (origin === "TODOS" || Object.prototype.hasOwnProperty.call(COUNTRIES, origin)) &&
        typeof value === "string" && value.trim() && value.length <= 120) {
      if (!result.paymentMethods[origin]) result.paymentMethods[origin] = [];
      result.paymentMethods[origin].push(value.trim());
    } else if (type === "TASA") {
      if (origin === destination ||
          ![origin, destination].every((code) => Object.prototype.hasOwnProperty.call(CONFIG.FALLBACK_RATES_USD, code)) ||
          typeof value !== "number" || value <= 0 || !Number.isFinite(value)) {
        throw new Error("Revisa los códigos de moneda y el valor numérico de las tasas activas en Configuracion.");
      }
      const pair = `${origin}:${destination}`;
      result.manualRates[pair] = value;
      rateRows.set(pair, index);
    }
  }
  if (name === CONFIG.SETTINGS_SHEET_NAME && rateRows.size) {
    try {
      const notes = sheet.getRange(2, 4, rows.length, 1).getNotes();
      for (const [pair, index] of rateRows) {
        if (notes[index][0].split("\n", 1)[0] === BINANCE_RATE_NOTE) result.rateSources[pair] = "binance-p2p";
      }
    } catch {
      console.warn("No se pudo leer el origen de las tasas configuradas.");
    }
  }
  return result;
}

function prepareReceiptsSheet_(spreadsheet) {
  const name = CONFIG.RECEIPTS_SHEET_NAME;
  const sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  const header = sheet.getRange(1, 1, 1, RECEIPT_HEADERS.length);
  if (sheet.getLastRow() === 0) {
    header.setValues([RECEIPT_HEADERS]).setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  } else if (!header.getValues()[0].every((label, index) => label === RECEIPT_HEADERS[index])) {
    throw new Error("Revisa los encabezados de la pestaña Comprobantes.");
  }
  return sheet;
}

function getReceiptsFolder_() {
  const properties = PropertiesService.getScriptProperties();
  const id = properties.getProperty(CONFIG.RECEIPTS_FOLDER_PROPERTY);
  if (id) return DriveApp.getFolderById(id);
  const folder = DriveApp.createFolder(CONFIG.RECEIPTS_FOLDER_NAME);
  properties.setProperty(CONFIG.RECEIPTS_FOLDER_PROPERTY, folder.getId());
  return folder;
}

function ensureOrderColumn_(sheet, header, target) {
  const last = sheet.getLastColumn();
  const start = PAYMENT_ACCOUNT_COLUMN;
  const extra = last < start ? [] : sheet.getRange(1, start, 1, last - start + 1).getValues()[0];
  const found = extra.indexOf(header);
  const current = found < 0 ? 0 : start + found;
  if (current === target) return;
  const destination = current && current < target ? target + 1 : target;
  const capacity = sheet.getMaxColumns();
  if (destination > capacity) sheet.insertColumnsAfter(capacity, destination - capacity);
  if (current) {
    // El índice de destino se mide antes de quitar la columna de origen.
    sheet.moveColumns(sheet.getRange(1, current), destination);
  } else {
    if (last >= target) sheet.insertColumnsBefore(target, 1);
    sheet.getRange(1, target).setValue(header).setFontWeight("bold");
  }
}

function ensureOrderPaymentColumns_(sheet) {
  ensureOrderColumn_(sheet, PAYMENT_ACCOUNT_HEADER, PAYMENT_ACCOUNT_COLUMN);
  ensureOrderColumn_(sheet, ORDER_RECEIPT_HEADER, ORDER_RECEIPT_COLUMN);
}

function ensureOrderDetailColumns_(sheet) {
  ensureOrderColumn_(sheet, ORDER_OPERATOR_HEADER, ORDER_RECEIPT_COLUMN + 1);
  ORDER_DETAIL_HEADERS.forEach((header, i) => ensureOrderColumn_(sheet, header, ORDER_RECEIPT_COLUMN + 2 + i));
}

function ensureOrderFinanceColumns_(sheet) {
  ORDER_FINANCE_HEADERS.forEach((header, i) => ensureOrderColumn_(sheet, header, ORDER_FINANCE_COLUMN + i));
}

function preparePaymentAccountsSheet_(spreadsheet) {
  const name = CONFIG.PAYMENT_ACCOUNTS_SHEET_NAME;
  const sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  const width = PAYMENT_ACCOUNT_HEADERS.length;
  if (sheet.getMaxColumns() <= width) sheet.insertColumnsAfter(sheet.getMaxColumns(), width + 1 - sheet.getMaxColumns());
  const header = sheet.getRange(1, 1, 1, width);
  if (sheet.getLastRow() > 0) {
    if (!header.getValues()[0].every((label, i) => label === PAYMENT_ACCOUNT_HEADERS[i])) {
      throw new Error("Revisa los encabezados de Cuentas_Pago antes de usar las reglas.");
    }
    if (!sheet.getRange(1, width + 1).getValue()) sheet.getRange(1, width + 1).setValue("Medio de pago").setFontWeight("bold");
    return sheet;
  }

  if (sheet.getMaxRows() < 4) sheet.insertRowsAfter(sheet.getMaxRows(), 4 - sheet.getMaxRows());
  const rows = sheet.getMaxRows() - 1;
  header.setValues([PAYMENT_ACCOUNT_HEADERS]).setFontWeight("bold")
    .setBackground("#0f131d").setFontColor("#f8fafc").setWrap(true);
  sheet.setFrozenRows(1);
  sheet.setColumnWidths(8, 8, 188);
  sheet.getRange(2, 11, rows, 4).setNumberFormat("@");
  const dropdowns = [
    [2, ["SI", "NO"]],
    [4, [...Object.keys(CONFIG.FALLBACK_RATES_USD), "TODAS"]],
    [5, ["USD_EQUIV", "MONEDA_ORIGEN"]]
  ];
  for (const [column, options] of dropdowns) {
    const validation = SpreadsheetApp.newDataValidation().requireValueInList(options, true).setAllowInvalid(false).build();
    sheet.getRange(2, column, rows, 1).setDataValidation(validation);
  }
  sheet.getRange(2, 1, PAYMENT_ACCOUNT_EXAMPLES.length, width).setValues(PAYMENT_ACCOUNT_EXAMPLES);
  sheet.getRange(2, 11, PAYMENT_ACCOUNT_EXAMPLES.length, 1)
    .setNote("Dato de muestra. Sustituye el número y el documento de ejemplo por datos bancarios verificados.");
  sheet.getRange(1, width + 1).setValue("Medio de pago").setFontWeight("bold");
  return sheet;
}

function evaluarCuentaPago(monedaOrigen, montoOrigenNum, montoUsdEquiv, spreadsheet = getSheet_().getParent(), paymentMethod = "", samplePayment = false) {
  const sheet = preparePaymentAccountsSheet_(spreadsheet);
  return selectPaymentAccount_(sheet, monedaOrigen, montoOrigenNum, montoUsdEquiv, paymentMethod,
    samplePayment ? "muestra" : false)?.account ?? null;
}

// Ejecutar desde el editor. Los importes representan el total a pagar, en USD.
function diagnosticarCuentasPagoUSD() {
  const book = getSheet_().getParent();
  const sheet = book.getSheetByName(CONFIG.PAYMENT_ACCOUNTS_SHEET_NAME);
  if (!sheet) throw new Error("No se encontró Cuentas_Pago.");
  const settings = readOperationalSettings_(book);
  const methods = [...new Set([...(settings.paymentMethods.TODOS || []), ...(settings.paymentMethods.US || [])])];
  const totals = [99.99, 100, 100.01, 200];
  const results = methods.flatMap((medio) => totals.map((totalAPagarUSD) => ({
    medio, totalAPagarUSD, cuentaAsignada: Boolean(selectPaymentAccount_(sheet, "USD", totalAPagarUSD, totalAPagarUSD, medio)),
    reglaMuestra: medio === DEFAULT_PAYMENT_METHOD ?
      selectPaymentAccount_(sheet, "USD", totalAPagarUSD, totalAPagarUSD, medio, "muestra")?.account.id ?? "" : ""
  })));
  console.info(JSON.stringify(results));
  return results;
}

// Para una solicitud USD sin comprobante y sin una cuenta previa, tras verificar la regla.
function asignarCuentaPagoUsdAFilaActiva() {
  const range = SpreadsheetApp.getActiveRange();
  const sheet = getSheet_();
  if (!range || range.getNumRows() !== 1 || range.getRow() < 2 ||
      range.getSheet().getSheetId() !== sheet.getSheetId() ||
      range.getSheet().getParent().getId() !== sheet.getParent().getId()) {
    throw new Error("Selecciona una sola fila de Solicitudes.");
  }

  return withLock_(() => {
    const index = range.getRow();
    const order = readOrder_(sheet, index);
    const note = readNote_(sheet, index);
    if (!ID_PATTERN.test(order.id) || order.status !== STATUSES[0] || order.originCurrency !== "USD" ||
        !Number.isFinite(order.totalDue) || order.totalDue <= 0) {
      throw new Error("Selecciona una solicitud en USD que siga esperando pago.");
    }
    if (note.receiptUrl || note.depositAccount || sheet.getRange(index, ORDER_RECEIPT_COLUMN).getValue() ||
        sheet.getRange(index, PAYMENT_ACCOUNT_COLUMN).getValue()) {
      throw new Error("La solicitud ya tiene un comprobante o una cuenta asignada.");
    }
    const account = evaluarCuentaPago("USD", order.totalDue, order.totalDue, sheet.getParent(), order.originBank);
    if (!account) throw new Error("Todavía no hay regla válida para el medio y total a pagar de esta solicitud.");

    saveNote_(sheet, index, { ...note, depositAccount: account });
    sheet.getRange(index, PAYMENT_ACCOUNT_COLUMN).setValue(sheetText_(account.id + " - " + account.bank));
    return { ok: true, id: order.id };
  });
}

function selectPaymentAccount_(sheet, monedaOrigen, montoOrigenNum, montoUsdEquiv, paymentMethod, demo = false) {
  const rowCount = sheet.getLastRow() - 1;
  if (rowCount < 1) return null;

  const methodColumn = PAYMENT_ACCOUNT_HEADERS.length + 1;
  const hasMethods = sheet.getRange(1, methodColumn).getValue() === "Medio de pago";
  const rules = sheet.getRange(2, 1, rowCount, hasMethods ? methodColumn : PAYMENT_ACCOUNT_HEADERS.length);
  const raw = rules.getValues();
  const display = rules.getDisplayValues();
  const candidates = [];
  raw.forEach((row, index) => {
    const [id, active, , currency, mode, , , alias, bank, accountType, accountNumber, holder, document, email, instructions, method] =
      display[index].map((value) => value.trim());
    if (active !== "SI" || (currency !== "TODAS" && currency !== monedaOrigen)) return;
    if (!demo && (/^DEMO-/i.test(id) || /^FICTICIO-/i.test(accountNumber))) return;
    if (method ? method !== paymentMethod : (paymentMethod && paymentMethod !== DEFAULT_PAYMENT_METHOD)) return;
    const priority = Number(row[2]);
    const min = row[5] === "" ? 0 : Number(row[5]);
    const max = row[6] === "" ? Infinity : Number(row[6]);
    const amount = mode === "USD_EQUIV" ? montoUsdEquiv : mode === "MONEDA_ORIGEN" ? montoOrigenNum : NaN;
    if (!Number.isInteger(priority) || priority < 1 || !Number.isFinite(min) || min < 0 ||
        (row[6] !== "" && !Number.isFinite(max)) || max < min ||
        !Number.isFinite(amount) || !(amount >= min && amount <= max)) return;

    if (!id || !alias || !bank || !accountNumber || !holder) return;
    const sampleNumber = /^[\d\s.-]+$/.test(accountNumber) &&
      SAMPLE_PAYMENT_NUMBERS.has(accountNumber.replace(/\D/g, ""));
    const sampleDocument = document.replace(/[^\dk]/gi, "") === "123456789";
    const sample = demo === "muestra";
    if (sample) {
      const example = PAYMENT_ACCOUNT_EXAMPLES.slice(0, 2).find(([rule]) => rule === id);
      if (!example || monedaOrigen !== "USD" || paymentMethod !== DEFAULT_PAYMENT_METHOD ||
          !sampleDocument || accountNumber !== example[10]) return;
    } else if (sampleNumber || sampleDocument) return;
    candidates.push({ priority, index, min, max, amount, mode,
      account: { id, alias: sample ? "PRUEBA · " + alias : alias, bank, accountType, accountNumber, holder, document,
        email: sample ? "" : email, instructions: sample ? SAMPLE_PAYMENT_WARNING : instructions } });
  });
  candidates.sort((a, b) => a.priority - b.priority || a.index - b.index);
  return candidates[0] ?? null;
}

function isDriveReceiptUrl_(url) {
  return typeof url === "string" &&
    /^https:\/\/drive\.google\.com\/(?:file\/d\/[\w-]+(?:\/view)?|open\?id=[\w-]+)(?:[?&#][^\s]*)?$/.test(url);
}

function backfillReceiptLinks_(orders, receipts, column) {
  const orderCount = orders.getLastRow() - 1;
  const receiptCount = receipts.getLastRow() - 1;
  if (orderCount < 1 || receiptCount < 1) return;
  const links = new Map(receipts.getRange(2, 1, receiptCount, 3).getValues()
    .filter(([id, , url]) => ID_PATTERN.test(id) && isDriveReceiptUrl_(url))
    .map(([id, , url]) => [id, url]));
  const ids = orders.getRange(2, COLUMN.ID, orderCount, 1).getValues();
  const existing = orders.getRange(2, column, orderCount, 1).getValues();
  ids.forEach(([id], index) => {
    if (!existing[index][0] && links.has(id)) orders.getRange(index + 2, column).setValue(links.get(id));
  });
}

function sha256Hex_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8)
    .map((byte) => (byte & 255).toString(16).padStart(2, "0")).join("");
}

function hasTrackingAccess_(note, token) {
  if (typeof token !== "string" || !KEY_PATTERN.test(token)) return false;
  const hash = sha256Hex_(token);
  return note.receiptTokenHash === hash || [note.trackingRecovery, note.completedTracking]
    .some((access) => access?.tokenHash === hash && access.expiresAt > Date.now());
}

function trackingAccessRequired_() {
  return failure_("TRACKING_ACCESS_REQUIRED", "Usa tu enlace privado o pide uno nuevo con el correo del remitente.");
}

function lookupTracking_(id, token) {
  if (typeof token !== "string" || !KEY_PATTERN.test(token)) return trackingAccessRequired_();
  const sheet = getSheet_();
  const index = findRow_(sheet, id);
  if (!index) return trackingAccessRequired_();
  const note = readNote_(sheet, index);
  if (!hasTrackingAccess_(note, token)) return trackingAccessRequired_();
  return publicOrder_(readOrder_(sheet, index), note, true, orderContact_(sheet, index));
}

function enqueueTrackingRecovery_(id, email) {
  if (typeof email !== "string" || email.length > 254 || !EMAIL_PATTERN.test(email.trim())) {
    return failure_("INVALID_REQUEST", "Ingresa el correo electrónico del remitente.");
  }
  const emailHash = sha256Hex_(email.trim().toLowerCase());
  const props = PropertiesService.getScriptProperties();
  // Se encola antes de buscar la solicitud para que la respuesta tampoco dependa del envío por Gmail.
  return withLock_(() => {
    const now = Date.now();
    const queue = readTrackingRecoveryQueue_(props, now);
    if (queue.some((entry) => entry.id === id && entry.emailHash === emailHash)) return { ok: true };
    if (queue.length >= TRACKING_RECOVERY.QUEUE_SIZE) {
      return failure_("RECOVERY_BUSY", "Hay varias solicitudes en curso. Intenta en unos minutos.");
    }
    queue.push({ id, emailHash, requestedAt: now });
    props.setProperty(TRACKING_RECOVERY.QUEUE_KEY, JSON.stringify(queue));
    return { ok: true };
  });
}

function readTrackingRecoveryQueue_(props, now) {
  return JSON.parse(props.getProperty(TRACKING_RECOVERY.QUEUE_KEY) || "[]")
    .filter((entry) => now - entry.requestedAt < TRACKING_RECOVERY.QUEUE_TTL);
}

function procesarRecuperacionesSeguimiento() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty(TRACKING_RECOVERY.QUEUE_KEY)) return;
  const sheet = getSheet_();
  const batch = withLock_(() => {
    const queue = readTrackingRecoveryQueue_(props, Date.now());
    const batch = queue.splice(0, TRACKING_RECOVERY.BATCH_SIZE);
    if (queue.length) props.setProperty(TRACKING_RECOVERY.QUEUE_KEY, JSON.stringify(queue));
    else props.deleteProperty(TRACKING_RECOVERY.QUEUE_KEY);
    return batch;
  });
  for (const entry of batch) {
    try {
      const delivery = withLock_(() => reserveTrackingRecovery_(sheet, props, entry));
      if (delivery) emailTrackingAccess_(entry.id, delivery.email, delivery.token, true);
    } catch {
      saveServerIncident_(sheet.getParent(), "TRACKING_RECOVERY_MAIL_ERROR", "seguimiento");
    }
  }
}

function reserveTrackingRecovery_(sheet, props, entry) {
  const index = findRow_(sheet, entry.id);
  if (!index) return null;
  const order = readOrder_(sheet, index);
  const email = String(order.senderEmail || "").trim();
  if (!EMAIL_PATTERN.test(email) || sha256Hex_(email.toLowerCase()) !== entry.emailHash) return null;
  const note = readNote_(sheet, index);
  const now = Date.now();
  const previous = note.trackingRecovery;
  const sameWindow = now - previous?.dayStart < TRACKING_RECOVERY.TOKEN_TTL;
  const count = sameWindow ? previous.count : 0;
  if (now - previous?.lastSentAt < TRACKING_RECOVERY.ORDER_COOLDOWN ||
      count >= TRACKING_RECOVERY.ORDER_MAX_PER_DAY) return null;
  const day = Utilities.formatDate(new Date(now), CONFIG.TIME_ZONE, "yyyy-MM-dd");
  const limit = JSON.parse(props.getProperty(TRACKING_RECOVERY.LIMIT_KEY) || "null");
  const total = limit?.day === day ? limit.total : 0;
  if (total >= TRACKING_RECOVERY.MAX_PER_DAY) return null;

  const token = Utilities.getUuid().replace(/-/g, "");
  note.trackingRecovery = {
    tokenHash: sha256Hex_(token), expiresAt: now + TRACKING_RECOVERY.TOKEN_TTL,
    lastSentAt: now, dayStart: sameWindow ? previous.dayStart : now, count: count + 1
  };
  props.setProperty(TRACKING_RECOVERY.LIMIT_KEY, JSON.stringify({ day, total: total + 1 }));
  saveNote_(sheet, index, note);
  return { email, token };
}

function uploadReceipt_(payload) {
  if (typeof payload.receiptToken !== "string" || !KEY_PATTERN.test(payload.receiptToken)) {
    return failure_("INVALID_RECEIPT_LINK", "Usa el enlace original de la solicitud para subir el comprobante.");
  }
  const sheet = getSheet_();
  return withLock_(() => {
    const index = findRow_(sheet, payload.id);
    const note = index ? readNote_(sheet, index) : {};
    if (!hasTrackingAccess_(note, payload.receiptToken)) {
      return trackingAccessRequired_();
    }
    if (!note.receiptTokenHash) {
      return failure_("INVALID_RECEIPT_LINK", "Para esta solicitud, envía el comprobante al operador por WhatsApp.");
    }
    if (note.samplePayment) return failure_("PAYMENT_CLOSED", SAMPLE_PAYMENT_WARNING);
    const order = readOrder_(sheet, index);
    if (order.status !== STATUSES[0]) {
      return failure_("PAYMENT_CLOSED", "El pago ya avanzó de etapa. Actualiza el seguimiento.");
    }
    if (!note.receiptUrl) {
      const receiptsSheet = prepareReceiptsSheet_(sheet.getParent());
      const existing = findRow_(receiptsSheet, order.id);
      note.receiptUrl = existing ? receiptsSheet.getRange(existing, 3).getValue() :
        storeReceipt_(receiptsSheet, order.id, payload);
      if (!isDriveReceiptUrl_(note.receiptUrl)) throw new Error("Enlace de comprobante inválido.");
      saveNote_(sheet, index, note);
      SpreadsheetApp.flush();
    }
    ensureOrderPaymentColumns_(sheet);
    const receiptCell = sheet.getRange(index, ORDER_RECEIPT_COLUMN);
    if (receiptCell.getValue() !== note.receiptUrl) receiptCell.setValue(note.receiptUrl);
    return publicOrder_(order, note, true, orderContact_(sheet, index));
  });
}

function storeReceipt_(sheet, id, payload) {
  const encoded = payload.base64Data ?? payload.fileBase64;
  const maxLength = Math.ceil(CONFIG.RECEIPT_MAX_BYTES / 3) * 4;
  if (typeof encoded !== "string" || encoded.length > maxLength || encoded.length % 4 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    invalid_("Adjunta una imagen JPG, PNG o un PDF de hasta 3 MB.");
  }
  const bytes = Utilities.base64Decode(encoded);
  if (bytes.length < 8 || bytes.length > CONFIG.RECEIPT_MAX_BYTES) {
    invalid_("Adjunta una imagen JPG, PNG o un PDF de hasta 3 MB.");
  }
  const signature = bytes.slice(0, 8).map((byte) => byte & 255).join(",");
  const format = RECEIPT_FORMATS.find((item) => signature.startsWith(item.signature));
  if (!format || (payload.base64Data !== undefined &&
      (payload.mimeType !== format.mime || typeof payload.fileName !== "string" ||
        payload.fileName.length > 255 || !format.names.test(payload.fileName)))) {
    invalid_("Selecciona un JPG, PNG o PDF cuyo contenido coincida con el tipo de archivo.");
  }

  const folder = getReceiptsFolder_();
  const name = id + "." + format.extension;
  const existing = folder.getFilesByName(name);
  const file = existing.hasNext() ? existing.next() : folder.createFile(Utilities.newBlob(bytes, format.mime, name));
  const url = file.getUrl();
  sheet.appendRow([id, new Date(), url]);
  SpreadsheetApp.flush();
  return url;
}

function getSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(CONFIG.SPREADSHEET_PROPERTY);
  if (!id) throw new Error("Ejecuta instalarTriggers desde el editor vinculado al spreadsheet.");
  const spreadsheet = SpreadsheetApp.openById(id);
  const sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);
  return sheet && sheet.getLastRow() ? sheet : withLock_(() => prepareSheet_(spreadsheet));
}

function findRow_(sheet, id) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const cell = sheet.getRange(2, COLUMN.ID, last - 1, 1).createTextFinder(id)
    .matchEntireCell(true).matchCase(true).findNext();
  return cell ? cell.getRow() : 0;
}

function replay_(sheet, payload) {
  const index = findRow_(sheet, payload.id);
  if (!index) return null;
  const note = readNote_(sheet, index);
  if (note.requestKey !== payload.requestKey) {
    return failure_("ID_CONFLICT", "El código ya está ocupado.");
  }

  if (!hasTrackingAccess_(note, payload.receiptToken)) return trackingAccessRequired_();
  const order = readOrder_(sheet, index);
  if (note.receiptTokenHash === sha256Hex_(payload.receiptToken)) {
    sendInitialTracking_(sheet, index, order, note, payload.receiptToken);
  }
  sendOperatorRegistration_(sheet, index, order, note);
  sendPendingEmails_(sheet, index, order, note);
  return publicOrder_(order, note, true, orderContact_(sheet, index));
}

function n8nAccountText_(account, samplePayment = false) {
  if (!account) return "";
  const details = [
    ["Cuenta asignada", account.alias],
    ["ID de regla", account.id],
    ["Banco o plataforma", account.bank],
    ["Tipo de cuenta", account.accountType],
    ["Número de cuenta o dato", account.accountNumber],
    ["Titular", account.holder],
    ["Documento del titular", account.document],
    ["Correo para comprobante", account.email],
    ["Instrucciones", samplePayment ? "" : account.instructions]
  ].filter(([, value]) => String(value ?? "").trim())
    .map(([label, value]) => `${label}: ${String(value).trim()}`).join("\n");
  return samplePayment ? `${SAMPLE_PAYMENT_WARNING}\n\n${details}` : details;
}

function whatsappShiftMinute_(value) {
  if (value === "24:00") return 1440;
  if (!/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function matchesWhatsAppShift_(shift, localTime) {
  const [days, start, end] = shift.map((value) => value.trim().toUpperCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  if (!days && !start && !end) return true;
  if (!localTime || Boolean(start) !== Boolean(end)) return false;
  const allowed = !days || days === "TODOS" ? WHATSAPP_SHIFT_DAYS : days.split(/[,;\s]+/);
  if (allowed.some((day) => !WHATSAPP_SHIFT_DAYS.includes(day))) return false;
  const [date, time] = localTime.split(" ");
  const day = new Date(date + "T12:00:00Z").getUTCDay();
  const minute = whatsappShiftMinute_(time);
  if (!start) return allowed.includes(WHATSAPP_SHIFT_DAYS[day]);
  const from = whatsappShiftMinute_(start);
  const until = whatsappShiftMinute_(end);
  if (!(from < 1440) || !Number.isFinite(until) || until === from) return false;
  if (until > from) return allowed.includes(WHATSAPP_SHIFT_DAYS[day]) && minute >= from && minute < until;
  const startDay = minute < until ? (day + 6) % 7 : day;
  return allowed.includes(WHATSAPP_SHIFT_DAYS[startDay]) && (minute >= from || minute < until);
}

function selectWhatsAppAlertDestinations_(book, order, usdTotal) {
  const sheet = book.getSheetByName(WHATSAPP_ALERT_SHEET);
  if (!sheet || sheet.getLastRow() === 0) return [];
  const ruleWidth = WHATSAPP_ALERT_HEADERS.length;
  const width = Math.min(sheet.getMaxColumns(), ruleWidth + WHATSAPP_SHIFT_HEADERS.length);
  const range = sheet.getRange(1, 1, sheet.getLastRow(), width);
  const [headers, ...rules] = range.getValues();
  if (!WHATSAPP_ALERT_HEADERS.every((value, i) => headers[i] === value)) {
    throw new Error("Revisa los encabezados de Avisos_WhatsApp.");
  }
  const shiftEnabled = WHATSAPP_SHIFT_HEADERS.every((value, i) => headers[ruleWidth + i] === value);
  if (!shiftEnabled && headers.slice(ruleWidth).some(Boolean)) {
    throw new Error("Revisa los encabezados de turnos en Avisos_WhatsApp.");
  }
  const display = shiftEnabled ? range.getDisplayValues() : [];
  const date = new Date(order.date);
  const localTime = shiftEnabled && Number.isFinite(date.getTime())
    ? Utilities.formatDate(date, WHATSAPP_SHIFT_ZONE, "yyyy-MM-dd HH:mm") : "";
  const destinations = new Set();
  let winningPriority = Infinity;
  for (const [index, row] of rules.entries()) {
    const [active, priority, , rawPhone, origin, destination, payment, basis, minimum, maximum] = row;
    if (active !== "SI" || !Number.isInteger(priority) || priority < 1 || priority > winningPriority) continue;
    const phone = String(rawPhone).trim();
    if (!/^\+?[\d\s().-]+$/.test(phone)) continue;
    const digits = phone.replace(/\D/g, "");
    if (!/^[1-9]\d{6,14}$/.test(digits) || digits === N8N_NOTIFICATION.OPERATOR_WHATSAPP) continue;
    if ((origin !== "" && origin !== "TODAS" && origin !== order.originCurrency) ||
        (destination !== "" && destination !== "TODAS" && destination !== order.destinationCurrency) ||
        (String(payment).trim() && String(payment).trim() !== order.originBank)) continue;
    const amount = basis === "USD_EQUIV" ? usdTotal :
      basis === "MONEDA_ORIGEN" || basis === "" ? order.totalDue : NaN;
    const min = minimum === "" ? 0 : minimum;
    const max = maximum === "" ? Infinity : maximum;
    if (!Number.isFinite(amount) || !Number.isFinite(min) || min < 0 ||
        (maximum !== "" && !Number.isFinite(max)) || max < min || amount < min || amount > max) continue;
    if (shiftEnabled && !matchesWhatsAppShift_(display[index + 1].slice(ruleWidth), localTime)) continue;
    if (priority < winningPriority) {
      destinations.clear();
      winningPriority = priority;
    }
    destinations.add(digits);
  }
  return [...destinations];
}

function buildN8nNotification_(order, note) {
  const token = note.whatsappNotification?.token;
  const whatsapp = String(order.senderPhone || "").replace(/\D/g, "");
  if (!ID_PATTERN.test(order.id) || !KEY_PATTERN.test(token || "") || !/^[1-9]\d{6,14}$/.test(whatsapp)) {
    throw new Error("La solicitud no tiene datos válidos para el aviso de WhatsApp.");
  }
  return {
    event: "SOLICITUD_CREADA",
    id: order.id,
    cliente: { nombre: order.senderName, whatsapp },
    operador: { whatsapp: N8N_NOTIFICATION.OPERATOR_WHATSAPP,
      ...(Array.isArray(note.whatsappNotification.alertDestinations)
        ? { avisos: note.whatsappNotification.alertDestinations } : {}) },
    operacion: {
      montoEnvio: money_(order.originAmount, order.originCurrency),
      montoRecibe: money_(order.destinationAmount, order.destinationCurrency),
      totalDepositar: money_(order.totalDue, order.originCurrency),
      cuentaPago: n8nAccountText_(note.depositAccount, note.samplePayment),
      trackingUrl: trackingUrl_(order.id, token)
    }
  };
}

function n8nConfiguration_() {
  const properties = PropertiesService.getScriptProperties();
  const url = String(properties.getProperty("N8N_WEBHOOK_URL") || "").trim().replace(/\/+$/, "");
  const secret = String(properties.getProperty("N8N_WEBHOOK_SECRET") || "").trim();
  if (!/^https:\/\/[a-z0-9.-]+(?::443)?\/webhook\/[a-z0-9/_-]+$/i.test(url) || !secret) return null;
  return { url, secret };
}

// Ejecuta esta función desde el editor de Apps Script. No registra ni devuelve el secreto.
function diagnosticarWhatsApp() {
  const properties = PropertiesService.getScriptProperties();
  const rawUrl = String(properties.getProperty("N8N_WEBHOOK_URL") || "");
  const url = rawUrl.trim().replace(/\/+$/, "");
  const secretConfigured = Boolean(String(properties.getProperty("N8N_WEBHOOK_SECRET") || "").trim());
  const result = {
    version: API_RELEASE,
    urlConfigurada: Boolean(url),
    urlValida: /^https:\/\/[a-z0-9.-]+(?::443)?\/webhook\/[a-z0-9/_-]+$/i.test(url),
    urlCoincideConLaActual: url === "https://n8n.18-191-15-189.sslip.io/webhook/transferencias-solicitud",
    urlPareceCopiadaComoEnlace: /[\[\]()]/.test(rawUrl),
    secretoConfigurado: secretConfigured,
    activadorInstalado: ScriptApp.getProjectTriggers().some((trigger) =>
      trigger.getHandlerFunction() === "procesarNotificacionesWhatsapp"),
    resenasConfiguradas: Boolean(reviewWebhook_()),
    listoParaEnviar: Boolean(n8nConfiguration_())
  };
  console.info(JSON.stringify(result));
  return result;
}

function sendN8nNotification_(book, order, note, configuration) {
  const body = buildN8nNotification_(order, note);
  const start = Date.now();
  try {
    const response = UrlFetchApp.fetch(configuration.url, {
      method: "post",
      contentType: "application/json",
      headers: { "Content-Type": "application/json", "x-webhook-secret": configuration.secret },
      payload: JSON.stringify(body),
      muteHttpExceptions: true,
      followRedirects: false,
      timeoutSeconds: N8N_NOTIFICATION.TIMEOUT_SECONDS
    });
    const status = response.getResponseCode();
    const duration = Date.now() - start;
    if (status >= 200 && status < 300) {
      if (duration > N8N_NOTIFICATION.TIMEOUT_SECONDS * 1000) {
        console.warn(`N8N_WEBHOOK_SLOW · solicitud ${order.id} · ${duration} ms`);
        saveServerIncident_(book, "N8N_WEBHOOK_SLOW", "revision");
      }
      console.info(`N8N_WEBHOOK_ACCEPTED · solicitud ${order.id} · HTTP ${status}`);
      return true;
    }
    console.warn(`N8N_WEBHOOK_HTTP_ERROR · solicitud ${order.id} · HTTP ${status}`);
    saveServerIncident_(book, "N8N_WEBHOOK_HTTP_ERROR", "revision");
  } catch (error) {
    const code = /timed?\s*out|timeout/i.test(String(error)) ? "N8N_WEBHOOK_TIMEOUT" : "N8N_WEBHOOK_ERROR";
    console.warn(`${code} · solicitud ${order.id}`);
    saveServerIncident_(book, code, "revision");
  }
  return false;
}

// La solicitud ya está guardada cuando este activador envía el webhook. Ningún fallo retrasa al cliente.
function reviewWebhook_() {
  const url = String(PropertiesService.getScriptProperties().getProperty("N8N_REVIEWS_WEBHOOK_URL") || "").trim();
  if (!url || !officialNotices_()) return null;
  const config = n8nConfiguration_();
  if (!config || url !== config.url.split("/webhook/")[0] + "/webhook/transferencias-resenas") return null;
  return { url, secret: config.secret };
}

function claimReviewInvite_(id, role) {
  const sheet = getSheet_();
  const index = findRow_(sheet, id);
  if (!index) return null;
  const note = readNote_(sheet, index);
  const queue = note.reviewOutreach;
  if (note.samplePayment || queue?.[role] !== "pending") return null;
  const order = readOrder_(sheet, index);
  if (order.id !== id) return null;
  const phone = role === "sender" ? String(order.senderPhone).replace(/^'/, "") : queue.recipientPhone;
  if (role === "recipient") delete queue.recipientPhone;
  const age = Date.now() - Date.parse(note.completedAt);
  if (order.status !== STATUSES[2] || note[role + "Reviewed"] || !(age >= 0 && age < REVIEWS.INVITATION_MS) || !PHONE_PATTERN.test(phone)) {
    queue[role] = "skipped";
    saveNote_(sheet, index, note);
    return null;
  }
  const invitation = Utilities.getUuid().replace(/-/g, "");
  if (!note.reviewInvites) note.reviewInvites = {};
  note.reviewInvites[role] = { tokenHash: sha256Hex_(invitation), expiresAt: Date.now() + REVIEWS.INVITATION_MS };
  queue[role] = "sending";
  saveNote_(sheet, index, note);
  return { event: "INVITACION_RESENA", role, whatsapp: phone.slice(1), invitation };
}

function deliverReviewInvite_(config, id, role) {
  const body = withLock_(() => claimReviewInvite_(id, role));
  if (!body) return;
  // La pasarela podría haber aceptado un mensaje aunque se pierda la respuesta.
  // No repetir automáticamente un envío ambiguo ni mantener el bloqueo durante la red.
  let accepted = false;
  try {
    const response = UrlFetchApp.fetch(config.url, {
      method: "post", contentType: "application/json", headers: { "x-webhook-secret": config.secret },
      payload: JSON.stringify(body), muteHttpExceptions: true, followRedirects: false, timeoutSeconds: 15
    });
    accepted = response.getResponseCode() >= 200 && response.getResponseCode() < 300 &&
      JSON.parse(response.getContentText()).accepted === true;
  } catch { /* Se registra el estado sin datos personales. */ }
  withLock_(() => {
    const sheet = getSheet_();
    const index = findRow_(sheet, id);
    if (!index) return;
    const note = readNote_(sheet, index);
    if (note.reviewInvites?.[role]?.tokenHash !== sha256Hex_(body.invitation)) return;
    note.reviewOutreach[role] = accepted ? "accepted" : "check";
    saveNote_(sheet, index, note);
    if (!accepted) console.warn("REVIEW_WHATSAPP_CHECK · " + role);
  });
}

function procesarNotificacionesWhatsapp() {
  const jobs = [];
  const config = reviewWebhook_();
  processOrderNotices_(jobs, config);
  for (const [id, role] of jobs) {
    try { deliverReviewInvite_(config, id, role); }
    catch { console.warn("REVIEW_WHATSAPP_ERROR · " + role); }
  }
}

function processOrderNotices_(jobs, reviewConfig) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const sheet = getSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return;
    const ids = sheet.getRange(2, COLUMN.ID, last - 1, 1);
    const values = ids.getValues();
    const notes = ids.getNotes();
    const dates = sheet.getRange(2, COLUMN.DATE, last - 1, 1).getValues();
    const cutoverAt = Math.max(Date.parse(N8N_NOTIFICATION.CUTOVER_AT_UTC),
      officialNotices_() ? officialNoticesDate_() : 0);
    const pending = [];
    for (let i = 0; i < values.length && pending.length < N8N_NOTIFICATION.MAX_BATCH; i++) {
      const id = String(values[i][0]);
      if (!ID_PATTERN.test(id)) continue;
      let note;
      try {
        note = JSON.parse(notes[i][0] || "{}");
      } catch {
        continue;
      }
      if (reviewConfig && note.reviewOutreach && note.completedAt && !note.samplePayment) {
        for (const role of ["sender", "recipient"]) {
          if (jobs.length < 4 && note.reviewOutreach[role] === "pending") jobs.push([id, role]);
        }
      }
      const notification = note.whatsappNotification;
      if (notification?.status !== "pending") continue;
      const createdAt = new Date(dates[i][0]).getTime();
      if (!(createdAt >= cutoverAt)) {
        notification.status = "skipped";
        notification.reason = "PRE_CUTOVER";
        notification.skippedAt = new Date().toISOString();
        delete notification.token;
        delete notification.retryAt;
        delete notification.alertUsd;
        delete notification.alertDestinations;
        saveNote_(sheet, i + 2, note);
        continue;
      }
      if (Number(notification.retryAt || 0) > Date.now()) continue;
      pending.push({ index: i + 2, id, note });
    }
    if (!pending.length) return;
    const configuration = n8nConfiguration_();
    if (!configuration) {
      const cache = CacheService.getScriptCache();
      if (!cache.get("n8n-config-warning")) {
        console.warn("N8N_CONFIG_ERROR · Configura N8N_WEBHOOK_URL y N8N_WEBHOOK_SECRET en Propiedades del script.");
        saveServerIncident_(sheet.getParent(), "N8N_CONFIG_ERROR", "revision");
        cache.put("n8n-config-warning", "1", 3600);
      }
      return;
    }
    pending.forEach(({ index, id, note }) => {
      const notification = note.whatsappNotification;
      try {
        const order = readOrder_(sheet, index);
        if (order.id !== id) throw new Error("La fila cambió durante el envío.");
        if (Number.isFinite(notification.alertUsd) && !note.samplePayment && !Array.isArray(notification.alertDestinations)) {
          try {
            notification.alertDestinations = selectWhatsAppAlertDestinations_(sheet.getParent(), order, notification.alertUsd);
          } catch {
            notification.alertDestinations = [];
            saveServerIncident_(sheet.getParent(), "N8N_ALERT_RULES_ERROR", "revision");
          }
          saveNote_(sheet, index, note);
          SpreadsheetApp.flush();
        }
        const accepted = sendN8nNotification_(sheet.getParent(), order, note, configuration);
        notification.attempts = Number(notification.attempts || 0) + 1;
        if (accepted) {
          notification.status = "accepted";
          notification.acceptedAt = new Date().toISOString();
          delete notification.token;
          delete notification.retryAt;
          delete notification.alertUsd;
          delete notification.alertDestinations;
        } else {
          notification.retryAt = Date.now() + Math.min(N8N_NOTIFICATION.RETRY_MAX_MS,
            N8N_NOTIFICATION.RETRY_BASE_MS * 2 ** Math.min(notification.attempts - 1, 6));
        }
        saveNote_(sheet, index, note);
      } catch {
        console.warn(`N8N_NOTIFICATION_ERROR · solicitud ${id}`);
        saveServerIncident_(sheet.getParent(), "N8N_NOTIFICATION_ERROR", "revision");
      }
    });
  } finally {
    try {
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  }
}

function readNote_(sheet, index) {
  try {
    const note = JSON.parse(sheet.getRange(index, COLUMN.ID).getNote());
    return note && typeof note === "object" ? note : {};
  } catch {
    return {};
  }
}

function saveNote_(sheet, index, note) {
  sheet.getRange(index, COLUMN.ID).setNote(JSON.stringify(note));
}

function writeOrder_(sheet, index, order, note) {
  ensureOrderPaymentColumns_(sheet);
  ensureOrderDetailColumns_(sheet);
  ensureOrderFinanceColumns_(sheet);
  if (index > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
  sheet.getRange(index, COLUMN.DATE).setNumberFormat("yyyy-mm-dd hh:mm:ss");
  sheet.getRange(index, COLUMN.STATUS).setDataValidation(statusValidation_());
  sheet.getRange(index, 6, 1, 6).setNumberFormat("@");
  sheet.getRange(index, 14, 1, 2).setNumberFormat("@");
  sheet.getRange(index, 17, 1, 8).setNumberFormat("@");
  sheet.getRange(index, ORDER_RECEIPT_COLUMN + 2, 1, ORDER_DETAIL_HEADERS.length).setNumberFormat("@");
  sheet.getRange(index, ORDER_FINANCE_COLUMN + 4).setNumberFormat("@");
  saveNote_(sheet, index, note);

  const [confirmLink, finalLink] = note.samplePayment ? ["", ""] : whatsAppLinks_(order);
  sheet.getRange(index, 1, 1, ORDER_FINANCE_COLUMN + ORDER_FINANCE_HEADERS.length - 1).setValues([[
    order.id, order.date, order.status, confirmLink ? hyperlink_(confirmLink, "Confirmar Datos") : "",
    finalLink ? hyperlink_(finalLink, "Transferencia Lista") : "", sheetText_(order.senderName),
    sheetText_(order.senderDocument), sheetText_(order.senderEmail), sheetText_(order.senderPhone),
    order.originCountry, order.originCurrency, order.originAmount, order.rate, order.destinationCountry,
    order.destinationCurrency, order.destinationAmount, sheetText_(order.originBank), sheetText_(order.reference),
    sheetText_(order.recipientName), sheetText_(order.recipientDocument), sheetText_(order.recipientBank),
    order.accountType, sheetText_(order.accountNumber), sheetText_(order.recipientEmail),
    note.depositAccount ? sheetText_((note.samplePayment ? "PRUEBA · " : "") + note.depositAccount.id + " - " + note.depositAccount.bank) : "",
    "", "", ...[order.senderNationality, order.payerName, order.payerEmail].map(sheetText_),
    order.commissionPercent, order.commissionAmount, order.totalDue, "", ""
  ]]);
  SpreadsheetApp.flush();
}

function readOrder_(sheet, index) {
  const [id, date, status, , , senderName, senderDocument, senderEmail, senderPhone, originCountry,
    originCurrency, originAmount, rate, destinationCountry, destinationCurrency, destinationAmount,
    originBank, reference, recipientName, recipientDocument, recipientBank, accountType, accountNumber,
    recipientEmail] = sheet.getRange(index, 1, 1, HEADERS.length).getValues()[0];
  const firstExtra = ORDER_RECEIPT_COLUMN + 2;
  const [senderNationality = "", payerName = "", payerEmail = ""] = sheet.getLastColumn() >= firstExtra + 2 &&
    sheet.getRange(1, firstExtra).getValue() === ORDER_DETAIL_HEADERS[0] ?
    sheet.getRange(index, firstExtra, 1, ORDER_DETAIL_HEADERS.length).getValues()[0] : [];
  const [commissionPercent, commissionAmount, totalDue, finalAmount, finalReference] =
    sheet.getLastColumn() >= ORDER_FINANCE_COLUMN + ORDER_FINANCE_HEADERS.length - 1 &&
    sheet.getRange(1, ORDER_FINANCE_COLUMN).getValue() === ORDER_FINANCE_HEADERS[0] ?
      sheet.getRange(index, ORDER_FINANCE_COLUMN, 1, ORDER_FINANCE_HEADERS.length).getValues()[0] : [];
  return {
    id, date, status: normalizeStatus_(status), senderName, senderDocument, senderEmail, senderPhone, originCountry,
    originCurrency, originAmount, rate, destinationCountry, destinationCurrency, destinationAmount,
    originBank, reference, recipientName, recipientDocument, recipientBank, accountType, accountNumber, recipientEmail,
    senderNationality, payerName, payerEmail, finalAmount, finalReference,
    commissionPercent: validCommission_(commissionPercent) ? commissionPercent : 0,
    commissionAmount: typeof commissionAmount === "number" ? commissionAmount : 0,
    totalDue: typeof totalDue === "number" && totalDue >= originAmount ? totalDue : originAmount
  };
}

function sheetText_(value) {
  // Evita que texto ingresado por el cliente se interprete como fórmula.
  return /^[=+@'\-]/.test(value) ? "'" + value : value;
}

function publicOrder_(order, note, authorized, operatorWhatsapp = "") {
  if (!authorized) return trackingAccessRequired_();
  if (!STATUSES.includes(order.status)) return failure_("INVALID_STATUS", "El estado de la solicitud es inválido.");
  return {
    ok: true,
    status: order.status,
    id: order.id,
    fecha: order.date instanceof Date ? order.date.toISOString() : String(order.date),
    montoOrigen: order.originAmount,
    monedaOrigen: order.originCurrency,
    montoDestino: order.destinationAmount,
    monedaDestino: order.destinationCurrency,
    ...(order.commissionPercent > 0 ? {
      comisionPorcentaje: order.commissionPercent, comisionMonto: order.commissionAmount, totalDepositar: order.totalDue
    } : {}),
    ...(voucherReady_(order, note) ? { voucherDisponible: true, montoFinal: order.finalAmount } : {}),
    destinatarioNombre: order.recipientName,
    destinatarioBanco: order.recipientBank,
    ...(operatorWhatsapp ? { operatorWhatsapp } : {}),
    ...(note.samplePayment ? { pruebaPago: true } : {}),
    ...(order.status === STATUSES[2] && !note.samplePayment ? {
      senderReviewed: Boolean(note.senderReviewed), recipientReviewed: Boolean(note.recipientReviewed)
    } : {}),
    ...(order.status === STATUSES[0] ? { depositAccount: note.depositAccount ?? null } : {}),
    ...(note.receiptTokenHash ? {
      comprobanteHabilitado: true, comprobanteRecibido: Boolean(note.receiptUrl), comprobanteFormato: 2
    } : {})
  };
}

function validFinalAmount_(order) {
  const amount = order.finalAmount;
  return typeof amount === "number" && Number.isFinite(amount) && amount > 0 && amount <= CONFIG.MAX_AMOUNT &&
    amount === roundCurrency_(amount, order.destinationCurrency);
}

function voucherReady_(order, note) {
  return !note.samplePayment && order.status === STATUSES[2] && validFinalAmount_(order) && Boolean(note.completedAt);
}

function downloadVoucher_(payload) {
  const invalidLink = () => failure_("INVALID_VOUCHER_LINK", "Abre el enlace privado de la solicitud para descargar el voucher.");
  if (typeof payload.receiptToken !== "string" || !KEY_PATTERN.test(payload.receiptToken)) return invalidLink();
  const sheet = getSheet_();
  const index = findRow_(sheet, payload.id);
  if (!index) return invalidLink();
  const note = readNote_(sheet, index);
  if (!hasTrackingAccess_(note, payload.receiptToken)) return invalidLink();
  const order = readOrder_(sheet, index);
  if (!voucherReady_(order, note)) return failure_("VOUCHER_UNAVAILABLE", "El voucher queda disponible al confirmar el envío final.");
  const fileName = `Voucher-${order.id}.pdf`;
  const pdf = Utilities.newBlob(voucherHtml_(order, note), "text/html", "voucher.html").getAs("application/pdf");
  return { ok: true, id: order.id, fileName, data: Utilities.base64Encode(pdf.getBytes()) };
}

function voucherHtml_(order, note) {
  const origin = order.originCurrency;
  const destination = order.destinationCurrency;
  const date = (value) => {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "—" : Utilities.formatDate(parsed, CONFIG.TIME_ZONE, "dd/MM/yyyy HH:mm");
  };
  const page = (title, rows, number) => `
      <section class="page page-${number}">
        <p class="brand">Transferencias Express</p>
        <h1>${escapeHtml_(title)}</h1>
        <p class="identifier">${escapeHtml_(order.id)}</p>
        <table>${rows.map(([label, value]) => `<tr><th scope="row">${escapeHtml_(label)}</th><td>${escapeHtml_(value || "—")}</td></tr>`).join("")}</table>
        <p class="footer">${number} de 2 · Voucher de transferencia</p>
      </section>`;
  const requested = page("Solicitud de transferencia", [
    ["Fecha de solicitud (Santiago)", date(order.date)], ["Remitente", order.senderName],
    ["Destino", order.destinationCountry], ["Monto solicitado", money_(order.originAmount, origin)],
    ["Tasa de cambio", rateText_(order)], ["Monto cotizado a recibir", money_(order.destinationAmount, destination)],
    ["Total a pagar", money_(order.totalDue, origin)],
    ...(order.commissionPercent > 0 ? [["Detalle del pago", "Incluye el cargo por servicio de transferencia."]] : []),
    ["Medio de pago", order.originBank], ["Referencia", order.reference]
  ], 1);
  const transferred = page("Transferencia confirmada", [
    ["Fecha de confirmación (Santiago)", date(note.completedAt)], ["Destinatario", order.recipientName],
    ["Banco de destino", order.recipientBank], ["Monto cotizado a recibir", money_(order.destinationAmount, destination)],
    ["Monto final transferido", money_(order.finalAmount, destination)], ["Referencia de envío", order.finalReference]
  ], 2);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 18mm; }
    body { font: 14px Arial, sans-serif; color: #172033; margin: 0; }
    .page-2 { page-break-before: always; break-before: page; }
    .brand { font-weight: bold; color: #914008; }
    h1 { font-size: 26px; margin: 10px 0 6px; }
    .identifier { margin: 0 0 20px; color: #475569; }
    table { width: 100%; table-layout: fixed; border-collapse: collapse; }
    tr { page-break-inside: avoid; }
    th, td { border-bottom: 1px solid #cbd5e1; padding: 12px 6px; text-align: left; overflow-wrap: break-word; word-wrap: break-word; }
    th { width: 43%; } td { vertical-align: top; }
    .footer { color: #475569; margin-top: 26px; }
    </style></head><body>${requested}${transferred}</body></html>`;
}

function parseRequest_(event) {
  const body = event?.postData?.contents;
  const maxLength = Math.ceil(CONFIG.RECEIPT_MAX_BYTES / 3) * 4 + 1024;
  if (typeof body !== "string" || !body || body.length > maxLength) invalid_("La solicitud está vacía o el archivo es demasiado grande.");
  let payload;
  try {
    payload = JSON.parse(body);
  } catch {
    invalid_("La solicitud debe contener JSON válido.");
  }
  const reviewLink = ["checkReview", "submitReview"].includes(payload?.action) && payload.id === undefined &&
    typeof payload.invitation === "string" && KEY_PATTERN.test(payload.invitation);
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      (!reviewLink && payload.action !== "diagnostic" && !PILOT.CONTROL_ACTIONS.includes(payload.action) &&
        (typeof payload.id !== "string" || !ID_PATTERN.test(payload.id)))) {
    invalid_("El código de solicitud es inválido.");
  }
  return { payload, length: body.length };
}

function validateOrder_(payload, settings = { paymentMethods: { TODOS: [DEFAULT_PAYMENT_METHOD] } }) {
  const origin = COUNTRIES[payload.originCountry];
  const destination = COUNTRIES[payload.destinationCountry];
  if (!origin?.currency || !destination?.currency) invalid_("Selecciona un país válido de origen y de destino.");

  const amount = payload.originAmount;
  if (typeof amount !== "number" || !(amount > 0 && amount <= CONFIG.MAX_AMOUNT) ||
      amount !== roundCurrency_(amount, origin.currency)) {
    invalid_("El monto enviado es inválido.");
  }
  if (typeof payload.rate !== "number" || !(payload.rate > 0 && Number.isFinite(payload.rate)) ||
      typeof payload.quoteDay !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(payload.quoteDay)) {
    invalid_("La cotización es inválida. Revisa la tasa y vuelve a intentarlo.");
  }

  const senderPhone = field_(payload, "senderPhone", "WhatsApp del remitente", 24);
  const recipientPhone = field_(payload, "recipientPhone", "WhatsApp del destinatario", 24, true);
  if (recipientPhone && (!PHONE_PATTERN.test(recipientPhone) || payload.recipientReviewConsent !== true)) {
    invalid_("Revisa el WhatsApp del destinatario y confirma su permiso para recibir la invitación.");
  }
  const senderEmail = field_(payload, "senderEmail", "correo del remitente", 254);
  const recipientEmail = field_(payload, "recipientEmail", "correo del destinatario", 254, true);
  let accountType = field_(payload, "accountType", "tipo de cuenta", 50);
  let accountNumber = field_(payload, "accountNumber", "número o llave de la cuenta", 120);
  const modern = payload.formVersion === 2;
  const senderNationality = field_(payload, "senderNationality", "nacionalidad del remitente", 60, !modern);
  const payerName = field_(payload, "payerName", "titular del medio de pago", 120, !modern);
  const payerEmail = field_(payload, "payerEmail", "correo del medio de pago", 254, !modern);
  const originBank = field_(payload, "originBank", "medio de pago de origen", 120);
  const recipientBank = field_(payload, "recipientBank", "banco de destino", 120);
  if (!PHONE_PATTERN.test(senderPhone)) invalid_("El número de WhatsApp es inválido.");
  if (!EMAIL_PATTERN.test(senderEmail) || (recipientEmail && !EMAIL_PATTERN.test(recipientEmail)) ||
      (payerEmail && !EMAIL_PATTERN.test(payerEmail))) {
    invalid_("Revisa el formato de los correos electrónicos.");
  }
  if (modern && ![...(settings.paymentMethods.TODOS || []), ...(settings.paymentMethods[payload.originCountry] || [])].includes(originBank)) {
    invalid_("El medio de pago ya no está disponible. Elige otro en el paso Transferencia.", "MEDIO_NO_OFRECIDO");
  }
  if (modern && payload.destinationCountry === "VE") {
    const code = field_(payload, "recipientBankCode", "código del banco venezolano", 4);
    accountType = field_(payload, "deliveryMethod", "método de recepción", 50);
    accountNumber = accountNumber.replace(/[\s-]/g, "");
    if (!BANK_CODES_VE.has(code) || !recipientBank.startsWith(code + " · ")) invalid_("Selecciona un banco venezolano válido.");
    if (accountType === PAYMENT_MOBILE_VE) {
      if (!/^(?:0|\+?58)?4\d{9}$/.test(accountNumber)) invalid_("Revisa el teléfono de Pago Móvil.", "PAGO_MOVIL_VE");
      accountNumber = "0" + accountNumber.slice(-10);
    } else if (accountType !== DEFAULT_PAYMENT_METHOD || !/^\d{20}$/.test(accountNumber) || !accountNumber.startsWith(code)) {
      invalid_("Revisa los 20 dígitos de la cuenta y el código del banco.", "CUENTA_VE");
    }
  } else if (!ACCOUNT_TYPES.includes(accountType) || (accountType !== WALLET_TYPE && !/^\d[\d -]*$/.test(accountNumber))) {
    invalid_("Revisa el tipo y número de cuenta del destinatario.");
  }

  return {
    senderName: field_(payload, "senderName", "nombre del remitente", 120),
    senderDocument: field_(payload, "senderDocument", "documento del remitente", 50),
    senderNationality, payerName, payerEmail,
    senderEmail,
    senderPhone,
    originCountry: origin.name,
    originCurrency: origin.currency,
    originAmount: amount,
    destinationCountry: destination.name,
    destinationCurrency: destination.currency,
    originBank,
    reference: field_(payload, "reference", "referencia", 180, true),
    recipientName: field_(payload, "recipientName", "nombre del destinatario", 120),
    recipientDocument: field_(payload, "recipientDocument", "documento del destinatario", 50),
    recipientBank,
    accountType,
    accountNumber,
    recipientEmail, recipientPhone
  };
}

function field_(payload, key, label, maxLength, optional = false) {
  const raw = payload[key];
  if (optional && (raw === undefined || raw === null)) return "";
  const value = typeof raw === "string" ? raw.trim() : "";
  if (typeof raw !== "string" || (!value && !optional) || value.length > maxLength || /[\x00-\x1f\x7f]/.test(value)) {
    invalid_(`Revisa el campo de ${label}.`);
  }
  return value;
}

function roundCurrency_(value, currency) {
  const unit = currency === "CLP" ? 1 : 100;
  return Math.round((value + Number.EPSILON * value) * unit) / unit;
}

function getQuote_(origin, destination, manualRates = {}, demo = false) {
  const day = Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, "yyyy-MM-dd");
  const manual = manualRates[`${origin}:${destination}`];
  if (demo) {
    const fallback = CONFIG.FALLBACK_RATES_USD;
    const usdRate = origin === "USD" ? 1 : manualRates[`${origin}:USD`] || 1 / fallback[origin];
    const rate = origin === destination ? 1 : manual || Number((fallback[destination] * usdRate).toPrecision(12));
    return { origin, destination, day, rate, source: "demo", usdRate };
  }
  if (origin === destination) {
    return { origin, destination, day, rate: 1, source: "local", ...(origin === "USD" ? { usdRate: 1 } : {}) };
  }
  if (manual) return { origin, destination, day, rate: manual, source: "manual" };

  const cache = CacheService.getScriptCache();
  const key = `rates-v1:${day}:${origin}`;
  let entry = JSON.parse(cache.get(key) || "null");
  if (!entry) {
    try {
      const response = UrlFetchApp.fetch(CONFIG.RATE_URL + origin, { muteHttpExceptions: true });
      const data = JSON.parse(response.getContentText());
      const codes = Object.keys(CONFIG.FALLBACK_RATES_USD);
      if (response.getResponseCode() !== 200 || data.result !== "success" || data.base_code !== origin ||
          !data.rates || !codes.every((code) => Number.isFinite(data.rates[code]) && data.rates[code] > 0)) {
        throw new Error("Respuesta de tasas inválida.");
      }
      const rates = Object.fromEntries(codes.map((code) => [code, data.rates[code]]));
      entry = { rates, source: "live" };
    } catch {
      const usdRates = CONFIG.FALLBACK_RATES_USD;
      const rates = Object.fromEntries(Object.entries(usdRates).map(([code, value]) => [code, value / usdRates[origin]]));
      entry = { rates, source: "fallback" };
    }
    cache.put(key, JSON.stringify(entry), entry.source === "live" ? 21600 : 60);
  }
  const rate = Number((entry.rates[destination] * (1 - CONFIG.SPREAD_PERCENT / 100)).toPrecision(12));
  return { origin, destination, day, rate, source: entry.source, usdRate: entry.rates.USD };
}

function trackingUrl_(id, token = "") {
  const url = `${CONFIG.PUBLIC_URL}?id=${encodeURIComponent(id)}`;
  return token ? `${url}#comprobante=${encodeURIComponent(token)}` : url;
}

function officialNoticesDate_() {
  const value = PropertiesService.getScriptProperties().getProperty(CONFIG.OFFICIAL_FROM_PROPERTY) || "";
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value) ? Date.parse(value) : NaN;
}

function officialNotices_() {
  return officialNoticesDate_() <= Date.now();
}

function whatsAppLinks_(order) {
  const phone = String(order.senderPhone).replace(/\D/g, "");
  const firstName = String(order.senderName).trim().split(/\s+/)[0] || "cliente";
  const testNotice = !officialNotices_()
    ? ["🧪 *PRUEBA · NO ES UNA TRANSFERENCIA REAL*", "No hagas depósitos ni pagos por este mensaje.", ""]
    : [];
  const first = [
    ...testNotice,
    `Hola ${firstName}, recibimos tu solicitud. Revisa estos datos y confírmanos si están correctos:`,
    "",
    `*Solicitud:* ${order.id}`,
    `*Envías:* ${money_(order.originAmount, order.originCurrency)} (${order.originCountry})`,
    ...(order.commissionPercent > 0 ? [
      `*Comisión:* ${money_(order.commissionAmount, order.originCurrency)}`,
      `*Total a depositar:* ${money_(order.totalDue, order.originCurrency)}`
    ] : []),
    `*Tasa del día:* ${rateText_(order)}`,
    `*Recibe:* ${money_(order.destinationAmount, order.destinationCurrency)} (${order.destinationCountry})`,
    `*Banco origen:* ${order.originBank}`,
    "",
    "*Datos del Destinatario:*",
    `• *Titular:* ${order.recipientName}`,
    `• *Documento:* ${order.recipientDocument}`,
    `• *Banco:* ${order.recipientBank}`,
    `• *Cuenta:* ${order.accountType} - ${order.accountNumber}`
  ].join("\n");
  const finalAmount = validFinalAmount_(order) ? ` por *${money_(order.finalAmount, order.destinationCurrency)}*` : "";
  const last = [
    ...testNotice,
    `¡Hola ${firstName}! ✅ Tu transferencia *${order.id}*${finalAmount} ya fue enviada con éxito a la cuenta de *${order.recipientName}* (${order.recipientBank}).`,
    "",
    validFinalAmount_(order)
      ? `Abre el enlace privado de tu solicitud para ver el estado y descargar el voucher. Si lo perdiste, solicita otro aquí: ${trackingUrl_(order.id)}`
      : `Abre el enlace privado de tu solicitud para ver el estado. El voucher estará disponible cuando se registre el monto final: ${trackingUrl_(order.id)}`,
    "",
    "¡Gracias por operar con Transferencias Express!"
  ].join("\n");
  return [first, last].map((message) => `https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
}

function hyperlink_(link, label) {
  return `=HYPERLINK("${link}","${label}")`;
}

function enviarResumenOperativo() {
  const sheet = getSheet_();
  const book = sheet.getParent();
  try {
    withLock_(() => {
      const day = Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, "yyyy-MM-dd");
      const props = PropertiesService.getScriptProperties();
      const { operatorEmail } = readNotificationSettings_(book);
      const last = sheet.getLastRow();
      if (!operatorEmail || last < 2 || props.getProperty(OPERATIONS_DIGEST_DAY) === day) return;
      const orders = sheet.getRange(2, COLUMN.ID, last - 1, COLUMN.STATUS).getValues();
      const paymentRows = sheet.getRange(2, PAYMENT_ACCOUNT_COLUMN, last - 1, 2).getValues();
      const counts = { waitingForPayment: 0, receiptsToReview: 0, readyToSend: 0 };
      orders.forEach(([id, , status], index) => {
        const [account, receipt] = paymentRows[index];
        if (!ID_PATTERN.test(id) || String(account).startsWith("PRUEBA · ")) return;
        const stage = normalizeStatus_(status);
        if (stage === STATUSES[1]) counts.readyToSend += 1;
        if (stage === STATUSES[0]) {
          if (receipt) counts.receiptsToReview += 1;
          else counts.waitingForPayment += 1;
        }
      });
      if (!counts.waitingForPayment && !counts.receiptsToReview && !counts.readyToSend) return;
      sendEmail_(operatorEmail, `Resumen operativo · ${day}`, "Solicitudes pendientes",
        "En Solicitudes puedes revisar cada operación, abrir sus comprobantes y contactar al cliente.", [["Por revisar", [
          ["Esperando pago o comprobante", String(counts.waitingForPayment)],
          ["Comprobantes por revisar", String(counts.receiptsToReview)],
          ["Pagos confirmados pendientes de envío", String(counts.readyToSend)]
        ]]], { label: "Abrir Solicitudes", url: book.getUrl() + "#gid=" + sheet.getSheetId(), color: "#4338ca" });
      props.setProperty(OPERATIONS_DIGEST_DAY, day);
    });
  } catch (error) {
    saveServerIncident_(book, "OPERATIONS_DIGEST_ERROR", "seguimiento");
    throw error;
  }
}

function completedTrackingUrl_(sheet, index, order, note) {
  const token = Utilities.getUuid().replace(/-/g, "");
  note.completedTracking = { tokenHash: sha256Hex_(token), expiresAt: Date.now() + TRACKING_RECOVERY.TOKEN_TTL };
  saveNote_(sheet, index, note);
  SpreadsheetApp.flush();
  return trackingUrl_(order.id, token);
}

function sendPendingEmails_(sheet, index, order, note) {
  if (order.status !== STATUSES[2] || note.samplePayment) return;
  const ready = voucherReady_(order, note);
  sendOnce_(sheet, index, note, "clientCompleted", () => {
    const { copyRecipient } = readNotificationSettings_(sheet.getParent());
    const url = ready && !(copyRecipient && order.recipientEmail) ? completedTrackingUrl_(sheet, index, order, note) : "";
    emailClientCompleted_(order, copyRecipient, url);
    if (url) note.clientVoucherReady = true;
  });
  if (ready && note.clientCompleted) {
    sendOnce_(sheet, index, note, "clientVoucherReady", () => {
      sendEmail_(order.senderEmail, "Voucher disponible · " + order.id, "Voucher disponible",
        "Ya puedes descargar el comprobante de tu transferencia. El enlace privado está disponible por 24 horas.", [],
        { label: "Descargar voucher", url: completedTrackingUrl_(sheet, index, order, note), color: "#4338ca" });
    });
  }
}

function sendOnce_(sheet, index, note, key, send, errorCode = "MAIL_ERROR", screen = "seguimiento") {
  if (note[key]) return;
  try {
    send();
  } catch {
    console.warn(`${errorCode} · GmailApp no pudo enviar el correo.`);
    saveServerIncident_(sheet.getParent(), errorCode, screen);
    return;
  }
  try {
    note[key] = new Date().toISOString();
    saveNote_(sheet, index, note);
    SpreadsheetApp.flush();
  } catch {
    // El correo puede haberse entregado; revisar antes de reintentar para evitar duplicados.
    saveServerIncident_(sheet.getParent(), "MAIL_STATE_ERROR", screen);
  }
}

function sendInitialTracking_(sheet, index, order, note, token) {
  if (note.samplePayment) return;
  sendOnce_(sheet, index, note, "initialTrackingSent", () => emailTrackingAccess_(order.id, order.senderEmail, token, false, order),
    "MAIL_CLIENT_INITIAL_ERROR", "revision");
}

function sendOperatorRegistration_(sheet, index, order, note) {
  if (note.samplePayment || note.operatorRegistrationSent) return;
  let operatorEmail;
  let operatorMailEnabled;
  try {
    ({ operatorEmail, operatorMailEnabled } = readNotificationSettings_(sheet.getParent()));
  } catch {
    saveServerIncident_(sheet.getParent(), "OPERATOR_SETTINGS_ERROR", "revision");
    return;
  }
  if (!operatorMailEnabled) return;
  if (!operatorEmail) {
    saveServerIncident_(sheet.getParent(), "OPERATOR_SETTINGS_ERROR", "revision");
    return;
  }
  sendOnce_(sheet, index, note, "operatorRegistrationSent", () => {
    const [confirmLink] = whatsAppLinks_(order);
    const subject = `Nueva solicitud ${order.id} · ${money_(order.totalDue, order.originCurrency)} a ${order.destinationCountry}`;
    const rows = [
      ["Solicitud", order.id],
      ["Remitente", order.senderName],
      ["Total a pagar", money_(order.totalDue, order.originCurrency)],
      ["Recibe", money_(order.destinationAmount, order.destinationCurrency)],
      ["Cuenta mostrada al cliente", note.depositAccount?.alias || "Coordinar por WhatsApp"],
      ["Fila en Solicitudes", `${sheet.getParent().getUrl()}#gid=${sheet.getSheetId()}&range=A${index}`]
    ];
    sendEmail_(operatorEmail, subject, "Nueva solicitud recibida",
      "Revisa la solicitud y confirma los datos con el cliente antes de coordinar el pago.",
      [["Resumen operativo", rows]],
      { label: "Confirmar datos por WhatsApp", url: confirmLink, color: "#16a34a" });
  }, "MAIL_OPERATOR_ERROR", "revision");
}

function emailTrackingAccess_(id, email, token, recovered = false, order = null) {
  const title = recovered ? "Nuevo enlace privado de seguimiento" : "Recibimos tu solicitud";
  const name = String(order?.senderName ?? "").trim().split(/\s+/)[0];
  const greeting = name ? `Hola, ${name}. ` : "";
  const intro = recovered
    ? "Usa este enlace para abrir tu solicitud. Está disponible por 24 horas. Si tú no lo pediste, puedes ignorar este correo."
    : greeting + "Tu solicitud quedó registrada. Abre tu seguimiento privado para consultar los datos de pago y subir tu comprobante. Si aún no hay una cuenta asignada, contacta al operador antes de pagar.";
  const sections = order ? [["Resumen de tu solicitud", [
    ["Código", id],
    ["Total a pagar", money_(order.totalDue, order.originCurrency)],
    ["El destinatario recibe", money_(order.destinationAmount, order.destinationCurrency)],
    ...(order.commissionPercent > 0 ? [["Cargo por servicio", "Incluido en el total a pagar."]] : [])
  ]]] : [];
  sendEmail_(email, `${title} · ${id}`, title, intro, sections,
    { label: "Abrir seguimiento privado", url: trackingUrl_(id, token), color: "#4338ca" });
}

function emailClientCompleted_(order, copyRecipient, voucherUrl = "") {
  const subject = `Transferencia completada · ${order.id}`;
  const name = String(order.senderName ?? "").trim().split(/\s+/)[0];
  const intro = (name ? `Hola, ${name}. ` : "") + "El dinero ya fue enviado a la cuenta de destino. " +
    (validFinalAmount_(order)
      ? "El remitente puede descargar el voucher con su enlace privado."
      : "El voucher quedará disponible en el enlace privado cuando se registre el monto final transferido.");
  const sections = [["Datos del envío", [
    ["Solicitud", order.id],
    validFinalAmount_(order) ? ["Monto transferido", money_(order.finalAmount, order.destinationCurrency)] :
      ["Monto cotizado", money_(order.destinationAmount, order.destinationCurrency)],
    ["Banco de destino", order.recipientBank], ["Titular", order.recipientName]
  ]]];
  sendEmail_(order.senderEmail, subject, "Transferencia completada", intro, sections,
    { label: voucherUrl ? "Descargar voucher" : "Recuperar enlace de seguimiento",
      url: voucherUrl || trackingUrl_(order.id), color: "#4338ca" },
    copyRecipient ? order.recipientEmail : "");
}

function sendEmail_(to, subject, title, intro, sections, button, cc = "") {
  const testNotice = !officialNotices_()
    ? "🧪 PRUEBA · NO ES UNA TRANSFERENCIA REAL. No hagas depósitos, pagos ni envíos de dinero basándote en este correo."
    : "";
  const emailSubject = testNotice ? `[PRUEBA · NO REAL] ${subject}` : subject;
  const htmlSections = sections.map(([heading, rows]) => `
    <h2 style="margin:20px 0 6px;font-size:16px;color:#0f172a">${escapeHtml_(heading)}</h2>
    <table role="presentation" style="border-collapse:collapse;width:100%;font-size:14px;text-align:left">
      ${rows.map(([label, value]) => `<tr>
        <th style="padding:6px;border-bottom:1px solid #e2e8f0;vertical-align:top">${escapeHtml_(label)}</th>
        <td style="padding:6px;border-bottom:1px solid #e2e8f0;overflow-wrap:anywhere">${escapeHtml_(value || "—")}</td>
      </tr>`).join("")}
    </table>`).join("");
  const htmlBody = `<div style="background:#f8fafc;padding:20px;font-family:Arial,sans-serif;color:#1e293b">
    <div style="max-width:580px;margin:auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:22px">
      <p style="margin:0;color:#4338ca;font-size:14px;font-weight:bold">Transferencias Express</p>
      ${testNotice ? `<p style="padding:14px;border:2px solid #b45309;border-radius:9px;background:#fff7ed;color:#7c2d12;font-size:15px;font-weight:bold;line-height:1.5">${escapeHtml_(testNotice)}</p>` : ""}
      <h1 style="margin:10px 0;font-size:24px;color:#0f172a">${escapeHtml_(title)}</h1>
      <p style="line-height:1.5">${escapeHtml_(intro)}</p>
      ${htmlSections}
      <p style="margin:24px 0 4px"><a href="${escapeHtml_(button.url)}"
        style="display:inline-block;background:${button.color};color:white;text-decoration:none;padding:15px 18px;border-radius:9px;font-weight:bold">${escapeHtml_(button.label)}</a></p>
    </div>
  </div>`;
  const textSections = sections.map(([heading, rows]) =>
    [heading, ...rows.map(([label, value]) => `${label}: ${value || "—"}`)].join("\n"));
  const body = [testNotice, title, intro, ...textSections, `${button.label}\n${button.url}`].filter(Boolean).join("\n\n");
  const options = { htmlBody, name: "Transferencias Express" };
  if (cc) options.cc = cc;
  GmailApp.sendEmail(to, emailSubject, body, options);
}

function money_(amount, currency) {
  return `${formatNumber_(amount, currency === "CLP" ? 0 : 2)} ${currency}`;
}

function rateText_(order) {
  const rate = Number(Number(order.rate).toPrecision(12));
  const decimals = Math.max(0, Math.min(15, 11 - Math.floor(Math.log10(Math.abs(rate)))));
  const formatted = formatNumber_(rate, decimals).replace(/0+$/, "").replace(/,$/, "");
  return `1 ${order.originCurrency} = ${formatted} ${order.destinationCurrency}`;
}

function formatNumber_(value, decimals) {
  const [whole, fraction] = Number(value).toFixed(decimals).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return fraction ? grouped + "," + fraction : grouped;
}

function escapeHtml_(value) {
  const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, (character) => escapes[character]);
}

function invalid_(message, condition) {
  const error = new Error(message);
  error.code = "INVALID_REQUEST";
  error.condition = condition;
  throw error;
}

function failure_(code, error, extra = {}) {
  return { ok: false, code, error, ...extra };
}

function apiError_(error, screen) {
  if (error.code === "PILOT_UNAVAILABLE") return failure_(error.code, error.message);
  if (error.code === "INVALID_REQUEST") return failure_(error.code, error.message);
  captureIncident_("API", "SERVER_ERROR", screen);
  return failure_("SERVER_ERROR", "No pudimos procesar la solicitud. Vuelve a intentarlo.");
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
