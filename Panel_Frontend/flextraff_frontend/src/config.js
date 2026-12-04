// Single place for build-time configuration (F17, I8).
// VITE_API_BASE_URL is the documented name; VITE_API_BASE is still read so
// existing Vercel settings keep working until they are renamed.

const DEFAULT_API_BASE = import.meta.env.DEV
  ? "http://localhost:8001"
  : "https://flextraff-backend-production-186c.up.railway.app";

export const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_BASE ||
  DEFAULT_API_BASE
).replace(/\/+$/, "");

// The WebSocket lives on the API host, never on the Vercel host (F13)
export const WS_URL =
  import.meta.env.VITE_WS_URL || `${API_BASE.replace(/^http/, "ws")}/ws/logs`;

export const LANES = ["North", "South", "East", "West"];

// Must match the backend (app/core/security.py, app/api/control_api.py) (I7)
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
export const MANUAL_GREEN_MIN = 5;
export const MANUAL_GREEN_MAX = 180;
export const YELLOW_MIN = 3;
export const YELLOW_MAX = 10;
export const AUTO_MIN_RANGE = [5, 120];
export const AUTO_MAX_RANGE = [10, 180];
