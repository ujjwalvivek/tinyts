import { clamp, createRng, fractalNoise2D, lerp, noise2D } from "@ujjwalvivek/tinyts/core";
import type { Pt } from "../art/ink";
import { across, TOWNS, type House, type Spot, type Town } from "./town";

// One seeded island with its handmade town set on the shore. Everything here
// is plain data in tiles, with no drawing, so it can be checked without a browser.

export const TILE = 32;
export const W = 112;
export const H = 84;
/** On the last island the sea goes in and out: sand between these heights is dry at low tide only. */
export const LOW = -0.05, HIGH = 0.03;
/** How far below its edge a cliff's face reaches, in tiles. */
export const FACE = 1.7;

export type ThingKind = "tree" | "bush" | "rock";
export interface Thing extends Spot { kind: ThingKind; v: number }

export interface Land {
    seed: number;
    /** Which island of the four this is. */
    isle: number;
    plan: Town;
    /** Where the town's corner sits. */
    town: Spot;
    /** Above 0 is land, below is sea. */
    height: (x: number, y: number) => number;
    /** Above 0 is on top of a hill. */
    hill: (x: number, y: number) => number;
    /** Below 0 is on a path. */
    path: (x: number, y: number) => number;
    cliff: (x: number, y: number) => boolean;
    solid: (x: number, y: number) => boolean;
    things: Thing[];
    tufts: (Spot & { v: number })[];
    waves: (Spot & { v: number })[];
    lighthouse: Spot;
    chests: Spot[];
    slimes: (Spot & { big: boolean })[];
    /** Above 0 is frozen water, and there's no stopping on it. */
    ice: (x: number, y: number) => number;
    /** Mirrors standing in the open, in the order the light visits them. On the snow, cold fires. On the last island, bells. */
    stones: Spot[];
    /** Chests that aren't there. On the snow, chests frozen solid. On the last island, where the fish are. */
    mirages: Spot[];
}

const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};

// Fields are kept on a grid four times finer than tiles and read back smoothly.
const Q = 4;
const GW = W * Q + 1;
const GH = H * Q + 1;
const table = (f: (x: number, y: number) => number) => {
    const a = new Float32Array(GW * GH);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) a[j * GW + i] = f(i / Q, j / Q);
    return a;
};
const reader = (a: Float32Array) => (x: number, y: number) => {
    x = clamp(x * Q, 0, GW - 1.001);
    y = clamp(y * Q, 0, GH - 1.001);
    const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * GW + i;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + GW] * (1 - u) + a[k + GW + 1] * u) * v;
};

function toSegment(px: number, py: number, [ax, ay]: Pt, [bx, by]: Pt) {
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

/** Average each value with its neighbours, a few times over. Noise likes to run along its own grid, and this takes the corners off. */
function round(a: Float32Array, r: number) {
    for (let pass = 0; pass < 3; pass++) for (const [n, m, s, t] of [[GH, GW, GW, 1], [GW, GH, 1, GW]]) for (let j = 0; j < n; j++) {
        const line = Array.from({ length: m }, (_, i) => a[j * s + i * t]), at = (i: number) => line[clamp(i, 0, m - 1)];
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < m; i++) { a[j * s + i * t] = sum / (r * 2 + 1); sum += at(i + r + 1) - at(i - r); }
    }
}

/** Steps from a start over open ground, on a half-tile grid. -1 is unreachable. */
export const NW = W * 2;
export const NH = H * 2;
export function walk(from: Spot, solid: (x: number, y: number) => boolean): Int32Array {
    const d = new Int32Array(NW * NH).fill(-1);
    const start = Math.round(from.y * 2) * NW + Math.round(from.x * 2);
    const q = [start];
    d[start] = 0;
    for (let i = 0; i < q.length; i++) {
        const c = q[i], x = c % NW, y = (c / NW) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy, n = ny * NW + nx;
            if (nx < 0 || ny < 0 || nx >= NW || ny >= NH || d[n] >= 0 || blocked(nx / 2, ny / 2, solid)) continue;
            // The way between must be clear too, since people don't move in half tiles.
            if (blocked(x / 2 + dx / 8, y / 2 + dy / 8, solid) || blocked(x / 2 + dx / 4, y / 2 + dy / 4, solid) || blocked(x / 2 + dx * 0.375, y / 2 + dy * 0.375, solid)) continue;
            d[n] = d[c] + 1;
            q.push(n);
        }
    }
    return d;
}

