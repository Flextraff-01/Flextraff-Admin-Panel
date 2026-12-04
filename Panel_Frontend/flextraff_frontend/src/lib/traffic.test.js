import { describe, expect, it } from "vitest";
import { lightDistribution, parseCoordinate, validateManual } from "./traffic";

describe("lightDistribution (F8)", () => {
  it("computes real shares from a cycle row and sums to ~100", () => {
    const cycle = {
      lane_1_green_time: 40, lane_2_green_time: 20, lane_3_green_time: 20, lane_4_green_time: 20,
      lane_1_yellow_time: 5, lane_2_yellow_time: 5, lane_3_yellow_time: 5, lane_4_yellow_time: 5,
    };
    const d = lightDistribution(cycle);
    expect(d.map((x) => x.seconds)).toEqual([100, 20, 8]);
    expect(d.reduce((s, x) => s + x.value, 0)).toBeGreaterThanOrEqual(99);
    expect(d[0].value).toBe(78);
  });
  it("returns nothing without a cycle", () => {
    expect(lightDistribution(null)).toEqual([]);
  });
});

describe("validateManual (F7, I7)", () => {
  it("accepts values inside the backend bounds", () => {
    expect(validateManual([30, 30, 30, 30], 5)).toEqual({});
  });
  it("rejects zero greens, 0 yellow and non-integers", () => {
    const e = validateManual([0, 30, 30.5, 181], 0);
    expect(Object.keys(e).sort()).toEqual(["lane0", "lane2", "lane3", "yellow"]);
  });
});

describe("parseCoordinate (F11)", () => {
  it("keeps 0 and rejects out-of-range values", () => {
    expect(parseCoordinate("0", 90)).toBe(0);
    expect(parseCoordinate("", 90)).toBeNull();
    expect(parseCoordinate("91", 90)).toBeNaN();
    expect(parseCoordinate("abc", 180)).toBeNaN();
  });
});
