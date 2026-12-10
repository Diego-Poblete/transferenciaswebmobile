"use strict";

window.transferAuth = (() => {
  const CONFIG = Object.freeze({
    SUPABASE_URL: "https://vmzvnfgdlsvpsqukivaa.supabase.co/rest/v1/",
    SUPABASE_ANON_KEY: "sb_publishable_pMNqWU6P_ruJGg8TfkjpYQ_gO1iDDJx"
  });
  const SDK_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm";
  const returnUrl = () => window.location.origin + window.location.pathname;
  const host = window.location.hostname;
  const repositoriesPreview = () => new URLSearchParams(window.location.search).has("preview");
  const TABLE_COLUMNS = Object.freeze({
    profiles: "id,full_name,nationality,document_id,phone_country,phone,default_payment_method,updated_at",
    saved_recipients: "id,user_id,alias,destination_country,recipient_name,recipient_document,bank,account_type,account_number,recipient_email,created_at",
    user_transfers: "id,user_id,request_id,origin_amount,origin_currency,dest_amount,dest_currency,recipient_name,tracking_token,created_at"
  });
  let connection;
  let client;
  let user = null;
  let accessToken = "";

  function publicConfig() {
    const key = CONFIG.SUPABASE_ANON_KEY.trim();
    try {
      const url = new URL(CONFIG.SUPABASE_URL.trim());
      if (url.protocol !== "https:" || !/^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname) ||
          url.username || url.password || url.port || url.search || url.hash ||
          !/^\/(?:rest\/v1\/?)?$/.test(url.pathname)) return null;
      if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return { url: url.origin, key };
      if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) return null;
      const payload = key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      if (JSON.parse(atob(payload)).role === "anon") return { url: url.origin, key, legacy: true };
    } catch { /* Los valores incompletos mantienen disponible el modo invitado. */ }
    return null;
  }

  function status() {
    if (repositoriesPreview()) return "preview";
    if (host.endsWith(".github.io")) return "hosting";
    if (window.location.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(host)) return "https";
    return publicConfig() ? "ready" : "config";
  }

  function value(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  const RECOVERY_PKCE_KEY = "te-recovery-pkce:v1";
  const RECOVERY_PKCE_MS = 30 * 60000;

  function sharedRecoveryVerifier() {
    try {
      const recovery = JSON.parse(localStorage.getItem(RECOVERY_PKCE_KEY));
      if (!recovery) return null;
      if (Date.now() < recovery.expiresAt && Array.isArray(recovery.keys) && typeof recovery.value === "string") {
        return recovery;
      }
      localStorage.removeItem(RECOVERY_PKCE_KEY);
    } catch { /* La recuperación en la pestaña actual también funciona sin localStorage. */ }
    return null;
  }

  function tabStorage() {
    const memory = new Map();
    let storage;
    try {
      storage = window.sessionStorage;
      const key = "te-auth-storage-check";
      storage.setItem(key, "1");
      storage.removeItem(key);
    } catch {
      storage = {
        getItem: (key) => memory.get(key) ?? null,
        setItem: (key, data) => memory.set(key, data),
        removeItem: (key) => memory.delete(key)
      };
    }
    return {
      getItem(key) {
        const tabValue = storage.getItem(key);
        if (tabValue !== null || !key.endsWith("-code-verifier")) return tabValue;
        const shared = sharedRecoveryVerifier();
        return shared?.keys.includes(key) ? shared.value : null;
      },
      setItem(key, data) {
        storage.setItem(key, data);
        // El SDK marca solo el verificador de recuperación con /recovery.
        // Las sesiones y los verificadores de inicio de sesión siguen en la pestaña.
        if (!key.endsWith("-code-verifier") || !/^"[A-Za-z0-9._~=-]+\/recovery"$/.test(data)) return;
        const shared = sharedRecoveryVerifier();
        const keys = shared?.value === data ? [...new Set([...shared.keys, key])] : [key];
        try {
          localStorage.setItem(RECOVERY_PKCE_KEY, JSON.stringify({ keys, value: data,
            expiresAt: Date.now() + RECOVERY_PKCE_MS }));
        } catch { /* La misma pestaña mantiene su verificador. */ }
      },
      removeItem(key) {
        const tabValue = storage.getItem(key);
        storage.removeItem(key);
        if (!key.endsWith("-code-verifier")) return;
        const shared = sharedRecoveryVerifier();
        if (!shared?.keys.includes(key) || tabValue !== null && tabValue !== shared.value) return;
        try { localStorage.removeItem(RECOVERY_PKCE_KEY); } catch { /* El verificador tiene un vencimiento local. */ }
      }
    };
  }

  async function connect() {
    if (status() !== "ready") throw new Error("Supabase no está habilitado.");
    if (!connection) {
      connection = import(SDK_URL).then(({ createClient }) => {
        const { url, key } = publicConfig();
        if (typeof createClient !== "function") throw new Error("El SDK de Supabase no está disponible.");
        client = createClient(url, key, {
          global: {
            fetch: (input, init) => {
              const token = window.transferAuditBridge?.pilotToken?.();
              if (!token || !String(input.url ?? input).startsWith(url + "/rest/v1/")) return fetch(input, init);
              const headers = new Headers(init?.headers ?? input.headers);
              headers.set("x-te-pilot-session", token);
              return fetch(input, { ...init, headers });
            }
          },
          auth: {
            flowType: "pkce", storage: tabStorage(), detectSessionInUrl: false
          }
        });
        return client;
      }).catch((error) => {
        connection = null;
        throw error;
      });
    }
    return connection;
  }

  async function watch(handler) {
    const api = await connect();
    api.auth.onAuthStateChange((event, session) => {
      user = session?.user ?? null;
      accessToken = session?.access_token || "";
      const currentUser = user;
      // Ejecuta las consultas al salir del callback del SDK.
      setTimeout(() => handler(event, currentUser), 0);
    });
  }

  function owned(uid) {
    if (!client || !user || user.id !== uid) throw new Error("La cuenta activa cambió.");
    return client;
  }

  const method = (name, payload) => connect().then((api) => api.auth[name](payload)).then(value);

  async function auditFetch(url, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, {
        credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", ...options, signal: controller.signal
      });
      const data = await response.json().catch(() => null);
      return { ok: response.ok, status: response.status, range: response.headers.get("Content-Range"), data };
    } finally {
      clearTimeout(timeout);
    }
  }

  function supabaseAuditHeaders(config, token = "") {
    const headers = { apikey: config.key };
    if (token || config.legacy) headers.Authorization = "Bearer " + (token || config.key);
    const pilotToken = token && window.transferAuditBridge?.pilotToken?.();
    if (pilotToken) headers["x-te-pilot-session"] = pilotToken;
    return headers;
  }

  function auditTable(config, table, columns, token = "", count = false) {
    const url = new URL("/rest/v1/" + table, config.url);
    url.searchParams.set("select", columns);
    // Pide el contrato o el recuento con límite cero. El diagnóstico nunca necesita leer una fila.
    url.searchParams.set("limit", "0");
    const headers = supabaseAuditHeaders(config, token);
    if (count) headers.Prefer = "count=exact";
    return auditFetch(url, { headers });
  }

  function isTableDenied(response, table) {
    return [401, 403].includes(response.status) && response.data?.code === "42501" &&
      response.data.message === "permission denied for table " + table;
  }

  async function probeTables(tables, check) {
    const details = [];
    let ok = true;
    for (const table of tables) {
      try {
        const [passed, detail] = await check(table);
        ok = ok && passed;
        details.push(table + " · " + detail);
      } catch {
        ok = false;
        details.push(table + " · sin respuesta de red");
      }
    }
    return { ok, detail: details.join(" | ") };
  }

  const requiredListeners = [
    ["open-login-btn", "click"], ["open-register-btn", "click"], ["continue-guest-btn", "click"],
    ["login-form", "submit"], ["register-form", "submit"], ["user-menu-btn", "click"], ["logout-btn", "click"],
    ["wizard", "submit"], ["saved-recipient-picker", "change"], ["review-confirm", "click"],
    ["refresh", "click"], ["tracking-recovery-form", "submit"]
  ];

  function auditDom(bridge) {
    const critical = ["auth-gate", "login-modal", "register-modal", "account-hub-modal", "wizard", "review-dialog", "tracking"];
    const missing = critical.filter((id) => document.querySelectorAll("#" + id).length !== 1);
    const disconnected = requiredListeners.filter(([id, event]) => !bridge?.hasListener(id, event));
    const sections = ["login-modal", "register-modal", "account-hub-modal", "review-dialog"];
    const wrongMarkup = sections.filter((id) => document.getElementById(id)?.tagName !== "DIALOG");
    const errors = [
      ...missing.map((id) => "#" + id + " ausente o repetido"),
      ...disconnected.map(([id, event]) => "#" + id + " sin " + event),
      ...wrongMarkup.map((id) => "#" + id + " requiere un diálogo")
    ];
    return errors.length ? { ok: false, detail: errors.join(" | ") } :
      { ok: true, detail: "7 IDs únicos y " + requiredListeners.length + " listeners registrados." };
  }

  async function auditAppsScript(bridge) {
    if (!bridge?.appsScriptUrl) return { ok: false, detail: "El frontend no expuso la configuración de Apps Script." };
    const healthUrl = new URL(bridge.appsScriptUrl);
    healthUrl.searchParams.set("health", "1");
    const health = await auditFetch(healthUrl);
    const version = health.data?.version;
    const checkedVersion = /^20\d{2}\.\d{2}\.\d{2}\.\d+$/.test(version) ? version : "sin versión";
    const checks = ["solicitudes", "configuracion", "pruebas", "demo", "incidentes"];
    if (!health.ok || health.data?.ok !== true || !checks.every((item) => health.data?.checks?.[item] === true)) {
      return { ok: false, detail: "Estado de salud incompleto · HTTP " + health.status + " · " + checkedVersion };
    }
    const tracking = await auditFetch(bridge.appsScriptUrl, {
      method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "lookupTracking", id: "TRF-20000101-0000" })
    });
    const expected = health.data.pilotActive ? "PILOT_ACCESS_REQUIRED" : "TRACKING_ACCESS_REQUIRED";
    if (!tracking.ok || tracking.data?.code !== expected || tracking.data?.ok !== false) {
      return { ok: false, detail: "API " + checkedVersion + " · el seguimiento privado no respondió con el contrato esperado." };
    }
    return { ok: true, detail: "API " + checkedVersion + " · planilla disponible y POST de seguimiento protegido." };
  }

  let auditRun;
  window.runIntegrationAudit = function runIntegrationAudit() {
    const dialog = document.getElementById("integration-audit");
    if (!dialog) return Promise.resolve([]);
    if (!dialog.open) dialog.showModal();
    if (auditRun) return auditRun;
    document.getElementById("audit-title").focus({ preventScroll: true });
    const list = document.getElementById("audit-results");
    const summary = document.getElementById("audit-summary");
    const rerun = document.getElementById("audit-rerun");
    list.replaceChildren();
    summary.textContent = "Comprobando la integración…";
    rerun.disabled = true;
    const config = publicConfig();
    const bridge = window.transferAuditBridge;
    const tableNames = Object.keys(TABLE_COLUMNS);
    let connected = false;
    const needsConfig = { ok: false, detail: "Comprueba primero la conexión con Supabase." };
    const checks = [
      ["Conexión con Supabase", async () => {
        if (!config) return { ok: false, detail: "Configura la URL del proyecto y una clave pública válida." };
        const response = await auditFetch(new URL("/auth/v1/settings", config.url), { headers: supabaseAuditHeaders(config) });
        connected = response.ok && typeof response.data?.external === "object" && response.data.external !== null;
        return { ok: connected, detail: "Supabase Auth · HTTP " + response.status +
          (connected ? " · clave pública aceptada." : " · comprueba la URL y la clave pública.") };
      }],
      ["Tablas y contrato de datos", async () => {
        if (!connected) return needsConfig;
        const token = accessToken;
        return probeTables(tableNames, async (table) => {
          const response = await auditTable(config, table, TABLE_COLUMNS[table], token);
          if (response.ok && Array.isArray(response.data) && !response.data.length) {
            return [true, token ? "columnas validadas con sesión" : "columnas reconocidas"];
          }
          if (!token && isTableDenied(response, table)) return [true, "existe; las columnas con sesión quedan por validar"];
          return [false, "contrato inaccesible · HTTP " + response.status +
            (response.data?.code === "PGRST205" ? " · revisa exposición de la tabla" : "")];
        });
      }],
      ["Acceso anónimo y RLS", async () => {
        if (!connected) return needsConfig;
        return probeTables(tableNames, async (table) => {
          const response = await auditTable(config, table, "id", "", true);
          if (isTableDenied(response, table)) return [true, "lectura anónima denegada"];
          if (response.ok && Array.isArray(response.data) && /^\*\/0$/.test(response.range || "")) {
            return [true, "0 filas visibles en esta comprobación"];
          }
          const hasRows = response.ok && /\/[1-9]\d*$/.test(response.range || "");
          return [false, hasRows ? "hay filas visibles para el rol anónimo" : "no se pudo comprobar el recuento anónimo"];
        });
      }],
      ["Google Apps Script y CORS", () => auditAppsScript(bridge)],
      ["DOM y eventos", () => auditDom(bridge)]
    ];

    auditRun = (async () => {
      const results = [];
      for (const [label, check] of checks) {
        let result;
        try { result = await check(); } catch {
          result = { ok: false, detail: "No se recibió una respuesta válida. Revisa la conexión y los permisos de origen." };
        }
        const row = document.createElement("li");
        row.className = "card glass-surface audit-result";
        const title = document.createElement("h3");
        title.textContent = label;
        const badge = document.createElement("span");
        badge.className = result.ok ? "badge-emerald" : "badge-amber";
        badge.dataset.result = result.ok ? "pass" : "fail";
        badge.textContent = result.ok ? "PASS ✅" : "FAIL ❌";
        const detail = document.createElement("p");
        detail.textContent = result.detail;
        row.append(title, badge, detail);
        list.append(row);
        results.push({ label, ...result });
      }
      const passed = results.filter((result) => result.ok).length;
      summary.textContent = passed + " de " + checks.length + " comprobaciones correctas.";
      return results;
    })().finally(() => {
      auditRun = null;
      rerun.disabled = false;
    });
    return auditRun;
  };

  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("audit-rerun")?.addEventListener("click", () => void window.runIntegrationAudit());
    if (new URLSearchParams(window.location.search).get("audit") === "1") void window.runIntegrationAudit();
  }, { once: true });

  return Object.freeze({
    status, watch,
    signIn: (email, password) => method("signInWithPassword", { email, password }),
    signUp: (fullName, email, password, pilotProof) => method("signUp", {
      email, password, options: { data: { full_name: fullName, ...(pilotProof ? { pilot_proof: pilotProof } : {}) }, emailRedirectTo: returnUrl() }
    }),
    google: () => method("signInWithOAuth", { provider: "google", options: { redirectTo: returnUrl() } }),
    sendReset: (email) => connect().then((api) => api.auth.resetPasswordForEmail(email, { redirectTo: returnUrl() + "?auth=recovery" })).then(value),
    async exchangeCallback(code, flowId) {
      const api = await connect();
      const result = value(await api.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined));
      if (result?.session) {
        user = result.user;
        accessToken = result.session.access_token;
      }
      return result;
    },
    verifyEmailLink: (token_hash, type) => method("verifyOtp", { token_hash, type }),
    updatePassword: (password) => method("updateUser", { password }),
    logout: () => method("signOut", { scope: "local" }),
    async profile(uid) {
      return value(await owned(uid).from("profiles").select(TABLE_COLUMNS.profiles).eq("id", uid).maybeSingle());
    },
    async saveProfile(uid, profile) {
      return value(await owned(uid).from("profiles").upsert({
        ...profile, id: uid, updated_at: new Date().toISOString()
      }).select(TABLE_COLUMNS.profiles).single());
    },
    async recipients(uid, offset = 0) {
      return value(await owned(uid).from("saved_recipients").select(TABLE_COLUMNS.saved_recipients).eq("user_id", uid)
        .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 49));
    },
    async saveRecipient(uid, recipient) {
      return value(await owned(uid).from("saved_recipients").upsert({
        ...recipient, user_id: uid
      }, { onConflict: "user_id,bank,account_number" }));
    },
    async deleteRecipient(uid, id) {
      return value(await owned(uid).from("saved_recipients").delete().eq("user_id", uid).eq("id", id));
    },
    async transfers(uid, offset = 0, limit = 50) {
      return value(await owned(uid).from("user_transfers")
        .select("id,request_id,created_at,origin_amount,origin_currency,dest_amount,dest_currency,recipient_name")
        .eq("user_id", uid).order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + limit - 1));
    },
    async transferAccess(uid, id) {
      return value(await owned(uid).from("user_transfers").select("request_id,tracking_token")
        .eq("user_id", uid).eq("id", id).single());
    },
    async saveTransfer(uid, transfer) {
      return value(await owned(uid).from("user_transfers").upsert({
        ...transfer, user_id: uid
      }, { onConflict: "user_id,request_id" }));
    }
  });
})();
