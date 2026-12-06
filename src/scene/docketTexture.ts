/**
 * Docket canvases, painted from a shared paper plate and recycled.
 *
 * The rail can hold nine cards and the printer can fill it in a burst, so the
 * old per-ticket path cost nine canvases (240×330), nine texture objects and
 * nine paper paintings in the busiest second of the service. Here the paper is
 * rasterised once, each card blits it and draws only its ink, and a released
 * card returns to a free list instead of being thrown away.
 */
import { CanvasTexture, SRGBColorSpace } from "three";
import {
  DIGIT_CANVAS,
  DOCKET_H,
  DOCKET_W,
  paintDocketDigit,
  paintDocketFields,
  paintDocketPaper,
  type DocketTicket,
} from "./docketPaper";

let paper: HTMLCanvasElement | null = null;

function paperCanvas() {
  if (paper) return paper;
  const c = document.createElement("canvas");
  c.width = DOCKET_W;
  c.height = DOCKET_H;
  paintDocketPaper(c.getContext("2d")!);
  paper = c;
  return c;
}

interface Slot {
  canvas: HTMLCanvasElement;
  tex: CanvasTexture;
}

const free: Slot[] = [];
const live = new Map<CanvasTexture, HTMLCanvasElement>();

/** A docket texture for this ticket. Release it when the docket unmounts. */
export function docketTexture(t: DocketTicket): CanvasTexture {
  const plate = paperCanvas();

  let slot = free.pop();
  if (!slot) {
    const canvas = document.createElement("canvas");
    canvas.width = DOCKET_W;
    canvas.height = DOCKET_H;
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    slot = { canvas, tex };
  }

  const g = slot.canvas.getContext("2d")!;
  g.drawImage(plate, 0, 0);
  paintDocketFields(g, t);
  slot.tex.needsUpdate = true;
  live.set(slot.tex, slot.canvas);
  return slot.tex;
}

/**
 * Digits 1–9, painted once and shared by every docket. Calling this from a
 * serve no longer allocates or uploads anything; it is the same nine textures
 * for the life of the page, so they are never disposed.
 */
const digitTextures = new Map<number, CanvasTexture>();

export function digitTexture(n: number): CanvasTexture {
  const hit = digitTextures.get(n);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = DIGIT_CANVAS;
  paintDocketDigit(canvas.getContext("2d")!, n);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  digitTextures.set(n, tex);
  return tex;
}

/** Back to the free list. Releasing twice is a no-op, not a double-free. */
export function releaseDocketTexture(tex: CanvasTexture) {
  const canvas = live.get(tex);
  if (!canvas) return;
  live.delete(tex);
  free.push({ canvas, tex });
}

/** Test seam: how many recycled cards are waiting. */
export function docketPoolDepth() {
  return free.length;
}
