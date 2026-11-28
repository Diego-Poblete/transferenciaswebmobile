"use strict";

const CONFIG = Object.freeze({
  SHEET_NAME: "Solicitudes",
  OPERATORS_SHEET_NAME: "Operadores",
  RECEIPTS_SHEET_NAME: "Comprobantes",
  RECEIPTS_FOLDER_NAME: "Comprobantes Transferencias Express",
  RECEIPTS_FOLDER_PROPERTY: "TRANSFERENCIAS_RECEIPTS_FOLDER_ID",
  RECEIPT_MAX_BYTES: 3 * 1024 * 1024,
  SPREADSHEET_PROPERTY: "TRANSFERENCIAS_SPREADSHEET_ID",
  PUBLIC_URL: "https://diego-poblete.github.io/transferenciaswebmobile/",
  DEFAULT_OPERATOR: Object.freeze({ email: "dapm18@gmail.com", phone: "+56956546097" }),
  TIME_ZONE: "America/Santiago",
  SPREAD_PERCENT: 0,
  RATE_URL: "https://open.er-api.com/v6/latest/",
  FALLBACK_RATES_USD: Object.freeze({ USD: 1, CLP: 1039, VES: 926, COP: 3577, PEN: 3.47, BRL: 5.77 }),
  MAX_AMOUNT: 1e12
});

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
const ORDER_RECEIPT_HEADER = "Comprobante Pago";
const ORDER_RECEIPT_MIN_COLUMN = 26;
const RECEIPT_FORMATS = Object.freeze([
  { signature: "137,80,78,71,13,10,26,10", mime: "image/png", extension: "png", names: /\.png$/i },
  { signature: "255,216,255,", mime: "image/jpeg", extension: "jpg", names: /\.jpe?g$/i },
  { signature: "37,80,68,70,45,", mime: "application/pdf", extension: "pdf", names: /\.pdf$/i }
]);
const COLUMN = Object.freeze({ ID: 1, DATE: 2, STATUS: 3, CONFIRM_WHATSAPP: 4, FINAL_WHATSAPP: 5 });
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

function instalarTriggers() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Abre Apps Script desde el archivo Base de Datos Transferencias.");

  withLock_(() => {
    const sheet = prepareSheet_(spreadsheet);
    if (sheet.getMaxRows() < 2) sheet.insertRowsAfter(1, 1);
    migrateStatuses_(sheet);
    prepareOperatorsSheet_(spreadsheet);
    const receiptsSheet = prepareReceiptsSheet_(spreadsheet);
    backfillReceiptLinks_(sheet, receiptsSheet, ensureOrderReceiptColumn_(sheet));
    const receiptsFolder = getReceiptsFolder_();
    if (receiptsFolder.getName() !== CONFIG.RECEIPTS_FOLDER_NAME) receiptsFolder.setName(CONFIG.RECEIPTS_FOLDER_NAME);
    console.info("Carpeta de comprobantes en Drive: " + receiptsFolder.getUrl());
    PropertiesService.getScriptProperties().setProperty(CONFIG.SPREADSHEET_PROPERTY, spreadsheet.getId());

    const installed = ScriptApp.getProjectTriggers().some((trigger) =>
      trigger.getHandlerFunction() === "onEditInstallable" &&
      trigger.getEventType() === ScriptApp.EventType.ON_EDIT &&
      trigger.getTriggerSourceId() === spreadsheet.getId());
    if (!installed) ScriptApp.newTrigger("onEditInstallable").forSpreadsheet(spreadsheet).onEdit().create();
  });
}

