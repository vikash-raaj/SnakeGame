import React from 'react';
import Svg, { Circle, Line, Path, G } from 'react-native-svg';
import { Style } from './world';

// Shared drawing helpers for the Arena look: hexagon floor, ribbed/striped
// snake bodies with neon outlines, cartoon faces, and fruit/coin food.

export type Pattern = 'solid' | 'ribbed' | 'striped';

export interface FloorColors {
  base: string;
  line: string;
  glow: string;
}

const SQRT3 = Math.sqrt(3);

/** Hexagon floor that moves with the camera. `spacing` is the hex radius in px. */
export function HexFloor({
  w,
  h,
  anchor,
  spacing,
  colors,
}: {
  w: number;
  h: number;
  anchor: { x: number; y: number };
  spacing: number;
  colors: FloorColors;
}) {
  const R = spacing;
  const colStep = 1.5 * R;
  const rowStep = SQRT3 * R;
  const qStart = Math.floor(-anchor.x / colStep) - 1;
  const qEnd = Math.ceil((w - anchor.x) / colStep) + 1;
  let d = '';
  for (let q = qStart; q <= qEnd; q++) {
    const odd = ((q % 2) + 2) % 2 === 1;
    const cx = anchor.x + q * colStep;
    const offset = odd ? rowStep / 2 : 0;
    const rStart = Math.floor((-anchor.y - offset) / rowStep) - 1;
    const rEnd = Math.ceil((h - anchor.y - offset) / rowStep) + 1;
    for (let r = rStart; r <= rEnd; r++) {
      const cy = anchor.y + r * rowStep + offset;
      // flat-top hexagon outline
      for (let k = 0; k < 6; k++) {
        const a1 = (Math.PI / 3) * k;
        const a2 = (Math.PI / 3) * (k + 1);
        const x1 = cx + R * Math.cos(a1);
        const y1 = cy + R * Math.sin(a1);
        const x2 = cx + R * Math.cos(a2);
        const y2 = cy + R * Math.sin(a2);
        d += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
      }
    }
  }
  return (
    <G>
      <Path d={`M0 0H${w}V${h}H0Z`} fill={colors.base} />
      <Path d={d} stroke={colors.line} strokeWidth={1.2} fill="none" />
    </G>
  );
}

/** Darken (f<1) or lighten (f>1) a #RRGGBB colour. */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Head-frame helper: the screen point `fx` ahead and `fy` to the side of the head. */
function headPoint(hx: number, hy: number, angle: number, fx: number, fy: number) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: hx + fx * c - fy * s, y: hy + fx * s + fy * c };
}