/** Can someone stand here? They take up a little room. */
export const BODY = 0.28;
export const blocked = (x: number, y: number, solid: (x: number, y: number) => boolean) =>
    solid(x - BODY, y) || solid(x + BODY, y) || solid(x, y - BODY * 0.7) || solid(x, y + BODY * 0.7) || solid(x, y);

/** Cut a way through the hills to the largest part you can't reach. False when there is none. */
function openPass(from: Spot, solid: (x: number, y: number) => boolean, height: (x: number, y: number) => number, hill: Float32Array, gate: Spot): boolean {
    const reach = walk(from, solid);
    const seen = new Uint8Array(reach.length);
    let target = -1, most = 240;
    for (let i = 0; i < reach.length; i++) {
        if (seen[i] || reach[i] >= 0 || blocked((i % NW) / 2, ((i / NW) | 0) / 2, solid)) continue;
        const q = [i];
        seen[i] = 1;
        for (let k = 0; k < q.length; k++) for (const n of [q[k] + 1, q[k] - 1, q[k] + NW, q[k] - NW])
            if (n >= 0 && n < reach.length && !seen[n] && reach[n] < 0 && !blocked((n % NW) / 2, ((n / NW) | 0) / 2, solid)) { seen[n] = 1; q.push(n); }
        if (q.length > most) { most = q.length; target = q[q.length >> 1]; }
    }
    if (target < 0) return false;
    // Cheapest way over dry land, where climbing costs six times walking.
    const cost = new Float32Array(reach.length).fill(1e9);
    const back = new Int32Array(reach.length);
    const rings: number[][] = [[target]];
    cost[target] = 0;
    let end = -1;
    for (let c = 0; c < rings.length && end < 0; c++) for (const i of rings[c] ?? []) {
        if (cost[i] < c) continue;
        if (reach[i] >= 0) { end = i; break; }
        for (const n of [i + 1, i - 1, i + NW, i - NW]) {
            const x = (n % NW) / 2, y = ((n / NW) | 0) / 2;
            if (n < 0 || n >= reach.length || height(x, y) < 0.035) continue;
            const price = c + (blocked(x, y, solid) ? (Math.hypot(x - gate.x, y - gate.y) < 9 ? 60 : 6) : 1);
            if (price < cost[n]) { cost[n] = price; back[n] = i; (rings[price] ??= []).push(n); }
        }
    }
    if (end < 0) return false;
    for (let i = end; i !== target; i = back[i]) {
        const cx = (i % NW) / 2, cy = ((i / NW) | 0) / 2;
        for (let j = Math.max(0, Math.floor((cy - 8) * Q)); j < Math.min(GH, (cy + 5) * Q); j++)
            for (let k = Math.max(0, Math.floor((cx - 5) * Q)); k < Math.min(GW, (cx + 5) * Q); k++) {
                // Wider to the north, where a cliff's face hangs into the pass.
                const dy = j / Q - cy;
                hill[j * GW + k] = Math.min(hill[j * GW + k], Math.hypot(k / Q - cx, dy < 0 ? dy * 0.5 : dy) - 1.5 - noise2D(k / Q / 1.9 + 50, j / Q / 1.9 + 50, 41) * 2.2);
            }
    }
    return true;
}

/** Room for the boat: this spot and just over a tile each way is water. */
const afloat = (h: (x: number, y: number) => number, x: number, y: number) =>
    [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].every(([a, b]) => x + a <= 0 || y + b <= 0 || x + a >= W || y + b >= H || h(x + a, y + b) < -0.01);

/**
 * The cheapest way for the boat from its mooring to the edge of the chart, over water where it can.
 * Returns the half-tile spots where it runs aground, so none means you can sail.
 */
