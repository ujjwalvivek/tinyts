import { blot, dot, hatch, INK, pen, RED, ring, shape, steady, wobble, type Ctx, type Pt } from "./ink";
import type { Sheet, Sprite } from "./sheet";

// Everything in the cellar: doors, posts, the hook, and the things that live there.

const STONE = "#c9bfae", IRON = "#8b8494", GOLD = "#f3bf4a", WOOD = "#a9784c", VINE = "#6d8f5a", DARK = "#4c6b4c";

/** A door hung in a wall facing you, 64 wide. */
function door(g: Ctx, kind: "lock" | "bars" | "boss") {
    const wood = kind === "boss" ? "#7d5a68" : WOOD;
    if (kind === "bars") {
        for (let i = 0; i < 6; i++) { pen(g, [[9 + i * 11, 6], [9 + i * 11, 46]], 4); pen(g, [[9 + i * 11, 8], [9 + i * 11, 45]], 1.8, IRON); }
        for (const y of [16, 34]) pen(g, [[4, y], [70, y]], 3.2);
        return;
    }
    shape(g, [[4, 48], [4, 12], [20, 4], [54, 4], [70, 12], [70, 48]], wood, 3, 1, 0);
    for (const x of [15, 26, 48, 59]) pen(g, [[x, 7], [x, 47]], 1.4);
    pen(g, [[37, 4], [37, 48]], 2.2);
    for (const y of [15, 39]) pen(g, [[5, y], [69, y]], 2.6, kind === "boss" ? VINE : INK);
    if (kind === "boss") {
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) pen(g, [[37 + s * (4 + k * 8), 12 + k * 8], [37 + s * (10 + k * 8), 6 + k * 8]], 2, DARK);
        shape(g, ring(37, 26, 11, 11, 14), GOLD, 2.6, 1, 0);
        dot(g, 37, 23, 3.2); blot(g, [[35.5, 24], [38.5, 24], [40, 32], [34, 32]]);
    } else {
        shape(g, [[30, 20], [44, 20], [44, 34], [30, 34]], GOLD, 2.2, 1, 0);
        dot(g, 37, 25, 2.2); pen(g, [[37, 26], [37, 30]], 2);
    }
}
/** The same door in a side wall, seen along its edge. */
function edge(g: Ctx, kind: "lock" | "bars") {
    if (kind === "bars") {
        for (let i = 0; i < 6; i++) { pen(g, [[12, 6 + i * 11], [12, 30 + i * 11]], 3.6); dot(g, 12, 6 + i * 11, 3, 3, IRON); }
        return;
    }
    shape(g, [[5, 4], [19, 4], [19, 92], [5, 92]], WOOD, 2.8, 1, 0);
    for (const y of [18, 78]) pen(g, [[4, y], [20, y]], 2.6);
    shape(g, [[6, 40], [18, 40], [18, 56], [6, 56]], GOLD, 2, 1, 0);
    dot(g, 12, 47, 2);
}

function thistle(g: Ctx, mood: "calm" | "full" | "spit" | "shut", lean: number) {
    const x = 32 + lean, y = 30 + (mood === "spit" ? 6 : mood === "shut" ? 12 : 0);
    pen(g, [[32, 60], [32 + lean * 0.4, 48], [x, y + 8]], 5);
    pen(g, [[32, 60], [32 + lean * 0.4, 48], [x, y + 8]], 2.4, VINE);
    for (const s of [-1, 1]) shape(g, [[32, 60], [32 + s * 12, 50], [32 + s * 20, 54], [32 + s * 14, 60]], VINE, 2, 1, 0);
    const r = mood === "full" ? 15 : mood === "spit" ? 11 : 12;
    if (mood === "shut") { shape(g, [[x - 10, y + 8], [x - 7, y - 6], [x, y - 13], [x + 7, y - 6], [x + 10, y + 8]], VINE, 2.4, 1, 0); pen(g, [[x, y - 11], [x, y + 6]], 1.5); return; }
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; pen(g, [[x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7], [x + Math.cos(a) * (r + 8), y + Math.sin(a) * (r + 7)]], 3, i % 2 ? "#a4679a" : "#c07fae"); }
    shape(g, ring(x, y, r, r * 0.92, 16, 0.05), VINE, 2.6, 1, 0.5);
    for (const s of [-1, 1]) { dot(g, x + s * r * 0.4, y - 2, 1.9, 2.6); pen(g, [[x + s * r * 0.7, y - 7], [x + s * r * 0.15, y - 5]], 1.9); }
    dot(g, x, y + 6, mood === "spit" ? 5 : mood === "full" ? 1.8 : 2.6, mood === "spit" ? 4.4 : 2);
}

