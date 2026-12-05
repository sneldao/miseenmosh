/**
 * Where the docket's parts sit, in the hanging group's local space.
 *
 * The paper is 240×330 px and the card mesh is CARD_W×CARD_H world units, so
 * every overlay that lives on the paper is placed by the same mapping the ink
 * uses. Kept free of three and `document` so placement is testable — the digit
 * overlay is a sibling of the card mesh, and getting that transform wrong
 * floats the digits off the paper.
 */
import {
  DIGIT_BOX,
  DIGIT_CANVAS,
  DOCKET_H,
  DOCKET_W,
} from "./docketPaper";

export const CARD_W = 0.2;
export const CARD_H = 0.27;

/** the card hangs from its top edge, a little below the clip */
export const CARD_TOP = -0.019;
export const CARD_CENTRE: [number, number, number] = [
  0,
  CARD_TOP - CARD_H / 2,
  0,
];

/** overlays sit a hair in front of the paper */
export const DOCKET_OVERLAY_Z = 0.0022;

/** paper pixel → card-local world offset, relative to the card's centre */
function paperToCard(x: number, y: number): [number, number] {
  return [(x / DOCKET_W - 0.5) * CARD_W, (0.5 - y / DOCKET_H) * CARD_H];
}

/**
 * The hotkey plane: centred on the box the paper used to paint, sized to the
 * 48 px canvas that carries the box and its margin. Position is in the swing
 * group's space, so it includes the card's own offset.
 */
export function docketDigitPlacement(): {
  position: [number, number, number];
  size: [number, number];
} {
  const cx = DIGIT_BOX.x + DIGIT_BOX.w / 2;
  const cy = DIGIT_BOX.y + DIGIT_BOX.h / 2;
  const [ox, oy] = paperToCard(cx, cy);
  return {
    position: [CARD_CENTRE[0] + ox, CARD_CENTRE[1] + oy, DOCKET_OVERLAY_Z],
    size: [
      (DIGIT_CANVAS / DOCKET_W) * CARD_W,
      (DIGIT_CANVAS / DOCKET_H) * CARD_H,
    ],
  };
}