export function aground(h: (x: number, y: number) => number, boat: Spot, shun: (x: number, y: number) => boolean = () => false): Spot[] {
    const cost = new Float32Array(NW * NH).fill(1e9), back = new Int32Array(NW * NH), rings: number[][] = [[]];
    const at = Math.round(boat.y * 2) * NW + Math.round(boat.x * 2), spot = (i: number): Spot => ({ x: (i % NW) / 2, y: ((i / NW) | 0) / 2 });
    // It can drift a little way off the pier before it matters.
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const k = at + j * NW + i, p = spot(k); if (h(p.x, p.y) < -0.01) { cost[k] = 0; back[k] = k; rings[0].push(k); } }
    for (let c = 0; c < rings.length; c++) for (const i of rings[c] ?? []) {
        if (cost[i] < c) continue;
        const x = i % NW, y = (i / NW) | 0;
        if (x < 2 || y < 2 || x > NW - 3 || y > NH - 3) {
            const out: Spot[] = [];
            for (let k = i; back[k] !== k; k = back[k]) { const p = spot(k); if (!afloat(h, p.x, p.y)) out.push(p); }
            return out;
        }
        for (const n of [i + 1, i - 1, i + NW, i - NW]) {
            const p = spot(n), price = c + (afloat(h, p.x, p.y) ? 0 : shun(p.x, p.y) ? 60 : 4 + Math.max(0, Math.round(h(p.x, p.y) * 40)));
            if (price < cost[n]) { cost[n] = price; back[n] = i; (rings[price] ??= []).push(n); }
        }
    }
    return [];
}

/** Passes can leave slivers of hill behind. Flatten those. */
function dropSlivers(hill: Float32Array) {
    const seen = new Uint8Array(hill.length);
    for (let i = 0; i < hill.length; i++) {
        if (seen[i] || hill[i] <= 0) continue;
        const q = [i];
        seen[i] = 1;
        for (let k = 0; k < q.length; k++) for (const n of [q[k] + 1, q[k] - 1, q[k] + GW, q[k] - GW])
            if (hill[n] > 0 && !seen[n]) { seen[n] = 1; q.push(n); }
        if (q.length < 26 * Q * Q) for (const n of q) hill[n] = -0.5;
    }
}

/** Make an island. A few seeds give one too cramped to explore, so those try again. */
export function makeLand(seed: number, isle = 0): Land {
    const key = `${isle}:${seed}`;
    const made = kept.get(key) ?? make(seed, isle);
    // Going in and out of dungeons shouldn't mean making the island again.
    if (kept.size > 5) kept.clear();
    kept.set(key, made);
    return made;
}
const kept = new Map<string, Land>();
function make(seed: number, isle: number): Land {
    for (let i = 0; ; i++) {
        const land = attempt(seed + i * 100003 + isle * 5000011, isle);
        if (land || i > 20) return { ...land!, seed };
    }
}