function crab(g: Ctx, step: number, pot: boolean, mood: "calm" | "angry" | "hurt") {
    const x = 36, y = 42;
    for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) { const l = Math.sin(step * Math.PI + k * 2) * 2.4; pen(g, [[x + s * 10, y + 2], [x + s * (19 + k * 2), y - 3 + k * 4 + l], [x + s * (21 + k * 2), y + 6 + k * 3]], 2.6); }
        const up = mood === "angry" ? 9 : 0;
        shape(g, ring(x + s * 22, y - 7 - up, 6.5, 5.5, 10), "#d3703f", 2.2, 1, 0);
        pen(g, [[x + s * 22, y - 12 - up], [x + s * 23, y - 7 - up]], 2);
    }
    shape(g, ring(x, y, 15, 10, 16), "#d3703f", 2.6, 1, 0);
    for (const s of [-1, 1]) {
        if (mood === "hurt") { pen(g, [[x + s * 5 - 2, y - 1], [x + s * 5 + 2, y + 3]], 1.8); pen(g, [[x + s * 5 + 2, y - 1], [x + s * 5 - 2, y + 3]], 1.8); }
        else { dot(g, x + s * 5, y + 1, 3, 3.4, "#fff8e6"); dot(g, x + s * 5, y + 1.6, 1.6, 2); }
        if (mood === "angry") pen(g, [[x + s * 9, y - 5], [x + s * 2, y - 2]], 2);
    }
    if (pot) saucepan(g, x, y - 5);
}
/** Its helmet. Somebody's kitchen is missing one. */
function saucepan(g: Ctx, x: number, y: number) {
    pen(g, [[x + 14, y - 9], [x + 31, y - 15]], 5.4);
    pen(g, [[x + 16, y - 10], [x + 30, y - 15]], 2.4, WOOD);
    shape(g, [[x - 17, y + 1], [x - 14, y - 19], [x + 14, y - 19], [x + 17, y + 1]], IRON, 2.8, 1, 0);
    pen(g, [[x - 10, y - 15], [x - 11, y - 5]], 2.4, "#e4e2ea");
    pen(g, [[x - 18, y + 1], [x + 18, y + 1]], 3);
}

