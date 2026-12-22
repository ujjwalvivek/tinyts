import { blot, CREAM, dot, hatch, INK, pen, RED, ring, shape, steady, wobble, type Ctx, type Pt } from "./ink";
import type { Facing } from "./people";
import type { Sheet, Sprite } from "./sheet";
import { TILE } from "../world/land";
import type { House } from "../world/town";

// The desert island and what's under it.

const SAND = "#e6c48c", CLAY = "#d99a6c", STONE = "#d8b48c", GOLD = "#f3bf4a", GREEN = "#7c9a5c", GLASS = "#a9d3cf", BUG = "#4b6a86", SHELL = "#c0603f";

/** A flat house of baked mud, with a striped awning. */
function mudHouse(g: Ctx, b: House) {
    const w = b.w * TILE, x0 = 16, x1 = 16 + w, top = 44, floor = 128, c = (x0 + x1) / 2, tint = ["#eccb9a", "#e8bd8f", "#f0d6ac"][b.roof];
    if (b.shop) { shape(g, Array.from({ length: 13 }, (_, i): Pt => { const a = Math.PI + (i / 12) * Math.PI; return [c + Math.cos(a) * 34, top + 2 + Math.sin(a) * 30]; }), "#5b87b0", 2.8, 0.9, 0); pen(g, [[c, 15], [c, 5]], 2.4); }
    shape(g, [[x0 + 2, top], [x1 - 2, top], [x1 + 1, floor], [x0 - 1, floor]], tint, 3, 1);
    shape(g, [[x0 - 3, top - 8], [x1 + 3, top - 8], [x1 + 3, top + 3], [x0 - 3, top + 3]], tint, 2.6, 1, 0);
    for (let x = x0 + 14; x < x1 - 8; x += 24) { dot(g, x, top + 13, 3.2, 3.2); dot(g, x, top + 12.4, 1.8, 1.8, "#a36f45"); }
    hatch(g, x1 - 30, top + 22, 24, 40, 5);
    shape(g, [[c - 12, floor], [c - 12, floor - 32], [c - 7, floor - 40], [c + 7, floor - 40], [c + 12, floor - 32], [c + 12, floor]], "#6f8f9a", 2.4, 1, 0);
    dot(g, c + 6, floor - 15, 2);
    for (const x of [x0 + 12, x1 - 34]) { shape(g, [[x, 72], [x + 20, 72], [x + 20, 90], [x, 90]], INK, 2, 1, 0); pen(g, [[x + 10, 73], [x + 10, 89]], 1.6, tint); }
    for (let i = 0; i < 5; i++) shape(g, [[c - 25 + i * 10, floor - 54], [c - 15 + i * 10, floor - 54], [c - 14 + i * 10.4, floor - 38], [c - 26 + i * 10.4, floor - 38]], i % 2 ? CREAM : [RED, "#d9a441", "#5b87b0"][b.roof], 1.6, 1, 0);
    pen(g, [[x0 - 6, floor + 2], [x1 + 8, floor + 3]], 1.8);
}
function palm(g: Ctx, i: number) {
    const c = 34, lean = (i % 3) * 3 - 3, top: Pt = [c + lean, 28];
    pen(g, [[c - 2, 81], [c + lean * 0.3 - 1, 56], top], 8);
    pen(g, [[c - 2, 80], [c + lean * 0.3 - 1, 56], top], 4.4, "#b98a58");
    for (let y = 36; y < 78; y += 8) pen(g, [[c - 4 + lean * (1 - (y - 28) / 53), y], [c + 3 + lean * (1 - (y - 28) / 53), y + 1.5]], 1.4);
    for (let k = 0; k < 7; k++) {
        const a = Math.PI * (1.08 + (k / 6) * 0.84) + (k === 0 ? -0.45 : k === 6 ? 0.45 : 0), l = 27 + (k % 2) * 3;
        const tip: Pt = [top[0] + Math.cos(a) * l, top[1] + Math.sin(a) * l * 0.62 + 7], mid: Pt = [top[0] + Math.cos(a) * l * 0.55, top[1] + Math.sin(a) * l * 0.75 - 3];
        shape(g, [top, [mid[0], mid[1] - 4], tip, [mid[0], mid[1] + 4]], i % 2 ? "#6f9a5a" : "#8aa85a", 2, 1, 0);
    }
    for (const x of [-3, 3]) dot(g, top[0] + x, top[1] + 3, 3, 3, "#8a5a3a");
}
function plainCactus(g: Ctx, i: number) {
    const c = 34, h = 40 + (i % 2) * 10;
    for (const [s, y, l] of [[-1, 58, 15], [1, 50, 18]]) { pen(g, [[c, y], [c + s * 14, y], [c + s * 14, y - l]], 12); pen(g, [[c, y], [c + s * 14, y], [c + s * 14, y - l]], 7.6, GREEN); }
    pen(g, [[c, 80], [c, 80 - h]], 18); pen(g, [[c, 80], [c, 80 - h]], 13, GREEN);
    for (const x of [-3, 3]) pen(g, [[c + x, 76], [c + x, 84 - h]], 1.2);
    for (let k = 0; k < 7; k++) { const y = 74 - k * 6; pen(g, [[c + (k % 2 ? 7 : -7), y], [c + (k % 2 ? 11 : -11), y - 2]], 1.3); }
    if (i % 3 === 0) shape(g, ring(c, 78 - h, 5, 4, 8, 0.1), "#d9667a", 1.8, 1, 0);
}
/** The one that spits. */
function cactus(g: Ctx, mood: "calm" | "full" | "spit" | "shut", lean: number) {
    const x = 32 + lean, w = mood === "full" ? 17 : 13, top = mood === "shut" ? 32 : 16;
    shape(g, [[x - w, 58], [x - w - 1, top + 14], [x - w * 0.6, top + 3], [x, top], [x + w * 0.6, top + 3], [x + w + 1, top + 14], [x + w, 58]], GREEN, 2.8, 1, 0.5);
    for (const d of [-w * 0.55, 0, w * 0.55]) pen(g, [[x + d, top + 7], [x + d, 56]], 1.1);
    for (let k = 0; k < 6; k++) pen(g, [[x + (k % 2 ? w : -w), top + 14 + k * 6], [x + (k % 2 ? w + 5 : -w - 5), top + 12 + k * 6]], 1.4);
    shape(g, ring(x, top - 1, 6, 4.4, 8, 0.12), "#d9667a", 2, 1, 0);
    if (mood === "shut") return;
    for (const s of [-1, 1]) { dot(g, x + s * 5.5, top + 15, 2, 2.8); pen(g, [[x + s * 9, top + 9], [x + s * 2.5, top + 11.5]], 1.9); }
    dot(g, x, top + 25, mood === "spit" ? 5.4 : mood === "full" ? 1.8 : 3, mood === "spit" ? 4.8 : 1.8);
}
function scorpion(g: Ctx, mood: "snap" | "out" | "hurt", i: number) {
    const x = 40, y = 52, up = mood === "snap" ? 12 : 0;
    // Tail first, curling over
    const tail: Pt[] = [[x - 10, y - 4], [x - 19, y - 14], [x - 18, y - 28], [x - 6, y - 34 - up * 0.4], [x + 5 + up * 0.4, y - 29]];
    pen(g, tail, 9); pen(g, tail, 5, SHELL);
    blot(g, [[x + 3, y - 33], [x + 14 + up * 0.5, y - 24 + up * 0.3], [x + 5, y - 24]]);
    for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) pen(g, [[x - 4 + k * 5, y + 1], [x - 4 + k * 5 + s * 11, y + 1 + Math.sin(i * 3 + k) * 2.5 + s * 2], [x - 4 + k * 5 + s * 14, y + 7 + s]], 2.2);
        const cx = x + s * 21, cy = y - 8 - up;
        pen(g, [[x + s * 10, y - 4], [cx, cy]], 5); pen(g, [[x + s * 10, y - 4], [cx, cy]], 2, SHELL);
        shape(g, ring(cx + s * 2, cy - 4, 7, 6, 10), SHELL, 2.2, 1, 0);
        blot(g, [[cx + s * 2, cy - 5], [cx + s * 6, cy - 12], [cx - s * 1, cy - 11]]);
    }
    shape(g, ring(x, y - 3, 14, 9.5, 14), SHELL, 2.7, 1, 0.4);
    for (const s of [-1, 1]) {
        if (mood === "hurt") { pen(g, [[x + s * 5 - 2, y - 6], [x + s * 5 + 2, y - 1]], 1.8); pen(g, [[x + s * 5 + 2, y - 6], [x + s * 5 - 2, y - 1]], 1.8); }
        else { dot(g, x + s * 5, y - 4, 3, 3.4, "#fff8e6"); dot(g, x + s * 5, y - 3.4, 1.6, 2); }
        if (mood === "snap") pen(g, [[x + s * 9, y - 10], [x + s * 2, y - 7]], 2);
    }
}
function mound(g: Ctx, h: number) {
    shape(g, [[6, 26], [13, 26 - h * 0.6], [24, 26 - h], [36, 26 - h * 0.7], [44, 26]], SAND, 2.4, 1, 0);
    pen(g, [[18, 24 - h * 0.45], [26, 26 - h * 0.62], [33, 25 - h * 0.4]], 1.4);
}
/** The glass a mirror stands in, from in front, from behind and between. way: 0 side, 1 part turned, 2 facing you, 3 part away, 4 away. */
function stone(g: Ctx, way: number) {
    const c = 36, y = 38, w = [6, 17, 23, 17, 23][way], back = way > 2;
    shape(g, [[c - 20, 92], [c - 16, 76], [c + 16, 76], [c + 20, 92]], STONE, 2.8, 1);
    pen(g, [[c - 14, 82], [c + 13, 82]], 1.4);
    pen(g, [[c, 78], [c, 64]], 6); pen(g, [[c, 78], [c, 64]], 2.6, GOLD);
    shape(g, ring(c + (way === 0 ? 2 : 0), y, w + 4, 29, 22), back ? "#b98a58" : GOLD, 2.8, 1, 0);
    if (back) { for (const s of [-1, 1]) pen(g, [[c, y - 22], [c + s * w * 0.8, y + 14]], 2); return; }
    shape(g, ring(c + (way === 0 ? 4 : way === 1 ? 2 : 0), y, Math.max(3, w - 1), 23, 20), GLASS, 2, 1, 0);
    if (way) pen(g, [[c - w * 0.3, y - 12], [c + w * 0.25, y - 18]], 2.6, "#fffdf2");
}
/** A statue holding a mirror on the slant: "a" leans like /, "b" like \. */
function statue(g: Ctx, lean: number) {
    const c = 26;
    shape(g, [[c - 16, 52], [c - 14, 40], [c + 14, 40], [c + 16, 52]], STONE, 2.6, 1, 0.5);
    dot(g, c, 27, 17, 12, "rgba(43,37,54,.12)");
    const a: Pt = [c - 15, 26 + lean * 12], b: Pt = [c + 15, 26 - lean * 12];
    pen(g, [[c, 41], [c, 28]], 6); pen(g, [[c, 41], [c, 28]], 2.6, GOLD);
    pen(g, [a, b], 12); pen(g, [a, b], 7.6, GOLD); pen(g, [a, b], 4, GLASS);
    pen(g, [[c - 8, 26 + lean * 6.4 - 1], [c + 1, 26 - lean * 0.8 - 1]], 1.6, "#fffdf2");
}
function eye(g: Ctx, mood: "shut" | "open" | "glare" | "blink") {
    const c = 28;
    shape(g, [[c - 18, 62], [c - 20, 26], [c - 11, 10], [c + 11, 10], [c + 20, 26], [c + 18, 62]], STONE, 3, 1, 0.8);
    pen(g, [[c - 14, 18], [c, 14], [c + 14, 18]], 2);
    for (const s of [-1, 1]) pen(g, [[c + s * 19, 40], [c + s * 13, 42]], 1.6);
    pen(g, [[c - 8, 53], [c + 8, 53]], 2.4);
    if (mood === "shut" || mood === "blink") { shape(g, ring(c, 34, 13, 9, 16), "#c49a72", 2.4, 1, 0); pen(g, [[c - 12, 35], [c, mood === "blink" ? 32 : 39], [c + 12, 35]], 2.6); return; }
    if (mood === "glare") { g.globalAlpha = 0.4; dot(g, c + 2, 34, 23, 18, GOLD); g.globalAlpha = 1; }
    shape(g, ring(c, 34, 13, mood === "open" ? 9 : 11, 16), "#fff8e0", 2.6, 1, 0);
    dot(g, c + 4, 34, 6, 7, GOLD); dot(g, c + 5, 34, 2.8, 4.6);
}
function scarab(g: Ctx, i: number, back: boolean) {
    const x = 28, y = 30;
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const l = Math.sin(i * Math.PI + k * 2) * 2.4; pen(g, back ? [[x - 7 + k * 7, y - 3], [x - 9 + k * 9 + s * 3, y - 17 + l * s]] : [[x - 7 + k * 6, y + 2], [x - 9 + k * 8, y + 8 + (s > 0 ? l : -l)]], 2.2); }
    shape(g, ring(x, y, 15, 11, 16), back ? "#8fa8b8" : BUG, 2.7, 1, 0.4);
    if (back) { for (const d of [-5, 1, 7]) pen(g, [[x + d, y - 8], [x + d, y + 8]], 1.3); for (const s of [-1, 1]) { pen(g, [[x + 15 + s * 3 - 2, y - 3], [x + 15 + s * 3 + 2, y + 1]], 1.5); } return; }
    pen(g, [[x - 12, y - 3], [x + 4, y - 4], [x + 13, y - 2]], 1.6);
    pen(g, [[x - 8, y - 7], [x - 3, y - 9]], 2.2, "#a9c4d6");
    shape(g, ring(x + 15, y - 1, 6, 6, 10), INK, 1.6, 1, 0); dot(g, x + 16, y - 3, 2.2, 2.4, "#fff8e6"); dot(g, x + 17, y - 2.6, 1.1, 1.4);
}
/** The glass scorpion's body, clear or glowing. Claws and tail are their own pieces, so they can move. */
function glassBody(g: Ctx, heat: number, mood: "calm" | "open" | "hurt") {
    const x = 90, y = 70, tint = ["#b9dcd6", "#e4d6a4", "#f0b660", "#e8743a"][heat];
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const p: Pt[] = [[x - 26 + k * 17, y + 14], [x - 34 + k * 19 + s * 16, y + 22 + (s > 0 ? 14 : 2)], [x - 36 + k * 20 + s * 24, y + 38 + (s > 0 ? 6 : -4)]]; pen(g, p, 7); pen(g, p, 3.4, tint); }
    if (heat > 1) { g.globalAlpha = 0.3; dot(g, x, y, 74, 54, GOLD); g.globalAlpha = 1; }
    shape(g, ring(x, y, 52, 34, 26), tint, 4, 1, 0);
    for (const d of [-22, 0, 22]) pen(g, [[x + d, y - 32 + Math.abs(d) * 0.3], [x + d * 1.15, y - 4]], 2);
    // You can see right through it. It swallowed a lamp too.
    shape(g, ring(x, y - 9, 11, 11, 14), GOLD, 2.2, 1, 0); dot(g, x, y - 9, 4, 5, "#fff8e0");
    pen(g, [[x - 38, y - 12], [x - 26, y - 23]], 4, "#fffdf2");
    pen(g, [[x - 42, y - 2], [x - 39, y - 8]], 3.4, "#fffdf2");
    if (mood !== "calm") for (const p of [[[-30, 8], [-14, -2], [-20, -16], [-6, -24]], [[34, 4], [20, 0], [26, -14]], [[6, 26], [12, 12], [2, 6]]] as Pt[][]) pen(g, p.map(([a, b]): Pt => [x + a, y + b]), 2.4);
    for (const s of [-1, 1]) for (const [d, r] of [[13, 5.4], [25, 3.4]]) {
        if (mood === "hurt") { pen(g, [[x + s * d - 4, y + 9], [x + s * d + 4, y + 17]], 2.6); pen(g, [[x + s * d + 4, y + 9], [x + s * d - 4, y + 17]], 2.6); }
        else { dot(g, x + s * d, y + 13, r, r * 1.1); dot(g, x + s * d + 1, y + 11, r * 0.35, r * 0.4, "#fff8e0"); }
    }
    pen(g, [[x - 9, y + 27], [x, y + 24], [x + 9, y + 27]], 2.6);
}
function glassClaw(g: Ctx, open: boolean) {
    const o = open ? 9 : 2;
    shape(g, [[8, 40], [14, 24], [30, 16 - o * 0.4], [52, 12 - o], [62, 20 - o], [44, 28 - o * 0.3], [34, 32]], "#b9dcd6", 3, 1, 0);
    shape(g, [[12, 48], [30, 44], [48, 42 + o], [60, 34 + o], [48, 54 + o], [28, 58], [12, 56]], "#b9dcd6", 3, 1, 0);
    pen(g, [[24, 24], [40, 18 - o * 0.6]], 3, "#fffdf2");
}
function templeGate(g: Ctx, open: boolean) {
    shape(g, [[2, 116], [6, 26], [104, 26], [108, 116]], STONE, 3.2, 1);
    shape(g, [[0, 28], [8, 12], [102, 12], [110, 28]], CLAY, 3, 1, 0);
    for (const x of [16, 94]) { shape(g, [[x - 7, 116], [x - 6, 34], [x + 6, 34], [x + 7, 116]], "#ecd2a4", 2.4, 1, 0); for (const y of [52, 74, 96]) pen(g, [[x - 5, y], [x + 5, y + 1]], 1.4); }
    const mouth: Pt[] = [[30, 116], [32, 44], [78, 44], [80, 116]];
    if (open) { blot(g, mouth); pen(g, mouth, 3); for (let i = 0; i < 5; i++) pen(g, [[36 + i, 110 - i * 9], [74 - i, 110 - i * 9]], 1.5, "#c9a77c"); }
    else shape(g, mouth, "#c79a70", 3, 1, 0);
    const y = open ? 26 : 74;
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; pen(g, [[55 + Math.cos(a) * 11, y + Math.sin(a) * 11], [55 + Math.cos(a) * 17, y + Math.sin(a) * 17]], 2.6, open ? GOLD : INK); }
    shape(g, ring(55, y, 9, 9, 14), open ? GOLD : "#e6c48c", 2.4, 1, 0); dot(g, 55, y, 3, 3);
}