function doPost(event) {
  try {
    const { payload, length } = parseRequest_(event);
    if (payload.action === "uploadReceipt") return json_(uploadReceipt_(payload));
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

    const order = validateOrder_(payload);
    const quote = getQuote_(order.originCurrency, order.destinationCurrency);
    if (payload.quoteDay !== quote.day || payload.rate !== quote.rate) {
      return json_(failure_("QUOTE_CHANGED", "La tasa cambió. Revisa la cotización actualizada.", { quote }));
    }
    if (payload.id.slice(4, 12) !== quote.day.replace(/-/g, "")) {
      return json_(failure_("INVALID_REQUEST", "El código debe corresponder al día de la cotización."));
    }

    order.rate = quote.rate;
    order.destinationAmount = roundCurrency_(order.originAmount * order.rate, order.destinationCurrency);
    if (!(order.destinationAmount > 0 && order.destinationAmount <= CONFIG.MAX_AMOUNT)) {
      invalid_("El monto a recibir está fuera del rango permitido.");
    }

    return json_(withLock_(() => {
      const existing = replay_(sheet, payload);
      if (existing) return existing;

      const index = sheet.getLastRow() + 1;
      order.id = payload.id;
      order.date = new Date();
      order.status = STATUSES[0];
      const note = { requestKey: payload.requestKey };
      if (payload.receiptToken) note.receiptTokenHash = receiptTokenHash_(payload.receiptToken);
      writeOrder_(sheet, index, order, note);
      sendPendingEmails_(sheet, index, order, note);
      return publicOrder_(order, note);
    }));
  } catch (error) {
    return json_(apiError_(error));
  }
}

function doGet(event) {
  const id = String(event?.parameter?.id || "").trim().toUpperCase();
  if (!ID_PATTERN.test(id)) return json_(failure_("INVALID_REQUEST", "Ingresa un código con el formato TRF-AAAAMMDD-1234."));

  try {
    const sheet = getSheet_();
    const index = findRow_(sheet, id);
    return json_(index
      ? publicOrder_(readOrder_(sheet, index), readNote_(sheet, index))
      : failure_("NOT_FOUND", "La solicitud no existe."));
  } catch (error) {
    return json_(apiError_(error));
  }
}

function onEditInstallable(event) {
  const range = event?.range;
  if (!range || range.getColumn() > COLUMN.STATUS || range.getLastColumn() < COLUMN.STATUS || range.getLastRow() < 2) return;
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
      if (order.status === STATUSES[1] && !note.paymentConfirmedAt) {
        note.paymentConfirmedAt = new Date().toISOString();
        saveNote_(sheet, index, note);
      } else if (order.status === STATUSES[0] && note.paymentConfirmedAt) {
        delete note.paymentConfirmedAt;
        saveNote_(sheet, index, note);
      } else if (order.status === STATUSES[2]) {
        if (note.receiptTokenHash && !note.paymentConfirmedAt) {
          sheet.getRange(index, COLUMN.STATUS).setValue(STATUSES[0]);
          sheet.getParent().toast("Marca Pago confirmado antes de marcar Transferencia enviada.", "Transferencias Express");
          continue;
        }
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
    sendPendingEmails_(sheet, index, order, readNote_(sheet, index), true);
  });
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
  return sheet;
}

function readOperators_(spreadsheet) {
  const sheet = prepareOperatorsSheet_(spreadsheet);
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  const operators = new Map();
  const rows = sheet.getRange(2, 1, count, OPERATOR_HEADERS.length).getValues();
  rows.forEach(([rawEmail, rawPhone], index) => {
    const email = String(rawEmail).trim().toLowerCase();
    const digits = String(rawPhone).replace(/[\s().-]/g, "").replace(/^\+/, "");
    if (!email && !rawPhone) return;
    if (!EMAIL_PATTERN.test(email) || !/^[1-9]\d{6,14}$/.test(digits)) {
      console.warn(`Revisa el correo y el WhatsApp en la fila ${index + 2} de Operadores.`);
      return;
    }
    if (!operators.has(email)) operators.set(email, { email, phone: "+" + digits });
  });
  return Array.from(operators.values());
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

function ensureOrderReceiptColumn_(sheet) {
  const last = sheet.getLastColumn();
  if (last >= ORDER_RECEIPT_MIN_COLUMN) {
    const extra = sheet.getRange(1, ORDER_RECEIPT_MIN_COLUMN, 1, last - ORDER_RECEIPT_MIN_COLUMN + 1).getValues()[0];
    const index = extra.indexOf(ORDER_RECEIPT_HEADER);
    if (index >= 0) return ORDER_RECEIPT_MIN_COLUMN + index;
  }
  // Reservar Y para Operador a cargo y conservar otras columnas agregadas a la planilla.
  const column = Math.max(ORDER_RECEIPT_MIN_COLUMN, last + 1);
  const capacity = sheet.getMaxColumns();
  if (column > capacity) sheet.insertColumnsAfter(capacity, column - capacity);
  sheet.getRange(1, column).setValue(ORDER_RECEIPT_HEADER).setFontWeight("bold");
  return column;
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

function receiptTokenHash_(token) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)
    .map((byte) => (byte & 255).toString(16).padStart(2, "0")).join("");
}

