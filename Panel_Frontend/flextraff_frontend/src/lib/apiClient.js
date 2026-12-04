// The only way the admin panel talks to the backend (F18).
//
// * The access token lives in memory only; the refresh token is an httpOnly
//   cookie the browser sends to /api/v1/users/refresh-token (F4).
// * A 401 triggers one refresh attempt (shared by concurrent requests) and a
//   retry; if that fails the auth-lost handler signs the user out (F5).
// * Errors are ApiError instances carrying the backend's `detail` (I6).
// * Every call accepts an AbortSignal so pages can cancel stale requests (F26).

import { API_BASE } from "../config";

let accessToken = null;
let refreshInFlight = null;
let onAuthLost = () => {};

export function setAccessToken(token) {
  accessToken = token || null;
}

export function hasAccessToken() {
  return Boolean(accessToken);
}

export function setAuthLostHandler(fn) {
  onAuthLost = fn;
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export function errorMessage(data, status) {
  const detail = data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((e) => {
        const field = Array.isArray(e.loc) ? e.loc[e.loc.length - 1] : "";
        return field && field !== "body" ? `${field}: ${e.msg}` : e.msg;
      })
      .join("; ");
  }
  return `Request failed (${status})`;
}

async function parse(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text.slice(0, 300) };
  }
}

