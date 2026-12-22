import { clamp, createRng, noise2D } from "@ujjwalvivek/tinyts/core";
import { dot, INK, pen, steady, wobble, type Ctx } from "../art/ink";
import { colour, Painting } from "./ground";
import { blocked, H, LOW, makeLand, TILE, W, type Land } from "./land";
import type { Spot } from "./town";

// The sea between the islands. The islands on it are the real ones from this
// seed, drawn small, so the town you left is where you left it.

/** How much smaller an island is out here. */
export const SMALL = 4.2;
/** Where each island's corner sits, and how far north the fog starts. */
export const CORNERS: Spot[] = [{ x: 7, y: 52 }, { x: 76, y: 47 }, { x: 62, y: 3 }, { x: 9, y: 2.5 }];
export const FOG = 25;
export const REEF = 53;
/** Pack ice fills the north-west corner of the chart, in squares this wide. */
export const PACK = { x: 46, y: 26.5, step: 1.7 };
/** Open water in the middle of it, round the island nobody can get to. */
const lagoon = (x: number, y: number) => ((x - 22) / 16.5) ** 2 + ((y - 11) / 11.5) ** 2 < 1 + (noise2D(x / 4, y / 4, 21) - 0.5) * 0.25;
export const packed = (x: number, y: number) => x < PACK.x + noise2D(y / 5, 3, 12) * 3 && y < PACK.y + noise2D(x / 5, 9, 12) * 3 && !lagoon(x, y);
/** How far round each breath of fire the ice is gone, in tiles. */
export const MELT = 2.1;

/** One piece of it. Every other row is shifted along, and none of them sits quite straight. */
export const floe = (i: number, j: number) => {
    const k = Math.abs(i * 7 + j * 13), a = Math.sin(i * 12.9 + j * 78.2), b = Math.sin(i * 39.3 + j * 11.7);
    return { x: (i + 0.5 + (j & 1) * 0.5 + a * 0.2) * PACK.step, y: (j + 0.5 + b * 0.18) * PACK.step, k, size: 0.95 + a * b * 0.35, lean: a * 0.5 };
};

export interface Sea {
    seed: number;
    lands: Land[];
    /** Where the boat ties up at each island. */
    docks: Spot[];
    rocks: (Spot & { v: number; r: number; size: number })[];
    masts: Spot[];
    jellies: Spot[];
    bottles: Spot[];
    /** Rocks, islands and the edge of the chart. The pack ice is kept apart, since it can go. */
    solid: (x: number, y: number) => boolean;
}

/** An island's height at a spot on the sea, sinking away at the edges of its picture. */
function shore(land: Land, dock: Spot, x: number, y: number, isle: number) {
    const u = x - CORNERS[isle].x, v = y - CORNERS[isle].y, w = W / SMALL, h = H / SMALL;
    const edge = Math.min(u, v, w - u, h - v);
    if (edge < 0) return -0.3;
    // Keep a channel open to the pier.
    const out = land.plan.flip ? dock.x + 0.8 - x : x - dock.x + 0.8, lane = out > 0 ? Math.abs(y - dock.y) * 0.12 - 0.13 : 9;
    return Math.min(land.height(u * SMALL, v * SMALL), -0.3 + edge * 0.25, lane);
}

