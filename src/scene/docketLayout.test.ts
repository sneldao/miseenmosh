import { describe, expect, it } from "vitest";
import {
  DIGIT_BOX,
  DIGIT_CANVAS,
  DOCKET_H,
  DOCKET_W,
} from "./docketPaper";
import {
  CARD_CENTRE,
  CARD_H,
  CARD_W,
  docketDigitPlacement,
} from "./docketLayout";

const EPS = 1e-9;

describe("docket digit placement", () => {
  const { position, size } = docketDigitPlacement();
  const [x, y] = position;
  const [w, h] = size;
  const cardRight = CARD_CENTRE[0] + CARD_W / 2;
  const cardTop = CARD_CENTRE[1] + CARD_H / 2;
  const cardBottom = CARD_CENTRE[1] - CARD_H / 2;

  it("sits on the card, not floating above it", () => {
    // the regression this pins: the digit was placed in paper coordinates
    // without the card mesh's offset, so it hung ~0.12 above the clip
    expect(y + h / 2).toBeLessThanOrEqual(cardTop + EPS);
    expect(y - h / 2).toBeGreaterThanOrEqual(cardBottom - EPS);
    expect(Math.abs(x) + w / 2).toBeLessThanOrEqual(CARD_W / 2 + EPS);
  });

  it("is centred where the box was on the paper", () => {
    const boxCx = DIGIT_BOX.x + DIGIT_BOX.w / 2;
    const boxCy = DIGIT_BOX.y + DIGIT_BOX.h / 2;
    expect(x).toBeCloseTo((boxCx / DOCKET_W - 0.5) * CARD_W, 6);
    expect(y).toBeCloseTo(
      CARD_CENTRE[1] + (0.5 - boxCy / DOCKET_H) * CARD_H,
      6,
    );
    // upper-right of the card, as the paper had it
    expect(y).toBeGreaterThan(cardBottom + CARD_H / 2);
    expect(x).toBeGreaterThan(cardRight - CARD_W / 2);
  });

  it("scales the box to the paper's 44 px, not the 48 px canvas", () => {
    const boxW = w * (DIGIT_BOX.w / DIGIT_CANVAS);
    const boxH = h * (DIGIT_BOX.h / DIGIT_CANVAS);
    expect(boxW).toBeCloseTo((DIGIT_BOX.w / DOCKET_W) * CARD_W, 6);
    expect(boxH).toBeCloseTo((DIGIT_BOX.h / DOCKET_H) * CARD_H, 6);
  });
});
