/**
 * Rail dockets, split into the part that never changes and the part that does.
 *
 * Every ticket used to rasterise its own paper on the main thread at spawn —
 * two gradients and 220 speckle rects — exactly when the printer is filling
 * the rail and the room is busiest. The paper is identical for every card, so
 * it is painted once and blitted; only the ink is drawn per ticket.
 *
 * Kept free of `document` so the split can be tested without a DOM: the ink
 * painter takes a canvas context, and `docketTexture.ts` owns the canvases.
 */

export const DOCKET_W = 240;
export const DOCKET_H = 330;

/**
 * The hotkey box, in paper pixels. The digit is the one piece of a docket that
 * changes when a *different* docket leaves the rail — keys are positional — so
 * it gets its own 48 px canvas (the box plus a 2 px margin) instead of being
 * baked into the 240×330 paper.
 */
export const DIGIT_BOX = { x: 178, y: 18, w: 44, h: 44 } as const;
export const DIGIT_CANVAS = 48;
export const DIGIT_MARGIN = 2;

const STATION_COLOR = ["#a8322a", "#b07a2a", "#3a6a9a"];
const STATION_NAME = ["GRILL", "SAUTÉ", "PASTRY"];

const INK = "#22160c";

/** What a docket needs from a ticket. The store's `Ticket` satisfies it. */
export interface DocketTicket {
  id: number;
  dish: string;
  table: number;
  station: number;
  /** one of the visiting chef's exam dockets */
  beat?: boolean;
  /** omakase course number, worn on the station stripe */
  course?: number;
}

/** The slice of a 2D context these painters use. */
export type Ctx = Pick<
  CanvasRenderingContext2D,
  | "fillStyle"
  | "fillRect"
  | "fillText"
  | "font"
  | "textAlign"
  | "textBaseline"
  | "measureText"
  | "strokeStyle"
  | "lineWidth"
  | "beginPath"
  | "moveTo"
  | "lineTo"
  | "stroke"
  | "createRadialGradient"
>;

/** Speckle count is part of the contract: the paper pays it once, not per card. */
export const PAPER_SPECKLES = 220;

export function wrap(g: Ctx, text: string, max: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > max && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** The paper: warm, slightly dirty, never white. Paint once, blit forever. */
export function paintDocketPaper(g: Ctx) {
  g.fillStyle = "#f2e5c9";
  g.fillRect(0, 0, DOCKET_W, DOCKET_H);
  const vign = g.createRadialGradient(120, 150, 60, 120, 150, 210);
  vign.addColorStop(0, "rgba(255, 247, 226, 0.55)");
  vign.addColorStop(1, "rgba(186, 156, 112, 0.35)");
  g.fillStyle = vign;
  g.fillRect(0, 0, DOCKET_W, DOCKET_H);

  // fibre speckle so the card is not a flat rectangle of colour
  g.fillStyle = "rgba(96, 72, 44, 0.14)";
  for (let i = 0; i < PAPER_SPECKLES; i++) {
    const x = (i * 97.3) % DOCKET_W;
    const y = (i * 61.7) % DOCKET_H;
    g.fillRect(x, y, 1.3, 1.3);
  }
}

/** The ink: table, ticket number, dish, station stripe, age gutter. */
export function paintDocketFields(g: Ctx, t: DocketTicket) {
  // the visitor's dockets wear a gold edge so the round reads off the rail
  if (t.beat) {
    g.fillStyle = "#c9a44a";
    g.fillRect(0, 0, DOCKET_W, 10);
  }
  g.fillStyle = INK;
  g.textBaseline = "top";
  g.textAlign = "left";

  g.font = "600 17px 'Courier New', monospace";
  g.fillText("TABLE", 18, 18);
  g.font = "700 44px 'Courier New', monospace";
  g.fillText(String(t.table), 17, 36);

  // ticket number, quiet, under the table
  g.font = "600 15px 'Courier New', monospace";
  g.fillStyle = "rgba(34, 22, 12, 0.55)";
  g.fillText(`#${t.id}`, 19, 86);

  // rule
  g.strokeStyle = "rgba(34, 22, 12, 0.5)";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(18, 112);
  g.lineTo(222, 112);
  g.stroke();

  // dish — the loudest thing on the card
  g.fillStyle = INK;
  g.font = "700 26px 'Courier New', monospace";
  const lines = wrap(g, t.dish, 202);
  lines.slice(0, 4).forEach((line, i) => {
    g.fillText(line, 18, 128 + i * 30);
  });

  // station stripe
  g.fillStyle = STATION_COLOR[t.station] ?? "#7a5a2a";
  g.fillRect(0, 264, DOCKET_W, 44);
  g.fillStyle = "#f7eed8";
  g.font = "700 19px 'Courier New', monospace";
  g.fillText(STATION_NAME[t.station] ?? "PASS", 18, 274);

  // the omakase's course, on the stripe: served in order or the exam is missed
  if (t.beat && t.course) {
    g.fillStyle = "#1d130b";
    g.fillRect(170, 266, 52, 38);
    g.fillStyle = "#f3d98d";
    g.font = "700 24px 'Courier New', monospace";
    g.textAlign = "center";
    g.fillText(`N°${t.course}`, 196, 272);
    g.textAlign = "left";
  }

  // empty age gutter: a second mesh fills it in real time
  g.fillStyle = "rgba(34, 22, 12, 0.22)";
  g.fillRect(18, 315, 204, 4);
}

/**
 * The positional key, painted on its own 48 px canvas. Centred in its box: the
 * paper's old digit was drawn with its baseline near the box's top edge and
 * overflowed it, which a tight canvas would have clipped.
 */
export function paintDocketDigit(g: Ctx, n: number) {
  g.fillStyle = "#2a1a10";
  g.fillRect(DIGIT_MARGIN, DIGIT_MARGIN, DIGIT_BOX.w, DIGIT_BOX.h);
  g.fillStyle = "#f6ead0";
  g.font = "700 30px 'Courier New', monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(String(n), DIGIT_CANVAS / 2, DIGIT_CANVAS / 2);
  g.textAlign = "left";
}

/** How long Beefcakes' torn trophy hangs on the rail. */
export const STUB_LIFE = 25;

/**
 * The torn stub's state, read off the service clock inside the frame loop. The
 * component used to gate this with a `serviceTime` subscription, which
 * re-rendered the whole rail ten times a second to expire one prop.
 */
export function stubFrame(age: number) {
  const visible = Number.isFinite(age) && age >= 0 && age < STUB_LIFE;
  return {
    visible,
    // swings wilder for the first two seconds, then settles into shame
    wild: visible ? Math.max(0, 1 - age / 2) : 0,
    opacity: visible ? Math.min(1, (STUB_LIFE - age) / 0.6) : 0,
  };
}