export function makeSea(seed: number): Sea {
    const rng = createRng(seed * 31 + 7), lands = CORNERS.map((_, i) => makeLand(seed, i));
    const docks = lands.map((l, i) => ({ x: CORNERS[i].x + (l.town.x + l.plan.boat.x) / SMALL, y: CORNERS[i].y + (l.town.y + l.plan.boat.y) / SMALL }));
    const dry = (x: number, y: number) => lands.some((l, i) => shore(l, docks[i], x, y, i) > (i === 3 ? LOW : 0) - 0.012);
    const rocks: Sea["rocks"] = [], masts: Spot[] = [];
    // The reef, from the fog down to the bottom of the chart, with a wreck every so often.
    const bend = (y: number) => REEF + (noise2D(y / 9, 3, seed) - 0.5) * 9;
    for (let y = FOG - 4; y < H + 1; y += 0.95) {
        // Two staggered rows of big rocks that never leave a gap, and crumbs round them.
        for (const d of [-0.7, 0.7]) rocks.push({ x: bend(y) + d + rng.range(-0.2, 0.2), y: y + d * 0.35, v: rng.int(0, 2), r: 0.75, size: rng.range(0.95, 1.5) });
        if (rng.chance(0.55)) rocks.push({ x: bend(y) + rng.pick([-1, 1]) * rng.range(1.7, 2.6), y, v: rng.int(0, 2), r: 0.4, size: rng.range(0.4, 0.7) });
    }
    for (let y = 32; y < H - 5; y += 11) { masts.push({ x: bend(y) - 3, y }); masts.push({ x: bend(y + 2.4) + 3, y: y + 2.4 }); }
    const clear = (p: Spot, r: number) => ![0, 1, 2, 3, 4, 5, 6, 7].some((k) => dry(p.x + Math.cos(k * 0.785) * r, p.y + Math.sin(k * 0.785) * r)) && !dry(p.x, p.y) && !packed(p.x, p.y) && docks.every((d) => Math.hypot(d.x - p.x, d.y - p.y) > 6);
    const spots = (n: number, r: number, gap: number, away: Spot[]) => {
        const out: Spot[] = [];
        for (let i = 0; i < 3000 && out.length < n; i++) {
            const p = { x: rng.range(4, W - 4), y: rng.range(FOG + 3, H - 4) };
            if (Math.abs(p.x - bend(p.y)) > 6 && clear(p, r) && [...away, ...out].every((q) => Math.hypot(q.x - p.x, q.y - p.y) > gap)) out.push(p);
        }
        return out;
    };
    const lone = spots(16, 1.6, 6, []);
    for (const p of lone) for (let k = rng.int(1, 3); k > 0; k--) rocks.push({ x: p.x + rng.range(-1, 1), y: p.y + rng.range(-0.7, 0.7), v: rng.int(0, 2), r: 0.6, size: rng.range(0.7, 1.2) });
    const bottles = spots(4, 1.6, 15, lone), jellies = spots(14, 1.6, 7, [...lone, ...bottles]);
    // Icebergs, up where the fog was.
    for (let i = 0, n = 0; i < 400 && n < 7; i++) {
        const p = { x: rng.range(50, W - 4), y: rng.range(4, FOG + 4) };
        if (packed(p.x - 3, p.y) || Math.abs(p.x - bend(p.y)) < 6 || !clear(p, 2.4) || rocks.some((r) => r.v === 3 && Math.hypot(r.x - p.x, r.y - p.y) < 7)) continue;
        rocks.push({ ...p, v: 3, r: 1.1, size: rng.range(0.9, 1.3) });
        n++;
    }
    const solid = (x: number, y: number) => {
        if (x < 1.5 || y < 2 || x > W - 1.5 || y > H - 1.5 || dry(x, y)) return true;
        return rocks.some((r) => Math.abs(r.x - x) < r.r && Math.abs(r.y - y) < r.r * 0.8) || masts.some((m) => Math.hypot(m.x - x, m.y - y) < 0.4);
    };
    rocks.sort((a, b) => a.y - b.y);
    return { seed, lands, docks, rocks, masts, jellies, bottles, solid };
}

