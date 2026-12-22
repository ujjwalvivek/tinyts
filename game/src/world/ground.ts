import { clamp, Color, fractalNoise2D, noise2D, refreshTexture, type Camera, drawSprite, vec2 } from "@ujjwalvivek/tinyts/core";
import { canvas, dot, INK, pen, steady, wobble, type Ctx } from "../art/ink";
import { FACE, H, HIGH, LOW, TILE, W, type Land } from "./land";

// The island painted as one big chart, in squares as you get near them.
// A square is painted once; a few canvases are reused for all of them.

export const SIDE = 256; // screen pixels
const POOL = 42;

export const PAPER = [243, 230, 200];
export const SEA = [122, 178, 186], STONE = [176, 152, 140], ICE = [150, 200, 216], INKED = [43, 37, 54];
const TRACK = [247, 234, 204], MUD = [186, 172, 152];
/** Each island's paints: two for the land, then the beach, hilltops, cliffs and the edge of the beach. */
const PAINTS = [
    { a: [186, 200, 140], b: [158, 184, 126], sand: [238, 210, 150], hill: [214, 196, 158], stone: STONE, edge: [112, 140, 96] },
    { a: [240, 211, 150], b: [230, 192, 132], sand: [248, 230, 184], hill: [222, 164, 118], stone: [186, 116, 88], edge: [204, 158, 98] },
    { a: [240, 244, 242], b: [214, 228, 234], sand: [222, 230, 230], hill: [250, 251, 248], stone: [142, 156, 182], edge: [142, 168, 190] },
    { a: [150, 176, 154], b: [128, 160, 148], sand: [214, 200, 168], hill: [176, 184, 170], stone: [120, 118, 138], edge: [92, 122, 116] },
];