/** Old Bramble: a knot of thorns with one tired eye, and a lamp it swallowed. */
function bramble(g: Ctx, mood: "shut" | "wind" | "open" | "hurt") {
    const x = 110, y = 104, open = mood === "open" || mood === "hurt", r = mood === "wind" ? 62 : 58;
    for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + 0.2, k = 1 + Math.sin(i * 2.7) * 0.12, q: Pt[] = [];
        for (let t = 0; t <= 4; t++) { const b = a + t * 0.13, d = r * (0.82 + t * 0.12) * k; q.push([x + Math.cos(b) * d, y + Math.sin(b) * d * 0.82]); }
        pen(g, q, 11); pen(g, q, 6.6, i % 2 ? VINE : DARK);
    }
    shape(g, ring(x, y, r, r * 0.84, 26, 0.045), DARK, 4, 1, 1);
    // Vines wound round it, with thorns
    for (let k = 0; k < 6; k++) {
        const a = k * 1.05 + 0.4, p: Pt[] = [];
        for (let t = 0; t <= 8; t++) { const u = -1 + t / 4; const vx = u * r * 0.93, vy = Math.sin(a) * r * 0.62 * Math.sqrt(Math.max(0, 1 - u * u * 0.9)); p.push([x + vx, y + vy + Math.cos(a) * 6 * u]); }
        if (open && Math.abs(Math.sin(a)) < 0.55) continue;
        pen(g, p, 8); pen(g, p, 4.4, VINE);
        for (let t = 1; t < 8; t += 2) blot(g, [[p[t][0] - 4, p[t][1] - 2], [p[t][0] + 4, p[t][1] - 2], [p[t][0] + wobble(-2, 2), p[t][1] - 12]], INK);
    }
    if (open) {
        blot(g, ring(x, y + 4, 34, 27, 20, 0.08));
        g.globalAlpha = 0.45; dot(g, x, y + 4, 30, 24, GOLD); g.globalAlpha = 1;
        shape(g, ring(x, y + 5, 19, 19, 18), GOLD, 3, 1, 0);
        if (mood === "hurt") { pen(g, [[x - 7, y - 2], [x + 7, y + 11]], 3.6); pen(g, [[x + 7, y - 2], [x - 7, y + 11]], 3.6); }
        else { dot(g, x, y + 5, 5.5, 10); pen(g, [[x - 11, y - 5], [x - 6, y - 9]], 3, "#fff8e0"); }
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; blot(g, [[x + Math.cos(a - 0.14) * 35, y + 4 + Math.sin(a - 0.14) * 28], [x + Math.cos(a + 0.14) * 35, y + 4 + Math.sin(a + 0.14) * 28], [x + Math.cos(a) * 24, y + 4 + Math.sin(a) * 19]], VINE); }
    } else {
        shape(g, ring(x, y + 2, 20, mood === "wind" ? 13 : 8, 16), "#f7ead0", 3, 1, 0);
        dot(g, x, y + 3, 6, mood === "wind" ? 9 : 5.5);
        pen(g, [[x - 25, y - (mood === "wind" ? 17 : 6)], [x, y - (mood === "wind" ? 9 : 7)], [x + 25, y - (mood === "wind" ? 17 : 6)]], 5);
    }
}

