import { describe, it, expect } from "vitest";
import { evidenceBark } from "./evidenceBark";

const cooks = [
  { name: "PETRA", station: 0, burning: false, overloadT: 0, morale: 85 },
  { name: "DIMITRI", station: 1, burning: false, overloadT: 0, morale: 85 },
  { name: "ANWAR", station: 2, burning: false, overloadT: 0, morale: 85 },
];

const quiet = {
  cooks,
  sauceActive: false,
  runnerActive: false,
  criticTell: false,
};

describe("evidence bark", () => {
  it("stays silent when nothing actionable is true", () => {
    expect(evidenceBark(quiet)).toBeNull();
  });

  it("orders fire > sauce > drowning > walkout > critic > runner", () => {
    expect(evidenceBark({ ...quiet, runnerActive: true })?.who).toBe(
      "THE PASS",
    );
    expect(
      evidenceBark({ ...quiet, criticTell: true, runnerActive: true })?.who,
    ).toBe("THE ROOM");
    expect(
      evidenceBark({
        ...quiet,
        criticTell: true,
        cooks: [{ ...cooks[0], morale: 10 }, cooks[1], cooks[2]],
      })?.who,
    ).toBe("PETRA");
    expect(
      evidenceBark({
        ...quiet,
        sauceActive: true,
        cooks: [{ ...cooks[0], burning: true }, cooks[1], cooks[2]],
      })?.text,
    ).toContain("fire");
  });

  it("names the drowning cook", () => {
    const r = evidenceBark({
      ...quiet,
      cooks: [{ ...cooks[0], overloadT: 6 }, cooks[1], cooks[2]],
    });
    expect(r?.who).toBe("PETRA");
    expect(r?.text).toContain("drowning");
  });
});
