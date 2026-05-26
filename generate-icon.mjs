import { Jimp } from 'jimp';

const S = 1024;
const half = S / 2;

// ── Color helpers ─────────────────────────────────────────────────────────────
function rgba(r, g, b, a = 255) {
  return (((r & 0xff) * 16777216) + ((g & 0xff) * 65536) + ((b & 0xff) * 256) + (a & 0xff)) >>> 0;
}
function lerp(a, b, t) { return Math.round(a + (b - a) * Math.min(1, Math.max(0, t))); }
function lerpColor(c1, c2, t) {
  return rgba(
    lerp((c1 >>> 24) & 0xff, (c2 >>> 24) & 0xff, t),
    lerp((c1 >>> 16) & 0xff, (c2 >>> 16) & 0xff, t),
    lerp((c1 >>> 8)  & 0xff, (c2 >>> 8)  & 0xff, t),
  );
}

// Additive blend a color onto pixel (simulate glow)
function addBlend(img, x, y, r, g, b, alpha) {
  if (x < 0 || x >= S || y < 0 || y >= S) return;
  const c = img.getPixelColor(x, y);
  const cr = (c >>> 24) & 0xff, cg = (c >>> 16) & 0xff, cb = (c >>> 8) & 0xff;
  img.setPixelColor(rgba(
    Math.min(255, cr + Math.round(r * alpha)),
    Math.min(255, cg + Math.round(g * alpha)),
    Math.min(255, cb + Math.round(b * alpha)),
  ), x, y);
}

// ── Draw primitives ───────────────────────────────────────────────────────────
function fillCircle(img, cx, cy, r, color) {
  const r2 = r * r;
  for (let y = Math.max(0, cy - r); y <= Math.min(S - 1, cy + r); y++)
    for (let x = Math.max(0, cx - r); x <= Math.min(S - 1, cx + r); x++)
      if ((x-cx)**2 + (y-cy)**2 <= r2) img.setPixelColor(color, x, y);
}

function glowCircle(img, cx, cy, r, gr, gg, gb, strength) {
  const maxR = r * 2.2;
  for (let y = Math.max(0, cy - maxR); y <= Math.min(S-1, cy + maxR); y++) {
    for (let x = Math.max(0, cx - maxR); x <= Math.min(S-1, cx + maxR); x++) {
      const d = Math.sqrt((x-cx)**2 + (y-cy)**2);
      if (d > maxR) continue;
      const t = Math.max(0, 1 - d / maxR);
      addBlend(img, x, y, gr, gg, gb, t * t * strength);
    }
  }
}

function fillRRect(img, x, y, w, h, r, color) {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      if (px < 0 || py < 0 || px >= S || py >= S) continue;
      const iL = px < x + r, iR = px > x + w - 1 - r;
      const iT = py < y + r, iB = py > y + h - 1 - r;
      if (iL && iT && (px-x-r)**2+(py-y-r)**2 > r*r) continue;
      if (iR && iT && (px-x-w+1+r)**2+(py-y-r)**2 > r*r) continue;
      if (iL && iB && (px-x-r)**2+(py-y-h+1+r)**2 > r*r) continue;
      if (iR && iB && (px-x-w+1+r)**2+(py-y-h+1+r)**2 > r*r) continue;
      img.setPixelColor(color, px, py);
    }
  }
}

function fillEllipse(img, cx, cy, rx, ry, color) {
  for (let y = cy - ry; y <= cy + ry; y++)
    for (let x = cx - rx; x <= cx + rx; x++)
      if ((x-cx)**2/rx**2 + (y-cy)**2/ry**2 <= 1 && x>=0 && y>=0 && x<S && y<S)
        img.setPixelColor(color, x, y);
}

// Draw a thick line via filled circles along it
function thickLine(img, x1, y1, x2, y2, r, color) {
  const dx = x2-x1, dy = y2-y1, len = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(len));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    fillCircle(img, Math.round(x1+dx*t), Math.round(y1+dy*t), r, color);
  }
}

// ── Spline interpolation (Catmull-Rom) ───────────────────────────────────────
function catmullRom(p0, p1, p2, p3, t) {
  return 0.5 * (
    (2*p1) +
    (-p0 + p2) * t +
    (2*p0 - 5*p1 + 4*p2 - p3) * t*t +
    (-p0 + 3*p1 - 3*p2 + p3) * t*t*t
  );
}
function splinePoints(ctrl, steps = 12) {
  const pts = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i-1)];
    const p1 = ctrl[i], p2 = ctrl[i+1];
    const p3 = ctrl[Math.min(ctrl.length-1, i+2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      pts.push([
        catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        catmullRom(p0[1], p1[1], p2[1], p3[1], t),
      ]);
    }
  }
  pts.push(ctrl[ctrl.length - 1]);
  return pts;
}

