import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/** Packet D1: procedural room textures for the Living Pass environment.
 *  Every pattern is deterministic arithmetic — same room every load, no
 *  Math.random anywhere. All textures are neutral-tinted so the venue
 *  progression can multiply its own colour over them. */

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** deterministic 0..1 hash from two ints — stable across runs and machines */
function h2(i: number, k: number) {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function finish(c: HTMLCanvasElement, repeat = true) {
  const t = new CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Aged plaster for the dining walls above the dado: a warm neutral base
 *  with tonal blotches, faint vertical streaking from twenty years of
 *  nicotine and damp, and a very faint damask diamond repeat — the ghost of
 *  the grand room underneath. Kept light so venue tints multiply cleanly. */
export function plasterTexture() {
  const c = canvas(256, 256);
  const g = c.getContext("2d")!;
  g.fillStyle = "#d3c6b0";
  g.fillRect(0, 0, 256, 256);
  // broad tonal blotches, low contrast
  for (let i = 0; i < 14; i++) {
    const x = h2(i, 1) * 256;
    const y = h2(i, 2) * 256;
    const r = 22 + h2(i, 3) * 42;
    const dark = h2(i, 4) > 0.45;
    const grd = g.createRadialGradient(x, y, 2, x, y, r);
    grd.addColorStop(0, dark ? "rgba(96,78,58,0.10)" : "rgba(255,246,228,0.09)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
  }
  // faint vertical streaking — damp running down from the cornice
  for (let i = 0; i < 9; i++) {
    const x = h2(i, 7) * 256;
    const w = 3 + h2(i, 8) * 9;
    const len = 60 + h2(i, 9) * 170;
    const grd = g.createLinearGradient(x, 0, x + w, 0);
    grd.addColorStop(0, "rgba(88,70,52,0)");
    grd.addColorStop(0.5, `rgba(88,70,52,${0.05 + h2(i, 10) * 0.05})`);
    grd.addColorStop(1, "rgba(88,70,52,0)");
    g.fillStyle = grd;
    g.fillRect(x, h2(i, 11) * 40, w, len);
  }
  // damask ghost: a diamond lattice of small symmetric sprigs, very low
  // contrast — reads as a sheen difference rather than a print
  g.strokeStyle = "rgba(120,98,72,0.065)";
  g.lineWidth = 1.1;
  for (let ry = 0; ry < 4; ry++) {
    for (let rx = 0; rx < 4; rx++) {
      const cx = rx * 64 + (ry % 2) * 32;
      const cy = ry * 64;
      g.save();
      g.translate(cx, cy);
      // sprig: four petals around a dot
      for (let p = 0; p < 4; p++) {
        g.save();
        g.rotate((p * Math.PI) / 2);
        g.beginPath();
        g.ellipse(0, -13, 3.6, 9.5, 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, 2.5, 0, Math.PI * 2);
      g.stroke();
      // diamond lattice points
      g.beginPath();
      g.moveTo(0, -30); g.lineTo(30, 0); g.lineTo(0, 30); g.lineTo(-30, 0);
      g.closePath();
      g.strokeStyle = "rgba(120,98,72,0.032)";
      g.stroke();
      g.strokeStyle = "rgba(120,98,72,0.065)";
      g.restore();
    }
  }
  return finish(c);
}

/** Dark plank floor: boards running along x with grain streaks, plank gaps,
 *  the occasional knot, and lighter worn traffic lanes where twenty years
 *  of service has rubbed the finish off. Neutral brown for venue tinting. */
export function woodFloorTexture() {
  const c = canvas(512, 512);
  const g = c.getContext("2d")!;
  const ROWS = 6;
  const rh = 512 / ROWS;
  for (let row = 0; row < ROWS; row++) {
    // each board its own brown, split into uneven lengths along x
    let x = -Math.floor(h2(row, 3) * 120);
    let seg = 0;
    while (x < 512) {
      const len = 150 + h2(row * 31 + seg, 5) * 190;
      const tone = 0.82 + h2(row * 31 + seg, 6) * 0.36;
      const rC = Math.floor(122 * tone);
      const gC = Math.floor(90 * tone);
      const bC = Math.floor(62 * tone);
      g.fillStyle = `rgb(${rC},${gC},${bC})`;
      g.fillRect(x, row * rh, len, rh);
      // grain: a few wavy horizontal streaks per length
      for (let s = 0; s < 5; s++) {
        const gy = row * rh + h2(row * 31 + seg, 10 + s) * rh;
        g.strokeStyle = `rgba(40,24,14,${0.10 + h2(seg, s + 20) * 0.10})`;
        g.lineWidth = 0.8 + h2(seg, s + 30) * 0.9;
        g.beginPath();
        g.moveTo(x, gy);
        for (let px = 0; px <= len; px += 24) {
          g.lineTo(x + px, gy + Math.sin(px * 0.09 + s * 2.1 + row) * 1.6);
        }
        g.stroke();
      }
      // occasional knot: concentric rings, dark centre
      if (h2(row * 31 + seg, 40) > 0.62) {
        const kx = x + len * (0.3 + h2(seg, 41) * 0.4);
        const ky = row * rh + rh * (0.3 + h2(seg, 42) * 0.4);
        for (let ring = 3; ring > 0; ring--) {
          g.strokeStyle = `rgba(38,22,12,${0.28 - ring * 0.06})`;
          g.lineWidth = 1.1;
          g.beginPath();
          g.ellipse(kx, ky, ring * 4.5, ring * 2.8, 0, 0, Math.PI * 2);
          g.stroke();
        }
        g.fillStyle = "rgba(30,17,9,0.5)";
        g.beginPath();
        g.ellipse(kx, ky, 2.2, 1.4, 0, 0, Math.PI * 2);
        g.fill();
      }
      // butt joint between board lengths
      g.fillStyle = "rgba(24,14,8,0.75)";
      g.fillRect(x + len - 1, row * rh, 2, rh);
      x += len;
      seg++;
    }
    // plank gap along the row boundary
    g.fillStyle = "rgba(20,12,7,0.85)";
    g.fillRect(0, row * rh - 1, 512, 2.5);
  }
  // worn traffic lanes: two soft lighter bands lengthwise where feet cross
  for (const bandY of [0.3, 0.72]) {
    const grd = g.createLinearGradient(0, bandY * 512 - 60, 0, bandY * 512 + 60);
    grd.addColorStop(0, "rgba(255,235,200,0)");
    grd.addColorStop(0.5, "rgba(255,235,200,0.07)");
    grd.addColorStop(1, "rgba(255,235,200,0)");
    g.fillStyle = grd;
    g.fillRect(0, bandY * 512 - 60, 512, 120);
  }
  const t = finish(c);
  t.anisotropy = 4;
  return t;
}

/** Night rain glass: a deep blue-black pane, vertical rain streaks of
 *  varying length and opacity, a few brighter rivulets, and a faint cool
 *  streetlight glow falling off from the top. */
export function rainGlassTexture() {
  const c = canvas(256, 512);
  const g = c.getContext("2d")!;
  // base: near-black blue, cooling toward the top where the streetlight sits
  const base = g.createLinearGradient(0, 0, 0, 512);
  base.addColorStop(0, "#1d2c42");
  base.addColorStop(0.35, "#121d2e");
  base.addColorStop(1, "#0a101c");
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 512);
  // cool glow bleeding down from the top — the streetlamp across the road
  const glow = g.createRadialGradient(128, -40, 10, 128, -40, 300);
  glow.addColorStop(0, "rgba(150,180,220,0.34)");
  glow.addColorStop(1, "rgba(150,180,220,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 256, 512);
  // one warm smear low and off-centre: a distant lit window/sign
  const warm = g.createRadialGradient(60, 420, 4, 60, 420, 90);
  warm.addColorStop(0, "rgba(220,150,80,0.16)");
  warm.addColorStop(1, "rgba(220,150,80,0)");
  g.fillStyle = warm;
  g.fillRect(0, 0, 256, 512);
  // rain streaks: thin vertical runs of varying length and opacity
  for (let i = 0; i < 46; i++) {
    const x = h2(i, 1) * 256;
    const y0 = h2(i, 2) * 512;
    const len = 30 + h2(i, 3) * 200;
    const w = 0.7 + h2(i, 4) * 1.4;
    const a = 0.05 + h2(i, 5) * 0.12;
    const grd = g.createLinearGradient(0, y0, 0, y0 + len);
    grd.addColorStop(0, "rgba(180,205,235,0)");
    grd.addColorStop(0.25, `rgba(180,205,235,${a})`);
    grd.addColorStop(0.8, `rgba(180,205,235,${a * 0.8})`);
    grd.addColorStop(1, "rgba(180,205,235,0)");
    g.fillStyle = grd;
    // a slight deterministic wobble, rain never runs true
    const wob = (h2(i, 6) - 0.5) * 6;
    g.fillRect(x + wob * 0.3, y0, w, len);
  }
  // a few brighter rivulets with a lit head-drop
  for (let i = 0; i < 7; i++) {
    const x = 20 + h2(i, 11) * 216;
    const y0 = h2(i, 12) * 300;
    const len = 120 + h2(i, 13) * 260;
    const grd = g.createLinearGradient(0, y0, 0, y0 + len);
    grd.addColorStop(0, "rgba(215,232,250,0)");
    grd.addColorStop(0.12, "rgba(215,232,250,0.30)");
    grd.addColorStop(0.85, "rgba(215,232,250,0.10)");
    grd.addColorStop(1, "rgba(215,232,250,0)");
    g.fillStyle = grd;
    g.fillRect(x, y0, 1.6, len);
    // bead at the head of the run
    g.fillStyle = "rgba(220,236,252,0.5)";
    g.beginPath();
    g.arc(x + 0.8, y0 + len * 0.12, 1.8, 0, Math.PI * 2);
    g.fill();
  }
  const t = finish(c, false);
  t.anisotropy = 4;
  return t;
}

/** Metro tile v2: the same cream staggered bond as the frozen build's
 *  tileTexture(), but with recessed grout shadowing, wider per-tile tonal
 *  variance, occasional hairline cracks and a glazed sheen. LP only — the
 *  frozen build keeps v1 byte-identical. */
export function tileTextureV2() {
  const c = canvas(256, 256);
  const g = c.getContext("2d")!;
  const tw = 64;
  const th = 32;
  g.fillStyle = "#6f8783"; // deeper grout — the recess reads before the tile does
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) {
    const off = (y % 2) * (tw / 2);
    for (let x = -1; x < 5; x++) {
      const px = x * tw + off;
      const py = y * th;
      // wider tonal variance than v1: five body tones instead of three
      const warm = (x * 7 + y * 13) % 5;
      g.fillStyle =
        warm === 0 ? "#f8ecd2" :
        warm === 1 ? "#f1e2c0" :
        warm === 2 ? "#fbf0d8" :
        warm === 3 ? "#eddcba" :
        "#f5e9cc";
      g.fillRect(px + 1.5, py + 1.5, tw - 3, th - 3);
      // recess shadow: grout throws shade on the tile's bottom/right lip
      g.fillStyle = "rgba(48,52,50,0.30)";
      g.fillRect(px + 1.5, py + th - 4.5, tw - 3, 3);
      g.fillRect(px + tw - 4.5, py + 1.5, 3, th - 3);
      // bevel light on the top/left lip
      g.fillStyle = "rgba(255,255,255,0.32)";
      g.fillRect(px + 1.5, py + 1.5, tw - 3, 2.5);
      g.fillRect(px + 1.5, py + 1.5, 2.5, th - 3);
      // glaze sheen: a soft diagonal band across some tiles
      if ((x * 3 + y * 5) % 4 === 0) {
        const sheen = g.createLinearGradient(px, py + th, px + tw, py);
        sheen.addColorStop(0.35, "rgba(255,255,255,0)");
        sheen.addColorStop(0.5, "rgba(255,255,255,0.13)");
        sheen.addColorStop(0.65, "rgba(255,255,255,0)");
        g.fillStyle = sheen;
        g.fillRect(px + 1.5, py + 1.5, tw - 3, th - 3);
      }
      // hairline crack on occasional tiles — a dark meandering seam
      if ((x * 11 + y * 7) % 9 === 0) {
        g.strokeStyle = "rgba(42,38,36,0.55)";
        g.lineWidth = 0.7;
        g.beginPath();
        const cx0 = px + 8 + ((x * 5 + y * 3) % 4) * 10;
        g.moveTo(cx0, py + 2);
        g.lineTo(cx0 + 6, py + 10);
        g.lineTo(cx0 + 2, py + 18);
        g.lineTo(cx0 + 9, py + 30);
        g.stroke();
      }
      // the v1 crosshatch chips survive, slightly quieter
      const chip = (x * 5 + y * 11) % 7;
      if (chip === 0) {
        g.strokeStyle = "rgba(48,44,43,0.28)";
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(px + 12, py + 22); g.lineTo(px + 20, py + 26);
        g.moveTo(px + 14, py + 26); g.lineTo(px + 18, py + 22);
        g.moveTo(px + 44, py + 8); g.lineTo(px + 50, py + 12);
        g.stroke();
      }
    }
  }
  return finish(c);
}

/* ------------------------------------------------------------------ */
/* Wear overlay alphas — transparent planes read these as alphaMap+map */
/* ------------------------------------------------------------------ */

function wearCanvas(
  w: number,
  hgt: number,
  paint: (g: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const c = canvas(w, hgt);
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, w, hgt);
  paint(g, w, hgt);
  return finish(c, false);
}

/** Grime at a wall base: dark at the floor line, blotchy, gone within half
 *  a metre. The plane stands upright; v=0 is the bottom of the strip. */
export function grimeTexture() {
  return wearCanvas(256, 128, (g) => {
    const grad = g.createLinearGradient(0, 128, 0, 0);
    grad.addColorStop(0, "rgba(26,18,12,0.62)");
    grad.addColorStop(0.45, "rgba(26,18,12,0.30)");
    grad.addColorStop(1, "rgba(26,18,12,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 128);
    // blotchy unevenness so the line isn't a straight gradient
    for (let i = 0; i < 12; i++) {
      const x = h2(i, 1) * 256;
      const y = 128 - h2(i, 2) * 66;
      const r = 8 + h2(i, 3) * 22;
      const grd = g.createRadialGradient(x, y, 1, x, y, r);
      grd.addColorStop(0, `rgba(22,15,10,${0.10 + h2(i, 4) * 0.16})`);
      grd.addColorStop(1, "rgba(22,15,10,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 128);
    }
    // mop streaks: horizontal smears near the bottom
    for (let i = 0; i < 5; i++) {
      const y = 100 + i * 5 + h2(i, 9) * 4;
      g.fillStyle = `rgba(30,22,15,${0.08 + h2(i, 10) * 0.08})`;
      g.fillRect(h2(i, 11) * 60, y, 90 + h2(i, 12) * 110, 3);
    }
  });
}

/** A traffic lane worn into the floor: darker in the centre of the path,
 *  feathered at the edges, faintly directional. Read with the plane flat. */
export function trafficTexture() {
  return wearCanvas(256, 256, (g) => {
    // centre-dark, edge-feathered across the width (x), even along length (y)
    const grad = g.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, "rgba(20,14,10,0)");
    grad.addColorStop(0.22, "rgba(20,14,10,0.26)");
    grad.addColorStop(0.5, "rgba(20,14,10,0.4)");
    grad.addColorStop(0.78, "rgba(20,14,10,0.26)");
    grad.addColorStop(1, "rgba(20,14,10,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    // lengthwise fade so lanes can end without a hard edge
    const ends = g.createLinearGradient(0, 0, 0, 256);
    ends.addColorStop(0, "rgba(0,0,0,1)");
    ends.addColorStop(0.12, "rgba(0,0,0,0)");
    ends.addColorStop(0.88, "rgba(0,0,0,0)");
    ends.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = ends;
    g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = "source-over";
    // scuffed patches inside the lane
    for (let i = 0; i < 10; i++) {
      const x = 60 + h2(i, 5) * 136;
      const y = h2(i, 6) * 256;
      const grd = g.createRadialGradient(x, y, 1, x, y, 12 + h2(i, 7) * 18);
      grd.addColorStop(0, `rgba(16,11,8,${0.08 + h2(i, 8) * 0.1})`);
      grd.addColorStop(1, "rgba(16,11,8,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
    }
  });
}

/** Smoke/heat bloom above a cooking line: vertical brown-dark columns that
 *  rise and dissolve. alphaMap-only usage; colour comes from the material. */
export function smokeTexture() {
  return wearCanvas(256, 256, (g) => {
    for (let i = 0; i < 6; i++) {
      const x = 30 + h2(i, 1) * 196;
      const w = 22 + h2(i, 2) * 40;
      const y0 = 256;
      const len = 120 + h2(i, 3) * 130;
      const grd = g.createLinearGradient(0, y0, 0, y0 - len);
      const a = 0.14 + h2(i, 4) * 0.12;
      grd.addColorStop(0, `rgba(38,24,14,${a})`);
      grd.addColorStop(0.6, `rgba(38,24,14,${a * 0.55})`);
      grd.addColorStop(1, "rgba(38,24,14,0)");
      g.fillStyle = grd;
      // slight lean, hot air never rises straight in a kitchen
      g.save();
      g.translate(x, 0);
      g.transform(1, 0, (h2(i, 5) - 0.5) * 0.2, 1, 0, 0);
      g.fillRect(-w / 2, y0 - len, w, len);
      g.restore();
    }
    // soot blotches at the base
    for (let i = 0; i < 8; i++) {
      const x = h2(i, 7) * 256;
      const y = 256 - h2(i, 8) * 60;
      const grd = g.createRadialGradient(x, y, 1, x, y, 14 + h2(i, 9) * 24);
      grd.addColorStop(0, `rgba(30,19,11,${0.10 + h2(i, 10) * 0.12})`);
      grd.addColorStop(1, "rgba(30,19,11,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
    }
  });
}

/** Small splatter spots near a station: a loose cluster of drips. */
export function splatterTexture() {
  return wearCanvas(128, 128, (g) => {
    for (let i = 0; i < 16; i++) {
      const ang = h2(i, 1) * Math.PI * 2;
      const dist = h2(i, 2) * 48;
      const x = 64 + Math.cos(ang) * dist;
      const y = 64 + Math.sin(ang) * dist;
      const r = 1 + h2(i, 3) * (i < 4 ? 7 : 3.2);
      const a = 0.16 + h2(i, 4) * 0.22;
      g.fillStyle = `rgba(46,26,12,${a})`;
      g.beginPath();
      g.ellipse(x, y, r, r * (0.7 + h2(i, 5) * 0.5), ang, 0, Math.PI * 2);
      g.fill();
      // a drip tail on the bigger blobs
      if (i < 4) {
        g.strokeStyle = `rgba(46,26,12,${a * 0.7})`;
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(ang) * r * 3, y + Math.sin(ang) * r * 3);
        g.stroke();
      }
    }
  });
}

/* ------------------------------------------------------------------ */
/* Packet D2 light/decal alphas                                        */
/* ------------------------------------------------------------------ */

/** Soft round pool of light: white core, long feathered edge. Used as a
 *  coloured additive decal — the texture carries falloff, the material
 *  carries warmth and intensity. */
export function radialGlowTexture() {
  return wearCanvas(128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 3, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,255,255,0.78)");
    grd.addColorStop(0.34, "rgba(255,255,255,0.52)");
    grd.addColorStop(0.62, "rgba(255,255,255,0.24)");
    grd.addColorStop(0.84, "rgba(255,255,255,0.08)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
  });
}

/** Directional spill for window light: dense at one end, gone at the
 *  other, feathered across its width so the decal never reads as a card. */
export function spillTexture() {
  return wearCanvas(128, 256, (g) => {
    // canvas top is the wall end; the flat quad is yawed so that end sits
    // against the wall and the long fade walks into the room
    const along = g.createLinearGradient(0, 0, 0, 256);
    along.addColorStop(0, "rgba(255,255,255,0.48)");
    along.addColorStop(0.32, "rgba(255,255,255,0.22)");
    along.addColorStop(0.78, "rgba(255,255,255,0.045)");
    along.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = along;
    g.fillRect(0, 0, 128, 256);
    const across = g.createLinearGradient(0, 0, 128, 0);
    across.addColorStop(0, "rgba(0,0,0,1)");
    across.addColorStop(0.16, "rgba(0,0,0,0)");
    across.addColorStop(0.84, "rgba(0,0,0,0)");
    across.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = across;
    g.fillRect(0, 0, 128, 256);
    g.globalCompositeOperation = "source-over";
  });
}

/** Contact shade: a black radial blob with most of its mass in the middle
 *  third. Geometry scaling turns it into ellipses for pedestals, counters
 *  and planters without needing per-shape textures. */
export function contactShadowTexture() {
  return wearCanvas(128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grd.addColorStop(0, "rgba(0,0,0,0.58)");
    grd.addColorStop(0.42, "rgba(0,0,0,0.34)");
    grd.addColorStop(0.78, "rgba(0,0,0,0.09)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
  });
}

/** Sparse animated rain: separate from the baked pane so the streaks can
 *  scroll without smearing the street glow underneath. Transparent except
 *  for thin broken vertical runs; tiled vertically in use. */
export function rainDripsTexture() {
  const c = canvas(128, 256);
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 128, 256);
  for (let i = 0; i < 30; i++) {
    const x = h2(i, 21) * 128;
    const y = h2(i, 22) * 256;
    const len = 22 + h2(i, 23) * 105;
    const w = 0.55 + h2(i, 24) * 1.0;
    const a = 0.12 + h2(i, 25) * 0.24;
    const grd = g.createLinearGradient(0, y, 0, y + len);
    grd.addColorStop(0, "rgba(210,228,246,0)");
    grd.addColorStop(0.2, `rgba(210,228,246,${a})`);
    grd.addColorStop(0.72, `rgba(210,228,246,${a * 0.62})`);
    grd.addColorStop(1, "rgba(210,228,246,0)");
    g.fillStyle = grd;
    // deterministic lean and breaks: rain on glass is never a ruled line
    const lean = (h2(i, 26) - 0.5) * 5;
    g.save();
    g.translate(x, 0);
    g.transform(1, 0, lean / Math.max(1, len), 1, 0, 0);
    g.fillRect(0, y, w, len * (0.55 + h2(i, 27) * 0.45));
    g.restore();
    if (h2(i, 28) > 0.55) {
      g.fillStyle = `rgba(224,238,252,${a * 0.7})`;
      g.beginPath();
      g.arc(x + w * 0.5, y + len * 0.18, 1.1 + h2(i, 29), 0, Math.PI * 2);
      g.fill();
    }
  }
  return finish(c);
}

/** A passing car outside: a narrow horizontal smear, warm in the headlamp
 *  core with cool blue shoulders. Alpha fades at both ends so the moving
 *  plane reads as weather and glass, never as a UI bar. */
export function headlightSweepTexture() {
  return wearCanvas(256, 64, (g) => {
    const core = g.createRadialGradient(128, 32, 2, 128, 32, 118);
    core.addColorStop(0, "rgba(255,230,184,0.66)");
    core.addColorStop(0.35, "rgba(255,196,120,0.30)");
    core.addColorStop(0.72, "rgba(128,164,210,0.10)");
    core.addColorStop(1, "rgba(128,164,210,0)");
    g.fillStyle = core;
    g.fillRect(0, 0, 256, 64);
    // clamp the vertical silhouette: a thin ribbon through the panes
    const vertical = g.createLinearGradient(0, 0, 0, 64);
    vertical.addColorStop(0, "rgba(0,0,0,1)");
    vertical.addColorStop(0.24, "rgba(0,0,0,0)");
    vertical.addColorStop(0.76, "rgba(0,0,0,0)");
    vertical.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = vertical;
    g.fillRect(0, 0, 256, 64);
    g.globalCompositeOperation = "source-over";
  });
}

/* ------------------------------------------------------------------ */
/* Framed prints for the dining wall                                   */
/* ------------------------------------------------------------------ */

/** A framed menu card from the grand year — cream card, ink rules, a dish
 *  list in copperplate-ish serif. */
export function menuPrintTexture() {
  const c = canvas(192, 256);
  const g = c.getContext("2d")!;
  g.fillStyle = "#efe3c6";
  g.fillRect(0, 0, 192, 256);
  g.strokeStyle = "#5a4630";
  g.lineWidth = 2;
  g.strokeRect(10, 10, 172, 236);
  g.lineWidth = 0.8;
  g.strokeRect(15, 15, 162, 226);
  g.fillStyle = "#3a2c1c";
  g.textAlign = "center";
  g.font = "italic bold 21px Georgia, serif";
  g.fillText("MISE EN MOSH", 96, 48);
  g.font = "11px Georgia, serif";
  g.fillText("~ est. twenty years grand ~", 96, 66);
  const lines = ["consommé de gibier", "bar rayée, fenouil", "agneau, jus lié", "wellington pour deux", "pudding diplomate"];
  g.font = "italic 13px Georgia, serif";
  lines.forEach((l, i) => g.fillText(l, 96, 104 + i * 24));
  g.strokeStyle = "rgba(58,44,28,0.6)";
  g.beginPath();
  g.moveTo(46, 82); g.lineTo(146, 82);
  g.moveTo(46, 232); g.lineTo(146, 232);
  g.stroke();
  return finish(c, false);
}

/** The burned-out review: a yellowed clipping, scorched edges, one cruel
 *  pull-quote still legible. Framed anyway — that is the joke. */
export function reviewPrintTexture() {
  const c = canvas(192, 256);
  const g = c.getContext("2d")!;
  g.fillStyle = "#e2cf9f";
  g.fillRect(0, 0, 192, 256);
  // scorch: darkened irregular edges
  const scorch = g.createRadialGradient(96, 128, 60, 96, 128, 170);
  scorch.addColorStop(0, "rgba(60,30,8,0)");
  scorch.addColorStop(0.8, "rgba(60,30,8,0.35)");
  scorch.addColorStop(1, "rgba(30,14,4,0.85)");
  g.fillStyle = scorch;
  g.fillRect(0, 0, 192, 256);
  g.fillStyle = "#2e2014";
  g.textAlign = "center";
  g.font = "bold 15px Georgia, serif";
  g.fillText("THE TABLE VISITOR", 96, 40);
  g.font = "italic 13px Georgia, serif";
  g.fillText('"a room trading on', 96, 84);
  g.fillText('yesterday\'s grandeur —', 96, 102);
  g.fillText('the sauce arrives', 96, 120);
  g.fillText('separated, like the', 96, 138);
  g.fillText('kitchen\'s ambitions"', 96, 156);
  // half a star, inked and then crossed
  g.font = "20px Georgia, serif";
  g.fillText("★☆☆☆☆", 96, 196);
  g.strokeStyle = "rgba(120,30,16,0.75)";
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(48, 190); g.lineTo(148, 200);
  g.stroke();
  g.font = "9px Georgia, serif";
  g.fillStyle = "rgba(46,32,20,0.7)";
  g.fillText("— clipping kept by staff, obviously", 96, 236);
  return finish(c, false);
}

/** The staff photo that never was a photo: an abstract row of toques and
 *  shoulders, inked like a lino of the opening-night brigade. */
export function staffPrintTexture() {
  const c = canvas(256, 192);
  const g = c.getContext("2d")!;
  g.fillStyle = "#e8dcc2";
  g.fillRect(0, 0, 256, 192);
  g.fillStyle = "#26201a";
  // five shoulder-and-toque silhouettes in a row, slightly uneven
  const people = [
    { x: 34, h: 58, w: 20 },
    { x: 82, h: 70, w: 24 },
    { x: 130, h: 64, w: 21 },
    { x: 178, h: 74, w: 25 },
    { x: 224, h: 60, w: 19 },
  ];
  for (const p of people) {
    // shoulders
    g.beginPath();
    g.ellipse(p.x, 192, p.w, p.h * 0.55, 0, Math.PI, 0);
    g.fill();
    // head
    g.beginPath();
    g.arc(p.x, 192 - p.h * 0.62, p.w * 0.34, 0, Math.PI * 2);
    g.fill();
    // toque: tall white hat left UNFILLED — the paper shows through, the one
    // bright shape in each figure
    g.fillStyle = "#e8dcc2";
    g.fillRect(p.x - p.w * 0.26, 192 - p.h * 0.62 - p.w * 0.72, p.w * 0.52, p.w * 0.62);
    g.strokeStyle = "#26201a";
    g.lineWidth = 1.6;
    g.strokeRect(p.x - p.w * 0.26, 192 - p.h * 0.62 - p.w * 0.72, p.w * 0.52, p.w * 0.62);
    g.fillStyle = "#26201a";
  }
  g.textAlign = "center";
  g.font = "italic 11px Georgia, serif";
  g.fillText("opening night brigade", 128, 24);
  return finish(c, false);
}
