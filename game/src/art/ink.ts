import { createRng, lerp } from "@ujjwalvivek/tinyts/core";

// The pen and the brush. Everything on screen is drawn with these at load,
// so there are no image files.

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

export const INK = "#2b2536";
export const RED = "#c8402f";
export const CREAM = "#f8ecd0";
/** Sprites are baked at twice their size on screen, so lines stay sharp. */
export const RES = 2;

let rng = createRng(1);
/** Same seed, same wobble. Give each animation frame its own. */
export const steady = (seed: number) => void (rng = createRng(seed + 1));
export const wobble = (min: number, max: number) => rng.range(min, max);

/** A canvas drawn in screen units but stored at RES times the size. */
export function canvas(w: number, h: number, draw?: (g: Ctx) => void, res = RES) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w * res);
    c.height = Math.ceil(h * res);
    const g = c.getContext("2d")!;
    g.scale(res, res);
    g.lineCap = g.lineJoin = "round";
    draw?.(g);
    return c;
}

const trace = (g: Ctx, pts: Pt[]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
};

/** A pen line: it shakes a little and swells in the middle. */
export function pen(g: Ctx, pts: Pt[], width = 2, color = INK, closed = false) {
    const all = closed ? [...pts, pts[0]] : pts;
    const out: Pt[] = [];
    for (let i = 1; i < all.length; i++) {
        const [ax, ay] = all[i - 1];
        const [bx, by] = all[i];
        const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 7));
        for (let k = 0; k < n; k++)
            out.push([lerp(ax, bx, k / n) + wobble(-0.5, 0.5), lerp(ay, by, k / n) + wobble(-0.5, 0.5)]);
    }
    out.push(all[all.length - 1]);
    g.strokeStyle = color;
    for (let i = 1; i < out.length; i++) {
        g.lineWidth = width * (0.74 + 0.46 * Math.sin((i / out.length) * Math.PI)) * wobble(0.9, 1.1);
        trace(g, [out[i - 1], out[i]]);
        g.stroke();
    }
}

/** A watercolour fill: slightly off the line, darker where it pools at the edge. */
export function wash(g: Ctx, pts: Pt[], color: string, strength = 0.85, shift = 1.2) {
    g.save();
    g.translate(shift, shift * 0.75);
    trace(g, pts);
    g.closePath();
    g.fillStyle = "#f6ead0";
    g.fill();
    g.globalAlpha = strength;
    g.fillStyle = color;
    g.fill();
    g.clip();
    g.globalAlpha = 0.2;
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.stroke();
    g.restore();
}

/** Wash, then pen around it. */
export function shape(g: Ctx, pts: Pt[], color: string, line = 2.4, strength = 0.85, shift = 1.2) {
    wash(g, pts, color, strength, shift);
    pen(g, pts, line, INK, true);
}

/** Flat ink. */
export function blot(g: Ctx, pts: Pt[], color = INK) {
    g.fillStyle = color;
    trace(g, pts);
    g.closePath();
    g.fill();
}

export function dot(g: Ctx, x: number, y: number, rx: number, ry = rx, color = INK) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fill();
}

/** An arm or a sleeve: an inked tube with a coloured middle. */
export function limb(g: Ctx, pts: Pt[], width: number, color: string) {
    pen(g, pts, width + 3.2);
    g.strokeStyle = color;
    g.lineWidth = width - 0.6;
    trace(g, pts);
    g.stroke();
}

export const ring = (x: number, y: number, rx: number, ry: number, n = 14, rough = 0): Pt[] =>
    Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const k = 1 + wobble(-rough, rough);
        return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
    });

/** Short parallel strokes for shade. */
export function hatch(g: Ctx, x: number, y: number, w: number, h: number, n: number, width = 1.2) {
    for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        pen(g, [[x + w * t, y], [x + w * t - 3, y + h * wobble(0.55, 1)]], width);
    }
}