function attempt(seed: number, isle: number): Land | null {
    const TOWN = TOWNS[isle];
    const raw = (x: number, y: number) => {
        const dx = x / W - 0.5, dy = y / H - 0.5, r = dx * dx + dy * dy;
        const edge = Math.min(x, y, W - x, H - y);
        return fractalNoise2D(x / 15, y / 15, 4, 2, 0.5, seed) * 0.9 - 0.2 - r * 2.1 - (1 - smooth(2, 9, edge)) * 0.6;
    };

    // The last island is cut through by channels that the tide fills.
    const channel = (x: number, y: number) => (isle < 3 ? 0 : 1 - smooth(0.03, 0.075, Math.abs(fractalNoise2D(x / 17, y / 17, 2, 2, 0.5, seed + 91) - 0.5)));

    // Find a shore where the town fits: land under the houses, sea off the pier.
    let best = -99;
    const town = { x: 0, y: 0 };
    for (let oy = 5; oy < H - TOWN.h - 5; oy++)
        for (let ox = 4; ox < W - TOWN.w - 4; ox++) {
            let s = 0;
            for (const [x, y] of TOWN.land) s += Math.min(raw(ox + x, oy + y), 0.12);
            for (const [x, y] of TOWN.sea) s -= Math.max(raw(ox + x, oy + y), -0.14) * 1.4;
            // Open sea further out, so the boat has somewhere to go.
            for (const [x, y] of TOWN.open) s -= Math.max(raw(ox + x, oy + y), -0.1);
            if (s > best) { best = s; town.x = ox; town.y = oy; }
        }
    const here = <T extends Spot>(p: T): T => ({ ...p, x: p.x + town.x, y: p.y + town.y });

    const height = table((x, y) => {
        const tx = x - town.x, ty = y - town.y, base = raw(x, y), near = isle < 3 ? 0 : 1 - smooth(3, 9, Math.max(-tx, -ty, tx - TOWN.w, ty - TOWN.h));
        const h = base > -0.05 ? lerp(base, Math.min(base, -0.026), channel(x, y) * (1 - near)) : base;
        if (tx < -9 || ty < -9 || tx > TOWN.w + 9 || ty > TOWN.h + 9) return h;
        let a = 0, b = 0;
        for (const [px, py, r] of TOWN.land) a = Math.max(a, 1 - smooth(r * 0.6, r * 1.5, Math.hypot(tx - px, ty - py)));
        for (const [px, py, r] of TOWN.sea) b = Math.max(b, 1 - smooth(r * 0.6, r * 1.4, Math.hypot(tx - px, ty - py)));
        return lerp(lerp(h, 0.16, a * 0.9), -0.14, b * (1 - a * 0.7));
    });
    const h = reader(height);
    // Now and then the bay is a pond. Finn got in somehow, so cut the way out.
    const stuck = aground(isle === 3 ? (x, y) => h(x, y) - LOW : h, here(TOWN.boat), (x, y) => TOWN.land.some(([a, b, r]) => Math.hypot(x - town.x - a, y - town.y - b) < r + 1.5));
    if (stuck.length) for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const x = i / Q, y = j / Q;
        let d = 9;
        for (const p of stuck) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
        if (d < 5) height[j * GW + i] = Math.min(height[j * GW + i], lerp(-0.12, 0.16, smooth(1.6, 4.4, d + (noise2D(x / 3, y / 3, 17) - 0.5) * 1.2)));
    }

    // Hills: a ridge behind the town with the old gate in it, and a few inland.
    const hillAt = table((x, y) => {
        const tx = x - town.x, ty = y - town.y;
        const n = fractalNoise2D(x / 5, 7, 3, 2, 0.5, seed + 9), u = across(TOWN, tx);
        const bump = 1 + n * 3 + smooth(16, 20, u) * 0.9 - smooth(24, 28, u) * 1.2 - smooth(9, 12, u) * (1 - smooth(14, 18, u)) * 1.4;
        const lip = lerp(bump, 3, 1 - smooth(1.5, 3, Math.abs(tx - TOWN.gate.x)));
        const back = fractalNoise2D(x / 6, y / 6, 2, 2, 0.5, seed + 13) * 4;
        // The ridge bends away from town at both ends, so it tapers off instead of stopping dead.
        const past = Math.max(0, -1 - tx, tx - TOWN.w + 1) + (n - 0.5) * 1.5;
        const ridge = Math.min(lip - ty - Math.max(0, past) ** 2 * 0.3, ty + 6 + back);
        const far = Math.max(-tx, tx - TOWN.w, -7 - ty, ty - TOWN.h);
        const inland = (fractalNoise2D(x / 10, y / 10, 3, 2, 0.5, seed + 31) - 0.585) * 14 - Math.max(0, 4 - far) * 3;
        return Math.min(Math.max(ridge, inland), (h(x, y) - 0.045) * 14);
    });
    const hill = reader(hillAt);
    const cliff = (x: number, y: number) => {
        if (hill(x, y) > 0) return false;
        for (let k = 0.2; k <= FACE; k += 0.25) if (hill(x, y - k) > 0) return true;
        return false;
    };

    const houses: House[] = TOWN.houses.map(here);
    const pier = { x0: TOWN.pier.x0 + town.x - (TOWN.flip ? 0 : 0.6), x1: TOWN.pier.x1 + town.x + (TOWN.flip ? 0.6 : 0), y0: TOWN.pier.y0 + town.y, y1: TOWN.pier.y1 + town.y };
    const plot = TOWN.garden ?? { x0: -99, x1: -99, y0: -99, y1: -99 };
    const garden = { x0: plot.x0 + town.x, x1: plot.x1 + town.x, y0: plot.y0 + town.y, y1: plot.y1 + town.y };
    const posts: [Spot, number][] = [[here(TOWN.well), 0.75], ...TOWN.lamps.map((l): [Spot, number] => [here(l), 0.22]), [here(TOWN.sign), 0.3], ...Object.values(TOWN.folk).map((p): [Spot, number] => [here(p), 0.35])];
    const gate = here(TOWN.gate);
    const onPier = (x: number, y: number) => x > pier.x0 && x < pier.x1 && y > pier.y0 && y < pier.y1;
    const ground = (x: number, y: number) => {
        if (onPier(x, y)) return false;
        if (x < 1 || y < 1 || x > W - 1 || y > H - 1 || h(x, y) < (isle === 3 ? LOW : 0.004)) return true;
        if (Math.abs(x - gate.x) < 1.7 && y > gate.y - 3 && y < gate.y) return true;
        if (hill(x, y) > -0.1 || cliff(x, y)) return true;
        for (const b of houses) if (Math.abs(x - b.x) < b.w / 2 && y > b.y - 1.9 && y < b.y) return true;
        if (x > garden.x0 && x < garden.x1 && y > garden.y0 - 0.2 && y < garden.y1 + 0.5) return true;
        return posts.some(([p, r]) => Math.hypot(x - p.x, (y - p.y) * 1.3) < r);
    };
    const bits = new Uint8Array(GW * GH);
    const settle = () => { for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) bits[j * GW + i] = ground(i / Q, j / Q) ? 1 : 0; };
    settle();
    const grid = (x: number, y: number) => bits[clamp(Math.round(y * Q), 0, GH - 1) * GW + clamp(Math.round(x * Q), 0, GW - 1)] === 1;
    const start = here(TOWN.hero);
    // Hills can wall off half the island, so cut passes until you can get around.
    for (let i = 0; i < 7 && openPass(start, grid, h, hillAt, gate); i++) settle();
    dropSlivers(hillAt);
    settle();

    // The lighthouse stands on the walkable shore furthest from town.
    const steps = walk(start, grid);
    const cell = (i: number): Spot => ({ x: (i % NW) / 2, y: ((i / NW) | 0) / 2 });
    let far = 0, lighthouse = start;
    for (let i = 0; i < steps.length; i++) {
        if (steps[i] <= far) continue;
        const p = cell(i);
        const roomy = [[-1.6, 0], [1.6, 0], [0, -2.4], [0, 1.6], [-1.2, 1], [1.2, 1], [-1.2, -1.6], [1.2, -1.6]].every(([dx, dy]) => !grid(p.x + dx, p.y + dy));
        if (roomy && h(p.x, p.y) < 0.13) { far = steps[i]; lighthouse = p; }
    }
    for (let j = Math.ceil((lighthouse.y - 1.3) * Q); j < lighthouse.y * Q; j++) for (let i = Math.ceil((lighthouse.x - 1.1) * Q); i <= (lighthouse.x + 1.1) * Q; i++) bits[j * GW + i] = 1;
    // A trail from the square to its door: walk downhill on the step counts.
    const way = walk(start, grid);
    if (way[Math.round(lighthouse.y * 2 + 1) * NW + Math.round(lighthouse.x * 2)] < 90) return null;
    const trail: Pt[] = [];
    let at = Math.round(lighthouse.y * 2 + 1) * NW + Math.round(lighthouse.x * 2);
    for (let n = 0; way[at] > 0; n++) {
        if (n % 5 === 0) trail.push([cell(at).x, cell(at).y]);
        at = [1, -1, NW, -NW].map((d) => at + d).filter((c) => way[c] >= 0).reduce((a, b) => (way[b] < way[a] || (way[b] === way[a] && n % 2) ? b : a), at);
    }
    trail.push([start.x, start.y]);
    // Ease the corners.
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < trail.length - 1; i++) {
        const m: Pt = [(trail[i - 1][0] + trail[i][0] * 2 + trail[i + 1][0]) / 4, (trail[i - 1][1] + trail[i][1] * 2 + trail[i + 1][1]) / 4];
        if (!blocked(m[0], m[1], grid)) trail[i] = m;
    }

    const lines = [...TOWN.paths.map((p) => p.map(([x, y]): Pt => [x + town.x, y + town.y])), trail];
    const pathAt = new Float32Array(GW * GH).fill(9);
    for (const l of lines) for (let k = 1; k < l.length; k++) {
        const [a, b] = [l[k - 1], l[k]];
        const wide = l === trail ? 0.42 : 0.62;
        for (let j = Math.max(0, Math.floor((Math.min(a[1], b[1]) - 3) * Q)); j < Math.min(GH, (Math.max(a[1], b[1]) + 3) * Q); j++)
            for (let i = Math.max(0, Math.floor((Math.min(a[0], b[0]) - 3) * Q)); i < Math.min(GW, (Math.max(a[0], b[0]) + 3) * Q); i++)
                pathAt[j * GW + i] = Math.min(pathAt[j * GW + i], toSegment(i / Q, j / Q, a, b) - wide);
    }
    const sq = here(TOWN.square);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const k = j * GW + i, x = i / Q, y = j / Q;
        pathAt[k] = Math.min(pathAt[k], Math.hypot(x - sq.x, (y - sq.y) * 1.25) - 2.3);
        if (pathAt[k] < 3) pathAt[k] += (noise2D(x * 1.7, y * 1.7, seed + 4) - 0.5) * 0.55;
    }
    const path = reader(pathAt);

    // Ponds, frozen right through.
    const iceAt = new Float32Array(GW * GH).fill(-1);
    if (isle === 2) for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const x = i / Q, y = j / Q, k = j * GW + i, far = Math.max(town.x - x, x - town.x - TOWN.w, town.y - 1 - y, y - town.y - TOWN.h);
        iceAt[k] = Math.min((fractalNoise2D((x + y * 0.6) / 10, (y - x * 0.6) / 10, 2, 2, 0.5, seed + 55) - 0.51) * 9, (height[k] - 0.085) * 14, (-0.9 - hillAt[k]) * 0.7, (pathAt[k] - 0.5) * 0.7, (far - noise2D(x / 5, y / 5, 57) * 7) * 0.3, Math.hypot(x - lighthouse.x, y - lighthouse.y) * 0.3 - 1.2,
            // Clear of the cliffs' feet too.
            (-0.5 - Math.max(hill(x, y - 0.9), hill(x, y - 1.8))) * 0.7);
    }
    if (isle === 2) round(iceAt, 5);
    const ice = reader(iceAt);

    // Woods, bushes and rocks, clear of paths and doors.
    const rng = createRng(seed + 77);
    const things: Thing[] = [];
    const buckets = new Map<number, Thing[]>();
    const key = (x: number, y: number) => (y >> 1) * 1000 + (x >> 1);
    const keep = [...houses.map((b): [Spot, number] => [b, b.w / 2 + 0.7]), ...houses.map((b): [Spot, number] => [{ x: b.x, y: b.y - 1.6 }, b.w / 2 + 0.5]), ...posts.map(([p]): [Spot, number] => [p, 1.5]), [start, 1.6] as [Spot, number], [{ x: start.x, y: start.y + 2 }, 1.4] as [Spot, number], [lighthouse, 2.6] as [Spot, number], [{ x: lighthouse.x, y: lighthouse.y + 2 }, 2] as [Spot, number], [gate, 2.4] as [Spot, number]];
    const inTown = (x: number, y: number) => across(TOWN, x - town.x) > -1 && across(TOWN, x - town.x) < 21 && y > town.y && y < town.y + TOWN.h;
    const place = (kind: ThingKind, x: number, y: number, r: number) => {
        const hy = hill(x, y);
        if (h(x, y) < 0.07 || h(x, y + 0.7) < 0.05 || (hy > -0.3 && hy < 0.6) || cliff(x, y) || cliff(x, y + 0.4) || path(x, y) < r * 0.7 || ice(x, y) > -0.25) return;
        if (x > garden.x0 - r && x < garden.x1 + r && y > garden.y0 - 0.6 && y < garden.y1 + r * 2.6) return;
        if (keep.some(([p, q]) => Math.hypot(x - p.x, y - p.y) < q + r * 0.5)) return;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++)
            for (const t of buckets.get(key(x + i * 2, y + j * 2)) ?? [])
                if (Math.hypot(x - t.x, (y - t.y) * 1.25) < (r + (t.kind === "tree" ? 0.95 : 0.5)) * 0.8) return;
        const t = { kind, x, y, v: rng.int(0, 23) };
        things.push(t);
        const k = key(x, y);
        buckets.set(k, [...(buckets.get(k) ?? []), t]);
    };
    const dry = [0, 0.07, 0.01, 0.05][isle];
    for (let i = 0; i < 15000; i++) {
        const x = rng.range(2, W - 2), y = rng.range(2, H - 2);
        const wood = fractalNoise2D(x / 6, y / 6, 2, 2, 0.5, seed + 21);
        if (i < 11000) { if (wood > (inTown(x, y) ? 0.47 : 0.53) + dry) place("tree", x, y, 0.95); }
        else if (i < 11900) place("bush", x, y, 0.5);
        else if (i < (isle === 1 ? 12600 : 12100)) place("rock", x, y, 0.5);
    }

    // Trunks and rocks block the way; bushes are for cutting.
    for (const t of things) {
        if (t.kind === "bush") continue;
        const r = t.kind === "tree" ? 0.32 : 0.45;
        for (let j = Math.ceil((t.y - r) * Q); j <= (t.y + r) * Q; j++) for (let i = Math.ceil((t.x - r) * Q); i <= (t.x + r) * Q; i++)
            if (Math.hypot(i / Q - t.x, (j / Q - t.y) * 1.3) < r) bits[j * GW + i] = 1;
    }

    // Chests and slimes only go where you can walk.
    const reach = walk(start, grid);
    const open: Spot[] = [];
    for (let i = 0; i < reach.length; i++) if (reach[i] > 34) {
        const p = cell(i);
        if (h(p.x, p.y) > (isle === 3 ? 0.05 : 0.03) && !(across(TOWN, p.x - town.x) > 2 && across(TOWN, p.x - town.x) < 20 && p.y > town.y + 3 && p.y < town.y + 16)) open.push(p);
    }
    const spread = (n: number, gap: number, taken: Spot[], ok: (p: Spot) => boolean) => {
        const out: Spot[] = [];
        for (let g = gap; out.length < n && g > 1; g *= 0.8)
            for (const p of rng.shuffle([...open])) {
                if (out.length >= n) break;
                if (ok(p) && [...taken, ...out].every((o) => Math.hypot(o.x - p.x, o.y - p.y) > g)) out.push(p);
            }
        return out;
    };
    const clear = (p: Spot) => ice(p.x, p.y) < -0.3 && [[-1, 0], [1, 0], [0, 1], [0, -1], [-1, 1], [1, 1]].every(([x, y]) => !grid(p.x + x, p.y + y)) && !things.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < 1.4);
    const chests = spread(4, 22, [lighthouse, start], (p) => path(p.x, p.y) > 2.5 && ice(p.x, p.y) < -0.3);
    const door = Math.round(lighthouse.y * 2 + 1) * NW + Math.round(lighthouse.x * 2);
    if (reach[door] < 90 || chests.length < 4 || open.length < 2500) return null;
    const near = here({ x: across(TOWN, 25), y: 8 });
    const slimes = [near, here({ x: across(TOWN, 23.6), y: 9.1 })].filter((p) => !blocked(p.x, p.y, grid)).concat(spread(15, 9, [near, ...chests], () => true)).map((p, i) => ({ ...p, big: i > 3 && i % 4 === 0 }));
    let stones: Spot[] = [], mirages: Spot[] = [];
    if (isle) {
        const taken = [lighthouse, start, ...chests];
        const many = [0, 3, 4, 3][isle];
        // The drowned bells stand out in the channels, where the tide covers them.
        if (isle === 3) { open.length = 0; for (let i = 0; i < reach.length; i++) if (reach[i] > 34) { const p = cell(i), q = h(p.x, p.y); if (q > -0.035 && q < -0.015) open.push(p); } }
        stones = spread(many, isle === 1 ? 20 : 17, taken, (p) => clear(p) && path(p.x, p.y) > (isle === 3 ? 0.8 : 1.6));
        if (stones.length < many) return null;
        if (isle === 2) {
            // A burning stick lasts so long, so no fire may be far from the one before.
            const left = [...stones], order: Spot[] = [];
            for (let at = start; left.length; at = { x: Math.round(at.x * 2) / 2, y: Math.round(at.y * 2) / 2 + 1 }) {
                const steps = walk(at, grid), n = (p: Spot) => { const k = steps[Math.round((p.y + 1) * 2) * NW + Math.round(p.x * 2)]; return k < 0 ? 9e9 : k; };
                left.sort((a, b) => n(a) - n(b));
                if (n(left[0]) > 150) return null;
                order.push((at = left.shift()!));
            }
            stones = order;
        }
        if (isle === 1) {
            // The light takes the short way round.
            const from = here(TOWN.square), far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
            const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((o) => o.map((i) => stones[i]));
            const cost = (o: Spot[]) => far(from, o[0]) + far(o[0], o[1]) + far(o[1], o[2]) + far(o[2], gate);
            stones = orders.reduce((a, b) => (cost(b) < cost(a) ? b : a));
        }
        for (const s of stones) for (let j = Math.ceil((s.y - 0.4) * Q); j <= (s.y + 0.1) * Q; j++) for (let i = Math.ceil((s.x - 0.5) * Q); i <= (s.x + 0.5) * Q; i++) bits[j * GW + i] = 1;
        // A mirror in a narrow place can shut something in. Try another island if so.
        const again = walk(start, grid), got = (p: Spot) => again[Math.round(p.y * 2) * NW + Math.round(p.x * 2)] >= 0;
        if (![...chests, ...slimes, { x: lighthouse.x, y: lighthouse.y + 0.5 }, ...stones.map((q) => ({ x: q.x, y: q.y + 1 }))].every(got)) return null;
        // On the last island there aren't any, so these are where the fish are.
        mirages = isle < 3 ? spread(4, 14, [...taken, ...stones], clear) : spread(10, 9, stones, () => true);
    }

    const tufts: Land["tufts"] = [], waves: Land["waves"] = [];
    for (let i = 0; i < 7000; i++) {
        const x = rng.range(1, W - 1), y = rng.range(1, H - 1), q = h(x, y), v = rng.int(0, 9);
        if (q > 0.06 && ice(x, y) < 0 && path(x, y) > 0.25 && !cliff(x, y) && Math.abs(hill(x, y)) > 0.2 && !grid(x, y)) tufts.push({ x, y, v });
        else if (q < (isle === 3 ? LOW : 0) - 0.035 && q > -0.3 && i % 5 === 0 && !onPier(x, y) && h(x - 0.6, y) < -0.03 && h(x + 0.6, y) < -0.03) waves.push({ x, y, v });
    }
    things.sort((a, b) => a.y - b.y);
    return { seed, isle, plan: TOWN, town, height: h, hill, path, cliff, solid: grid, things, tufts, waves, lighthouse, chests, slimes, ice, stones, mirages };
}
