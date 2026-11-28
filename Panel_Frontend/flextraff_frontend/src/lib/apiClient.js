// src/lib/apiClient.js
// Single place the admin panel talks to the backend. The browser never queries
// the database directly; every read/write goes through the FastAPI backend,
// which authenticates the user and enforces junction-level access.

// VITE_API_BASE from .env (local) / Vercel env (prod); fallbacks keep old behaviour
const DEFAULT_API_BASE = import.meta.env.DEV
  ? "http://localhost:8001"
  : "https://flextraff-backend-production-186c.up.railway.app";

export const API_BASE = (import.meta.env.VITE_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, "");

export const WS_URL =
  import.meta.env.VITE_WS_URL ||
  `${API_BASE.replace(/^http/, "ws")}/ws/logs`;

function authHeaders() {
  const token = localStorage.getItem("access_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, { method = "GET", body, query } = {}) {
  const url = new URL(`${API_BASE}${path}`);
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  });

  const headers = { ...authHeaders() };
  const opts = { method, headers };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }

  const res = await fetch(url, opts);
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }
  if (!res.ok) {
    const err = new Error(data?.detail || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  // Junctions visible to the logged-in user (admins see all)
  listJunctions: (detail = "summary", order = "asc") =>
    request("/api/v1/data/junctions", { query: { detail, order } }).then((d) => d.junctions),

  latestCycle: (junctionId) =>
    request(`/api/v1/data/junctions/${junctionId}/latest-cycle`).then((d) => d.cycle),

  listDetections: ({ junctionId, limit } = {}) =>
    request("/api/v1/data/detections", { query: { junction_id: junctionId, limit } }).then(
      (d) => d.detections,
    ),

  listLogs: ({ junctionId, limit } = {}) =>
    request("/api/v1/data/logs", { query: { junction_id: junctionId, limit } }).then((d) => d.logs),

  listScanners: (junctionId) =>
    request("/api/v1/data/scanners", { query: { junction_id: junctionId } }).then((d) => d.scanners),

  setScannerStatus: (scannerId, status) =>
    request(`/api/v1/data/scanners/${scannerId}/status`, { method: "PATCH", body: { status } }),

  // Signal controls (these are what the MQTT conductor actually reads)
  getControls: (junctionId) => request(`/api/v1/controls/${junctionId}`),
  setManualControls: (junctionId, payload) =>
    request(`/api/v1/controls/${junctionId}/manual`, { method: "POST", body: payload }),
  setAutoControls: (junctionId, payload) =>
    request(`/api/v1/controls/${junctionId}/auto`, { method: "POST", body: payload }),
};
