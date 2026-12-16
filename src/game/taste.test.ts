import { describe, it, expect } from "vitest";
import { tierOf } from "./state";
import { conditionFromCooking, type DishCondition } from "./culinary";
import {
  DISH_TASTE,
  FLAVOUR_AXES,
  IDEAL_NOTE,
  TASTE_HOLD_MAX,
  bandOf,
  canOfferTaste,
  defectNotes,
  emptyTally,
  previewPlate,
  stepLinger,
  tasteAxes,
  tasteDisabled,
  tasteStage,
  verdictLine,
} from "./taste";

const ideal = (over: Partial<DishCondition> = {}): DishCondition => ({
  technique: "right",
  sauce: "smooth",
  structure: "intact",
  temperature: "hot",
  plating: "composed",
  recipeFinish: "classic",
  ...over,
});

describe("taste bands sit on the house tiers", () => {
  it("matches tierOf thresholds at the boundaries", () => {
    expect(bandOf(85)).toBe("nectar");
    expect(bandOf(84)).toBe("delight");
    expect(bandOf(72)).toBe("delight");
    expect(bandOf(71)).toBe("fine");
    expect(bandOf(45)).toBe("fine");
    expect(bandOf(44)).toBe("horror");
    for (const q of [5, 44, 45, 71, 72, 84, 85, 88]) {
      const band = bandOf(q);
      const expected = band === "horror" ? "criminal" : band === "fine" ? "serviceable" : "pristine";
      expect(tierOf(q), `q=${q}`).toBe(expected);
    }
  });
});

describe("dish content", () => {
  it("has copy and in-range flavour for every dish on the menu", () => {
    const names = [
      "Beef Wellington",
      "Scallop, one",
      "Red mullet, crying",
      "Risotto (stood up)",
      "Lamb sauce (missing)",
      "Pommes purée",
      "Foie torchon",
      "Soufflé (weeping)",
      "Tart of the day",
    ];
    for (const name of names) {
      const t = DISH_TASTE[name];
      expect(t, name).toBeTruthy();
      for (const axis of FLAVOUR_AXES) {
        expect(t.flavour[axis]).toBeGreaterThanOrEqual(0);
        expect(t.flavour[axis]).toBeLessThanOrEqual(1);
      }
      for (const band of ["nectar", "delight", "fine", "horror"] as const) {
        expect(t[band].length).toBeGreaterThan(8);
      }
    }
  });

  it("falls back for a visiting signature", () => {
    expect(verdictLine("Anything Else", "delight").length).toBeGreaterThan(0);
  });
});

describe("defect notes", () => {
  it("is empty of defects for an ideal plate", () => {
    expect(defectNotes("Beef Wellington", ideal())).toEqual([]);
    expect(IDEAL_NOTE).toBe("Not a thing out of place.");
  });

  it("lists defects in correction order, highest first", () => {
    const notes = defectNotes(
      "Beef Wellington",
      ideal({ structure: "collapsed", technique: "under", sauce: "split", temperature: "cold", plating: "hurried" }),
    );
    expect(notes).toEqual([
      "The shape has given up.",
      "Raw at the centre.",
      "Oil and butter are no longer speaking.",
      "Cold where it should be hot.",
      "Thrown down, not finished.",
    ]);
  });

  it("ignores temperature on a cold dish", () => {
    expect(defectNotes("Foie torchon", ideal({ temperature: "cold" }))).toEqual([]);
    expect(defectNotes("Foie torchon", ideal({ temperature: "warm" }))).toEqual([]);
  });
});