// ── Main icon generator ───────────────────────────────────────────────────────
async function generate(outPath) {
  const img = new Jimp({ width: S, height: S, color: rgba(8, 14, 8) });

  // ── 1. Background radial gradient ──
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x - half) / half, dy = (y - half) / half;
      const d = Math.min(1, Math.sqrt(dx*dx + dy*dy));
      const c = lerpColor(rgba(18, 35, 18), rgba(4, 8, 4), d * d);
      img.setPixelColor(c, x, y);
    }
  }

  // ── 2. Subtle grid lines ──
  const GRID = 52;
  for (let y = 0; y < S; y += GRID)
    for (let x = 0; x < S; x++)
      addBlend(img, x, y, 0, 60, 0, 0.18);
  for (let x = 0; x < S; x += GRID)
    for (let y = 0; y < S; y++)
      addBlend(img, x, y, 0, 60, 0, 0.18);

  // ── 3. Apple (upper-right area) ──
  const ax = 680, ay = 310, ar = 95;
  // Outer glow
  glowCircle(img, ax, ay, ar, 255, 60, 60, 0.9);
  // Shadow
  fillCircle(img, ax+8, ay+10, ar, rgba(100, 10, 10));
  // Body
  fillCircle(img, ax, ay, ar, rgba(220, 38, 38));
  // Inner gradient (lighter top-left → darker bottom-right)
  for (let y = ay-ar; y <= ay+ar; y++) {
    for (let x = ax-ar; x <= ax+ar; x++) {
      const d2 = (x-ax)**2 + (y-ay)**2;
      if (d2 > ar*ar) continue;
      const t = ((x - ax + ar) / (ar*2) * 0.4 + (ay - y + ar) / (ar*2) * 0.6);
      addBlend(img, x, y, 80, 0, 0, t * 0.5);
    }
  }
  // Shine
  fillEllipse(img, ax-28, ay-32, 28, 20, rgba(255, 160, 160));
  fillEllipse(img, ax-20, ay-24, 14, 10, rgba(255, 220, 220));
  // Leaf
  fillEllipse(img, ax+8, ay-ar-8, 18, 10, rgba(34, 197, 94));
  fillEllipse(img, ax-8, ay-ar-12, 12, 7, rgba(22, 163, 74));
  // Stem
  thickLine(img, ax, ay-ar, ax+4, ay-ar-22, 5, rgba(100, 60, 20));

  // ── 4. Snake path control points (tail → head, curling toward apple) ──
  const ctrl = [
    [80,  920],  // tail (bottom-left)
    [180, 820],
    [340, 780],
    [480, 730],
    [560, 620],
    [580, 490],
    [530, 380],
    [460, 310],  // coiling toward apple
    [520, 250],
    [620, 230],  // near apple top
    [720, 270],  // head (right of apple, looking left toward it)
    [760, 340],
  ];
  const pts = splinePoints(ctrl, 16);
  const N = pts.length;

  // Body radius: grows from tail to head
  const tailR = 28, headR = 62;

  // Draw shadow pass
  for (let i = 0; i < N - 1; i++) {
    const t = i / (N - 1);
    const r = Math.round(tailR + (headR - tailR) * t);
    fillCircle(img, Math.round(pts[i][0]) + 7, Math.round(pts[i][1]) + 9, r, rgba(0, 18, 0));
  }

  // Draw body glow pass
  for (let i = 0; i < N - 1; i++) {
    const t = i / (N - 1);
    const r = Math.round(tailR + (headR - tailR) * t);
    glowCircle(img, Math.round(pts[i][0]), Math.round(pts[i][1]), r, 34, 197, 94, 0.35);
  }

  // Draw body main pass (dark side → main green)
  for (let i = 0; i < N - 1; i++) {
    const t = i / (N - 1);
    const r = Math.round(tailR + (headR - tailR) * t);
    const cx = Math.round(pts[i][0]), cy = Math.round(pts[i][1]);
    // Main body
    fillCircle(img, cx, cy, r, rgba(22, 163, 74));
    // Top highlight band
    for (let y = cy - r; y <= cy; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        const d2 = (x-cx)**2 + (y-cy)**2;
        if (d2 > r*r) continue;
        const ht = 1 - Math.sqrt(d2) / r;
        addBlend(img, x, y, 50, 100, 30, ht * 0.55);
      }
    }
    // Scale dots (subtle)
    if (i % 4 === 0 && r > 35) {
      const dotR = Math.max(3, Math.round(r * 0.12));
      fillCircle(img, cx - Math.round(r*0.25), cy - Math.round(r*0.2), dotR, rgba(14, 100, 45));
      fillCircle(img, cx + Math.round(r*0.2), cy + Math.round(r*0.15), dotR, rgba(14, 100, 45));
    }
  }

  // ── 5. Head ──
  const hx = Math.round(pts[N-1][0]), hy = Math.round(pts[N-1][1]);
  const hr = headR + 10;
  // Head shadow
  fillCircle(img, hx+8, hy+10, hr, rgba(0, 18, 0));
  // Head glow
  glowCircle(img, hx, hy, hr, 74, 222, 128, 0.5);
  // Head body
  fillCircle(img, hx, hy, hr, rgba(22, 163, 74));
  // Head highlight
  fillEllipse(img, hx - Math.round(hr*0.3), hy - Math.round(hr*0.3),
    Math.round(hr*0.45), Math.round(hr*0.32), rgba(74, 222, 128));
  // Snout protrusion (toward apple at ax,ay)
  const snoutDx = ax - hx, snoutDy = ay - hy;
  const snoutLen = Math.hypot(snoutDx, snoutDy);
  const snoutNx = snoutDx / snoutLen, snoutNy = snoutDy / snoutLen;
  fillCircle(img,
    Math.round(hx + snoutNx * hr * 0.7),
    Math.round(hy + snoutNy * hr * 0.7),
    Math.round(hr * 0.72), rgba(16, 130, 60));

  // Eyes (perpendicular to snout direction)
  const eyeOffset = Math.round(hr * 0.42);
  const perpX = -snoutNy, perpY = snoutNx;
  const eyeForwardX = Math.round(hx + snoutNx * hr * 0.15);
  const eyeForwardY = Math.round(hy + snoutNy * hr * 0.15);
  const er = Math.round(hr * 0.30);
  for (const side of [-1, 1]) {
    const ex = Math.round(eyeForwardX + perpX * eyeOffset * side);
    const ey = Math.round(eyeForwardY + perpY * eyeOffset * side);
    // Eye socket
    fillCircle(img, ex, ey, er + 5, rgba(5, 20, 5));
    // Iris
    fillCircle(img, ex, ey, er, rgba(251, 191, 36));
    // Pupil slit
    fillEllipse(img, ex, ey, Math.round(er*0.28), Math.round(er*0.82), rgba(15, 8, 0));
    // Shine
    fillCircle(img, ex - Math.round(er*0.4), ey - Math.round(er*0.38), Math.round(er*0.28), rgba(255,255,255));
  }

  // Tongue (forked, toward apple)
  const tBaseX = Math.round(hx + snoutNx * (hr + 12));
  const tBaseY = Math.round(hy + snoutNy * (hr + 12));
  const tEndX  = Math.round(tBaseX + snoutNx * 55);
  const tEndY  = Math.round(tBaseY + snoutNy * 55);
  thickLine(img, tBaseX, tBaseY, tEndX, tEndY, 6, rgba(239, 68, 68));
  const fork = 24;
  thickLine(img, tEndX, tEndY,
    Math.round(tEndX + snoutNx*fork - perpX*fork), Math.round(tEndY + snoutNy*fork - perpY*fork),
    5, rgba(239, 68, 68));
  thickLine(img, tEndX, tEndY,
    Math.round(tEndX + snoutNx*fork + perpX*fork), Math.round(tEndY + snoutNy*fork + perpY*fork),
    5, rgba(239, 68, 68));

  // ── 6. Rounded square vignette mask ──
  const vr = 140;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const iL = x < vr, iR = x > S-1-vr, iT = y < vr, iB = y > S-1-vr;
      let outside = false;
      if (iL && iT && (x-vr)**2+(y-vr)**2 > vr*vr) outside = true;
      if (iR && iT && (x-S+1+vr)**2+(y-vr)**2 > vr*vr) outside = true;
      if (iL && iB && (x-vr)**2+(y-S+1+vr)**2 > vr*vr) outside = true;
      if (iR && iB && (x-S+1+vr)**2+(y-S+1+vr)**2 > vr*vr) outside = true;
      if (outside) img.setPixelColor(rgba(0,0,0), x, y);
    }
  }

  await img.write(outPath);
  console.log(`✓ ${outPath}`);
}

await generate('assets/icon.png');
await generate('assets/adaptive-icon.png');
await generate('assets/splash-icon.png');
console.log('\nAll icons done!');
