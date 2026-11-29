"use strict";

const BINANCE_QUOTE_URL = "https://www.binance.com/bapi/c2c/v1/public/c2c/agent/quote-price";
const BINANCE_NOTE = "Binance P2P · USDT";
const BINANCE_UPDATE_PROPERTY = "TRANSFERENCIAS_BINANCE_UPDATED";

function instalarActualizacionBinance() {
  const result = actualizarTasasBinance();
  const installed = ScriptApp.getProjectTriggers().some((trigger) =>
    trigger.getHandlerFunction() === "actualizarTasasBinance" && trigger.getEventType() === ScriptApp.EventType.CLOCK);
  if (!installed) {
    ScriptApp.newTrigger("actualizarTasasBinance").timeBased().everyDays(1).atHour(8)
      .inTimezone(CONFIG.TIME_ZONE).create();
  }
  return result;
}

function actualizarTasasBinance() {
  const properties = PropertiesService.getScriptProperties();
  const id = properties.getProperty(CONFIG.SPREADSHEET_PROPERTY);
  if (!id) throw new Error("Inicializa primero Base de Datos Transferencias.");
  const sheet = SpreadsheetApp.openById(id).getSheetByName(CONFIG.SETTINGS_SHEET_NAME);
  if (!sheet) throw new Error("No se encontró Configuracion.");
  if (!filasBinance_(sheet).length) return { updated: 0 };

  const started = Date.now();
  const rates = referenciasBinance_();
  const timestamp = Utilities.formatDate(new Date(started), CONFIG.TIME_ZONE, "dd/MM/yyyy HH:mm");

  return withLock_(() => {
    if (started <= Number(properties.getProperty(BINANCE_UPDATE_PROPERTY) || 0)) return { updated: 0 };
    const rows = filasBinance_(sheet);
    const changes = [];
    for (const row of rows) {
      const last = changes[changes.length - 1];
      const value = Number((rates[row.destination] / rates[row.origin]).toPrecision(12));
      if (last && last.row + last.values.length === row.index) last.values.push([value]);
      else changes.push({ row: row.index, values: [[value]] });
    }
    for (const { row, values } of changes) {
      const range = sheet.getRange(row, 4, values.length, 1);
      range.setValues(values);
      range.setNotes(values.map(() => [notaBinance_(timestamp)]));
    }
    SpreadsheetApp.flush();
    properties.setProperty(BINANCE_UPDATE_PROPERTY, String(started));
    console.info("Binance P2P actualizado: " + rows.length + " pares.");
    return { updated: rows.length, timestamp };
  });
}

function filasBinance_(sheet) {
  const count = sheet.getLastRow();
  if (count < 1) return [];
  const [headers, ...values] = sheet.getRange(1, 1, count, SETTINGS_HEADERS.length).getValues();
  if (!headers.every((header, i) => header === SETTINGS_HEADERS[i])) {
    throw new Error("Revisa los encabezados de Configuracion.");
  }
  if (!values.length) return [];
  const notes = sheet.getRange(2, 4, values.length, 1).getNotes();
  const allowed = Object.keys(CONFIG.FALLBACK_RATES_USD);
  const seen = new Set();
  const managed = [];
  values.forEach(([type, origin, destination, , enabled], index) => {
    if (type !== "TASA" || String(enabled).trim().toUpperCase() !== "SI") return;
    const pair = origin + ":" + destination;
    if (seen.has(pair)) throw new Error("Hay dos tasas activas para " + pair + ".");
    seen.add(pair);
    if (!notes[index][0].startsWith(BINANCE_NOTE)) return;
    if (origin === destination || !allowed.includes(origin) || !allowed.includes(destination)) {
      throw new Error("Revisa el par Binance de la fila " + (index + 2) + ".");
    }
    managed.push({ index: index + 2, origin, destination });
  });
  return managed;
}

function referenciasBinance_() {
  const currencies = Object.keys(CONFIG.FALLBACK_RATES_USD);
  const requests = currencies.flatMap((fiat) => ["BUY", "SELL"].map((tradeType) => ({
    fiat, tradeType, url: BINANCE_QUOTE_URL + "?fiat=" + fiat + "&asset=USDT&tradeType=" + tradeType
  })));
  const responses = UrlFetchApp.fetchAll(requests.map(({ url }) => ({
    url, muteHttpExceptions: true, headers: { Accept: "application/json" }
  })));
  const prices = responses.map((response, index) => {
    const { fiat, tradeType } = requests[index];
    if (response.getResponseCode() !== 200) throw new Error("Binance no respondió para " + fiat + " " + tradeType + ".");
    const quote = JSON.parse(response.getContentText());
    const data = quote.data;
    if (quote.success !== true || data?.fiat !== fiat || data?.asset !== "USDT" ||
        !Number.isFinite(data.price) || data.price <= 0) {
      throw new Error("Cotización Binance inválida para " + fiat + " " + tradeType + ".");
    }
    return data.price;
  });
  return Object.fromEntries(currencies.map((currency, index) => [
    currency, (prices[index * 2] + prices[index * 2 + 1]) / 2
  ]));
}

function notaBinance_(timestamp) {
  return BINANCE_NOTE + "\nReferencia de USDT: promedio de compra y venta por moneda.\nConsultada: " + timestamp + " (Santiago).";
}