describe("taste axes", () => {
  it("stays in 0..1 for every band and defection", () => {
    const dishes = ["Beef Wellington", "Pommes purée", "Foie torchon", "Unknown"];
    const conds: DishCondition[] = [
      ideal(),
      ideal({ technique: "under" }),
      ideal({ technique: "over" }),
      ideal({ sauce: "split" }),
      ideal({ structure: "collapsed" }),
      ideal({ temperature: "cold" }),
      ideal({ temperature: "warm" }),
      ideal({ plating: "hurried" }),
      conditionFromCooking("Beef Wellington", 20),
    ];
    for (const dish of dishes) {
      for (const cond of conds) {
        for (const band of ["nectar", "delight", "fine", "horror"] as const) {
          const axes = tasteAxes(dish, cond, band);
          for (const axis of FLAVOUR_AXES) {
            expect(axes[axis]).toBeGreaterThanOrEqual(0);
            expect(axes[axis]).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });

  it("is deterministic for the same inputs", () => {
    expect(tasteAxes("Beef Wellington", ideal(), "nectar")).toEqual(
      tasteAxes("Beef Wellington", ideal(), "nectar"),
    );
  });

  it("bends the expected axis for a defect", () => {
    const base = tasteAxes("Beef Wellington", ideal(), "horror");
    const under = tasteAxes("Beef Wellington", ideal({ technique: "under" }), "horror");
    expect(under.garden).toBeGreaterThan(base.garden);
    const over = tasteAxes("Beef Wellington", ideal({ technique: "over" }), "horror");
    expect(over.fire).toBeGreaterThan(base.fire);
    expect(over.butter).toBeLessThan(base.butter);
    const cold = tasteAxes("Beef Wellington", ideal({ temperature: "cold" }), "horror");
    expect(cold.butter).toBeLessThan(base.butter * 0.6);
  });

  it("flattens the fine plate toward its mean", () => {
    const base = DISH_TASTE["Pommes purée"].flavour;
    const mean = FLAVOUR_AXES.reduce((t, k) => t + base[k], 0) / FLAVOUR_AXES.length;
    const fine = tasteAxes("Pommes purée", ideal(), "fine");
    expect(Math.abs(fine.butter - mean)).toBeLessThan(Math.abs(base.butter - mean));
  });
});

describe("previewPlate", () => {
  it("agrees with the quality a plate would land at", () => {
    const p = previewPlate("Beef Wellington", ideal());
    expect(p.quality).toBe(88);
    expect(p.band).toBe("nectar");
    expect(p.verdict).toBe("The pastry gives like a held breath. Perfect.");
    expect(p.notes).toEqual([]);
    const bad = previewPlate("Beef Wellington", ideal({ structure: "collapsed", temperature: "cold" }));
    expect(bad.band).toBe("horror");
    expect(bad.notes.length).toBe(2);
  });
});

describe("offer rules", () => {
  const ok = {
    phase: "service",
    openingStep: null,
    paused: false,
    glossary: false,
    tasteOpen: false,
    tastedDishes: [],
    tasteCount: 0,
    disabled: false,
  };
  it("offers a fresh dish in service", () => {
    expect(canOfferTaste(ok, { dish: "Scallop, one", critic: false })).toBe(true);
  });
  it("never offers during the opening, while paused, or when disabled", () => {
    expect(canOfferTaste({ ...ok, openingStep: "serve" }, { dish: "Scallop, one", critic: true })).toBe(false);
    expect(canOfferTaste({ ...ok, paused: true }, { dish: "Scallop, one", critic: true })).toBe(false);
    expect(canOfferTaste({ ...ok, disabled: true }, { dish: "Scallop, one", critic: true })).toBe(false);
    expect(canOfferTaste({ ...ok, glossary: true }, { dish: "Scallop, one", critic: false })).toBe(false);
  });
  it("skips a dish already tasted, and stops at three offers", () => {
    expect(canOfferTaste({ ...ok, tastedDishes: ["Scallop, one"] }, { dish: "Scallop, one", critic: false })).toBe(false);
    expect(canOfferTaste({ ...ok, tasteCount: 3 }, { dish: "Tart of the day", critic: false })).toBe(false);
  });
  it("always offers the critic's plate, even a repeated dish", () => {
    expect(
      canOfferTaste(
        { ...ok, tastedDishes: ["Beef Wellington"], tasteCount: 5 },
        { dish: "Beef Wellington", critic: true },
      ),
    ).toBe(true);
  });
  it("reads the kill switch from the query string only", () => {
    expect(tasteDisabled("?taste=0")).toBe(true);
    expect(tasteDisabled("?taste=1")).toBe(false);
    expect(tasteDisabled("")).toBe(false);
  });
});

describe("card timing", () => {
  it("steps through lift, bite, verdict, after", () => {
    expect(tasteStage(0, 5.4)).toBe("lift");
    expect(tasteStage(0.5, 5.4)).toBe("bite");
    expect(tasteStage(2.5, 5.4)).toBe("verdict");
    expect(tasteStage(4.5, 5.4)).toBe("after");
    expect(tasteStage(2.7, 3.6)).toBe("after");
  });

  it("hold extends the card up to the cap, then drains again", () => {
    let s = { remainingMs: 1000, extraMs: 0 };
    s = stepLinger(s, 400, true);
    expect(s.remainingMs).toBe(1000);
    expect(s.extraMs).toBe(400);
    // burn through the rest of the cap: 2200 granted, the rest drains
    s = stepLinger(s, 4000, true);
    expect(s.extraMs).toBe(TASTE_HOLD_MAX * 1000);
    expect(s.remainingMs).toBe(0);
    // release: drains normally
    const drained = stepLinger({ remainingMs: 200, extraMs: TASTE_HOLD_MAX * 1000 }, 500, false);
    expect(drained.remainingMs).toBe(0);
  });

  it("starts with an empty tally", () => {
    expect(emptyTally()).toEqual({ offered: 0, taken: 0, nectar: 0, delight: 0, fine: 0, horror: 0, signature: 0 });
  });
});