function uploadReceipt_(payload) {
  if (typeof payload.receiptToken !== "string" || !KEY_PATTERN.test(payload.receiptToken)) {
    return failure_("INVALID_RECEIPT_LINK", "Usa el enlace original de la solicitud para subir el comprobante.");
  }
  const sheet = getSheet_();
  return withLock_(() => {
    const index = findRow_(sheet, payload.id);
    const note = index ? readNote_(sheet, index) : {};
    if (!note.receiptTokenHash || note.receiptTokenHash !== receiptTokenHash_(payload.receiptToken)) {
      return failure_("INVALID_RECEIPT_LINK", "Usa el enlace original de la solicitud para subir el comprobante.");
    }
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
    const receiptCell = sheet.getRange(index, ensureOrderReceiptColumn_(sheet));
    if (receiptCell.getValue() !== note.receiptUrl) receiptCell.setValue(note.receiptUrl);
    sendPendingEmails_(sheet, index, order, note);
    return publicOrder_(order, note);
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

  const order = readOrder_(sheet, index);
  sendPendingEmails_(sheet, index, order, note);
  return publicOrder_(order, note);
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
  if (index > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
  sheet.getRange(index, COLUMN.DATE).setNumberFormat("yyyy-mm-dd hh:mm:ss");
  sheet.getRange(index, COLUMN.STATUS).setDataValidation(statusValidation_());
  sheet.getRange(index, 6, 1, 6).setNumberFormat("@");
  sheet.getRange(index, 14, 1, 2).setNumberFormat("@");
  sheet.getRange(index, 17, 1, 8).setNumberFormat("@");
  saveNote_(sheet, index, note);

  const [confirmLink, finalLink] = whatsAppLinks_(order);
  sheet.getRange(index, 1, 1, HEADERS.length).setValues([[
    order.id, order.date, order.status, hyperlink_(confirmLink, "Confirmar Datos"),
    hyperlink_(finalLink, "Transferencia Lista"), sheetText_(order.senderName),
    sheetText_(order.senderDocument), sheetText_(order.senderEmail), sheetText_(order.senderPhone),
    order.originCountry, order.originCurrency, order.originAmount, order.rate, order.destinationCountry,
    order.destinationCurrency, order.destinationAmount, sheetText_(order.originBank), sheetText_(order.reference),
    sheetText_(order.recipientName), sheetText_(order.recipientDocument), sheetText_(order.recipientBank),
    order.accountType, sheetText_(order.accountNumber), sheetText_(order.recipientEmail)
  ]]);
  SpreadsheetApp.flush();
}

function readOrder_(sheet, index) {
  const [id, date, status, , , senderName, senderDocument, senderEmail, senderPhone, originCountry,
    originCurrency, originAmount, rate, destinationCountry, destinationCurrency, destinationAmount,
    originBank, reference, recipientName, recipientDocument, recipientBank, accountType, accountNumber,
    recipientEmail] = sheet.getRange(index, 1, 1, HEADERS.length).getValues()[0];
  return {
    id, date, status: normalizeStatus_(status), senderName, senderDocument, senderEmail, senderPhone, originCountry,
    originCurrency, originAmount, rate, destinationCountry, destinationCurrency, destinationAmount,
    originBank, reference, recipientName, recipientDocument, recipientBank, accountType, accountNumber, recipientEmail
  };
}

function sheetText_(value) {
  // Evita que texto ingresado por el cliente se interprete como fórmula.
  return /^[=+@'\-]/.test(value) ? "'" + value : value;
}

function publicOrder_(order, note = {}) {
  if (!STATUSES.includes(order.status)) return failure_("INVALID_STATUS", "El estado de la solicitud es inválido.");
  const awaitingPayment = order.status === STATUSES[2] && note.receiptTokenHash && !note.paymentConfirmedAt;
  return {
    ok: true,
    status: awaitingPayment ? STATUSES[0] : order.status,
    id: order.id,
    fecha: order.date instanceof Date ? order.date.toISOString() : String(order.date),
    montoOrigen: order.originAmount,
    monedaOrigen: order.originCurrency,
    montoDestino: order.destinationAmount,
    monedaDestino: order.destinationCurrency,
    destinatarioNombre: order.recipientName,
    destinatarioBanco: order.recipientBank,
    ...(note.receiptTokenHash ? {
      comprobanteHabilitado: true, comprobanteRecibido: Boolean(note.receiptUrl), comprobanteFormato: 2
    } : {})
  };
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
  if (!payload || typeof payload.id !== "string" || !ID_PATTERN.test(payload.id)) {
    invalid_("El código de solicitud es inválido.");
  }
  return { payload, length: body.length };
}

function validateOrder_(payload) {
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
  const senderEmail = field_(payload, "senderEmail", "correo del remitente", 254);
  const recipientEmail = field_(payload, "recipientEmail", "correo del destinatario", 254, true);
  const accountType = field_(payload, "accountType", "tipo de cuenta", 50);
  const accountNumber = field_(payload, "accountNumber", "número o llave de la cuenta", 120);
  if (!PHONE_PATTERN.test(senderPhone)) invalid_("El número de WhatsApp es inválido.");
  if (!EMAIL_PATTERN.test(senderEmail) || (recipientEmail && !EMAIL_PATTERN.test(recipientEmail))) {
    invalid_("Revisa el formato de los correos electrónicos.");
  }
  if (!ACCOUNT_TYPES.includes(accountType) || (accountType !== WALLET_TYPE && !/^\d[\d -]*$/.test(accountNumber))) {
    invalid_("Revisa el tipo y número de cuenta del destinatario.");
  }

  return {
    senderName: field_(payload, "senderName", "nombre del remitente", 120),
    senderDocument: field_(payload, "senderDocument", "documento del remitente", 50),
    senderEmail,
    senderPhone,
    originCountry: origin.name,
    originCurrency: origin.currency,
    originAmount: amount,
    destinationCountry: destination.name,
    destinationCurrency: destination.currency,
    originBank: field_(payload, "originBank", "banco o medio de pago de origen", 120),
    reference: field_(payload, "reference", "referencia", 180, true),
    recipientName: field_(payload, "recipientName", "nombre del destinatario", 120),
    recipientDocument: field_(payload, "recipientDocument", "documento del destinatario", 50),
    recipientBank: field_(payload, "recipientBank", "banco de destino", 120),
    accountType,
    accountNumber,
    recipientEmail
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

function getQuote_(origin, destination) {
  const day = Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, "yyyy-MM-dd");
  if (origin === destination) return { origin, destination, day, rate: 1, source: "local" };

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
  return { origin, destination, day, rate, source: entry.source };
}

function trackingUrl_(id) {
  return `${CONFIG.PUBLIC_URL}?id=${encodeURIComponent(id)}`;
}

function whatsAppLinks_(order) {
  const phone = String(order.senderPhone).replace(/\D/g, "");
  const first = [
    "Hola, acabo de registrar esta solicitud. Quedo atento a que me confirmes si está todo correcto.",
    "",
    `*Solicitud:* ${order.id}`,
    `*Envías:* ${money_(order.originAmount, order.originCurrency)} (${order.originCountry})`,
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
  const last = [
    `¡Hola ${order.senderName}! ✅ Tu transferencia *${order.id}* por *${money_(order.destinationAmount, order.destinationCurrency)}* ya fue enviada con éxito a la cuenta de *${order.recipientName}* (${order.recipientBank}).`,
    "",
    `Puedes ver el estado completado en tu enlace de seguimiento: ${trackingUrl_(order.id)}`,
    "",
    "¡Gracias por operar con Transferencias Express!"
  ].join("\n");
  return [first, last].map((message) => `https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
}

function hyperlink_(link, label) {
  return `=HYPERLINK("${link}","${label}")`;
}

function linkFromColumn_(sheet, index, column) {
  const formula = sheet.getRange(index, column).getFormula();
  const match = /^=HYPERLINK\("(https:\/\/wa\.me\/[1-9]\d{6,14}\?text=[^"]+)"\s*[,;]/i.exec(formula);
  if (match) return match[1];
  const links = whatsAppLinks_(readOrder_(sheet, index));
  return links[column === COLUMN.CONFIRM_WHATSAPP ? 0 : 1];
}

function sendPendingEmails_(sheet, index, order, note, retryExisting = false) {
  const completed = order.status === STATUSES[2];
  const pendingReceived = (note.requestKey || retryExisting) && !note.operatorReceived;
  const pendingReceipt = note.receiptUrl && !note.operatorReceipt;
  const pendingCompleted = completed && !note.operatorCompleted;
  let operators = [];
  if (pendingReceived || pendingReceipt || pendingCompleted) {
    try {
      operators = readOperators_(sheet.getParent());
    } catch (error) {
      console.error(`Revisa la pestaña Operadores. ${error.message}`);
    }
  }

  if (pendingReceived) {
    sendOperatorEmails_(sheet, index, note, "operatorReceived", operators, (operator) =>
      emailOperatorReceived_(order, linkFromColumn_(sheet, index, COLUMN.CONFIRM_WHATSAPP), operator));
  }
  if (pendingReceipt) {
    sendOperatorEmails_(sheet, index, note, "operatorReceipt", operators, (operator) =>
      sendEmail_(operator.email, `Comprobante de pago recibido ${order.id}`, "Comprobante pendiente de revisión",
        `Revisa el archivo y verifica el abono. Cuando confirmes el pago, cambia la solicitud ${order.id} a ${STATUSES[1]} en Solicitudes.`,
        [], { label: "Abrir comprobante en Drive", url: note.receiptUrl, color: "#4338ca" }));
  }
  if (completed) {
    sendOnce_(sheet, index, note, "clientCompleted", () => emailClientCompleted_(order));
  }
  if (pendingCompleted) {
    sendOperatorEmails_(sheet, index, note, "operatorCompleted", operators, (operator) =>
      emailOperatorCompleted_(order, linkFromColumn_(sheet, index, COLUMN.FINAL_WHATSAPP), operator));
  }
}

function sendOperatorEmails_(sheet, index, note, event, operators, send) {
  if (!operators.length) {
    console.warn(`Aviso pendiente para la fila ${index} de Solicitudes. Agrega un operador válido.`);
    return;
  }
  const deliveryKey = (operator) => event + ":" + operator.email;
  for (const operator of operators) {
    sendOnce_(sheet, index, note, deliveryKey(operator), () => send(operator));
  }
  if (operators.every((operator) => note[deliveryKey(operator)])) {
    note[event] = new Date().toISOString();
    try {
      saveNote_(sheet, index, note);
    } catch {
      console.error(`No se pudo guardar el estado de los avisos en la fila ${index}.`);
    }
  }
}

function sendOnce_(sheet, index, note, key, send) {
  if (note[key]) return;
  try {
    send();
    note[key] = new Date().toISOString();
    saveNote_(sheet, index, note);
    SpreadsheetApp.flush();
  } catch {
    // Mantiene intacta la solicitud si Gmail falla. La alerta se puede reintentar por fila.
    console.error(`Correo pendiente (${key}) para la fila ${index}.`);
  }
}

function emailOperatorReceived_(order, link, operator) {
  const sent = money_(order.originAmount, order.originCurrency);
  const subject = `Nueva Solicitud ${order.id} - ${sent} a ${order.destinationCountry}`;
  const sections = [
    ["Solicitud", [
      ["ID", order.id], ["Fecha y hora (Santiago)", Utilities.formatDate(order.date, CONFIG.TIME_ZONE, "dd/MM/yyyy HH:mm:ss")],
      ["Estado", order.status]
    ]],
    ["Remitente", [
      ["Nombre", order.senderName], ["Documento", order.senderDocument],
      ["Correo", order.senderEmail], ["WhatsApp", order.senderPhone]
    ]],
    ["Transferencia", [
      ["Envía", `${sent} (${order.originCountry})`], ["Tasa del día", rateText_(order)],
      ["Recibe", `${money_(order.destinationAmount, order.destinationCurrency)} (${order.destinationCountry})`],
      ["Banco de origen", order.originBank], ["Referencia", order.reference]
    ]],
    ["Destinatario", [
      ["Titular", order.recipientName], ["Documento", order.recipientDocument], ["Banco", order.recipientBank],
      ["Tipo de cuenta", order.accountType], ["Cuenta", order.accountNumber], ["Correo", order.recipientEmail]
    ]]
  ];
  sendEmail_(operator.email, subject, "Nueva solicitud de transferencia",
    `Revisa los datos y coordina el pago con el remitente desde tu WhatsApp ${operator.phone}.`, sections,
    { label: "Confirmar datos al cliente por WhatsApp", url: link, color: "#087744" });
}

function emailClientCompleted_(order) {
  const subject = `¡Tu transferencia ${order.id} ya está lista! ✅`;
  const intro = `¡Hola ${order.senderName}! El dinero ya fue enviado a la cuenta de destino.`;
  const sections = [["Datos del envío", [
    ["Solicitud", order.id], ["Monto transferido", money_(order.destinationAmount, order.destinationCurrency)],
    ["Banco de destino", order.recipientBank], ["Titular", order.recipientName]
  ]]];
  sendEmail_(order.senderEmail, subject, "Transferencia completada", intro, sections,
    { label: "Ver seguimiento de la transferencia", url: trackingUrl_(order.id), color: "#4338ca" },
    order.recipientEmail);
}

function emailOperatorCompleted_(order, link, operator) {
  sendEmail_(operator.email, `Transferencia lista ${order.id} - Aviso por WhatsApp`,
    "Transferencia lista para avisar", `La solicitud ${order.id} fue marcada como completada. Abre el enlace desde tu WhatsApp ${operator.phone}.`, [],
    { label: "Avisar transferencia lista por WhatsApp", url: link, color: "#087744" });
}

function sendEmail_(to, subject, title, intro, sections, button, cc = "") {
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
      <h1 style="margin:10px 0;font-size:24px;color:#0f172a">${escapeHtml_(title)}</h1>
      <p style="line-height:1.5">${escapeHtml_(intro)}</p>
      ${htmlSections}
      <p style="margin:24px 0 4px"><a href="${escapeHtml_(button.url)}"
        style="display:inline-block;background:${button.color};color:white;text-decoration:none;padding:15px 18px;border-radius:9px;font-weight:bold">${escapeHtml_(button.label)}</a></p>
    </div>
  </div>`;
  const textSections = sections.map(([heading, rows]) =>
    [heading, ...rows.map(([label, value]) => `${label}: ${value || "—"}`)].join("\n"));
  const body = [title, intro, ...textSections, `${button.label}\n${button.url}`].join("\n\n");
  const options = { htmlBody, name: "Transferencias Express" };
  if (cc) options.cc = cc;
  GmailApp.sendEmail(to, subject, body, options);
}

function money_(amount, currency) {
  return `${formatNumber_(amount, currency === "CLP" ? 0 : 2)} ${currency}`;
}

function rateText_(order) {
  const formatted = formatNumber_(order.rate, 15).replace(/0+$/, "").replace(/,$/, "");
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

function invalid_(message) {
  const error = new Error(message);
  error.code = "INVALID_REQUEST";
  throw error;
}

function failure_(code, error, extra = {}) {
  return { ok: false, code, error, ...extra };
}

function apiError_(error) {
  if (error.code === "INVALID_REQUEST") return failure_(error.code, error.message);
  console.error(`Transferencias Express: ${error.name || "Error"} al procesar una solicitud.`);
  return failure_("SERVER_ERROR", "No pudimos procesar la solicitud. Vuelve a intentarlo.");
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
