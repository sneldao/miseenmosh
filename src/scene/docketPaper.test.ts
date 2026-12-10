import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  DOCKET_H,
  DOCKET_W,
  PAPER_SPECKLES,
  STUB_LIFE,
  paintDocketDigit,
  paintDocketFields,
  paintDocketPaper,
  stubFrame,
  wrap,
  type Ctx,
  type DocketTicket,
} from "./docketPaper";

/** A 2D context that records what it was asked to do, with no canvas in sight. */
function makeCtx() {
  const stats = {
    fillRect: 0,
    fillText: 0,
    gradients: 0,
    strokes: 0,
    blits: 0,
    texts: [] as string[],
  };
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    fillRect: () => {
      stats.fillRect += 1;
    },
    drawImage: () => {
      stats.blits += 1;
    },
    fillText: (text: string) => {
      stats.fillText += 1;
      stats.texts.push(String(text));
    },
    // a monospace approximation: what wrap() needs, nothing more
    measureText: (text: string) => ({ width: String(text).length * 11 }),
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {
      stats.strokes += 1;
    },
    createRadialGradient: () => {
      stats.gradients += 1;
      return { addColorStop: () => {} };
    },
  };
  return { ctx: ctx as unknown as Ctx, stats };
}

const TICKET: DocketTicket = { id: 42, dish: "Beef Wellington, sauce bordelaise", table: 7, station: 0 };

describe("docket paper", () => {
  it("paints the base and every fibre speckle exactly once per plate", () => {
    const { ctx, stats } = makeCtx();
    paintDocketPaper(ctx);
    // base fill + vignette, then the speckle pass
    expect(stats.fillRect).toBe(2 + PAPER_SPECKLES);
    expect(stats.gradients).toBe(1);
  });

  it("leaves the paper alone when drawing a card's ink", () => {
    const { ctx, stats } = makeCtx();
    paintDocketFields(ctx, TICKET);
    // no speckle loop, no vignette — the whole point of the split
    expect(stats.gradients).toBe(0);
    expect(stats.fillRect).toBe(2); // station stripe, age gutter
    expect(stats.texts).toEqual(expect.arrayContaining(["TABLE", "7", "#42", "GRILL"]));
    expect(stats.texts.join(" ")).toContain("Beef Wellington");
    // the digit is positional: serving a *different* card would change it,
    // so it must not be part of the paper's ink
    expect(stats.texts).not.toContain("3");
  });

  it("wraps a long dish name and never runs past four lines on the card", () => {
    const { ctx, stats } = makeCtx();
    paintDocketFields(ctx, { ...TICKET, dish: "Slow-braised short rib, bone marrow, gremolata, burnt onion" });
    const dishLines = wrap(ctx, "Slow-braised short rib, bone marrow, gremolata, burnt onion", 202);
    expect(dishLines.length).toBeLessThanOrEqual(4);
    // 4 fixed labels + at most 4 dish lines
    expect(stats.fillText).toBeLessThanOrEqual(4 + 4);
  });

  it("marks the visiting chef's dockets and numbers the omakase course", () => {
    const { ctx, stats } = makeCtx();
    paintDocketFields(ctx, { ...TICKET, beat: true, course: 2 });
    // station stripe, age gutter, gold edge, course box
    expect(stats.fillRect).toBe(4);
    expect(stats.texts).toContain("N°2");
  });

  it("paints the positional digit on its own canvas, as one box and one glyph", () => {
    const { ctx, stats } = makeCtx();
    paintDocketDigit(ctx, 3);
    expect(stats.fillRect).toBe(1);
    expect(stats.texts).toEqual(["3"]);
  });
});

describe("torn stub lifetime", () => {
  it("is visible for the whole ten-second shame window and then gone", () => {
    expect(stubFrame(-0.1).visible).toBe(false); // before the theft lands
    expect(stubFrame(0).visible).toBe(true);
    expect(stubFrame(STUB_LIFE - 0.01).visible).toBe(true);
    expect(stubFrame(STUB_LIFE).visible).toBe(false);
    expect(stubFrame(Number.NaN).visible).toBe(false);
  });

  it("swings wilder at the rip than at the end", () => {
    expect(stubFrame(0).wild).toBe(1);
    expect(stubFrame(1).wild).toBeCloseTo(0.5);
    expect(stubFrame(5).wild).toBe(0);
    // and only fades in the last stretch, so it is never see-through on arrival
    expect(stubFrame(1).opacity).toBe(1);
    expect(stubFrame(STUB_LIFE - 0.3).opacity).toBeCloseTo(0.5);
  });
});

describe("docket textures are recycled, not rebuilt", () => {
  // no jsdom in this repo: a fake canvas is enough for the painters, and the
  // texture object only carries its image until a GPU upload does not happen
  function fakeCanvas() {
    const { ctx, stats } = makeCtx();
    return {
      canvas: { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement,
      stats,
    };
  }

  const stats: ReturnType<typeof makeCtx>["stats"][] = [];

  beforeAll(() => {
    vi.stubGlobal("document", {
      createElement: () => {
        const made = fakeCanvas();
        stats.push(made.stats);
        return made.canvas;
      },
    });
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("paints the paper once, blits it for every card, and reuses canvases", async () => {
    const { docketPoolDepth, docketTexture, releaseDocketTexture } = await import("./docketTexture");
    // the first canvas created is the shared paper plate
    const paperFills = () => stats[0].fillRect;

    const a = docketTexture(TICKET);
    const b = docketTexture({ ...TICKET, id: 43, table: 8 });
    expect(a).not.toBe(b);
    expect(a.image).toBeInstanceOf(Object);
    // one paper plate for two cards, not two
    expect(paperFills()).toBe(2 + PAPER_SPECKLES);
    // each card got its own ink, but no hotkey: station stripe and age gutter
    expect(stats[1].fillRect).toBe(2);
    expect(stats[2].fillRect).toBe(2);

    releaseDocketTexture(a);
    releaseDocketTexture(b);
    releaseDocketTexture(b); // double release must not double-pool
    expect(docketPoolDepth()).toBe(2);

    const c = docketTexture({ ...TICKET, id: 44, table: 9 });
    expect([a, b]).toContain(c); // a recycled canvas came back, not a new one
    // one blit per card: the paper is copied, never repainted
    expect(stats.reduce((n, s) => n + s.blits, 0)).toBe(3);
    expect(paperFills()).toBe(2 + PAPER_SPECKLES);
    expect(DOCKET_W).toBe(240);
    expect(DOCKET_H).toBe(330);
  });

  it("paints each digit once and hands out the same texture afterwards", async () => {
    const { digitTexture } = await import("./docketTexture");
    const before = stats.length;
    const three = digitTexture(3);
    expect(stats.length).toBe(before + 1); // one canvas for the digit
    expect(stats[before].fillRect).toBe(1);
    expect(stats[before].texts).toEqual(["3"]);
    // a serve re-asks for the same nine numbers: no canvas, no upload
    expect(digitTexture(3)).toBe(three);
    expect(stats.length).toBe(before + 1);
    digitTexture(4);
    expect(stats.length).toBe(before + 2);
  });
});