/** Cartoon face drawn on the snake head. */
export function FaceArt({
  faceId,
  cx,
  cy,
  r,
  angle,
}: {
  faceId: string;
  cx: number;
  cy: number;
  r: number;
  angle: number;
}) {
  const P = (fx: number, fy: number) => headPoint(cx, cy, angle, fx * r, fy * r);
  const eyeL = P(0.3, -0.45);
  const eyeR = P(0.3, 0.45);
  const white = '#FFFFFF';
  const ink = '#111111';
  const stroke = Math.max(1.5, r * 0.18);

  const googly = (e: { x: number; y: number }, key: string) => (
    <G key={key}>
      <Circle cx={e.x} cy={e.y} r={r * 0.42} fill={white} stroke={ink} strokeWidth={Math.max(0.6, r * 0.06)} />
      <Circle cx={e.x + Math.cos(angle) * r * 0.12} cy={e.y + Math.sin(angle) * r * 0.12} r={r * 0.2} fill={ink} />
    </G>
  );

  switch (faceId) {
    case 'happy': {
      const a = P(0.2, -0.6), am = P(0.35, -0.3), ab = P(0.2, 0);
      const b = P(0.2, 0.6), bm = P(0.35, 0.3);
      const m1 = P(0.55, -0.35), mc = P(0.7, 0), m2 = P(0.55, 0.35);
      return (
        <G>
          <Path d={`M${a.x} ${a.y}Q${am.x} ${am.y} ${ab.x} ${ab.y}`} stroke={ink} strokeWidth={stroke} fill="none" />
          <Path d={`M${b.x} ${b.y}Q${bm.x} ${bm.y} ${ab.x} ${ab.y}`} stroke={ink} strokeWidth={stroke} fill="none" />
          <Path d={`M${m1.x} ${m1.y}Q${mc.x} ${mc.y} ${m2.x} ${m2.y}`} stroke={ink} strokeWidth={stroke} fill="none" />
        </G>
      );
    }
    case 'wink': {
      const w1 = P(0.25, 0.45);
      const w2 = P(0.25, 0.3);
      return (
        <G>
          {googly(eyeL, 'wl')}
          <Line x1={w1.x} y1={w1.y} x2={w2.x} y2={w2.y} stroke={ink} strokeWidth={stroke} />
          <Path d={`M${P(0.5, 0.2).x} ${P(0.5, 0.2).y}Q${P(0.62, 0.35).x} ${P(0.62, 0.35).y} ${P(0.5, 0.5).x} ${P(0.5, 0.5).y}`} stroke={ink} strokeWidth={stroke} fill="none" />
        </G>
      );
    }
    case 'angry': {
      const bL1 = P(0.05, -0.8), bL2 = P(0.55, -0.3);
      const bR1 = P(0.05, 0.8), bR2 = P(0.55, 0.3);
      return (
        <G>
          {googly(eyeL, 'al')}
          {googly(eyeR, 'ar')}
          <Line x1={bL1.x} y1={bL1.y} x2={bL2.x} y2={bL2.y} stroke={ink} strokeWidth={Math.max(2, r * 0.2)} />
          <Line x1={bR1.x} y1={bR1.y} x2={bR2.x} y2={bR2.y} stroke={ink} strokeWidth={Math.max(2, r * 0.2)} />
        </G>
      );
    }
    case 'cross': {
      const xEye = (e: { x: number; y: number }, key: string) => {
        const d = r * 0.3;
        return (
          <G key={key}>
            <Line x1={e.x - d} y1={e.y - d} x2={e.x + d} y2={e.y + d} stroke={ink} strokeWidth={Math.max(2, r * 0.18)} />
            <Line x1={e.x - d} y1={e.y + d} x2={e.x + d} y2={e.y - d} stroke={ink} strokeWidth={Math.max(2, r * 0.18)} />
          </G>
        );
      };
      return (
        <G>
          {xEye(eyeL, 'xl')}
          {xEye(eyeR, 'xr')}
        </G>
      );
    }
    case 'cool': {
      const glass = (e: { x: number; y: number }, key: string) => (
        <G key={key}>
          <Circle cx={e.x} cy={e.y} r={r * 0.4} fill={ink} />
          <Circle cx={e.x - r * 0.12} cy={e.y - r * 0.12} r={r * 0.08} fill="#7FD3FF" />
        </G>
      );
      const bA = P(0.25, -0.05), bB = P(0.25, 0.05);
      return (
        <G>
          {glass(eyeL, 'gl')}
          {glass(eyeR, 'gr')}
          <Line x1={bA.x} y1={bA.y} x2={bB.x} y2={bB.y} stroke={ink} strokeWidth={Math.max(1.5, r * 0.15)} />
        </G>
      );
    }
    case 'googly':
    default:
      return (
        <G>
          {googly(eyeL, 'gl')}
          {googly(eyeR, 'gr')}
        </G>
      );
  }
}

/** A whole snake: tail-to-head body, ribbed/striped texture, neon outline, head with face. */
export function SnakeArt({
  points,
  radius,
  style,
  pattern,
  accent,
  face,
  angle,
  boosting,
  outline,
  isBoss,
}: {
  points: { x: number; y: number }[];
  radius: number;
  style: Style;
  pattern: Pattern;
  accent?: string;
  face: string;
  angle: number;
  boosting: boolean;
  outline?: string; // neon outline colour (player and boss only)
  isBoss?: boolean;
}) {
  if (points.length === 0) return null;
  const head = points[0];
  const r = radius;
  const light = accent ?? shade(style.body, 1.35);
  const edge = shade(style.body, 0.62);
  const nodes: React.ReactElement[] = [];

  if (outline) {
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i];
      nodes.push(
        <Circle key={`o${i}`} cx={p.x} cy={p.y} r={r * 1.22} fill={outline} opacity={boosting ? 0.85 : 0.6} />
      );
    }
  }

  for (let i = points.length - 1; i >= 1; i--) {
    const p = points[i];
    const fill = pattern === 'striped' ? (i % 2 === 0 ? style.body : light) : style.body;
    nodes.push(
      <Circle
        key={`b${i}`}
        cx={p.x}
        cy={p.y}
        r={r}
        fill={fill}
        stroke={pattern === 'solid' ? undefined : edge}
        strokeWidth={pattern === 'solid' ? 0 : Math.max(1, r * 0.14)}
      />
    );
  }

  return (
    <G>
      {nodes}
      <Circle
        cx={head.x}
        cy={head.y}
        r={r * (isBoss ? 1.15 : 1)}
        fill={style.head}
        stroke={edge}
        strokeWidth={Math.max(1, r * 0.14)}
      />
      <FaceArt faceId={face} cx={head.x} cy={head.y} r={r} angle={angle} />
    </G>
  );
}