const ease = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};
export const hash = (x: number, y: number) => {
    let h = Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Noise baked once into a repeating square, since the painter reads it for every pixel. */
const baked = (n: number, f: (x: number, y: number) => number) => {
    const a = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = f(x, y);
    return (x: number, y: number) => a[(y & (n - 1)) * n + (x & (n - 1))];
};
/** Fold the edges over each other so the square repeats without a seam. */
const tiling = (n: number, f: (x: number, y: number) => number) => (x: number, y: number) => {
    const u = x / n, v = y / n;
    return (f(x, y) * (1 - u) + f(x - n, y) * u) * (1 - v) + (f(x, y - n) * (1 - u) + f(x - n, y - n) * u) * v;
};
export const fibre = baked(256, tiling(256, (x, y) => noise2D(x / 2.2 + 900, y / 7 + 900, 5) * 0.5 + hash(x, y) * 0.5));
export const cloud = baked(512, tiling(512, (x, y) => fractalNoise2D(x / 46 + 90, y / 46 + 90, 4, 2, 0.5, 23)));
export const shakeX = baked(256, tiling(256, (x, y) => (noise2D(x / 11 + 90, y / 11 + 90, 1) - 0.5) * 5));
export const shakeY = baked(256, tiling(256, (x, y) => (noise2D(x / 11 + 90, y / 11 + 90, 2) - 0.5) * 5));
const gaps = baked(512, tiling(512, (x, y) => noise2D(x / 40 + 30, y / 40 + 30, 60)));

export const col = [0, 0, 0];
export const mix = (t: number[], a: number) => {
    col[0] += (t[0] - col[0]) * a;
    col[1] += (t[1] - col[1]) * a;
    col[2] += (t[2] - col[2]) * a;
};

/** The colour of the chart at a pixel, written into col. scale is pixels per sample, for line widths. gx and gy place the paper's grain. */
export function colour(land: Land, px: number, py: number, scale: number, gx = px, gy = py) {
    col[0] = PAPER[0]; col[1] = PAPER[1]; col[2] = PAPER[2];
    const x = px / TILE, y = py / TILE, paint = PAINTS[land.isle];
    const wash = cloud(gx, gy);
    const wx = (px + shakeX(gx, gy)) / TILE, wy = (py + shakeY(gx, gy)) / TILE;
    const h = land.height(wx, wy);
    const e = 0.5 / TILE;
    const slope = Math.hypot(land.height(wx + e, wy) - land.height(wx - e, wy), land.height(wx, wy + e) - land.height(wx, wy - e)) + 1e-5;
    const line = (iso: number, w: number) => clamp((w / 2 + 0.5 * scale - Math.abs(h - iso) / slope) / scale, 0, 1);
    // Where the sea starts: at low tide, on the last island.
    const low = land.isle === 3 ? LOW : 0;
    let ink = 0;
    if (low && h > low && h < HIGH) {
        // Sea bed for half the day, and not sure about the other half.
        mix(MUD, 0.62 + wash * 0.3);
        if (gaps((px + py * 0.35) * 1.1, (py - px * 0.35) * 7) > 0.68) mix(SEA, 0.42);
        mix(paint.sand, ease(HIGH - 0.018, HIGH, h) * 0.6);
        ink = Math.max(line(HIGH - 0.002, 1.1) * (gaps(gx + 77, gy) > 0.5 ? 0.45 : 0), line(-0.034, 1) * (gaps(gx, gy + 99) > 0.55 ? 0.3 : 0));
    } else if (h > low) {
        const p = land.hill(x, y), d = land.path(x, y);
        const face = p <= 0 && p > -9 && land.cliff(x, y);
        if (h < 0.045 && d > -0.2) mix(paint.sand, 0.75);
        else mix(wash > 0.5 ? paint.a : paint.b, 0.5 + wash * 0.55);
        if (p > 0) mix(paint.hill, 0.5);
        if (face) mix(paint.stone, 0.62);
        else if (d < 0 && p <= 0) mix(TRACK, 0.9);
        mix(paint.edge, (1 - ease(0.045, 0.058, h)) * ease(0.04, 0.047, h) * 0.4);
        const f = land.isle === 2 ? land.ice(wx, wy) : -1;
        if (f > -0.4) {
            // A pond: clear blue ice, scratched by skates, with snow banked round it.
            const s = Math.hypot(land.ice(wx + e, wy) - land.ice(wx - e, wy), land.ice(wx, wy + e) - land.ice(wx, wy - e)) + 1e-5;
            if (f > 0) { mix(ICE, 0.72 + (wash - 0.5) * 0.4); if (gaps((px + py * 0.6) * 1.2, (py - px * 0.3) * 9) > 0.71) mix(PAPER, 0.7); }
            ink = clamp((1.3 + 0.5 * scale - Math.abs(f) / s) / scale, 0, 1) * 0.8;
        }
        if (!face && p < 0 && Math.abs(d) < 0.1 && (((px + py * 2) >> 2) % 3)) {
            const s = Math.hypot(land.path(x + e, y) - land.path(x - e, y), land.path(x, y + e) - land.path(x, y - e)) + 1e-5;
            ink = clamp((0.7 + 0.5 * scale - Math.abs(d) / s) / scale, 0, 1) * 0.6;
        }
    } else {
        mix(SEA, 0.24 + 0.68 * ease(low - 0.17, low, h) + (wash - 0.5) * 0.45);
        if (h > low - 0.1) for (const [iso, a] of RINGS) if (gaps(gx + iso * 9000, gy) > 0.24) ink = Math.max(ink, line(low + iso, 1.4) * a);
    }
    if (h < low + 0.05 && h > low - 0.05) ink = Math.max(ink, line(low, low ? 2.4 : 3.2));
    mix(INKED, ink * 0.92);
    const shade = 1 + (fibre(gx, gy) - 0.5) * 0.075 + (cloud(gx + 99, (gy >> 1) + 200) - 0.5) * 0.1;
    col[0] *= shade; col[1] *= shade; col[2] *= shade;
}
const RINGS = [[-0.012, 0.75], [-0.028, 0.5], [-0.05, 0.34], [-0.078, 0.2]];

/** Cliffs drawn the way old maps do it: short strokes falling from the edge. */
function cliffs(g: Ctx, land: Land, x0: number, y0: number) {
    const hill = (x: number, y: number) => land.hill(x / TILE, y / TILE);
    const dry = (x: number, y: number) => land.height(x / TILE, y / TILE) > 0.03;
    for (let x = Math.ceil((x0 - 12) / 6) * 6; x < x0 + SIDE + 12; x += 6)
        for (let y = Math.floor((y0 - 70) / 4) * 4; y < y0 + SIDE + 8; y += 4) {
            const a = hill(x, y), b = hill(x, y + 4);
            if (a <= 0 || b > 0 || !dry(x, y + 8)) continue;
            steady(x * 31 + y * 7);
            const edge = y + (a / (a - b)) * 4;
            if (x % 18) pen(g, [[x, edge], [x + wobble(-2.5, 2.5), edge + wobble(20, 48)]], 1.7);
            if (hash(x, y) > 0.6) pen(g, [[x - 4, edge + FACE * TILE], [x + 5, edge + FACE * TILE + 1]], 1.4);
        }

    // The edge itself, traced through the squares it crosses.
    const n = 8;
    const shake = (x: number, y: number): [number, number] => [x + (noise2D(x / 9, y / 9, 71) - 0.5) * 3, y + (noise2D(x / 9, y / 9, 72) - 0.5) * 3];
    for (let y = Math.floor((y0 - n) / n) * n; y < y0 + SIDE + n; y += n) for (let x = Math.floor((x0 - n) / n) * n; x < x0 + SIDE + n; x += n) {
        const [a, b, c, d] = [hill(x, y), hill(x + n, y), hill(x + n, y + n), hill(x, y + n)];
        const up = [a > 0, b > 0, c > 0, d > 0];
        const count = up.filter(Boolean).length;
        if (count === 0 || count === 4 || !dry(x + 4, y + 4)) continue;
        const at: [number, number][] = [];
        if (up[0] !== up[1]) at.push([x + (a / (a - b)) * n, y]);
        if (up[1] !== up[2]) at.push([x + n, y + (b / (b - c)) * n]);
        if (up[2] !== up[3]) at.push([x + (d / (d - c)) * n, y + n]);
        if (up[3] !== up[0]) at.push([x, y + (a / (a - d)) * n]);
        for (let k = 0; k + 1 < at.length; k += 2) {
            g.strokeStyle = INK;
            // Heavier where the cliff falls towards you.
            g.lineWidth = (d < a || c < b ? 3 : 2) * (0.85 + noise2D(x / 14, y / 14, 73) * 0.35);
            g.beginPath();
            g.moveTo(...shake(...at[k]));
            g.lineTo(...shake(...at[k + 1]));
            g.stroke();
        }
    }
}

function tufts(g: Ctx, land: Land, x0: number, y0: number) {
    for (const t of land.tufts) {
        const x = t.x * TILE, y = t.y * TILE;
        if (x < x0 - 10 || y < y0 - 12 || x > x0 + SIDE + 10 || y > y0 + SIDE + 12) continue;
        steady(x * 5 + y);
        if (land.isle === 3) {
            // Samphire, shells, and weed that's been left behind.
            if (t.v < 5) for (let i = -1; i < 2; i++) pen(g, [[x + i * 3, y], [x + i * 4, y - (i ? 7 : 10)], [x + i * 4 + 2, y - (i ? 9 : 13)]], 1.6, "#4f7a6a");
            else if (t.v < 8) { dot(g, x, y, 3, 2.4, "#2b2536"); dot(g, x, y, 2, 1.5, "#f3e3d4"); }
            else pen(g, [[x - 9, y], [x - 3, y - 3], [x + 3, y + 1], [x + 10, y - 2]], 2.4, "#6d7a4c");
            continue;
        }
        if (land.isle === 2) {
            // Drifts, somebody's footprints, and grass that hasn't given up.
            if (t.v < 6) { if (t.v % 2) pen(g, [[x - 12, y], [x - 5, y - 3], [x + 3, y - 1], [x + 11, y - 4]], 1.1, "rgba(92,120,150,.55)"); }
            else if (t.v < 8) for (let i = 0; i < 4; i++) dot(g, x + i * 7, y - i * 4 + (i % 2) * 5, 2.2, 1.6, "rgba(92,120,150,.6)");
            else for (let i = -1; i < 2; i++) pen(g, [[x + i * 2, y], [x + i * 5, y - (i ? 6 : 9)]], 1.2, "#7d7a62");
            continue;
        }
        if (land.isle === 1) {
            // Ripples in the sand, a few pebbles, and now and then somebody's lunch.
            if (t.v < 7) { if (t.v % 2) for (let i = 0; i < 2; i++) pen(g, [[x - 11 + i * 5, y - i * 5], [x - 4 + i * 5, y - 3 - i * 5], [x + 4 + i * 4, y - i * 5], [x + 11, y - 2 - i * 5]], 1.1, "rgba(150,96,58,.6)"); }
            else if (t.v < 9) { dot(g, x, y, 2.6, 1.8, "#b98a68"); dot(g, x + 6, y + 2, 1.7, 1.2, "#b98a68"); }
            else { pen(g, [[x - 6, y], [x + 6, y - 3]], 4); pen(g, [[x - 6, y], [x + 6, y - 3]], 2, "#fff6e0"); for (const s of [-1, 1]) dot(g, x + s * 6, y - 1.5 - s * 1.5, 2.3, 2.3, "#fff6e0"); }
            continue;
        }
        if (t.v < 7) for (let i = -1; i < 2; i++) pen(g, [[x + i * 3, y], [x + i * 5, y - (i ? 6 : 8)]], 1.2, "#4d6a48");
        else {
            pen(g, [[x, y - 3], [x, y + 2]], 1.1);
            dot(g, x, y - 5, 2.3, 2.3, t.v === 9 ? "#e8743a" : "#f7ead0");
            if (t.v !== 9) dot(g, x, y - 5, 0.9, 0.9, "#c98a2f");
        }
    }
}

/** A big painting made in squares as you get near them. A square is painted once, and a few canvases are reused for all. */
export abstract class Painting {
    private pool: { c: HTMLCanvasElement; at: number; used: number }[] = [];
    private tick = 0;
    private cols: number;
    private rows: number;
    /** Squares painted so far, for measuring. */
    painted = 0;

    constructor(private w: number, private h: number) {
        this.cols = Math.ceil((w * TILE) / SIDE);
        this.rows = Math.ceil((h * TILE) / SIDE);
    }

    /** Set col for one pixel. step is pixels per sample. */
    protected abstract pixel(px: number, py: number, step: number): void;
    /** Pen work on top, in world pixels. */
    protected abstract lines(g: Ctx, x0: number, y0: number): void;
    /** Whether a square has nothing worth painting. */
    protected skip(_x0: number, _y0: number) { return false; }

    private paint(c: HTMLCanvasElement, at: number) {
        const x0 = (at % this.cols) * SIDE, y0 = ((at / this.cols) | 0) * SIDE;
        const g = c.getContext("2d")!;
        const n = c.width, step = SIDE / n;
        const im = g.createImageData(n, n);
        const d = im.data;
        for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
            this.pixel(x0 + x * step, y0 + y * step, step);
            d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.putImageData(im, 0, 0);
        g.setTransform(1 / step, 0, 0, 1 / step, -x0 / step, -y0 / step);
        this.lines(g, x0, y0);
        this.painted++;
    }

    private square(at: number) {
        let s = this.pool.find((q) => q.at === at);
        if (!s) {
            if (this.pool.length < POOL) this.pool.push((s = { c: canvas(SIDE, SIDE, undefined, 1), at, used: 0 }));
            else {
                s = this.pool.reduce((a, b) => (a.used < b.used ? a : b));
                s.at = at;
                refreshTexture(s.c);
            }
            this.paint(s.c, at);
        }
        s.used = this.tick;
        return s;
    }

    /** The whole painting small, for a map. One pixel is `step` pixels of world. */
    small(step: number): ImageData {
        const im = new ImageData(Math.floor((this.w * TILE) / step), Math.floor((this.h * TILE) / step));
        for (let y = 0, i = 0; y < im.height; y++) for (let x = 0; x < im.width; x++, i += 4) {
            this.pixel(x * step, y * step, step * 0.55);
            im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = 255;
        }
        return im;
    }

    /** Draw what the camera sees, and paint one nearby square ahead of time. */
    draw(camera: Camera, alpha = 1) {
        this.tick++;
        const { cols, rows } = this;
        const [hw, hh] = [camera.size.x / 2 / camera.zoom + 8, camera.size.y / 2 / camera.zoom + 8];
        const range = (m: number) => [
            clamp(Math.floor((camera.pos.x - hw - m) / SIDE), 0, cols - 1), clamp(Math.floor((camera.pos.x + hw + m) / SIDE), 0, cols - 1),
            clamp(Math.floor((camera.pos.y - hh - m) / SIDE), 0, rows - 1), clamp(Math.floor((camera.pos.y + hh + m) / SIDE), 0, rows - 1),
        ];
        const [x0, x1, y0, y1] = range(0);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (alpha > 0 && !this.skip(x * SIDE, y * SIDE)) drawSprite(this.square(y * cols + x).c, vec2(x * SIDE, y * SIDE), vec2(SIDE, SIDE), alpha < 1 ? { color: new Color(1, 1, 1, alpha) } : undefined);
        const [a0, a1, b0, b1] = range(150);
        for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) if (!this.skip(x * SIDE, y * SIDE) && !this.pool.some((q) => q.at === y * cols + x)) return void this.square(y * cols + x);
    }
}