export function makeCellar(s: Sheet) {
    let seed = 700;
    const add = (w: number, h: number, ox: number, oy: number, f: (g: Ctx) => void): Sprite => { steady(seed++); return s.add(w, h, ox, oy, f); };
    const lots = (n: number, f: (i: number) => Sprite) => Array.from({ length: n }, (_, i) => f(i));
    return {
        doors: { lock: add(74, 52, 37, 48, (g) => door(g, "lock")), bars: add(74, 52, 37, 48, (g) => door(g, "bars")), boss: add(74, 52, 37, 48, (g) => door(g, "boss")) },
        edges: { lock: add(24, 98, 12, 64, (g) => edge(g, "lock")), bars: add(24, 98, 12, 64, (g) => edge(g, "bars")) },
        post: add(40, 50, 20, 42, (g) => {
            dot(g, 21, 43, 15, 5, "rgba(43,37,54,.2)");
            shape(g, [[11, 41], [13, 17], [27, 17], [29, 41], [20, 44]], WOOD, 2.7, 1, 0.5);
            shape(g, ring(20, 15, 11, 5.5, 12), "#d9a86c", 2.5, 1, 0);
            for (const y of [25, 30, 35]) { pen(g, [[10, y], [20, y + 3], [30, y]], 4.4); pen(g, [[11, y], [20, y + 3], [29, y]], 2, "#efe0bb"); }
        }),
        pot: add(36, 38, 18, 33, (g) => {
            shape(g, [[9, 12], [27, 12], [31, 22], [26, 33], [10, 33], [5, 22]], "#c47a52", 2.5, 1, 0.8);
            shape(g, ring(18, 11, 10, 4, 12), INK, 2, 1, 0);
            pen(g, [[7, 21], [14, 18], [21, 22], [29, 19]], 1.7, "#f7e8c6");
        }),
        shards: lots(3, () => add(14, 12, 7, 6, (g) => shape(g, ring(7, 6, 4, 3, 5, 0.35), "#c47a52", 1.4, 1, 0))),
        crate: add(44, 50, 22, 42, (g) => {
            shape(g, [[4, 14], [40, 14], [40, 45], [4, 45]], WOOD, 3, 1, 0);
            shape(g, [[4, 14], [9, 4], [35, 4], [40, 14]], "#d9a86c", 2.6, 1, 0);
            pen(g, [[5, 15], [39, 44]], 2.4); pen(g, [[39, 15], [5, 44]], 2.4);
            shape(g, ring(22, 28, 7, 7, 10), IRON, 2.4, 1, 0); dot(g, 22, 28, 3, 3, INK);
        }),
        plates: [false, true].map((down) => add(44, 36, 22, 20, (g) => {
            shape(g, [[4, 5], [40, 5], [40, 31], [4, 31]], down ? "#9d948c" : STONE, down ? 1.8 : 2.8, 1, down ? 0 : 1);
            pen(g, [[10, 11], [34, 11], [34, 25], [10, 25]], 1.4, INK, true);
            if (!down) dot(g, 22, 18, 4, 3.4, RED);
        })),
        anchor: add(30, 34, 15, 17, (g) => {
            shape(g, ring(15, 6, 4, 4, 9), IRON, 2, 1, 0);
            pen(g, [[15, 9], [15, 30]], 5); pen(g, [[15, 10], [15, 28]], 2, "#c5c0cc");
            pen(g, [[8, 13], [22, 13]], 4);
            pen(g, [[4, 19], [6, 27], [15, 31], [24, 27], [26, 19]], 5); pen(g, [[5, 21], [7, 26], [15, 29.4], [23, 26], [25, 21]], 1.8, "#c5c0cc");
        }),
        key: add(26, 34, 13, 28, (g) => { shape(g, ring(13, 9, 7, 7, 12), GOLD, 2.4, 1, 0); dot(g, 13, 9, 2.6); pen(g, [[13, 16], [13, 30]], 5); pen(g, [[13, 15], [13, 29]], 2.2, GOLD); pen(g, [[14, 28], [20, 28]], 3); pen(g, [[14, 23], [18, 23]], 3); }),
        bosskey: add(34, 42, 17, 36, (g) => { for (const a of [-0.9, 0, 0.9]) shape(g, ring(17 + Math.sin(a) * 8, 13 - Math.cos(a) * 6, 5.5, 5.5, 10), VINE, 2.2, 1, 0); shape(g, ring(17, 14, 5, 5, 10), GOLD, 2, 1, 0); pen(g, [[17, 19], [17, 39]], 6); pen(g, [[17, 19], [17, 38]], 2.6, GOLD); pen(g, [[18, 36], [27, 36]], 3.6); pen(g, [[18, 29], [25, 29]], 3.6); }),
        note: add(34, 30, 17, 28, (g) => { shape(g, [[5, 5], [29, 3], [30, 25], [6, 27]], "#fbf3dc", 2.2, 1, 0.6); for (let i = 0; i < 4; i++) pen(g, [[10, 10 + i * 4], [25 - (i % 2) * 5, 9 + i * 4]], 1.2); dot(g, 17, 5, 2, 2, RED); }),
        stairs: add(80, 60, 40, 50, (g) => { for (let i = 0; i < 5; i++) shape(g, [[8 + i * 3, 50 - i * 9], [72 - i * 3, 50 - i * 9], [70 - i * 3, 41 - i * 9], [10 + i * 3, 41 - i * 9]], i % 2 ? STONE : "#e6dcc4", 2.2, 1, 0); }),
        torch: lots(2, (i) => add(26, 44, 13, 40, (g) => { g.globalAlpha = 0.28; dot(g, 13, 14, 12, 12, GOLD); g.globalAlpha = 1; pen(g, [[13, 24], [13, 38]], 4); shape(g, i ? [[13, 4], [18, 13], [16, 22], [10, 22], [8, 14]] : [[11, 3], [19, 12], [17, 21], [9, 22], [7, 13]], "#e8743a", 2.2, 1, 0); dot(g, 13, 18, 2.6, 3, GOLD); })),
        thistle: Object.fromEntries((["calm", "full", "spit", "shut"] as const).map((m) => [m, [0, 1].map((i) => add(64, 66, 32, 60, (g) => thistle(g, m, i ? 2 : -1)))])) as Record<"calm" | "full" | "spit" | "shut", Sprite[]>,
        seed: add(18, 18, 9, 9, (g) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; pen(g, [[9, 9], [9 + Math.cos(a) * 7.5, 9 + Math.sin(a) * 7.5]], 1.8); } shape(g, ring(9, 9, 4.6, 4.6, 9), "#c07fae", 1.8, 1, 0); }),
        crab: { pot: lots(2, (i) => add(72, 62, 36, 54, (g) => crab(g, i, true, "calm"))), rush: lots(2, (i) => add(72, 62, 36, 54, (g) => crab(g, i, true, "angry"))), bare: lots(2, (i) => add(72, 62, 36, 54, (g) => crab(g, i, false, "calm"))), hurt: add(72, 62, 36, 54, (g) => crab(g, 0, false, "hurt")) },
        pan: add(64, 36, 28, 28, (g) => saucepan(g, 28, 28)),
        bramble: Object.fromEntries((["shut", "wind", "open", "hurt"] as const).map((m) => [m, add(220, 190, 110, 150, (g) => bramble(g, m))])) as Record<"shut" | "wind" | "open" | "hurt", Sprite>,
        knot: lots(3, () => add(46, 44, 23, 26, (g) => {
            for (const a of [0.5, 2.2, 3.9, 5.4]) { const q = a + wobble(-0.3, 0.3); blot(g, [[23 + Math.cos(q - 0.3) * 11, 24 + Math.sin(q - 0.3) * 9], [23 + Math.cos(q + 0.3) * 11, 24 + Math.sin(q + 0.3) * 9], [23 + Math.cos(q) * 21, 24 + Math.sin(q) * 18]]); }
            shape(g, ring(23, 24, 12, 10, 12, 0.08), VINE, 2.8, 1, 0.6); pen(g, [[16, 21], [22, 18], [29, 21]], 1.7);
        })),
        tip: add(52, 52, 26, 34, (g) => {
            for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.52; pen(g, [[26, 32], [26 + Math.cos(a) * 21, 32 + Math.sin(a) * 25]], 6); pen(g, [[26, 32], [26 + Math.cos(a) * 19, 32 + Math.sin(a) * 23]], 2.6, "#a4679a"); }
            shape(g, ring(26, 33, 12, 9, 12), "#c07fae", 2.8, 1, 0); shape(g, ring(26, 32, 5, 4, 8), GOLD, 2, 1, 0);
        }),
        crack: lots(2, () => add(40, 26, 20, 13, (g) => { for (let i = 0; i < 5; i++) { const a = wobble(0, 6.28); pen(g, [[20, 13], [20 + Math.cos(a) * 8, 13 + Math.sin(a) * 5], [20 + Math.cos(a + 0.4) * 16, 13 + Math.sin(a + 0.4) * 10]], 2); } })),
        hatchMark: add(8, 8, 4, 4, (g) => hatch(g, 1, 1, 6, 6, 2)),
    };
}
export type Cellar = ReturnType<typeof makeCellar>;