export function refreshSession() {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API_BASE}/api/v1/users/refresh-token`, {
      method: "POST",
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) {
          accessToken = null;
          return null;
        }
        const data = await res.json();
        accessToken = data.access_token;
        return data;
      })
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function request(path, { method = "GET", body, query, signal, auth = true, retry = true } = {}) {
  const url = new URL(`${API_BASE}${path}`);
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  });
  const headers = {};
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const init = { method, headers, signal, credentials: "include" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  const res = await fetch(url, init);
  if (res.status === 401 && auth && retry) {
    if (await refreshSession()) return request(path, { method, body, query, signal, auth, retry: false });
    onAuthLost();
  }
  const data = await parse(res);
  if (!res.ok) throw new ApiError(errorMessage(data, res.status), res.status, data);
  return data;
}

function scoped(path, token, body) {
  return fetch(`${API_BASE}${path}`, {
    method: "POST",
    credentials: "include",
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }).then(async (res) => {
    const data = await parse(res);
    if (!res.ok) throw new ApiError(errorMessage(data, res.status), res.status, data);
    return data;
  });
}

const get = (path, query, signal) => request(path, { query, signal });
const post = (path, body, signal) => request(path, { method: "POST", body, signal });

export const api = {
  // ── Auth (no bearer token needed) ──
  login: (username, password) =>
    request("/api/v1/users/login", { method: "POST", body: { username, password }, auth: false }),
  verifyEmailCode: (email_otp_token, code) =>
    request("/auth/2fa/email/verify", { method: "POST", body: { email_otp_token, code }, auth: false }),
  resendEmailCode: (email_otp_token) =>
    request("/auth/2fa/email/resend", { method: "POST", body: { email_otp_token }, auth: false }),
  loginWith2fa: (pre_2fa_token, { code, recoveryCode }) =>
    request("/auth/2fa/login", {
      method: "POST",
      body: { pre_2fa_token, ...(code ? { code } : { recovery_code: recoveryCode }) },
      auth: false,
    }),
  // 2FA setup uses its own short-lived, setup-scoped token
  setup2fa: (setupToken) => scoped("/auth/2fa/setup", setupToken),
  verify2faSetup: (setupToken, code) => scoped("/auth/2fa/verify", setupToken, { code }),

  // ── Session / self-service ──
  me: (signal) => get("/api/v1/users/me", undefined, signal),
  logout: () => post("/api/v1/users/logout"),
  changeOwnPassword: (current_password, new_password) =>
    post("/api/v1/users/me/change-password", { current_password, new_password }),
  disable2fa: (password, code) => post("/auth/2fa/disable", { password, code }),
  wsTicket: () => post("/api/v1/users/ws-ticket"),

  // ── Data (scoped to the caller's junctions on the server) ──
  listJunctions: (detail = "summary", order = "asc", signal) =>
    get("/api/v1/data/junctions", { detail, order }, signal).then((d) => d.junctions),
  latestCycle: (junctionId, signal) =>
    get(`/api/v1/data/junctions/${junctionId}/latest-cycle`, undefined, signal).then((d) => d.cycle),
  recentCycles: (junctionId, limit = 50, signal) =>
    get(`/api/v1/data/junctions/${junctionId}/cycles`, { limit }, signal).then((d) => d.cycles),
  laneSummary: ({ junctionId, minutes }, signal) =>
    get("/api/v1/data/lane-summary", { junction_id: junctionId, minutes }, signal),
  listLogs: ({ junctionId, level, beforeId, limit }, signal) =>
    get("/api/v1/data/logs", { junction_id: junctionId, level, before_id: beforeId, limit }, signal),
  listScanners: (junctionId, signal) =>
    get("/api/v1/data/scanners", { junction_id: junctionId }, signal).then((d) => d.scanners),
  setScannerStatus: (scannerId, status) =>
    request(`/api/v1/data/scanners/${scannerId}/status`, { method: "PATCH", body: { status } }),
  listDevices: (signal) => get("/api/v1/data/devices", undefined, signal).then((d) => d.devices),

  // ── Signal controls (what the MQTT plan responder reads) ──
  getControls: (junctionId, signal) => get(`/api/v1/controls/${junctionId}`, undefined, signal),
  setManualControls: (junctionId, payload) => post(`/api/v1/controls/${junctionId}/manual`, payload),
  setAutoControls: (junctionId, payload) => post(`/api/v1/controls/${junctionId}/auto`, payload),
  disableManual: (junctionId) => post(`/api/v1/controls/${junctionId}/disable-manual`),

  // ── Admin: junctions ──
  adminListJunctions: (query, signal) => get("/api/v1/admin/junctions", query, signal),
  createJunction: (payload) => post("/api/v1/admin/junctions", payload),
  updateJunction: (id, payload) => request(`/api/v1/admin/junctions/${id}`, { method: "PUT", body: payload }),
  decommissionJunction: (id) => request(`/api/v1/admin/junctions/${id}`, { method: "DELETE" }),

  // ── Admin: users ──
  listUsers: (query, signal) => get("/api/v1/admin/users", query, signal),
  getUser: (id, signal) => get(`/api/v1/admin/users/${id}`, undefined, signal),
  createUser: (payload) => post("/api/v1/admin/users", payload),
  updateUser: (id, payload) => request(`/api/v1/admin/users/${id}`, { method: "PUT", body: payload }),
  resetPassword: (id, new_password, admin_password) =>
    post(`/api/v1/admin/users/${id}/reset-password`, { new_password, admin_password }),
  reset2fa: (id) => post(`/api/v1/admin/users/${id}/reset-2fa`),
  revokeSessions: (id) => post(`/api/v1/admin/users/${id}/revoke-sessions`),
  grantJunctions: (id, junction_ids, access_level) =>
    post(`/api/v1/admin/users/${id}/junctions/bulk`, { junction_ids, access_level }),
  revokeJunction: (id, junctionId) =>
    request(`/api/v1/admin/users/${id}/junctions/${junctionId}`, { method: "DELETE" }),
  auditLogs: (query, signal) => get("/api/v1/admin/audit-logs", query, signal),
};

// Short-lived tokens of an unfinished login (email code, 2FA). Session storage
// only, cleared as soon as the login completes or is abandoned (F14).
const FLOW_KEY = "flextraff_login_flow";
export const loginFlow = {
  get() {
    try {
      return JSON.parse(sessionStorage.getItem(FLOW_KEY) || "{}");
    } catch {
      return {};
    }
  },
  set(values) {
    sessionStorage.setItem(FLOW_KEY, JSON.stringify({ ...loginFlow.get(), ...values }));
  },
  clear() {
    sessionStorage.removeItem(FLOW_KEY);
  },
};
