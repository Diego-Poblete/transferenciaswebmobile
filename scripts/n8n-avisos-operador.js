// n8n: nodo Code, modo Run Once for All Items. Conectar desde la rama autenticada.
const body = $input.first().json.body;
const id = body?.id;
const numbers = body?.operador?.avisos;
if (body?.event !== "SOLICITUD_CREADA" || typeof id !== "string" ||
    !/^TRF-\d{8}-\d{4}$/.test(id) || !Array.isArray(numbers)) return [];

const corporateNumber = String(body.operador.whatsapp ?? "").replace(/\D/g, "");
const targets = [...new Set(numbers.filter((number) =>
  typeof number === "string" && /^[1-9]\d{6,14}$/.test(number) && number !== corporateNumber))];

return targets.map((number) => ({
  json: { number, text: "Transferencias Express · Nueva solicitud " + id }
}));