export class Ground extends Painting {
    constructor(private land: Land) { super(W, H); }
    protected pixel(px: number, py: number, step: number) { colour(this.land, px, py, step); }
    protected lines(g: Ctx, x0: number, y0: number) {
        cliffs(g, this.land, x0, y0);
        tufts(g, this.land, x0, y0);
    }
}

/** Paper grain on its own, to lay over bare paper and drawings alike. */
export const makeGrain = () => canvas(512, 512, (g) => {
    const im = g.createImageData(512, 512);
    for (let y = 0, i = 0; y < 512; y++) for (let x = 0; x < 512; x++, i += 4) {
        im.data[i] = 96; im.data[i + 1] = 70; im.data[i + 2] = 40;
        im.data[i + 3] = clamp((fibre(x, y) - 0.42) * 34 + (cloud(x, y) - 0.4) * 60, 0, 60);
    }
    g.putImageData(im, 0, 0);
}, 1);

/** The whole island small, for the map screen. One pixel is `step` pixels of world. */
export function miniature(land: Land, step: number): ImageData {
    const w = Math.floor((W * TILE) / step), h = Math.floor((H * TILE) / step);
    const im = new ImageData(w, h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
        colour(land, x * step, y * step, step * 0.55);
        const p = land.hill((x * step) / TILE, (y * step) / TILE), q = land.hill((x * step) / TILE, ((y + 1) * step) / TILE);
        if (p > 0 !== q > 0 && land.height((x * step) / TILE, (y * step) / TILE) > 0.03) mix(INKED, 0.75);
        im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = 255;
    }
    return im;
}
