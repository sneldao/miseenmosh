import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Cream metro tile, staggered bond, muted petrol grout, fine ink
 *  crosshatch chips. All detail is deterministic — same wall every frame. */
export function tileTexture() {
  const c = canvas(256, 256);
  const g = c.getContext("2d")!;
  const tw = 64;
  const th = 32;
  g.fillStyle = "#7d9a96"; // muted petrol grout
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) {
    const off = (y % 2) * (tw / 2);
    for (let x = -1; x < 5; x++) {
      const px = x * tw + off;
      const py = y * th;
      const warm = (x * 7 + y * 13) % 3;
      g.fillStyle = warm === 0 ? "#f8ecd2" : warm === 1 ? "#f4e6c6" : "#fbf0d8";
      g.fillRect(px + 1.5, py + 1.5, tw - 3, th - 3);
      // glazed top-edge light
      g.fillStyle = "rgba(255,255,255,0.25)";
      g.fillRect(px + 1.5, py + 1.5, tw - 3, 3);
      // fine crosshatch chips, fixed pattern
      const chip = (x * 5 + y * 11) % 7;
      if (chip === 0) {
        g.strokeStyle = "rgba(48,44,43,0.35)";
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(px + 12, py + 22); g.lineTo(px + 20, py + 26);
        g.moveTo(px + 14, py + 26); g.lineTo(px + 18, py + 22);
        g.moveTo(px + 44, py + 8); g.lineTo(px + 50, py + 12);
        g.stroke();
      }
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Muted cream/petrol checker floor — worn illustrated tiles. */
export function floorTexture() {
  const c = canvas(256, 256);
  const g = c.getContext("2d")!;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const even = (x + y) % 2 === 0;
      g.fillStyle = even ? "#e9dcc0" : "#9db8b2";
      g.fillRect(x * 64, y * 64, 64, 64);
      // scuff + wear, deterministic
      if ((x * 5 + y * 3) % 4 === 0) {
        g.fillStyle = "rgba(60,50,40,0.12)";
        g.fillRect(x * 64 + 10, y * 64 + 22, 28, 10);
      }
      if ((x * 3 + y * 7) % 5 === 0) {
        g.fillStyle = "rgba(255,255,255,0.10)";
        g.fillRect(x * 64 + 30, y * 64 + 12, 18, 8);
      }
    }
  }
  g.fillStyle = "#6f8a84";
  for (let x = 0; x <= 4; x++) g.fillRect(x * 64 - 1, 0, 2, 256);
  for (let y = 0; y <= 4; y++) g.fillRect(0, y * 64 - 1, 256, 2);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Torn-edge band poster: MISE EN MOSH gig bill. */
export function posterTexture() {
  const c = canvas(256, 340);
  const g = c.getContext("2d")!;
  // aged paper
  g.fillStyle = "#e8dcc0";
  g.fillRect(0, 0, 256, 340);
  const grad = g.createLinearGradient(0, 0, 0, 340);
  grad.addColorStop(0, "rgba(120,80,30,0.10)");
  grad.addColorStop(1, "rgba(60,30,10,0.30)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 340);
  // header
  g.fillStyle = "#1a1008";
  g.font = "bold 20px Georgia, serif";
  g.textAlign = "center";
  g.fillText("ONE NIGHT ONLY", 128, 44);
  // main title
  g.font = "italic bold 44px Georgia, serif";
  g.fillStyle = "#8a1c10";
  g.fillText("MISE", 128, 110);
  g.fillText("EN", 128, 152);
  g.fillText("MOSH", 128, 194);
  // band rules
  g.strokeStyle = "#1a1008";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(40, 216); g.lineTo(216, 216);
  g.moveTo(40, 222); g.lineTo(216, 222);
  g.stroke();
  g.fillStyle = "#1a1008";
  g.font = "13px Georgia, serif";
  g.fillText("w/ THE BRIGADE", 128, 246);
  g.fillText("and THE INSPECTOR", 128, 264);
  g.font = "bold 16px Georgia, serif";
  g.fillText("SERVICE 7PM SHARP", 128, 300);
  g.font = "11px Georgia, serif";
  g.fillText("no walkouts · no refunds", 128, 322);
  // torn corner
  g.fillStyle = "#181410";
  g.beginPath();
  g.moveTo(256, 300); g.lineTo(256, 340); g.lineTo(216, 340);
  g.lineTo(230, 326); g.lineTo(222, 316); g.lineTo(240, 306);
  g.closePath();
  g.fill();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Painted azulejo band — cobalt and cream, two alternating tile motifs.
 *  Spain's room upgrade. Deterministic; repeats cleanly on the wall. */
export function azulejoTexture() {
  const c = canvas(512, 256);
  const g = c.getContext("2d")!;
  const CREAM = "#f2e7cd";
  const COBALT = "#2e4f8f";
  const DEEP = "#1d3566";
  g.fillStyle = CREAM;
  g.fillRect(0, 0, 512, 256);
  const T = 128; // four across, two down
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const x = tx * T;
      const y = ty * T;
      const alt = (tx + ty) % 2 === 0;
      g.strokeStyle = COBALT;
      g.lineWidth = 4;
      g.strokeRect(x + 3, y + 3, T - 6, T - 6);
      if (alt) {
        // rosette: concentric petals
        g.save();
        g.translate(x + T / 2, y + T / 2);
        g.fillStyle = COBALT;
        for (let p = 0; p < 8; p++) {
          g.rotate(Math.PI / 4);
          g.beginPath();
          g.ellipse(0, -T * 0.22, T * 0.075, T * 0.17, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.beginPath();
        g.arc(0, 0, T * 0.09, 0, Math.PI * 2);
        g.fillStyle = DEEP;
        g.fill();
        g.beginPath();
        g.arc(0, 0, T * 0.035, 0, Math.PI * 2);
        g.fillStyle = CREAM;
        g.fill();
        g.restore();
      } else {
        // corner scrolls and a central diamond
        g.strokeStyle = COBALT;
        g.lineWidth = 5;
        g.beginPath();
        g.arc(x + 18, y + 18, 16, 0, Math.PI / 2);
        g.stroke();
        g.beginPath();
        g.arc(x + T - 18, y + 18, 16, Math.PI / 2, Math.PI);
        g.stroke();
        g.beginPath();
        g.arc(x + 18, y + T - 18, 16, -Math.PI / 2, 0);
        g.stroke();
        g.beginPath();
        g.arc(x + T - 18, y + T - 18, 16, Math.PI, Math.PI * 1.5);
        g.stroke();
        g.fillStyle = COBALT;
        g.save();
        g.translate(x + T / 2, y + T / 2);
        g.rotate(Math.PI / 4);
        g.fillRect(-T * 0.17, -T * 0.17, T * 0.34, T * 0.34);
        g.restore();
        g.fillStyle = CREAM;
        g.save();
        g.translate(x + T / 2, y + T / 2);
        g.rotate(Math.PI / 4);
        g.fillRect(-T * 0.09, -T * 0.09, T * 0.18, T * 0.18);
        g.restore();
      }
      // glaze light along each tile's top edge
      g.fillStyle = "rgba(255,255,255,0.18)";
      g.fillRect(x + 3, y + 3, T - 6, 5);
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Kente cloth — narrow warp stripes crossed by weft blocks, gold dominant.
 *  West Africa's room upgrade. Deterministic. */
export function kenteTexture() {
  const c = canvas(512, 256);
  const g = c.getContext("2d")!;
  const GOLD = "#d9a441";
  const BLACK = "#241c16";
  const GREEN = "#3f6b4a";
  const RED = "#a83a2c";
  g.fillStyle = GOLD;
  g.fillRect(0, 0, 512, 256);
  // warp stripes of uneven widths
  const widths = [26, 12, 40, 18, 30, 10, 22, 36, 14, 28, 16, 34, 20, 24, 32, 16, 30, 14, 38, 20, 26];
  const colours = [BLACK, GOLD, GREEN, GOLD, RED, GOLD, BLACK, GOLD, GREEN, RED, GOLD, BLACK, GOLD, GREEN, GOLD, RED, BLACK, GOLD, GREEN, GOLD, BLACK];
  let x = 0;
  for (let i = 0; x < 512 && i < widths.length; i++) {
    g.fillStyle = colours[i % colours.length];
    g.fillRect(x, 0, widths[i], 256);
    x += widths[i];
  }
  // weft blocks: offset checker bands crossing the stripes
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    for (let bx = 0; bx < 8; bx++) {
      const on = (bx + row) % 2 === 0;
      if (!on) continue;
      g.fillStyle = row % 2 === 0 ? "rgba(36,28,22,0.75)" : "rgba(217,164,65,0.8)";
      for (let sx = 0; sx < 512; sx += 16) {
        g.fillRect(sx + 4, y + 18, 9, 28);
      }
    }
  }
  // woven texture: fine warp lines
  g.strokeStyle = "rgba(0,0,0,0.12)";
  g.lineWidth = 1;
  for (let lx = 0; lx < 512; lx += 6) {
    g.beginPath();
    g.moveTo(lx, 0);
    g.lineTo(lx, 256);
    g.stroke();
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** One indigo noren panel: woven bands, a white mon, a hem stripe.
 *  Japan's room upgrade; three panels hang in the doorway. */
export function norenTexture() {
  const c = canvas(192, 384);
  const g = c.getContext("2d")!;
  const INDIGO = "#26324e";
  g.fillStyle = INDIGO;
  g.fillRect(0, 0, 192, 384);
  // woven weft bands
  for (let y = 0; y < 384; y += 16) {
    g.fillStyle = y % 32 === 0 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.08)";
    g.fillRect(0, y, 192, 8);
  }
  // white mon: ring + crossed whisk, the house crest in cloth
  g.strokeStyle = "#efe9d8";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(96, 150, 46, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 4;
  for (const rot of [-0.5, 0.5]) {
    g.save();
    g.translate(96, 150);
    g.rotate(rot);
    g.beginPath();
    g.moveTo(0, -30);
    g.lineTo(0, 30);
    g.stroke();
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(-14, i * 12);
      g.quadraticCurveTo(0, i * 12 + 8, 14, i * 12);
      g.stroke();
    }
    g.restore();
  }
  // hem stripe
  g.fillStyle = "#efe9d8";
  g.fillRect(0, 348, 192, 10);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