export function makeDesert(s: Sheet) {
    let seed = 1200;
    const add = (w: number, h: number, ox: number, oy: number, f: (g: Ctx) => void): Sprite => { steady(seed++); return s.add(w, h, ox, oy, f); };
    const lots = (n: number, f: (i: number) => Sprite) => Array.from({ length: n }, (_, i) => f(i));
    return {
        shield: {
            down: add(34, 34, 17, 17, (g) => { shape(g, ring(17, 17, 13, 14, 18), GOLD, 2.6, 1, 0); shape(g, ring(17, 17, 9, 10, 16), GLASS, 1.6, 1, 0); pen(g, [[12, 15], [18, 10]], 2.4, "#fffdf2"); }),
            up: add(34, 34, 17, 17, (g) => { shape(g, ring(17, 17, 13, 14, 18), "#b98a58", 2.6, 1, 0); }),
            side: add(20, 36, 8, 18, (g) => { shape(g, ring(9, 18, 6, 15, 18), GOLD, 2.5, 1, 0); pen(g, [[12, 8], [13, 18], [12, 27]], 3, GLASS); }),
        } as Record<Facing, Sprite>,
        cactus: Object.fromEntries((["calm", "full", "spit", "shut"] as const).map((m) => [m, [0, 1].map((i) => add(64, 66, 32, 60, (g) => cactus(g, m, i ? 1 : -1)))])) as Record<"calm" | "full" | "spit" | "shut", Sprite[]>,
        scorpion: {
            mound: lots(2, (i) => add(50, 32, 25, 22, (g) => mound(g, 11 + i * 2))), bulge: add(50, 32, 25, 22, (g) => mound(g, 20)),
            wake: add(26, 12, 13, 6, (g) => pen(g, [[3, 8], [9, 3], [16, 4], [23, 8]], 1.8)),
            snap: add(82, 72, 40, 62, (g) => scorpion(g, "snap", 0)), out: lots(2, (i) => add(82, 72, 40, 62, (g) => scorpion(g, "out", i))), hurt: add(82, 72, 40, 62, (g) => scorpion(g, "hurt", 0)),
        },
        stones: lots(5, (i) => add(72, 98, 36, 90, (g) => stone(g, i))),
        glass: add(76, 104, 38, 96, (g) => {
            for (const k of [-1, 1]) pen(g, [[38, 60], [38 + k * 20, 96]], 5);
            pen(g, [[38, 60], [38, 97]], 5);
            shape(g, ring(38, 38, 30, 32, 26), GOLD, 3, 1, 0); shape(g, ring(38, 38, 24, 26, 24), "#fdf0b8", 2, 1, 0);
            for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; pen(g, [[38 + Math.cos(a) * 9, 38 + Math.sin(a) * 9], [38 + Math.cos(a) * 16, 38 + Math.sin(a) * 17]], 2, GOLD); }
            pen(g, [[24, 32], [33, 19]], 3.4, "#fffdf2");
        }),
        statue: { a: add(52, 58, 26, 46, (g) => statue(g, 1)), b: add(52, 58, 26, 46, (g) => statue(g, -1)) },
        lamp: Object.fromEntries((["down", "up", "side"] as const).map((f) => [f, add(48, 58, 24, 46, (g) => {
            shape(g, [[8, 52], [10, 18], [38, 18], [40, 52]], CLAY, 2.8, 1, 0.5); shape(g, ring(24, 17, 15, 7, 16), GOLD, 2.4, 1, 0);
            if (f === "down") { shape(g, ring(24, 35, 9, 9, 14), "#fff3c4", 2.2, 1, 0); dot(g, 24, 35, 4, 4, "#fff"); }
            if (f === "side") { shape(g, ring(37, 32, 5, 9, 14), "#fff3c4", 2.2, 1, 0); }
            pen(g, [[12, 47], [36, 47]], 1.5);
        })])) as Record<Facing, Sprite>,
        sun: [false, true].map((on) => add(60, 66, 30, 52, (g) => {
            if (on) { g.globalAlpha = 0.4; dot(g, 30, 26, 28, 24, GOLD); g.globalAlpha = 1; }
            shape(g, [[12, 58], [15, 40], [45, 40], [48, 58]], STONE, 2.7, 1, 0.5);
            for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; pen(g, [[30 + Math.cos(a) * 13, 26 + Math.sin(a) * 13], [30 + Math.cos(a) * 20, 26 + Math.sin(a) * 20]], 3, on ? "#e8743a" : INK); }
            shape(g, ring(30, 26, 13, 13, 16), on ? GOLD : "#8b8494", 2.7, 1, 0);
            for (const k of [-1, 1]) { if (on) dot(g, 30 + k * 4.5, 24, 1.8, 2.4); else pen(g, [[30 + k * 4.5 - 2.5, 25], [30 + k * 4.5 + 2.5, 25]], 1.8); }
            pen(g, on ? [[25, 30], [30, 34], [35, 30]] : [[26, 32], [34, 32]], 1.8);
        })),
        eye: Object.fromEntries((["shut", "open", "glare", "blink"] as const).map((m) => [m, add(60, 68, 28, 62, (g) => eye(g, m))])) as Record<"shut" | "open" | "glare" | "blink", Sprite>,
        scarab: { walk: lots(2, (i) => add(56, 46, 28, 40, (g) => scarab(g, i, false))), back: lots(2, (i) => add(56, 46, 28, 40, (g) => scarab(g, i, true))), ball: add(32, 32, 16, 16, (g) => { shape(g, ring(16, 16, 13, 13, 16, 0.05), SAND, 2.6, 1, 0); for (let i = 0; i < 6; i++) dot(g, wobble(8, 24), wobble(8, 24), 1.4, 1.2); pen(g, [[8, 13], [15, 9]], 1.5); }) },
        boss: {
            body: [0, 1, 2, 3].map((h) => add(180, 126, 90, 100, (g) => glassBody(g, h, "calm"))), open: add(180, 126, 90, 100, (g) => glassBody(g, 3, "open")), hurt: add(180, 126, 90, 100, (g) => glassBody(g, 2, "hurt")),
            claws: [false, true].map((o) => add(72, 72, 12, 44, (g) => glassClaw(g, o))),
            bead: add(34, 32, 17, 16, (g) => { shape(g, ring(17, 16, 13, 11.5, 14), "#b9dcd6", 2.8, 1, 0); pen(g, [[10, 12], [16, 8]], 2.6, "#fffdf2"); }),
            sting: [false, true].map((hot) => add(46, 46, 23, 26, (g) => { if (hot) { g.globalAlpha = 0.45; dot(g, 23, 26, 22, 20, GOLD); g.globalAlpha = 1; } shape(g, ring(23, 26, 13, 12, 14), hot ? "#fff3c4" : GLASS, 2.8, 1, 0); shape(g, [[17, 36], [29, 36], [23, 45]], GOLD, 2.2, 1, 0); })),
            shard: add(26, 22, 13, 11, (g) => shape(g, [[3, 12], [12, 3], [23, 9], [15, 19]], GLASS, 2.2, 1, 0)),
        },
    };
}
export type DesertArt = ReturnType<typeof makeDesert>;