/** Can you sail, hooking over the reef, from any pier to any other? Used by `npm run check`. */
export function checkSea(sea: Sea): string[] {
    // The first three without the lantern, then the last one through the ice.
    const iced = { ...sea, docks: sea.docks.slice(0, 3), solid: (x: number, y: number) => packed(x, y) || sea.solid(x, y) };
    return [...new Set([...sail(iced), ...sail(sea)])];
}
function sail(sea: Sea): string[] {
    const w = W * 2, h = H * 2, seen = new Uint8Array(w * h), at = (p: Spot) => Math.round(p.y * 2) * w + Math.round(p.x * 2);
    const q = [at(sea.docks[0])];
    seen[q[0]] = 1;
    const go = (n: number) => { if (n >= 0 && n < seen.length && !seen[n] && !blocked((n % w) / 2, ((n / w) | 0) / 2, sea.solid)) { seen[n] = 1; q.push(n); } };
    for (let i = 0; i < q.length; i++) {
        const x = (q[i] % w) / 2, y = ((q[i] / w) | 0) / 2;
        for (const d of [1, -1, w, -w]) go(q[i] + d);
        for (const m of sea.masts) if (Math.abs(m.y - y) < 0.6 && Math.abs(m.x - x) < 7.2 && !sea.masts.some((o) => o !== m && Math.abs(o.y - y) < 0.8 && (o.x - x) * (o.x - m.x) < 0)) go(at({ x: m.x - Math.sign(m.x - x), y: m.y }));
    }
    const near = (p: Spot) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => seen[at({ x: p.x + a, y: p.y + b })]));
    return [
        ...sea.docks.flatMap((d, i) => (near(d) ? [] : [`can't sail to island ${i + 1}`])),
        ...(sea.bottles.length < 4 || sea.bottles.some((b) => !near(b)) ? ["a bottle out of reach"] : []),
    ];
}

/** The sea and the small islands, painted like the big ones. */
export class Ocean extends Painting {
    private views: Land[];
    constructor(private sea: Sea) {
        super(W, H);
        this.views = sea.lands.map((l, i) => ({ ...l, height: (x: number, y: number) => shore(l, sea.docks[i], CORNERS[i].x + x / SMALL, CORNERS[i].y + y / SMALL, i) }));
    }
    protected pixel(px: number, py: number, step: number) {
        let at = 0;
        // Whichever island is closest.
        let best = 1e9;
        CORNERS.forEach((c, i) => { const d = Math.max(Math.abs(px / TILE - c.x - W / SMALL / 2) - W / SMALL / 2, Math.abs(py / TILE - c.y - H / SMALL / 2) - H / SMALL / 2); if (d < best) { best = d; at = i; } });
        const c = CORNERS[at];
        colour(this.views[at], (px - c.x * TILE) * SMALL, (py - c.y * TILE) * SMALL, step * SMALL * 0.8, px, py);
    }
    protected lines(g: Ctx, x0: number, y0: number) {
        const small = (p: Spot, i: number): Spot => ({ x: (CORNERS[i].x + p.x / SMALL) * TILE, y: (CORNERS[i].y + p.y / SMALL) * TILE });
        const near = (p: Spot) => p.x > x0 - 30 && p.y > y0 - 30 && p.x < x0 + 286 && p.y < y0 + 286;
        this.sea.lands.forEach((l, i) => {
            for (const t of l.things) {
                const p = small(t, i);
                if (t.kind !== "tree" || !near(p) || this.views[i].height(t.x, t.y) < 0.01) continue;
                dot(g, p.x, p.y - 4, 5, 5); dot(g, p.x, p.y - 4, 3.8, 3.8, i === 2 ? "#e6eef0" : i === 3 ? "#6f9484" : i ? "#8aa85a" : t.v === 7 ? "#d3893f" : "#7da35a");
            }
            for (const b of l.plan.houses) {
                const p = small({ x: b.x + l.town.x, y: b.y + l.town.y }, i);
                if (!near(p)) continue;
                steady(p.x | 0);
                g.fillStyle = ["#f7e8c6", "#eccb9a", "#b98a68", "#a99a8c"][i]; g.fillRect(p.x - 7, p.y - 10, 14, 10);
                pen(g, [[p.x - 7, p.y - 10], [p.x + 7, p.y - 10], [p.x + 7, p.y], [p.x - 7, p.y]], 1.6, INK, true);
                g.fillStyle = i === 2 ? "#eef4f4" : i === 3 ? "#6f8a8c" : i ? "#d99a6c" : ["#d2573f", "#5b87b0", "#d9a441"][b.roof]; g.fillRect(p.x - 9, p.y - 16, 18, 7);
                pen(g, [[p.x - 9, p.y - 16], [p.x + 9, p.y - 16], [p.x + 9 + wobble(0, 1), p.y - 9], [p.x - 9, p.y - 9]], 1.6, INK, true);
            }
        });
    }
}
export const foggy = (y: number) => clamp((FOG + 3 - y) / 5, 0, 1);
