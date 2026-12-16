import { describe, it, expect } from "vitest";
import { COOK_CELL_PAN, COOK_CELLS, VERDICT_PAN, cookCellFor, tasteCuePlan } from "./audioPlan";

describe("taste cue plan", () => {
  it("gives each cook a three-note cell inside D minor", () => {
    const allowed = [146.83, 164.81, 174.61, 196.0, 220.0, 233.08, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 466.16, 523.25];
    for (const name of ["PETRA", "DIMITRI", "ANWAR"]) {
      const cell = COOK_CELLS[name];
      expect(cell).toHaveLength(3);
      for (const f of cell) expect(allowed.some((a) => Math.abs(a - f) < 0.5), `${name} ${f}`).toBe(true);
    }
    expect(cookCellFor("NOBODY")).toHaveLength(3);
    expect(cookCellFor("PETRA")).toEqual(COOK_CELLS.PETRA);
  });

  it("puts the cook on the left and the verdict on the right", () => {
    for (const band of ["nectar", "delight", "fine", "horror"] as const) {
      const cues = tasteCuePlan(band, "PETRA");
      expect(cues[0].kind).toBe("tasteLift");
      expect(cues[0].pan).toBe(0);
      const cell = cues.find((c) => c.kind === "cookCell");
      expect(cell).toBeTruthy();
      expect(cell!.pan).toBe(COOK_CELL_PAN);
      expect(cell!.pan).toBeLessThan(0);
      const verdict = cues.find((c) => c.id === "verdict");
      if (band === "fine") {
        expect(verdict).toBeUndefined();
      } else {
        expect(verdict).toBeTruthy();
        expect(verdict!.pan).toBe(VERDICT_PAN);
        expect(verdict!.pan).toBeGreaterThan(0);
      }
    }
  });

  it("uses bloom for the good bands and collapse for horror", () => {
    expect(tasteCuePlan("nectar", "PETRA").find((c) => c.id === "verdict")!.kind).toBe("tasteBloom");
    expect(tasteCuePlan("delight", "ANWAR").find((c) => c.id === "verdict")!.kind).toBe("tasteBloom");
    expect(tasteCuePlan("horror", "DIMITRI").find((c) => c.id === "verdict")!.kind).toBe("tasteCollapse");
  });
});