/** What stands about on the island. */
export function desertLook(s: Sheet, houses: House[]) {
    let seed = 1500;
    const add = (w: number, h: number, ox: number, oy: number, f: (g: Ctx) => void): Sprite => { steady(seed++); return s.add(w, h, ox, oy, f); };
    return {
        trees: Array.from({ length: 8 }, (_, i) => add(70, 88, 35, 81, (g) => (i % 2 ? plainCactus(g, i) : palm(g, i)))),
        rock: add(40, 32, 20, 26, (g) => { shape(g, [[4, 26], [7, 10], [19, 5], [32, 9], [36, 25], [20, 28]], CLAY, 2.4); pen(g, [[7, 16], [20, 13], [34, 16]], 1.5); pen(g, [[6, 21], [20, 20], [35, 21]], 1.3); }),
        bushes: Array.from({ length: 3 }, (_, i) => add(40, 32, 20, 26, (g) => { for (let k = 0; k < 9; k++) { const a = Math.PI * (1.05 + (k / 8) * 0.9); pen(g, [[20, 25], [20 + Math.cos(a) * 10, 25 + Math.sin(a) * 11], [20 + Math.cos(a + 0.2) * 17, 24 + Math.sin(a + 0.2) * 18]], 2.2, k % 2 ? ["#a08a4c", "#b99a5a", "#94905a"][i] : INK); } if (i) for (let k = 0; k < 3; k++) dot(g, wobble(8, 32), wobble(7, 18), 2, 2, "#d9667a"); })),
        houses: houses.map((b) => add(b.w * TILE + 40, 136, b.w * TILE / 2 + 16, 128, (g) => mudHouse(g, b))),
        gates: [false, true].map((open) => add(110, 120, 55, 115, (g) => templeGate(g, open))),
    };
}
/** Gerald. */
export function camel(g: Ctx, facing: Facing, breath: number) {
    const x = 56, y = 82 - breath, FUR = "#d2a468";
    if (facing === "side") {
        for (const d of [-16, -9, 9, 16]) { pen(g, [[x + d, y - 16], [x + d, 81]], 6); pen(g, [[x + d, y - 16], [x + d, 79]], 2.8, FUR); }
        shape(g, [[x - 24, y - 16], [x - 22, y - 34], [x - 13, y - 38], [x - 6, y - 52], [x + 3, y - 52], [x + 9, y - 38], [x + 20, y - 34], [x + 22, y - 16], [x, y - 11]], FUR, 2.8, 1);
        pen(g, [[x + 18, y - 26], [x + 32, y - 28], [x + 33, y - 52]], 11); pen(g, [[x + 18, y - 26], [x + 32, y - 28], [x + 33, y - 52]], 7, FUR);
        shape(g, [[x + 27, y - 60], [x + 38, y - 62], [x + 50, y - 55], [x + 50, y - 47], [x + 30, y - 48]], FUR, 2.5, 1, 0);
        pen(g, [[x + 34, y - 57], [x + 40, y - 57]], 2.6); pen(g, [[x + 42, y - 49 + breath], [x + 50, y - 50]], 1.8); pen(g, [[x - 23, y - 30], [x - 30, y - 18]], 2.4);
        return;
    }
    for (const d of [-11, 11]) { pen(g, [[x + d, y - 16], [x + d, 81]], 6); pen(g, [[x + d, y - 16], [x + d, 79]], 2.8, FUR); }
    shape(g, ring(x, y - 27, 19, 16, 18), FUR, 2.8, 1); shape(g, ring(x, y - 43, 10, 9, 12), FUR, 2.4, 1, 0);
    if (facing === "up") { pen(g, [[x, y - 26], [x + 3, y - 12]], 2.4); return; }
    shape(g, [[x - 10, y - 58], [x - 6, y - 64], [x + 6, y - 64], [x + 10, y - 58], [x + 8, y - 40], [x, y - 36], [x - 8, y - 40]], FUR, 2.6, 1, 0);
    for (const s of [-1, 1]) { pen(g, [[x + s * 8 - 2.6, y - 55], [x + s * 8 + 1.6, y - 55]], 2.4); dot(g, x + s * 3, y - 44, 1.4, 1.8); shape(g, [[x + s * 9, y - 60], [x + s * 15, y - 64], [x + s * 11, y - 56]], FUR, 1.8, 1, 0); }
    pen(g, [[x - 4, y - 40 + breath], [x + 5, y - 41]], 1.8);
}
