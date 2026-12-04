// Pure helpers shared by pages and tests.
import { MANUAL_GREEN_MAX, MANUAL_GREEN_MIN, YELLOW_MAX, YELLOW_MIN } from "../config";

export const ALL_RED_SECONDS = 2; // matches the edge controller default

/** Share of one cycle spent in green, yellow and all-red, from a real cycle row (F8). */
export function lightDistribution(cycle) {
  if (!cycle) return [];
  const green = [1, 2, 3, 4].reduce((s, i) => s + (cycle[`lane_${i}_green_time`] || 0), 0);
  const yellow = [1, 2, 3, 4].reduce((s, i) => s + (cycle[`lane_${i}_yellow_time`] ?? 5), 0);
  const allRed = 4 * ALL_RED_SECONDS;
  const total = green + yellow + allRed;
  if (!green) return [];
  return [
    { name: "Green", seconds: green, value: Math.round((green / total) * 100) },
    { name: "Yellow", seconds: yellow, value: Math.round((yellow / total) * 100) },
    { name: "All-red", seconds: allRed, value: Math.round((allRed / total) * 100) },
  ];
}

/** Validate the manual-override form with the backend's bounds (F7, I7). */
export function validateManual(greens, yellow) {
  const errors = {};
  greens.forEach((g, i) => {
    if (!Number.isInteger(g) || g < MANUAL_GREEN_MIN || g > MANUAL_GREEN_MAX) {
      errors[`lane${i}`] = `${MANUAL_GREEN_MIN}–${MANUAL_GREEN_MAX} s`;
    }
  });
  if (!Number.isInteger(yellow) || yellow < YELLOW_MIN || yellow > YELLOW_MAX) {
    errors.yellow = `${YELLOW_MIN}–${YELLOW_MAX} s`;
  }
  return errors;
}

/** Parse a coordinate input: "" -> null, 0 stays 0 (F11), out of range -> NaN. */
export function parseCoordinate(value, limit) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : NaN;
}