/** Five-point star path centred on (cx, cy). */
function starPath(cx: number, cy: number, outer: number, inner: number): string {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (Math.PI / 5) * i;
    d += `${i === 0 ? 'M' : 'L'}${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`;
  }
  return d + 'Z';
}

/** Fruit sprites, drawn from simple shapes. `variant` picks the fruit (0-5). */
function Fruit({ variant, x, y, s }: { variant: number; x: number; y: number; s: number }) {
  const leaf = '#3BAA35';
  switch (variant % 6) {
    case 0: // strawberry
      return (
        <G>
          <Path d={`M${x - s * 0.8} ${y - s * 0.3}Q${x} ${y - s * 1.0} ${x + s * 0.8} ${y - s * 0.3}Q${x + s * 0.7} ${y + s * 0.9} ${x} ${y + s}Q${x - s * 0.7} ${y + s * 0.9} ${x - s * 0.8} ${y - s * 0.3}Z`} fill="#E8283C" />
          <Path d={`M${x - s * 0.6} ${y - s * 0.5}L${x} ${y - s * 0.95}L${x + s * 0.6} ${y - s * 0.5}Z`} fill={leaf} />
        </G>
      );
    case 1: // apple
      return (
        <G>
          <Circle cx={x} cy={y} r={s * 0.85} fill="#E53935" />
          <Circle cx={x - s * 0.3} cy={y - s * 0.3} r={s * 0.25} fill="#FF8A80" opacity={0.7} />
          <Path d={`M${x} ${y - s * 0.8}Q${x + s * 0.5} ${y - s * 1.3} ${x + s * 0.7} ${y - s * 1.0}Q${x + s * 0.3} ${y - s * 0.8} ${x} ${y - s * 0.8}Z`} fill={leaf} />
        </G>
      );
    case 2: // cherry pair
      return (
        <G>
          <Path d={`M${x - s * 0.4} ${y + s * 0.4}Q${x} ${y - s * 0.9} ${x + s * 0.5} ${y - s * 0.9}`} stroke="#3A7D2C" strokeWidth={Math.max(1, s * 0.15)} fill="none" />
          <Circle cx={x - s * 0.45} cy={y + s * 0.45} r={s * 0.5} fill="#C2185B" />
          <Circle cx={x + s * 0.4} cy={y + s * 0.2} r={s * 0.5} fill="#D81B60" />
        </G>
      );
    case 3: // banana-yellow lemon
      return (
        <G>
          <Path d={`M${x - s * 0.9} ${y}Q${x} ${y + s * 1.2} ${x + s * 0.9} ${y}Q${x} ${y - s * 0.2} ${x - s * 0.9} ${y}Z`} fill="#FDD835" />
          <Path d={`M${x - s * 0.5} ${y}Q${x} ${y + s * 0.5} ${x + s * 0.5} ${y}`} stroke="#F9A825" strokeWidth={Math.max(1, s * 0.12)} fill="none" />
        </G>
      );
    case 4: // grapes
      return (
        <G>
          <Circle cx={x - s * 0.4} cy={y - s * 0.3} r={s * 0.38} fill="#7B1FA2" />
          <Circle cx={x + s * 0.4} cy={y - s * 0.3} r={s * 0.38} fill="#8E24AA" />
          <Circle cx={x} cy={y + s * 0.3} r={s * 0.38} fill="#6A1B9A" />
        </G>
      );
    default: // orange
      return (
        <G>
          <Circle cx={x} cy={y} r={s * 0.85} fill="#FB8C00" />
          <Circle cx={x - s * 0.3} cy={y - s * 0.3} r={s * 0.22} fill="#FFCC80" opacity={0.8} />
        </G>
      );
  }
}

/** Food: a fruit sprite with a coloured glow, or a gold star coin for drops. */
export function FoodArt({
  kind,
  x,
  y,
  size,
  color,
  variant = 0,
}: {
  kind: 'food' | 'coin';
  x: number;
  y: number;
  size: number;
  color: string;
  variant?: number;
}) {
  if (kind === 'coin') {
    return (
      <G>
        <Circle cx={x} cy={y} r={size * 1.5} fill="#F6C945" opacity={0.3} />
        <Circle cx={x} cy={y} r={size} fill="#F6C945" stroke="#B7791F" strokeWidth={Math.max(1, size * 0.15)} />
        <Path d={starPath(x, y, size * 0.6, size * 0.28)} fill="#FFF3B0" />
      </G>
    );
  }
  return (
    <G>
      <Circle cx={x} cy={y} r={size * 1.7} fill={color} opacity={0.2} />
      <Fruit variant={variant} x={x} y={y} s={size} />
    </G>
  );
}
